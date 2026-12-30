// 本地资源 HTTP 服务（仅 127.0.0.1）：提供 ROM 与 EmulatorJS 静态资源，支持 Range/CORS/COOP/COEP
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { Stats } from 'node:fs';
import { projectConfig } from '../../config/project/project.config.mjs';
import { logger } from './logger';
import { loadNodeModule, resolveEmulatorJsDir, resolveRomDir } from './runtime';

type HttpModule = typeof import('node:http');
type FsModule = typeof import('node:fs');
type PathModule = typeof import('node:path');

// ROM 文件名白名单（仅允许安全字符 + .zip，扩展名大小写不敏感，与扫描规则保持一致，防路径穿越）
const ROM_NAME_PATTERN = /^[A-Za-z0-9._-]+\.zip$/i;

// 允许的方法与响应头（CORS 允许 file:// 播放页 fetch；COOP/COEP 支持 SharedArrayBuffer）
const BASE_HEADERS: Record<string, string> = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Range',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'require-corp',
    'Cross-Origin-Resource-Policy': 'cross-origin'
};

const MIME_TYPES: Record<string, string> = {
    '.zip': 'application/zip',
    '.wasm': 'application/wasm',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.txt': 'text/plain; charset=utf-8',
    '.data': 'application/octet-stream'
};

// 模块级单例：同一时刻只存在一个本地服务
let server: Server | null = null;
let actualPort = 0;

// 关闭窗口时释放服务（作为 beforeunload 监听，显式移除）
function handleBeforeUnload(): void {
    stopHttpServer();
}

function formatError(err: unknown): string {
    return err instanceof Error ? err.message : String(err);
}

function getErrorCode(err: unknown): string | null {
    if (err !== null && typeof err === 'object' && 'code' in err) {
        const code = (err as { code?: unknown }).code;
        return typeof code === 'string' ? code : null;
    }
    return null;
}

function getContentType(filePath: string): string {
    const dotIndex = filePath.lastIndexOf('.');
    const ext = dotIndex >= 0 ? filePath.slice(dotIndex).toLowerCase() : '';
    return MIME_TYPES[ext] ?? 'application/octet-stream';
}

function sendText(res: ServerResponse, statusCode: number, text: string): void {
    if (res.headersSent) {
        res.end();
        return;
    }
    res.writeHead(statusCode, { ...BASE_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(text);
}

// 解析单段 Range 请求头；非法或越界返回 null（响应 416）
function parseRange(header: string, totalSize: number): { start: number; end: number } | null {
    const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
    if (!match) return null;
    const startText = match[1] ?? '';
    const endText = match[2] ?? '';
    if (startText === '' && endText === '') return null;
    if (totalSize <= 0) return null;

    let start: number;
    let end: number;
    if (startText === '') {
        // 后缀范围：bytes=-N 表示最后 N 字节
        const suffixLength = Number(endText);
        if (!Number.isFinite(suffixLength) || suffixLength <= 0) return null;
        start = Math.max(totalSize - suffixLength, 0);
        end = totalSize - 1;
    } else {
        start = Number(startText);
        end = endText === '' ? totalSize - 1 : Number(endText);
        if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
        if (start > end || start >= totalSize) return null;
        end = Math.min(end, totalSize - 1);
    }
    return { start, end };
}

// 流式发送文件内容：响应关闭时销毁读取流，释放文件句柄（T1-01）
function streamFile(
    fs: FsModule,
    filePath: string,
    res: ServerResponse,
    range?: { start: number; end: number }
): void {
    const stream = range
        ? fs.createReadStream(filePath, { start: range.start, end: range.end })
        : fs.createReadStream(filePath);
    let cleaned = false;
    const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        res.off('close', cleanup);
        if (!stream.destroyed) stream.destroy();
    };
    res.on('close', cleanup);
    stream.on('error', (err: Error) => {
        cleanup();
        logger.error(`读取文件流失败（${filePath}）：${err.message}`);
        if (!res.writableEnded) res.destroy();
    });
    stream.pipe(res);
}

// 发送文件（支持 HEAD 与 Range；不整文件缓存，始终流式读取）
async function sendFile(
    req: IncomingMessage,
    res: ServerResponse,
    fs: FsModule,
    filePath: string
): Promise<void> {
    let stats: Stats;
    try {
        stats = await fs.promises.stat(filePath);
    } catch (err) {
        if (getErrorCode(err) === 'ENOENT') sendText(res, 404, 'Not Found');
        else {
            logger.error(`读取文件信息失败（${filePath}）：${formatError(err)}`);
            sendText(res, 500, 'Internal Server Error');
        }
        return;
    }
    if (!stats.isFile()) {
        sendText(res, 404, 'Not Found');
        return;
    }

    const totalSize = stats.size;
    const contentType = getContentType(filePath);
    const isHead = req.method === 'HEAD';
    const rangeHeader = req.headers.range;

    if (typeof rangeHeader === 'string' && rangeHeader.length > 0) {
        const range = parseRange(rangeHeader, totalSize);
        if (!range) {
            res.writeHead(416, { ...BASE_HEADERS, 'Content-Range': `bytes */${totalSize}` });
            res.end();
            return;
        }
        res.writeHead(206, {
            ...BASE_HEADERS,
            'Content-Type': contentType,
            'Accept-Ranges': 'bytes',
            'Content-Length': String(range.end - range.start + 1),
            'Content-Range': `bytes ${range.start}-${range.end}/${totalSize}`
        });
        if (isHead) {
            res.end();
            return;
        }
        streamFile(fs, filePath, res, range);
        return;
    }

    res.writeHead(200, {
        ...BASE_HEADERS,
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Content-Length': String(totalSize)
    });
    if (isHead) {
        res.end();
        return;
    }
    streamFile(fs, filePath, res);
}

// /roms/<file>：白名单校验 + 规范化路径二次校验
async function serveRom(
    req: IncomingMessage,
    res: ServerResponse,
    fs: FsModule,
    path: PathModule,
    romDir: string,
    fileName: string
): Promise<void> {
    if (!ROM_NAME_PATTERN.test(fileName)) {
        sendText(res, 404, 'Not Found');
        return;
    }
    const baseDir = path.resolve(romDir);
    const filePath = path.resolve(baseDir, fileName);
    if (path.dirname(filePath) !== baseDir) {
        sendText(res, 404, 'Not Found');
        return;
    }
    await sendFile(req, res, fs, filePath);
}

// /emulatorjs/<path>：规范化后必须位于 EmulatorJS 资源目录内
async function serveEmulatorJs(
    req: IncomingMessage,
    res: ServerResponse,
    fs: FsModule,
    path: PathModule,
    emulatorJsDir: string,
    relativePath: string
): Promise<void> {
    if (relativePath.length === 0 || relativePath.includes('\0')) {
        sendText(res, 404, 'Not Found');
        return;
    }
    const normalized = path.posix.normalize(relativePath);
    if (normalized === '..' || normalized.startsWith('../') || normalized.startsWith('/')) {
        sendText(res, 404, 'Not Found');
        return;
    }
    const baseDir = path.resolve(emulatorJsDir);
    const filePath = path.resolve(baseDir, normalized);
    if (filePath !== baseDir && !filePath.startsWith(baseDir + path.sep)) {
        sendText(res, 404, 'Not Found');
        return;
    }
    await sendFile(req, res, fs, filePath);
}

type RequestHandler = (req: IncomingMessage, res: ServerResponse) => Promise<void>;

// 创建请求处理器：按路由分发 /roms/、/emulatorjs/，其余 404
function createRequestHandler(
    fs: FsModule,
    path: PathModule,
    romDir: string,
    emulatorJsDir: string
): RequestHandler {
    return async (req, res) => {
        if (!req.url) {
            sendText(res, 400, 'Bad Request');
            return;
        }
        const method = req.method ?? 'GET';
        if (method === 'OPTIONS') {
            res.writeHead(204, BASE_HEADERS);
            res.end();
            return;
        }
        if (method !== 'GET' && method !== 'HEAD') {
            sendText(res, 405, 'Method Not Allowed');
            return;
        }

        let pathname: string;
        try {
            pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
        } catch {
            sendText(res, 400, 'Bad Request');
            return;
        }

        if (pathname.startsWith('/roms/')) {
            await serveRom(req, res, fs, path, romDir, pathname.slice('/roms/'.length));
            return;
        }
        if (pathname.startsWith('/emulatorjs/')) {
            await serveEmulatorJs(req, res, fs, path, emulatorJsDir, pathname.slice('/emulatorjs/'.length));
            return;
        }
        sendText(res, 404, 'Not Found');
    };
}

// 监听指定端口并返回实际端口；失败时 reject
function listenOn(instance: Server, port: number): Promise<number> {
    return new Promise<number>((resolve, reject) => {
        const onError = (err: Error) => {
            instance.off('listening', onListening);
            reject(err);
        };
        const onListening = () => {
            instance.off('error', onError);
            const address = instance.address();
            resolve(typeof address === 'object' && address !== null ? address.port : port);
        };
        instance.once('error', onError);
        instance.once('listening', onListening);
        instance.listen(port, '127.0.0.1');
    });
}

// 启动本地资源服务：优先使用 httpPort；端口被占用时自动分配并记录实际端口
export async function startHttpServer(): Promise<number> {
    if (server !== null) return actualPort;

    const http = loadNodeModule<HttpModule>('node:http');
    const fs = loadNodeModule<FsModule>('node:fs');
    const path = loadNodeModule<PathModule>('node:path');
    const romDir = resolveRomDir();
    const emulatorJsDir = resolveEmulatorJsDir();
    const handler = createRequestHandler(fs, path, romDir, emulatorJsDir);

    const instance = http.createServer((req, res) => {
        // 统一捕获异步处理异常，避免未处理的 Promise rejection（T1-01/T2-20）
        handler(req, res).catch((err: unknown) => {
            logger.error(`处理请求异常：${formatError(err)}`);
            sendText(res, 500, 'Internal Server Error');
        });
    });

    const configuredPort = projectConfig.httpPort;
    try {
        actualPort = await listenOn(instance, configuredPort);
    } catch (err) {
        if (configuredPort === 0 || getErrorCode(err) !== 'EADDRINUSE') {
            throw new Error(`本地资源服务启动失败：${formatError(err)}`);
        }
        logger.warn(`端口 ${configuredPort} 被占用，自动分配空闲端口`);
        try {
            actualPort = await listenOn(instance, 0);
        } catch (retryErr) {
            throw new Error(`本地资源服务启动失败：${formatError(retryErr)}`);
        }
    }

    // 监听成功后的异步错误统一记录（避免未监听 error 事件导致进程异常）
    instance.on('error', (err: Error) => {
        logger.error(`本地资源服务错误：${err.message}`);
    });

    server = instance;
    window.__arcadeHttpPort = actualPort;
    window.addEventListener('beforeunload', handleBeforeUnload);
    logger.info(`本地资源服务已启动: http://127.0.0.1:${actualPort}（ROM: ${romDir}；EmulatorJS: ${emulatorJsDir}）`);
    return actualPort;
}

// 关闭本地资源服务并清理监听
export function stopHttpServer(): void {
    window.removeEventListener('beforeunload', handleBeforeUnload);
    if (server === null) return;
    const instance = server;
    server = null;
    actualPort = 0;
    try {
        instance.close((err?: Error) => {
            if (err) logger.warn(`关闭本地资源服务失败：${err.message}`);
        });
    } catch (err) {
        logger.warn(`关闭本地资源服务失败：${formatError(err)}`);
    }
}

// NW.js 运行时访问层：统一通过注入的 Node require 读取内置模块与路径约定
import { projectConfig } from '../../config/project/project.config.mjs';
import { emulatorConfig } from '../../config/app/emulator/emulator.config.mjs';
import { logger } from './logger';

type FsModule = typeof import('node:fs');

interface NodeProcessLike {
    cwd(): string;
    execPath: string;
    env?: Record<string, string | undefined>;
}

interface NwNodeGlobals {
    require?: (id: string) => unknown;
    process?: NodeProcessLike;
}

function getNwGlobals(): NwNodeGlobals {
    return globalThis as unknown as NwNodeGlobals;
}

// 是否处于 NW.js 运行时（Node 上下文可用；纯浏览器 npm run dev 不可用）
export function hasNodeRuntime(): boolean {
    const g = getNwGlobals();
    return typeof g.require === 'function' && typeof g.process === 'object' && g.process !== null;
}

// 读取 Node 内置模块（node:fs / node:http 等）；非 NW.js 环境抛出明确错误
export function loadNodeModule<T>(moduleId: string): T {
    const g = getNwGlobals();
    if (typeof g.require !== 'function') {
        throw new Error('当前环境不具备 Node 运行时能力，请在 NW.js 中运行应用');
    }
    try {
        return g.require(moduleId) as T;
    } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        throw new Error(`加载 Node 模块失败（${moduleId}）：${reason}`);
    }
}

// 应用目录：开发模式为项目根（dev:nw 以项目根为 cwd 启动）；生产为 exe 所在目录
export function resolveAppDir(): string {
    const g = getNwGlobals();
    if (!g.process) {
        throw new Error('当前环境不具备 Node 运行时能力，请在 NW.js 中运行应用');
    }
    if (import.meta.env.DEV) {
        // NW.js 启动后工作目录会切到开发清单目录（build/temp/nw-dev），
        // 因此开发模式优先读取 dev:nw 启动脚本注入的项目根路径
        const projectRoot = g.process.env?.ARCADEWN_PROJECT_ROOT;
        if (projectRoot && projectRoot.length > 0) return projectRoot;
        const cwd = g.process.cwd();
        // 兜底：工作目录若为开发清单目录（build/temp/nw-dev），向上三级回到项目根
        const path = loadNodeModule<typeof import('node:path')>('node:path');
        const devAppSuffix = path.normalize(projectConfig.paths.nwDevAppDir);
        const normalizedCwd = path.normalize(cwd);
        if (normalizedCwd.endsWith(devAppSuffix)) {
            return path.resolve(normalizedCwd, '../../..');
        }
        return cwd;
    }
    const path = loadNodeModule<typeof import('node:path')>('node:path');
    return path.dirname(g.process.execPath);
}

// ROM 目录（应用目录下 roms/）
export function resolveRomDir(): string {
    const path = loadNodeModule<typeof import('node:path')>('node:path');
    return path.join(resolveAppDir(), projectConfig.paths.romDir);
}

// 生产环境应用包根目录候选列表（按可靠度排序）：
// 不依赖运行时协议/全局行为的假设，最终以 <候选>/<emulatorjsDir>/data/loader.js 实际存在为准
function collectEmulatorJsBaseCandidates(path: typeof import('node:path')): string[] {
    const g = getNwGlobals();
    const candidates: string[] = [];
    // NW.js 全局入口：chrome-extension:// 协议下 nw.App.startPath 即应用包根目录（package.nw）
    const gWithNw = g as NwNodeGlobals & { nw?: { App?: { startPath?: string } } };
    const startPath = gWithNw.nw?.App?.startPath;
    if (startPath && startPath.length > 0) candidates.push(startPath);
    // file:// 直接加载时文档（index.html）所在目录
    if (typeof window !== 'undefined' && window.location && window.location.protocol === 'file:') {
        try {
            const url = loadNodeModule<typeof import('node:url')>('node:url');
            candidates.push(path.dirname(url.fileURLToPath(window.location.href)));
        } catch {
            // file URL 解析失败时忽略该候选
        }
    }
    // nw-builder 打包布局（dist-nw 实测结构）：exe 同级 package.nw 目录，其次 exe 同级
    if (g.process) {
        const exeDir = path.dirname(g.process.execPath);
        candidates.push(path.join(exeDir, 'package.nw'));
        candidates.push(exeDir);
    }
    return candidates;
}

// EmulatorJS 资源目录：开发读 public/<emulatorjsDir>；生产在候选列表中验证 loader.js 实际存在后采用
export function resolveEmulatorJsDir(): string {
    const path = loadNodeModule<typeof import('node:path')>('node:path');
    if (import.meta.env.DEV) {
        return path.join(resolveAppDir(), 'public', projectConfig.paths.emulatorjsDir);
    }
    const fs = loadNodeModule<FsModule>('node:fs');
    const candidates = collectEmulatorJsBaseCandidates(path);
    for (const base of candidates) {
        const dir = path.join(base, projectConfig.paths.emulatorjsDir);
        if (fs.existsSync(path.join(dir, emulatorConfig.loaderPath))) return dir;
    }
    // 全部未命中：回落 exe 同级并记录错误日志（诊断用）
    const fallbackBase = candidates[candidates.length - 1] ?? resolveAppDir();
    logger.error(`未找到 EmulatorJS 资源目录（${emulatorConfig.loaderPath}），已尝试候选: ${candidates.join(' ; ')}`);
    return path.join(fallbackBase, projectConfig.paths.emulatorjsDir);
}

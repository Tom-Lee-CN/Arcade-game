// ROM 扫描：仅读取 roms/ 第一层符合扩展名的文件，按显示名升序返回
import { emulatorConfig } from '../../config/app/emulator/emulator.config.mjs';
import { resolveCore } from './core-resolver';
import { logger } from './logger';
import { loadNodeModule, resolveRomDir } from './runtime';

export interface RomEntry {
    // 唯一标识（文件名去扩展名）
    id: string;
    // 显示名（文件名去扩展名）
    name: string;
    // 文件名（含扩展名）
    file: string;
    // 字节大小
    size: number;
    // 解析后的 EmulatorJS core
    core: string;
}

type FsModule = typeof import('node:fs');
type PathModule = typeof import('node:path');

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

// 匹配扩展名并返回去掉扩展名后的显示名；不匹配返回 null
function matchDisplayName(fileName: string): string | null {
    const lowerName = fileName.toLowerCase();
    for (const ext of emulatorConfig.romExtensions) {
        if (lowerName.endsWith(ext) && fileName.length > ext.length) {
            return fileName.slice(0, fileName.length - ext.length);
        }
    }
    return null;
}

// 是否为配置的 BIOS 文件（BIOS 不进入游戏列表）
function isBiosFile(fileName: string): boolean {
    const lowerName = fileName.toLowerCase();
    return emulatorConfig.biosFiles.some((biosFile) => biosFile.toLowerCase() === lowerName);
}

// 查找 roms/ 中实际存在的 BIOS 文件（供播放页作为 EJS_biosUrl 传入）
export function findAvailableBiosFiles(): string[] {
    try {
        const fs = loadNodeModule<FsModule>('node:fs');
        const path = loadNodeModule<PathModule>('node:path');
        const romDir = resolveRomDir();
        const available: string[] = [];
        for (const biosFile of emulatorConfig.biosFiles) {
            if (fs.existsSync(path.join(romDir, biosFile))) {
                available.push(biosFile);
            }
        }
        return available;
    } catch (err) {
        logger.warn(`检测 BIOS 文件失败：${formatError(err)}`);
        return [];
    }
}

// 启动时确保 roms/ 存在（失败不抛出，返回是否成功供界面提示）
export function ensureRomDir(): boolean {
    try {
        const fs = loadNodeModule<FsModule>('node:fs');
        const romDir = resolveRomDir();
        if (!fs.existsSync(romDir)) {
            fs.mkdirSync(romDir, { recursive: true });
            logger.info(`已创建 ROM 目录: ${romDir}`);
        }
        return true;
    } catch (err) {
        logger.warn(`创建 ROM 目录失败: ${formatError(err)}`);
        return false;
    }
}

// 扫描 roms/ 第一层的 ROM 文件（不递归、不解析 zip 内容）
export async function scanRoms(): Promise<RomEntry[]> {
    const fs = loadNodeModule<FsModule>('node:fs');
    const path = loadNodeModule<PathModule>('node:path');
    const romDir = resolveRomDir();

    let dirEntries: import('node:fs').Dirent[];
    try {
        dirEntries = await fs.promises.readdir(romDir, { withFileTypes: true });
    } catch (err) {
        // 目录不存在：不报错，返回空列表
        if (getErrorCode(err) === 'ENOENT') return [];
        throw new Error(`读取 ROM 目录失败：${formatError(err)}`);
    }

    const entries: RomEntry[] = [];
    for (const dirEntry of dirEntries) {
        if (!dirEntry.isFile()) continue;
        if (isBiosFile(dirEntry.name)) continue;
        const displayName = matchDisplayName(dirEntry.name);
        if (displayName === null) continue;
        try {
            const stat = await fs.promises.stat(path.join(romDir, dirEntry.name));
            entries.push({
                id: displayName,
                name: displayName,
                file: dirEntry.name,
                size: stat.size,
                core: resolveCore(dirEntry.name)
            });
        } catch (err) {
            logger.warn(`读取 ROM 信息失败（${dirEntry.name}）：${formatError(err)}`);
        }
    }

    entries.sort((a, b) => a.name.localeCompare(b.name));
    logger.info(`ROM 扫描完成：共 ${entries.length} 个（目录: ${romDir}）`);
    return entries;
}

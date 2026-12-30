// 核心解析：覆盖表命中优先，否则使用默认核心；非法值回退默认核心并记录 WARN
import { emulatorConfig } from '../../config/app/emulator/emulator.config.mjs';
import arcadeGames from '@/data/config/arcade-games.json';
import { logger } from './logger';

// 覆盖表经 Vite 静态导入打包（与 emulatorConfig.overridesPath 指向同一文件；
// 生产产物没有 src/ 目录，因此不走运行时 fs 读取）
const coreOverrides = arcadeGames as Record<string, unknown>;

// 解析 ROM 文件应使用的 EmulatorJS 核心
export function resolveCore(romFile: string): string {
    const allowedCores: readonly string[] = emulatorConfig.allowedCores;
    const override = coreOverrides[romFile];
    if (override !== undefined) {
        if (typeof override === 'string' && allowedCores.includes(override)) {
            return override;
        }
        logger.warn(`核心覆盖值无效（${romFile} -> ${String(override)}），回退默认核心`);
    }
    const defaultCore: string = emulatorConfig.defaultCore;
    if (allowedCores.includes(defaultCore)) {
        return defaultCore;
    }
    const fallbackCore = allowedCores[0] ?? defaultCore;
    logger.warn(`默认核心配置无效（${defaultCore}），回退至 ${fallbackCore}`);
    return fallbackCore;
}

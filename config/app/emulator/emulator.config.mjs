// ============================================================
// 模拟器应用级配置（config/app/emulator）
// ============================================================
// 默认核心、可用核心白名单、扫描扩展名、EmulatorJS 资源路径与核心覆盖表路径：
// 运行时核心解析（src/services/core-resolver.ts）、ROM 扫描（src/services/scan-roms.ts）
// 与本地资源服务（src/services/http-server.ts）统一从此读取。
// ============================================================

export const emulatorConfig = {
    // 默认 EmulatorJS 核心（fbneo：对 FBNeo 格式 ROM 集开箱即用，实测无需 BIOS 即可运行
    // Neo Geo / CPS1 / CPS2 / IGS PGM 全系列；mame2003_plus 需要配套 0.78 romset 与 neogeo.zip，
    // 如个别游戏在 fbneo 下异常，可在 arcade-games.json 中按 ROM 名覆盖为 mame2003_plus）
    defaultCore: 'fbneo',
    // 允许的核心白名单（来自 EmulatorJS 文档；非法值回退默认核心）
    allowedCores: ['mame2003_plus', 'mame2003', 'fbneo', 'arcade'],
    // 扫描的 ROM 扩展名（仅扫描 roms/ 第一层）
    romExtensions: ['.zip'],
    // BIOS 文件名（放在 roms/ 内时自动注入模拟器文件系统，不进入游戏列表；不随包分发）
    // neogeo.zip：Neo Geo 系列（mslug/kof/sengoku 等）；pgm.zip：IGS PGM 系列（kovplus/kov2p 等）
    biosFiles: ['neogeo.zip', 'pgm.zip'],
    // EmulatorJS 加载器相对 emulatorjsDir 的路径
    loaderPath: 'data/loader.js',
    // 按游戏覆盖核心的 JSON 路径（构建时静态打包，生产产物无 src/ 目录）
    overridesPath: 'src/data/config/arcade-games.json'
};

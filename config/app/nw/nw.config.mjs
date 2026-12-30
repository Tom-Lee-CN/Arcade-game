// ============================================================
// NW.js 应用级配置（config/app/nw）
// ============================================================
// 窗口、Chromium 参数、开发服务器地址、打包目标平台等：
// config/tools/nwjs/nwjs-run.mjs（开发）与 config/tools/nwjs/nwjs-build.mjs（打包）统一从此读取。
// 说明：NW.js 运行时版本统一取自根 package.json 的 devDependencies.nw（形如 0.112.0-sdk），
//       不在此重复定义。
// 注意：build/temp/nw-dev/ 下的 package.json 与 devtools.js 是 dev:nw 运行时自动生成的
//       副本（NW.js 运行时必需 manifest），请勿手改，配置源以本文件与根 package.json 为准。
// ============================================================

import { projectConfig } from '../../project/project.config.mjs';

// 开发模式监听的地址主机名
const devHost = 'localhost';

export const nwConfig = {
    // 生产 manifest 的入口页（相对 build/dist-web 根目录；开发模式 main 为 dev.url）
    entry: 'index.html',
    // 窗口配置（开发与生产 manifest 共用；生产初始隐藏 + 防白屏注入后显示，开发直接显示）
    window: {
        title: 'ArcadeNW',
        icon: 'icon.png',
        width: 1280,
        height: 720,
        min_width: 200,
        min_height: 400,
        resizable: true,
        // 原生系统边框（系统管理最大化/复原/关闭）
        frame: true,
        toolbar: false,
        // 窗口初始隐藏：生产由 inject-start.js 加载完成后显示，避免白屏闪烁
        show: false
    },
    // Chromium 启动参数（桌面游戏应用：允许无手势自动播放音频，配合 EJS_startOnLoaded 直接载入）
    chromiumArgs: '--disable-backgrounding-occluded-windows --disable-caret-browsing --autoplay-policy=no-user-gesture-required',
    // 生产防白屏注入脚本文件名（config/tools/nwjs/inject-start.js 复制到产物目录并在 manifest 引用）
    injectStartScript: 'inject-start.js',
    // 开发模式（dev:nw）配置
    dev: {
        host: devHost,
        // 开发服务器地址：端口统一取自 config/project/project.config.mjs 的 devPort
        url: `http://${devHost}:${projectConfig.devPort}`
    },
    // 打包目标平台映射（nw-builder v4 平台枚举：win / osx / linux）
    targets: {
        win: { platform: 'win', arch: 'x64', label: 'Windows x64' },
        win32: { platform: 'win', arch: 'ia32', label: 'Windows x86' }
    }
};

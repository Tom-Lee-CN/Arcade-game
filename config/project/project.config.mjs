// ============================================================
// 项目级配置（config/project）
// ============================================================
// 开发端口、本地资源服务端口、产物/临时目录等全局约定：Vite 配置、NW.js 脚本与
// 运行时服务统一从此读取，同一数据只允许有一处定义，禁止在其他文件中重复硬编码。
// ============================================================

export const projectConfig = {
    // 开发服务器端口（Vite dev server 与 NW.js 开发模式共用）
    devPort: 8080,
    // 本地资源 HTTP 服务端口（仅监听 127.0.0.1；0 表示自动分配）
    httpPort: 18080,
    // 路径约定
    paths: {
        // ROM 文件夹（相对应用目录：开发为项目根，生产为 exe 所在目录）
        romDir: 'roms',
        // EmulatorJS 资源目录（开发相对 public/；打包产物中位于根目录）
        emulatorjsDir: 'emulatorjs',
        // Web 产物目录（npm run build / 开发构建）
        outWeb: 'build/dist-web',
        // NW.js 打包输出目录（npm run build:*）
        outNw: 'build/dist-nw',
        // 临时目录（nw-builder 运行时缓存、打包临时脚本）
        tempDir: 'temp',
        // nw-builder 运行时缓存目录（避免重复下载约 200MB 运行时）
        nwCacheDir: 'temp/nw-cache',
        // 打包临时脚本路径（nwjs-build 生成后执行并删除）
        nwBuildTmpScript: 'temp/nw-build-tmp.mjs',
        // Vite 配置文件路径（package.json 的 scripts 中同样引用这两条路径）
        viteDevConfig: 'config/project/vite.dev.mjs',
        viteProdConfig: 'config/project/vite.prod.mjs',
        // NW.js 应用级配置目录（nw.config.mjs、devtools.js 所在）
        nwConfigDir: 'config/app/nw',
        // NW.js 开发清单目录（dev:nw 运行时生成 package.json + devtools.js；临时产物统一放 build/temp/）
        nwDevAppDir: 'build/temp/nw-dev'
    }
};

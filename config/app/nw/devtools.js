// NW.js 后台脚本（仅 SDK 版生效）：加载完成后自动打开开发者工具
// dev:nw 运行时会复制到 build/temp/nw-dev/devtools.js 并作为 bg-script 使用
nw.Window.get().on('loaded', function () {
    this.showDevTools();
});

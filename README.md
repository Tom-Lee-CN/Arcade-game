# ArcadeNW

基于 **NW.js + EmulatorJS（WASM libretro 内核）** 的 Windows 桌面街机模拟器前端。

启动后自动扫描应用目录下的 `roms/` 文件夹，将扫描到的街机 ROM（`*.zip`）以竖向列表展示（名称 + 大小）；点击列表项即在窗口内运行游戏（EmulatorJS 在 iframe 中加载对应核心与 ROM）；可随时点击“返回列表”或按 Esc 返回并释放播放器。

> 设计文档见 `docs/design.md`；AI 编程规范沿用 Phaser-Template-Framework 规则（纯商业严格模式）。

## 技术栈与版本

- NW.js 运行时 `0.112.0`（`nw` SDK 版用于开发，`nw-builder` 打包 normal 版）
- Vue `3.5.48` + Pinia `4.1.1` + TypeScript `7.1.2`
- Vite `8.4.4` + `@vitejs/plugin-vue` `6.1.2`
- terser `5.51.4`
- EmulatorJS `4.2.3`（自托管于 `public/emulatorjs/`，GPLv3）

## 环境要求

- [Node.js](https://nodejs.org)（建议 20.19+ 或 22.12+，Vite 8 要求）
- npm
- Windows x64（当前打包目标）

## 安装

```bash
npm install
```

> `nw` 包（`0.112.0-sdk`）在安装时自动下载 NW.js SDK 运行时到 `node_modules/nw`（用于 `npm run dev:nw`，需网络）。

## 可用命令

| 命令 | 说明 |
|------|------|
| `npm run dev` | 启动浏览器开发服务器（`http://localhost:8080`，仅界面预览；ROM 扫描/本地资源服务需在 NW.js 中运行） |
| `npm run type-check` | TypeScript 类型检查（`tsc --noEmit`） |
| `npm run dev:nw` | 启动 Vite 开发服务器并以 NW.js 窗口加载（热更新 + sourcemap，自动打开 DevTools） |
| `npm run build` | 生产构建到 `build/dist-web/` |
| `npm run build:win` | 打包 Windows x64 应用 → `build/dist-nw/` |
| `npm run build:win32` | 打包 Windows x86 应用 → `build/dist-nw/` |

## 使用方式

1. 在应用目录（开发模式为项目根目录，打包后为 exe 所在目录）下准备 `roms/` 文件夹；启动时若不存在会自动创建空目录。
2. 将合法的街机 ROM（`*.zip`）放入 `roms/`（仅读取第一层，不递归子目录）。
3. BIOS 说明：默认核心 `fbneo` 下当前常见街机 ROM 集（Neo Geo / CPS1 / CPS2 / IGS PGM）**无需 BIOS** 直接运行；仅当使用 `mame2003_plus` 核心时才需要配套 BIOS（Neo Geo 系列需要 `neogeo.zip`、IGS PGM 系列需要 `pgm.zip`），放入 `roms/` 即可被自动检测并注入模拟器（BIOS 文件不会显示在游戏列表中）。本应用不提供 BIOS 文件。
4. 启动应用：`npm run dev:nw`（开发）或双击打包产物中的 exe（生产）；列表会显示全部游戏（名称 + 大小）。
5. 点击某个游戏即可**直接载入**（跳过模拟器的 Start 按钮）；点击顶部“← 返回列表”或按 Esc（焦点不在 iframe 内时）返回并销毁播放器。
6. 列表顶部“刷新”按钮可重新扫描 `roms/`。

- 默认核心为 `fbneo`（对 FBNeo 格式街机 ROM 集开箱即用，实测 Neo Geo / CPS1 / CPS2 / IGS PGM 全系列无需 BIOS 直接运行）；如个别游戏需要 MAME 通用核心，可按 ROM 名在 `src/data/config/arcade-games.json` 中覆盖为 `mame2003_plus`（需配套 0.78 romset 与 `neogeo.zip`）。
- 键位、音量、全屏、手动存档等使用 EmulatorJS 内置 UI 与默认键位（MVP 不提供自定义键位界面）。

## 配置目录（config/）

三类配置统一收拢在根目录 `config/`，同一数据只允许有一处定义：

| 路径 | 说明 |
|------|------|
| `config/project/project.config.mjs` | 项目级配置：`devPort`、`httpPort`、`paths`（romDir、emulatorjsDir、产物/临时目录等） |
| `config/project/vite.dev.mjs` | 开发构建配置（sourcemap、strictPort、Node 内置模块 external） |
| `config/project/vite.prod.mjs` | 生产构建配置（terser 压缩、移除 console） |
| `config/app/nw/nw.config.mjs` | NW.js 应用级配置：窗口、Chromium 参数、开发地址、打包目标平台 |
| `config/app/nw/devtools.js` | NW.js 开发模式后台脚本（自动打开 DevTools，仅 SDK 版生效） |
| `config/app/emulator/emulator.config.mjs` | 模拟器配置：默认核心、核心白名单、ROM 扩展名、资源与覆盖表路径 |
| `config/tools/nwjs/` | NW.js 工具脚本：`nwjs-run.mjs`（开发）、`nwjs-build.mjs`（打包）、`inject-start.js`（防白屏注入） |

> 开发清单 `package.json` + `devtools.js` 由 `dev:nw` 运行时自动生成到 `build/temp/nw-dev/`（请勿手改，配置源为 `nw.config.mjs`，随 `build/` 整体 gitignore）。

## 项目结构

| 路径 | 说明 |
|------|------|
| `index.html` | Vue SPA 入口 |
| `public/player.html` | 独立播放页（iframe 内运行，配置 `EJS_*` 并加载 EmulatorJS） |
| `public/emulatorjs/` | 自托管 EmulatorJS 资源（`data/loader.js`、核心 WASM、压缩库、本地化、LICENSE） |
| `public/style.css`、`public/icon.png`、`public/favicon.png` | 全局样式与图标 |
| `src/main.ts` | 应用入口：启动本地资源服务 → 挂载 Vue |
| `src/App.vue` | 应用外壳：列表态 / 播放态切换 |
| `src/components/GameList.vue` | 竖向游戏列表（名称 + 大小 + 选中高亮 + 空态 + 刷新） |
| `src/components/PlayerView.vue` | 播放区 iframe 容器 + 顶部返回栏 |
| `src/components/composables/` | Vue 专属逻辑（`useGameList`、`usePlayerView`） |
| `src/stores/games.ts`、`src/stores/player.ts` | Pinia 状态：扫描结果 / 当前播放 |
| `src/services/http-server.ts` | 本地资源 HTTP 服务（仅 127.0.0.1；Range、CORS、COOP/COEP） |
| `src/services/scan-roms.ts` | 扫描 `roms/` 第一层 `*.zip` |
| `src/services/core-resolver.ts` | 解析 ROM 使用的核心（覆盖表优先） |
| `src/services/runtime.ts` | NW.js 运行时访问层（Node `require`、应用目录/资源目录解析） |
| `src/services/logger.ts` | 统一日志系统（分级；生产禁 console） |
| `src/data/config/arcade-games.json` | 按 ROM 名覆盖核心的数据表（JSON 数据驱动） |
| `roms/` | 用户放置 ROM（已 gitignore；不随包分发） |
| `docs/design.md`、`docs/BUG记录/` | 设计文档与 BUG 记录（纯商业严格模式强制落盘） |
| `build/`、`temp/` | 构建产物与缓存/临时文件（已 gitignore） |

## 架构简述

- **SPA（Vue 3 + Pinia）**：游戏列表、播放态切换；启动时通过 NW.js 注入的 Node 能力扫描 `roms/` 并启动本地 HTTP 服务。
- **本地 HTTP 服务（`127.0.0.1:<httpPort>`，默认 18080）**：
  - `GET /roms/<file>` → 应用目录 `roms/`（文件名白名单校验 + 规范化路径，防路径穿越；支持 Range、流式读取）
  - `GET /emulatorjs/*` → EmulatorJS 静态资源（规范化路径限制在资源目录内）
  - 响应头包含 `Access-Control-Allow-Origin: *`、`Cross-Origin-Opener-Policy: same-origin`、`Cross-Origin-Embedder-Policy: require-corp`、`Cross-Origin-Resource-Policy: cross-origin`
  - 端口被占用时自动分配空闲端口，实际端口写入 `window.__arcadeHttpPort` 并通过 query 传给播放页
- **播放页（`public/player.html`，独立文档非 Vue）**：读取 `rom` / `core` / `port` / `name` → 设置 `EJS_player`、`EJS_core`、`EJS_gameUrl`、`EJS_pathtodata`、`EJS_gameName` → 加载 `/emulatorjs/data/loader.js` 运行游戏。
- **返回释放**：先置 iframe `src='about:blank'` 再移除节点并切回列表，确保 WASM 内存释放；同一时刻只运行一个 iframe 实例。

## 打包说明（NW.js）

- 打包脚本位于 `config/tools/nwjs/`：Vite 生产构建 → 生成 `build/dist-web/package.json` 与 `icon.ico` → 调用 `nw-builder` 打包到 `build/dist-nw/`。
- 窗口标题、尺寸等集中在 `config/app/nw/nw.config.mjs`；生产 manifest 含防白屏注入（`inject-start.js`：深黑背景 + 页面加载完成后显示窗口）。
- 首次打包由 `nw-builder` 联网下载 NW.js 0.112.0 normal 版（约 200 MB，来源 `dl.nwjs.io`，需网络/加速器），缓存位于 `temp/nw-cache/`。
- 打包产物不包含 `roms/`；用户将 ROM 放到 exe 同级的 `roms/` 目录即可（首次启动会自动创建空目录）。
- 安全约定：生产 manifest 不含 `node-remote`；开发 manifest 仅白名单 `http://localhost:8080/*`；本地 HTTP 服务仅监听 `127.0.0.1`、只读无写入接口。

## 合规声明

### EmulatorJS（GPLv3）

- 本项目使用 [EmulatorJS](https://github.com/EmulatorJS/EmulatorJS) `4.2.3`（stable），以原始文件形式自托管于 `public/emulatorjs/`，**未修改其源码**。
- EmulatorJS 采用 **GNU General Public License v3.0** 许可，原始许可证全文保留于 `public/emulatorjs/LICENSE`。
- 若未来需要修改 EmulatorJS 源码，修改部分必须按 GPLv3 要求开源。

### ROM 版权（BYOR）

- 本应用**不内置、不下载、不提供**任何 ROM 或 BIOS 文件（包括 `neogeo.zip` 等街机 BIOS）。
- `roms/` 目录中的内容由用户自行提供，用户须确保对所使用 ROM 拥有合法权利（例如使用 MAME 官方免费测试 ROM 或自行备份的合法卡带/基板数据）。
- `roms/` 已加入 `.gitignore`，不会进入仓库，也不会随安装包分发。

## 故障排查

- **点击启动后停在 RetroArch 主菜单 / 黑屏**：通常是 ROM 缺少 BIOS 或父 ROM，或 ROM 版本与核心不匹配。例如 Neo Geo 游戏需要 `roms/neogeo.zip`；mame2003_plus 与 fbneo 的 ROM 集要求不同，可在 `src/data/config/arcade-games.json` 中为该 ROM 指定其他核心（如 `"mslug2.zip": "fbneo"`）。
- **开发模式查看核心日志**：`dev:nw` 下播放页自动开启核心 verbose 日志，点击启动后打开 DevTools（iframe 上下文）即可看到 `[MAME 2003+]` / `[FBNeo]` 前缀的加载日志与报错（如 `Required files are missing`）。
- **ROM 列表里看不到文件**：确认文件位于应用目录 `roms/` 第一层、扩展名为 `.zip`（大小写不敏感），然后点击“刷新”。

## 窗口自适应与帧率

- **窗口自适应**（对齐 Phaser-Template-Framework 的缩放约定：父容器跟随窗口、内容等比缩放）：
  - 界面层：`html/body/#app/.app-shell` 均为 100% 高度，列表与顶栏为 flex 弹性布局，随 NW.js 窗口尺寸（含最小 200×400、拖拽缩放与最大化）自动重排；
  - 播放层：播放 iframe 铺满播放区（100%×100%），窗口变化触发 iframe 内部 resize，EmulatorJS 将核心输出画面等比缩放并居中（信箱黑边，等效 Phaser ScaleManager 的父容器适配 + CENTER_BOTH）；
  - 画面缩放启用 `image-rendering: pixelated`，街机低分辨率画面放大后保持像素锐利。
- **帧率**：
  - 渲染帧率：跟随显示器刷新率（rAF + vsync，NW.js 默认开启垂直同步），不做任何限速——高刷屏上渲染回调即以显示器刷新率触发；
  - 游戏内容帧率：由被模拟硬件决定（Neo Geo ≈ 59.19Hz、CPS ≈ 59.6Hz），不可更改，高刷屏上表现为同一帧重复呈现（详见 `docs/design.md` 第 3.4 节）；
  - 核对方式：EmulatorJS 菜单 → Settings → FPS → show 显示内容帧率（渲染层无需显示）。

## 已知限制（MVP 范围）

- 不提供存档/读档落盘与自动存档（仅保留 EmulatorJS 内置手动存档 UI）
- 不提供 ROM 导入界面、手柄键位自定义 UI、金手指 UI、封面/元数据抓取
- 不做帧率/刷新率选项：游戏内容帧率由被模拟硬件决定，渲染跟随显示器 rAF（详见 `docs/design.md` 第 3.4 节）
- 不提供多语言、自动更新、联机；macOS/Linux 打包未验证

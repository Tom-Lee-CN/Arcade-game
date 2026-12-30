# ArcadeNW 设计文档

> 版本：v0.1（MVP）
> 日期：2026-12-20
> 状态：待评审
> 项目性质：纯商业严格模式（规则全部严格执行，无放宽）

---

## 1. 项目概述

### 1.1 背景

新项目 ArcadeNW：基于 **NW.js + EmulatorJS（WASM libretro 内核）** 的 Windows 桌面街机模拟器前端。

核心体验：应用启动后**自动扫描应用目录下的 `roms/` 文件夹**，把扫描到的 ROM（`*.zip`）以**竖向列表**展示；点击某个游戏即在窗口内运行（EmulatorJS 在 iframe 中加载对应核心与 ROM）；可随时返回列表。

### 1.2 定位与来源

- 项目定位：中小型商业桌面工具（Windows 优先）
- 复用来源：
  - `Phaser-Template-Framework`：NW.js 开发/打包脚本（`config/tools/nwjs/`）、配置化目录结构（`config/project`、`config/app`）、Vite + TS 工程链路、规则体系
  - `Phaser-Nw-Framework`（参考项目）：NW.js 白屏防护、窗口配置规范
- 规则：精简沿用 `Phaser-Template-Framework` 规则文件（T1 全部 + T2 核心 + Vue 3 条款启用；跳过 Worker / 联机 / Capacitor / Phaser 专项），执行模式为**纯商业严格**（无学习模式放宽；BUG 记录强制落盘 `docs/BUG记录/`）

### 1.3 目标

| 目标 | 说明 |
|---|---|
| G1 | 启动即列出 `roms/` 下所有 `*.zip`，竖向列表展示（名称 + 大小） |
| G2 | 点击列表项可在应用内运行游戏（MAME 通用核心，默认 `mame2003_plus`） |
| G3 | 可返回列表并释放播放器（iframe 销毁、内存回落） |
| G4 | 仅 Windows 优先：`npm run dev:nw` 热更新开发 + `npm run build:win` 打包可运行 |
| G5 | 配置化：端口、路径、窗口、核心映射均从 `config/` 读取，无重复硬编码 |

### 1.4 MVP 范围（明确做/不做）

**做**：
- NW.js 外壳（Windows x64）
- Vue 3 + Pinia + TypeScript 界面（竖向游戏列表 + 播放区）
- 自动扫描 `roms/` 文件夹（不提供导入界面）
- 点击运行（EmulatorJS iframe 播放页）、返回列表、Esc 快捷键返回
- 本地 HTTP 服务（提供 ROM/EmulatorJS 资源 + CORS/COOP/COEP 头 + Range）
- 核心映射配置（默认 `mame2003_plus`，可按 ROM 名覆盖，如 `fbneo`）
- NW.js 打包（`build:win`）、防白屏、README 与合规声明

**不做（MVP 明确排除，后续 v1 再评估）**：
- 存档/读档（EmulatorJS 自带的手动 save state 保留其默认 UI，不做落盘/自动存档）
- ROM 导入界面（直接读 `roms/` 文件夹）
- 手柄映射自定义 UI、金手指 UI、封面/元数据抓取
- 多语言、自动更新、联机、macOS/Linux 打包验证
- 游戏内设置持久化（音量/键位由 EmulatorJS 内置 UI 临时调整）

---

## 2. 技术选型与理由

| 层 | 选型 | 理由 |
|---|---|---|
| 桌面外壳 | **NW.js 0.112.0**（normal 版打包 / SDK 版开发） | 复用本模板已验证的 `dev:nw` 热更新与 `build:win` 打包链路；Node 能力直接可用（文件扫描、本地 HTTP 服务） |
| 模拟器 | **EmulatorJS**（RetroArch libretro 内核编译为 WebAssembly，GPLv3） | 现成前端，无需自写模拟器；支持 Arcade 系统（`fbneo` 核心）与 MAME 2003（`mame2003_plus` 核心）；支持键位/全屏/存档等内置 UI |
| 界面 | **Vue 3 + Pinia + TypeScript**（用户选定） | 组件化列表/状态管理；TS 严格模式 |
| 构建 | **Vite 8 + TypeScript 7** | 沿用本模板配置化 Vite 方案（`config/project/vite.*.mjs`） |
| 资源服务 | **Node `http` 本地服务（仅 127.0.0.1）** | 解决 `file://` 下 fetch/CORS 限制；提供 COOP/COEP 头支持 SharedArrayBuffer；支持 Range 请求读取大 ROM；提供 ROM 与 EmulatorJS 静态资源 |
| 核心（默认） | **`mame2003_plus`**（MAME 通用） | 用户选定 MAME 通用；`fbneo` 作为按游戏覆盖核心（Arcade 系统默认核心） |
| 规则 | 精简沿用本项目规则（纯商业严格） | T1 铁律全部 + T2 核心 + Vue 3 条款 |

### 2.1 EmulatorJS 关键约束（官方文档核实）

- 嵌入配置全局变量：`EJS_player`、`EJS_core`、`EJS_gameUrl`、`EJS_pathtodata`，通过 `<script src=".../data/loader.js">` 加载。
- 核心名（EmulatorJS Cores 文档）：
  - `arcade` → 默认使用 `fbneo`（也支持 `fbneo`、`fbalpha2012_cps1`、`fbalpha2012_cps2`）
  - `mame2003_plus` → 使用 `mame2003` 核心
  - `mame2003` → 默认 `mame2003` 核心
- **SPA 限制**：官方明确说明"在 React/SPA 中只能通过 iframe 嵌入，不能直接挂在 SPA 页面上（会破坏 DOM）" → 本项目采用**独立播放页 `player.html` + iframe** 方案，Vue SPA 不直接加载 EmulatorJS。
- 许可：EmulatorJS 为 **GPLv3**；本项目不修改其源码，随包分发其原始文件并保留 LICENSE；若未来修改 EmulatorJS 源码，需按 GPLv3 开源修改部分。

---

## 3. 系统架构

### 3.1 分层图

```
┌──────────────────────────────────────────────────────────────────┐
│  NW.js 窗口（Chromium 渲染进程 + Node 上下文）                    │
│                                                                  │
│  ┌─────────────────────────────┐      ┌───────────────────────┐  │
│  │ Vue 3 SPA（index.html）      │      │ iframe 播放页          │  │
│  │  - GameList.vue（竖向列表）  │─────▶│ player.html            │  │
│  │  - Pinia stores             │ 启动  │  EJS_* 全局配置        │  │
│  │  - services/scan-roms.ts    │ 返回  │  <script loader.js>   │  │
│  │  - services/http-server.ts  │◀─────│  EmulatorJS（WASM）    │  │
│  └─────────────────────────────┘      └───────────┬───────────┘  │
│          │ 扫描 fs.readdir            │ fetch ROM/资源             │
│          ▼                            ▼                           │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │ 本地 HTTP 服务（Node http，127.0.0.1:<port>）               │  │
│  │  /roms/<file>          → 应用目录 roms/（只读，Range）       │  │
│  │  /emulatorjs/*         → 应用目录 emulatorjs/（静态资源）    │  │
│  │  响应头：CORS + COOP/COEP（支持 SharedArrayBuffer）          │  │
│  └────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
```

### 3.2 数据流

1. 应用启动 → `scanRoms()` 扫描 `roms/*.zip` → Pinia `games` store 填充 → 竖向列表渲染
2. 用户点击游戏 → 设置 `player` store（rom 文件名、core）→ 显示播放区并设置 iframe `src = /player.html?rom=<file>&core=<core>`
3. `player.html` 读取 query → 设置 `EJS_player` / `EJS_core` / `EJS_gameUrl`（指向本地 HTTP 服务 `/roms/<file>`）/ `EJS_pathtodata`（指向 `/emulatorjs/data/`）→ 加载 `loader.js` → 模拟器初始化并运行
4. 用户点"返回"或按 Esc → 销毁 iframe（`src = 'about:blank'` 并移除节点）→ 显示列表

### 3.3 进程/线程模型

- NW.js 单窗口：渲染进程加载 Vue SPA；本地 HTTP 服务运行在 NW.js 的 Node 上下文（与 SPA 同进程，不阻塞 UI：扫描与文件读取均为异步）
- 模拟器运行在 iframe 内（同一渲染进程，独立文档环境）
- 同一时刻只运行一个 iframe 实例；返回列表必须销毁，保证内存释放（T1-01）

### 3.4 帧率与刷新率说明（回应"200Hz 显示器能否 200fps"疑问）

**结论：模拟器游戏的逻辑/内容帧率由被模拟的街机硬件决定，不能提高到显示器刷新率；显示器 200Hz 时只是把同一帧重复呈现多次，不会让游戏变成 200fps。**

- 被模拟硬件帧率固定：MAME 2003 系列核心/常见街机板约 59–60Hz（Neo Geo 约 59.19Hz、CPS1 约 59.61Hz，具体随板子变化）；这是游戏逻辑步进频率，改了就改变游戏速度/判定。
- 浏览器/NW.js 的 `requestAnimationFrame` 跟随显示器刷新率（200Hz 屏可 200Hz 回调）；EmulatorJS 的**呈现层**跟随 rAF 绘制，但游戏内容仍按原机频率更新——200Hz 下约每 3.3 次绘制重复同一帧，观感不会更"流畅"，收益主要是减少撕裂/降低输入延迟（vsync 开启时）。
- 想"更快"只能用快进（EmulatorJS 内置快进会加速游戏，属于改变游戏速度，不是提高帧率）。
- 因此 MVP **不做帧率/刷新率选项**，由 EmulatorJS 默认 vsync 行为跟随 rAF；设计上不承诺"渲染帧率 = 显示器刷新率"。

---

## 4. 目录结构（新项目）

```
ArcadeNW/
├─ package.json
├─ index.html                     # Vue SPA 入口
├─ tsconfig.json
├─ .gitignore                     # node_modules / build / temp* / roms
├─ config/
│  ├─ project/
│  │  ├─ project.config.mjs       # 端口、romDir、emulatorjsDir、产物路径等
│  │  ├─ vite.dev.mjs
│  │  └─ vite.prod.mjs
│  ├─ app/
│  │  ├─ nw/
│  │  │  ├─ nw.config.mjs         # 窗口、chromium-args、entry、开发地址
│  │  │  └─ devtools.js
│  │  └─ emulator/
│  │     └─ emulator.config.mjs   # 默认 core、按游戏覆盖、允许扩展名、资源路径
│  └─ tools/
│     └─ nwjs/
│        ├─ nwjs-run.mjs
│        ├─ nwjs-build.mjs
│        └─ inject-start.js
├─ public/
│  ├─ emulatorjs/                 # EmulatorJS 自托管资源（data/loader.js、cores/*.wasm 等）
│  ├─ player.html                 # 独立播放页（iframe 内运行，非 Vue）
│  ├─ favicon.png / icon.png / style.css
├─ src/
│  ├─ main.ts                     # Vue 挂载 + 启动本地 HTTP 服务
│  ├─ App.vue
│  ├─ stores/
│  │  ├─ games.ts                 # 游戏列表状态（扫描结果）
│  │  └─ player.ts                # 当前播放状态（rom/core/是否运行）
│  ├─ components/
│  │  ├─ GameList.vue             # 竖向列表（名称 + 大小 + 选中态）
│  │  └─ PlayerView.vue           # iframe 容器 + 顶部返回栏
│  ├─ services/
│  │  ├─ scan-roms.ts             # 扫描 roms/ 目录
│  │  ├─ http-server.ts           # 本地 HTTP 服务（ROM + EmulatorJS 资源）
│  │  └─ core-resolver.ts         # 解析 ROM 应使用的 core
│  ├─ data/config/
│  │  └─ arcade-games.json        # 按 ROM 名覆盖 core（如 kof2002.zip → fbneo）
│  └─ env.d.ts
├─ roms/                          # 用户放置 ROM（*.zip），gitignore；不打入仓库
├─ docs/
│  ├─ design.md                   # 本文档
│  └─ BUG记录/                    # 纯商业严格：BUG 记录强制落盘
└─ build/                         # 构建产物（dist-web / dist-nw / temp/nw-dev），gitignore
```

---

## 5. 模块设计

### 5.1 M1 项目骨架（复用模板）

- 复制 `Phaser-Template-Framework` 的：`config/project/*`、`config/app/nw/*`、`config/tools/nwjs/*`、`.gitignore`、`tsconfig.json`（增补 Vue 支持）、`package.json` scripts（`dev` / `build` / `type-check` / `dev:nw` / `build:win`）
- 去除 Phaser 相关依赖与场景代码；新增 Vue 3 + Pinia + `@vitejs/plugin-vue`（依赖新增需经用户确认）
- Vite 配置：`resolve.alias` 保留 `@`/`~`；Node 内置模块（`node:http`、`node:fs`、`node:path` 等）在构建时标记为 external（运行时使用 NW.js 注入的 Node `require` 访问）
- 端口、路径、窗口等统一读 `config/`

### 5.2 M2 本地 HTTP 服务（`src/services/http-server.ts`）

- 监听 `127.0.0.1`，端口取自 `projectConfig.httpPort`（默认 18080，`strictPort` 冲突时自动换端口并在启动时记录实际端口，写入 `window.__arcadeHttpPort` 供播放页/SPA 使用）
- 路由：
  - `GET /roms/<file>` → 读取 `projectConfig.paths.romDir` 下文件；文件名白名单校验（只允许 `[A-Za-z0-9._-]+\.zip`），**防路径穿越**
  - `GET /emulatorjs/*` → 读取 `projectConfig.paths.emulatorjsDir` 下静态资源（白名单/规范化路径）
  - 其余 → 404
- 响应头：
  - `Access-Control-Allow-Origin: *`（允许 `file://` 播放页 fetch）
  - `Cross-Origin-Opener-Policy: same-origin`、`Cross-Origin-Embedder-Policy: require-corp`（启用 SharedArrayBuffer，支持多线程 WASM 核心）
  - `Accept-Ranges: bytes`，支持 `Range` 请求（大 ROM 分段读取）
  - `Content-Type` 按扩展名映射（`.zip` → `application/zip`，`.wasm` → `application/wasm`，`.js` → `text/javascript`）
- 生命周期：应用启动时创建，窗口关闭时 `server.close()`；只读，无写入接口

### 5.3 M3 ROM 扫描（`src/services/scan-roms.ts`）

```ts
// 返回结构（接口约定）
interface RomEntry {
    id: string;        // 唯一标识（文件名去扩展名）
    name: string;      // 显示名（文件名去 .zip）
    file: string;      // 文件名（含 .zip）
    size: number;      // 字节
    core: string;      // 解析后的 EmulatorJS core
}
```

- 读取 `projectConfig.paths.romDir`（默认 `roms/`，相对应用目录；开发时相对项目根）
- 仅扫描该目录第一层的 `*.zip`（不递归子目录，不解析 zip 内容）
- 排序：按 `name` 升序（`localeCompare`）
- 目录不存在：不报错，返回空列表；界面显示"未找到 roms 文件夹/无游戏"的引导文案
- 单次扫描异步完成；扫描结果写入 Pinia `games` store

### 5.4 M4 核心解析（`src/services/core-resolver.ts` + 配置）

- 默认核心：`emulator.config.mjs` 的 `defaultCore`（`mame2003_plus`，MAME 通用）
- 覆盖表：`src/data/config/arcade-games.json`（JSON 数据驱动，符合 T1-09）：
  ```json
  {
    "kof2002.zip": "fbneo",
    "mslug.zip": "fbneo"
  }
  ```
- 解析顺序：覆盖表命中 → 用覆盖值；否则 `defaultCore`
- 可用核心白名单：`mame2003_plus`、`mame2003`、`fbneo`、`arcade`（来自 EmulatorJS 文档）；非法值回退默认核心并记录 WARN 日志

### 5.5 M5 Vue 界面

- `App.vue`：两态切换 —— 列表态 / 播放态
- `GameList.vue`（列表态）：
  - 顶部栏：应用标题、ROM 数量、刷新按钮
  - 竖向列表：每项显示游戏名 + 文件大小（MB），支持点击启动、选中高亮；列表容器可滚动（虚拟滚动不在 MVP 范围，按 100 项内规模直接渲染）
  - 空态：无 ROM 时的引导文案（说明把 `*.zip` 放入 `roms/` 后点刷新）
- `PlayerView.vue`（播放态）：
  - 顶部返回栏（返回按钮 + 当前游戏名 + 核心名）
  - iframe 容器铺满剩余区域（`src` 指向 `player.html?rom=...&core=...`）
  - 返回时先置 `src='about:blank'` 再移除 iframe，随后切回列表态（确保 WASM 内存释放）
  - 全局 `Esc` 键返回（焦点在 iframe 内时由 EmulatorJS 捕获，顶部返回按钮始终可用）
- Pinia stores：
  - `games`: `{ list: RomEntry[], loading: boolean, error: string | null, scan(): Promise<void> }`
  - `player`: `{ active: boolean, rom: RomEntry | null, start(rom): void, stop(): void }`

### 5.6 M6 播放页 `public/player.html`

- 非 Vue 的独立 HTML，读取 `location.search` 的 `rom` 与 `core`
- 设置 EmulatorJS 全局变量：
  - `EJS_player = '#game'`
  - `EJS_core = <core>`
  - `EJS_gameUrl = 'http://127.0.0.1:<port>/roms/<rom>'`
  - `EJS_pathtodata = 'http://127.0.0.1:<port>/emulatorjs/data/'`
  - `EJS_gameName = <游戏名>`（若版本支持）
- 加载 `<script src="http://127.0.0.1:<port>/emulatorjs/data/loader.js">`
- 端口来源：由 SPA 通过 query 参数 `port` 传入（避免播放页自行探测）
- 错误展示：加载失败时显示简短错误文本（供用户截图反馈）
- MVP 不引入 postMessage 状态协议（保持最小）；后续 v1 再扩展

### 5.7 M7 NW.js 配置与打包

- 复用模板 `nw.config.mjs` / `nwjs-run.mjs` / `nwjs-build.mjs` / `inject-start.js`：
  - 窗口：`1280×720`、`min_width 200`、`min_height 400`、`frame: true`、`toolbar: false`、`show: false`（生产防白屏）
  - `chromium-args`：`--disable-backgrounding-occluded-windows --disable-caret-browsing`
  - 开发：`dev:nw` → Vite dev server（`http://localhost:8080`）+ `build/temp/nw-dev/` 生成开发清单（沿用本模板约定）
  - 生产：`build:win` → `build/dist-web` → nw-builder → `build/dist-nw`
  - 安全：生产 manifest 无 `node-remote`；开发仅 `http://localhost:8080/*` 白名单
- 打包内容：`public/`（含 `emulatorjs/` 与 `player.html`）→ 产物；`roms/` 不打入产物（用户自行放置）
- 启动时若 `roms/` 不存在：在应用目录自动创建空 `roms/` 目录（Node `fs.mkdirSync`，失败则忽略并在 UI 提示）

### 5.8 M8 合规与文档

- EmulatorJS：保留其 LICENSE 文件与版权声明；不修改其源码
- ROM 版权声明写入 README：应用不内置、不下载 ROM；`roms/` 内容由用户自行提供合法 ROM；`roms/` 目录已加入 `.gitignore`
- BUG 记录：修复后写入 `docs/BUG记录/BUG-NNN-描述.md`（纯商业严格模式，T2-41 强制）

---

## 6. 配置项清单

### 6.1 `config/project/project.config.mjs`（项目级）

| 键 | 默认值 | 说明 |
|---|---|---|
| `devPort` | `8080` | Vite 开发服务器端口（NW.js 开发模式共用） |
| `httpPort` | `18080` | 本地资源 HTTP 服务端口（0 = 自动分配；建议固定便于调试） |
| `paths.romDir` | `roms` | ROM 文件夹（相对应用目录/项目根） |
| `paths.emulatorjsDir` | `emulatorjs` | EmulatorJS 资源目录（相对 `public/`；产物中位于根） |
| `paths.outWeb` | `build/dist-web` | Web 产物目录 |
| `paths.outNw` | `build/dist-nw` | NW.js 打包输出目录 |
| `paths.tempDir` / `nwCacheDir` / `nwDevAppDir` / `nwBuildTmpScript` | 沿用模板 | 临时目录约定 |
| `paths.viteDevConfig` / `viteProdConfig` | `config/project/vite.dev.mjs` / `vite.prod.mjs` | Vite 配置路径 |

### 6.2 `config/app/nw/nw.config.mjs`（NW.js 应用级）

沿用模板：`entry`、`window`、`chromiumArgs`、`injectStartScript`、`dev`、`targets`（Windows 优先）。

### 6.3 `config/app/emulator/emulator.config.mjs`（模拟器应用级）

| 键 | 默认值 | 说明 |
|---|---|---|
| `defaultCore` | `mame2003_plus` | 默认 EmulatorJS 核心（MAME 通用） |
| `allowedCores` | `['mame2003_plus', 'mame2003', 'fbneo', 'arcade']` | 允许的核心白名单 |
| `romExtensions` | `['.zip']` | 扫描的 ROM 扩展名 |
| `loaderPath` | `data/loader.js` | EmulatorJS 加载器相对路径（相对 `emulatorjsDir`） |
| `overridesPath` | `src/data/config/arcade-games.json` | 按游戏覆盖核心的 JSON 路径 |

---

## 7. 性能与内存

### 7.1 内存预算（按 T1-01 内存最高优先级）

| 阶段 | 预估 | 控制手段 |
|---|---|---|
| Vue SPA 空载 | < 100 MB | 无重型依赖；列表按需渲染 |
| 列表扫描（100 个 ROM） | < 50 MB 临时 | 只 `readdir` + `stat`，不读文件内容 |
| 运行单个 MAME ROM | 核心 WASM + ROM 大小 + 模拟器缓冲（约 200–500 MB，随 ROM 大小） | 同时只运行一个 iframe；返回时销毁 iframe 释放 WASM 内存；不保留多核心实例 |
| 本地 HTTP 服务 | < 20 MB | 流式读取（`createReadStream`），不整文件缓存 |

### 7.2 性能指标

- 启动到列表可见：< 1s（不含 ROM 扫描）；100 个 ROM 扫描 < 100ms
- 点击启动到 EmulatorJS 初始化：取决于核心与 ROM 大小（不设硬指标，加载中显示 loading 状态）
- 帧率：渲染跟随显示器刷新率（rAF）；游戏内容帧率由模拟核心决定（见 3.4）
- 列表与状态切换无每帧分配（Pinia 更新仅在扫描/启动/返回时触发）

---

## 8. 安全

- 本地 HTTP 服务仅绑定 `127.0.0.1`，不对局域网开放
- 路由路径规范化 + 白名单校验，防目录穿越；不提供写入接口
- NW.js：生产 manifest 不含 `node-remote`；开发仅白名单 `http://localhost:8080/*`；不向远程内容暴露 Node API
- 输出到界面的文件名使用 Vue 模板自动转义，不拼 `innerHTML`

---

## 9. 风险与应对

| 风险 | 影响 | 应对 |
|---|---|---|
| EmulatorJS WASM 在 NW.js 中加载失败/多线程不可用 | M2 阻塞 | 本地服务加 COOP/COEP；先用单线程核心验证；M2 优先验证再投入 UI |
| `file://` 页面 fetch 本地服务被 CORS 拦 | ROM 无法加载 | 本地服务返回 `Access-Control-Allow-Origin: *`；或统一由 HTTP 服务提供播放页 |
| SPA 直接挂 EmulatorJS 破坏 DOM | 页面崩溃 | 严格 iframe + 独立 `player.html`（官方要求） |
| 核心与 ROM 不兼容（mame2003_plus 与 fbneo 的 ROM 列表不同） | 部分游戏无法运行 | 核心覆盖 JSON；加载失败提示"可尝试在 arcade-games.json 中指定 fbneo" |
| 包体积增大（WASM 核心） | 安装包变大 | MVP 只带 `mame2003_plus` 与 `fbneo` 核心；其余按需再加 |
| EmulatorJS GPLv3 合规 | 法律风险 | 保留 LICENSE/源码声明；不修改源码；README 声明 |
| ROM 版权 | 法律风险 | BYOR：不内置、不下载 ROM；`roms/` gitignore；README 声明 |
| NW.js 中 Node 内置模块被 Vite 打包解析 | 构建失败 | Vite 配置 external `node:*`；运行时用 NW.js 注入的 `require` |
| 工作量大/积分有限 | 进度风险 | 按里程碑推进，M2 先验证最关键风险；每里程碑一次会话产出完整代码 |

---

## 10. 实施计划（里程碑与验收）

| 里程碑 | 内容 | 验收标准 |
|---|---|---|
| **M0 设计文档** | 本文档评审通过 | 用户确认本文档 |
| **M1 项目骨架** | 新建 ArcadeNW 目录；复制模板 NW.js/Vite/配置链路；接入 Vue 3 + Pinia + TS；空 SPA 在 `dev:nw` 正常显示 | `npm run dev` / `dev:nw` 正常；`npm run type-check` 通过；无模板残留 |
| **M2 模拟器集成** | 自托管 EmulatorJS（`public/emulatorjs/`）；本地 HTTP 服务；`player.html`；用 MAME 官方免费测试 ROM（Gridlee/Robby Roto，仅本地测试，不打包）验证可运行 | 浏览器/NW.js 内可加载并运行测试 ROM；无控制台报错 |
| **M3 扫描与列表** | `scan-roms` + `games` store + `GameList.vue` 竖向列表 + 空态 + 刷新 | `roms/` 下 zip 自动列出；空目录提示正确 |
| **M4 运行与返回** | `PlayerView.vue` + iframe 生命周期 + 返回/Esc + `player` store | 点击可运行；返回后 iframe 销毁、内存回落 |
| **M5 核心映射** | `emulator.config.mjs` + `arcade-games.json` + `core-resolver` + 错误提示 | 默认 `mame2003_plus`；覆盖生效；非法 core 回退 |
| **M6 打包与文档** | `build:win` 打包验证（白屏防护、roms/ 读取）；README、合规声明 | 产物可运行、无白屏；`roms/` 与 exe 同级生效 |

---

## 11. 验收清单（MVP 总验收）

- [ ] `roms/` 中放 `*.zip` 后启动，界面以竖向列表显示全部游戏（名称 + 大小）
- [ ] 空 `roms/` 或目录不存在时显示引导文案，不崩溃
- [ ] 点击列表项可运行 MAME 通用 ROM（默认 `mame2003_plus`），`arcade-games.json` 覆盖为 `fbneo` 时生效
- [ ] 点击"返回"或按 Esc 回到列表，iframe 已销毁（无残留 WASM 内存增长）
- [ ] 刷新按钮可重新扫描
- [ ] `npm run type-check` 通过；生产构建无 `console` 输出
- [ ] `npm run build:win` 产物双击可运行、无白屏闪烁、可读取 exe 同级 `roms/`
- [ ] 无 `node-remote` 泄露到生产 manifest；HTTP 服务仅监听 127.0.0.1
- [ ] README 含 ROM 合规声明与 EmulatorJS GPLv3 声明

---

## 12. 规则遵循说明（精简沿用，纯商业严格）

| 规则 | 采用情况 |
|---|---|
| T1-01 内存管理最高优先级 | 采用（iframe 销毁、流式读取、单实例） |
| T1-02 性能第二优先级（渲染跟随显示器、逻辑固定 60Hz） | 采用（模拟器游戏内容帧率由核心决定，见 3.4；界面逻辑按 60Hz 固定步长无强制，Vue 响应式按需更新） |
| T1-05 先看最新代码 | 采用 |
| T1-06 设计文档先行 | 采用（本文档） |
| T1-07 渐进式替换 / T1-08 不误删代码与中文注释 | 采用 |
| T1-09 数据驱动（核心覆盖 JSON） | 采用（纯商业严格：无学习豁免） |
| T1-10 中文注释、禁止 JSDoc | 采用（含 JS/Vue/TS） |
| T1-11 提问沟通 / T1-12 任务总结 / T1-13 允许 Agent / T1-14 git 只读 / T1-15 完成后自审 | 采用 |
| T2 模块化、行数限制（TS 400/600、JS 500/700、Vue 800/1000） | 采用 |
| T2-09~11 Vue 3 + Pinia 规范 | 采用（项目使用 Vue 3 + Pinia） |
| T2-12/13 Phaser 场景/资源规则 | 不适用（无 Phaser），以 Vue 组件销毁 + iframe 销毁替代 |
| T2-20~23 错误处理与日志 | 采用（统一日志分级，生产禁 console） |
| T2-24~25 安全（NW.js 安全、输入校验） | 采用 |
| T2-28~30 依赖管理与 GC 风险评估 | 采用（新增依赖需用户确认） |
| T2-31/32/32a NW.js 规范与配置目录 | 采用（沿用模板约定） |
| T2-36~41 文档流程、任务总结、阶段确认、运行限制、不运行 eslint、BUG 记录 | 采用（纯商业严格：BUG 记录强制落盘 `docs/BUG记录/`） |
| T3 推荐层 | 采用（渲染帧率监控可后续按需加入） |
| Worker / 联机 / Capacitor / Phaser 专项 | 跳过（未启用） |

---

## 13. 待确认/假设（评审时请确认）

1. 应用目录 = exe 所在目录（生产）/ 项目根目录（开发）；`roms/` 相对应用目录；打包产物不内置 ROM（可附带空 `roms/` 目录与说明文件，或首次启动自动创建）
2. EmulatorJS 资源采用稳定版，随包自托管于 `public/emulatorjs/`（不依赖 CDN）
3. 默认核心 `mame2003_plus`；初始覆盖表 `arcade-games.json` 为空（或由用户提供示例条目）
4. 键位说明：MVP 仅依赖 EmulatorJS 默认键位，不额外做键位提示面板
5. 测试用 ROM 仅本地使用 MAME 官方免费 ROM（Gridlee / Robby Roto），**不随项目分发**

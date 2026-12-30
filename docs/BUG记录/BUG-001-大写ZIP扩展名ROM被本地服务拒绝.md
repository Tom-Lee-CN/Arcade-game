# BUG-001：大写 `.ZIP` 扩展名的 ROM 被本地资源服务拒绝

- **编号**：BUG-001
- **发现日期**：2026-12-20
- **严重级别**：严重（列表可见但点击后无法加载 ROM）
- **影响范围**：`roms/` 目录下扩展名为 `.ZIP`（或其他大小写组合）的 ROM 文件；扫描列表与本地 HTTP 服务校验规则不一致
- **状态**：已修复

## 现象

`roms/` 中存在 `game.ZIP` 时，扫描列表会正常显示该游戏（`scan-roms.ts` 对扩展名不区分大小写），但点击启动后播放页请求 `http://127.0.0.1:<port>/roms/game.ZIP` 返回 404，EmulatorJS 无法下载 ROM；同时 `player.html` 的参数校验也会直接报“ROM 文件名参数无效”。

## 根本原因

- `src/services/scan-roms.ts` 第 36-44 行 `matchDisplayName()`：通过 `fileName.toLowerCase()` 匹配 `emulatorConfig.romExtensions`（`.zip`），因此 `.ZIP` 文件会被扫描进列表。
- `src/services/http-server.ts` 第 12 行（修复前）`ROM_NAME_PATTERN = /^[A-Za-z0-9._-]+\.zip$/`：正则未加 `i` 标志，仅放行小写 `.zip`，导致 `serveRom()`（第 202 行校验）对 `.ZIP` 请求返回 404。
- `public/player.html` 第 74 行（修复前）`/^[A-Za-z0-9._-]+\.zip$/.test(rom)`：同样区分大小写，提前拦截了 `.ZIP` 文件名。

## 修复方案

统一三处校验为“扩展名大小写不敏感”，与扫描规则保持一致。

`src/services/http-server.ts`：

```ts
// 修复前
const ROM_NAME_PATTERN = /^[A-Za-z0-9._-]+\.zip$/;

// 修复后
const ROM_NAME_PATTERN = /^[A-Za-z0-9._-]+\.zip$/i;
```

`public/player.html`：

```js
// 修复前
if (!/^[A-Za-z0-9._-]+\.zip$/.test(rom)) {

// 修复后
if (!/^[A-Za-z0-9._-]+\.zip$/i.test(rom)) {
```

## 验证方法

使用独立 Node 验证脚本（模拟 NW.js 注入的 `require` 与 `window`）调用 `startHttpServer()`：
1. 在 `roms/` 放置 `__verify_a.ZIP` 与 `__verify_b.zip`，`scanRoms()` 返回 2 项；
2. `GET /roms/__verify_a.ZIP` 返回 200、内容长度与 Range/HEAD 行为全部通过；
3. 路径穿越与非法文件名（`/roms/../package.json`、`/roms/..%5cpackage.json`、非 zip 扩展名等）仍全部返回 404；
4. `npm run type-check` 通过。

## 修复文件清单

- `src/services/http-server.ts`（第 13 行正则增加 `i` 标志）
- `public/player.html`（第 75 行校验正则增加 `i` 标志）

## 经验教训

同一约束（允许的 ROM 扩展名）分散在扫描、服务端校验、播放页校验三处时，必须使用同一份规则（大小写处理一致）并逐一核对；新增/修改校验规则时应同时检查所有消费点，避免“列表可见但无法运行”的不一致。

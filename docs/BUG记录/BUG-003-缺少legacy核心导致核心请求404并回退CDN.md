# BUG-003：缺少 legacy 核心文件，EmulatorJS 请求核心 404 并回退 CDN

- **编号**：BUG-003
- **发现日期**：2026-12-20
- **严重级别**：严重（自托管核心失效，离线下无法启动游戏；控制台出现 404 报错）
- **影响范围**：`mame2003_plus` 与 `fbneo` 核心在 WebGL2 不可用环境下的加载；`public/emulatorjs/data/cores/`
- **状态**：已修复

## 现象

运行 `npm run dev:nw` 点击游戏启动后，控制台出现：

```
GET http://127.0.0.1:18080/emulatorjs/data/cores/mame2003_plus-legacy-wasm.data 404 (Not Found)
File not found, attemping to fetch from emulatorjs cdn.
**THIS METHOD IS A FAILSAFE, AND NOT OFFICIALLY SUPPORTED. USE AT YOUR OWN RISK**
File was not found locally, but was found on the emulatorjs cdn.
```

本地自托管核心未被使用，改从 CDN 兜底下载。

## 根本原因

- `public/emulatorjs/data/emulator.min.js`（压缩行 1）`downloadGameCore` 逻辑：核心文件名按
  `getCore() + (多线程 ? "-thread" : "") + (WebGL2 可用 ? "" : "-legacy") + "-wasm.data"` 拼装。
- 当前 NW.js 运行环境下 `canvas.getContext("webgl2")` 不可用（`supportsWebgl2=false`），EmulatorJS 请求带 `-legacy` 后缀的核心文件。
- 自托管资源只下载了普通版 `mame2003_plus-wasm.data` 与 `fbneo-wasm.data`，缺少 `-legacy` 变体，本地服务返回 404，EmulatorJS 触发 CDN 兜底下载（在线才可用，且官方声明为不受支持的 failsafe）。

## 修复方案

补充下载两个核心的 legacy 变体到 `public/emulatorjs/data/cores/`（EmulatorJS 4.2.3 stable 原始文件，未修改）：

| 文件 | 大小（字节） |
|---|---|
| `cores/mame2003_plus-legacy-wasm.data` | 5388568 |
| `cores/fbneo-legacy-wasm.data` | 8272960 |

（原有普通版 `mame2003_plus-wasm.data`、`fbneo-wasm.data` 保留，WebGL2 可用时仍使用普通版。）

## 验证方法

1. 独立 Node 验证脚本经本地 HTTP 服务请求：
   - `HEAD /emulatorjs/data/cores/mame2003_plus-legacy-wasm.data` → 200，`Content-Length: 5388568`
   - `HEAD /emulatorjs/data/cores/fbneo-legacy-wasm.data` → 200，`Content-Length: 8272960`
2. 重新运行 `npm run dev:nw` 后点击游戏，控制台不再出现该 404 与 CDN 兜底提示。

## 修复文件清单

- 新增 `public/emulatorjs/data/cores/mame2003_plus-legacy-wasm.data`
- 新增 `public/emulatorjs/data/cores/fbneo-legacy-wasm.data`

## 经验教训

EmulatorJS 会根据运行时能力（WebGL2、SharedArrayBuffer）选择 `-legacy` / `-thread` 后缀的核心文件；自托管时需覆盖对应变体，并以实际运行环境的能力为准，不能只下载默认文件名。

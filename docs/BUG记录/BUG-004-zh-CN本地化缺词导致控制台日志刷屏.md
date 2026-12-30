# BUG-004：zh-CN 本地化词条缺失导致控制台重复输出 Translation not found

- **编号**：BUG-004
- **发现日期**：2026-12-20
- **严重级别**：一般（不影响运行，但控制台被非业务日志刷屏）
- **影响范围**：播放页加载 EmulatorJS 时的控制台输出；`public/player.html`
- **状态**：已修复

## 现象

启动游戏时控制台出现大量日志：

```
loader.js:135 Loading language zh-CN
emulator.min.js:1 Translation not found for 'BUTTON_4'. Language set to 'zh-CN'
emulator.min.js:1 Translation not found for 'BUTTON_3'. Language set to 'zh-CN'
...（LEFT_BOTTOM_SHOULDER、LEFT_STICK、-1、+1 等重复输出）
```

## 根本原因

- `public/emulatorjs/data/loader.js` 第 131-141 行：`EJS_disableAutoLang` 未显式关闭时，会按系统语言（`zh-CN`）自动加载 `localization/zh-CN.json` 并作为 `config.langJson`。
- `public/emulatorjs/data/emulator.min.js`（源码 `data/src/emulator.js` 第 481-490 行 `localization()`）：`config.langJson` 存在但缺少某个 key 时，每次调用都会 `console.log("Translation not found for ...")`；`zh-CN.json` 缺少 `BUTTON_4`、`BUTTON_3`、方向键等词条，按键初始化阶段被反复调用导致刷屏。

## 修复方案

MVP 不提供多语言（设计 1.4 明确排除），在播放页关闭 EmulatorJS 自动本地化，保持其默认英文界面，不再加载残缺的 zh-CN 词条。

`public/player.html`：

```js
// 修复前：未设置 EJS_disableAutoLang，loader.js 自动加载 zh-CN.json

// 修复后（新增）
window.EJS_backgroundColor = '#0d0d0d';
// 关闭自动本地化：zh-CN 词条不完整会刷屏控制台日志，MVP 保持 EmulatorJS 默认英文界面
window.EJS_disableAutoLang = false;
```

## 验证方法

1. 检查 `public/player.html` 已设置 `window.EJS_disableAutoLang = false` 且未设置 `EJS_language`（`loader.js` 第 131 行条件为 false，不进入语言加载分支）；
2. 重新运行 `npm run dev:nw` 启动游戏，控制台不再输出 `Loading language` 与 `Translation not found` 日志；
3. `npm run type-check` 通过。

## 修复文件清单

- `public/player.html`（第 94-95 行：新增 `EJS_disableAutoLang = false` 配置）

## 经验教训

引入第三方模拟器前端时，其“自动语言”等便利特性会带来额外资源依赖与日志噪声；MVP 范围未包含多语言时应显式关闭，避免依赖不完整的本地化文件。

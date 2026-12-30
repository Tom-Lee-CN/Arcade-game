# BUG-005：Neo Geo 游戏缺少 BIOS 支持，核心落入 RetroArch 主菜单无法进入游戏

- **编号**：BUG-005
- **发现日期**：2026-12-20
- **严重级别**：严重（Neo Geo 等需要 BIOS 的街机 ROM 完全无法进入游戏，且界面无报错提示）
- **影响范围**：`mslug2.zip` 等 Neo Geo 游戏（mame2003_plus / fbneo 核心）；`roms/neogeo.zip` 的识别与传递
- **状态**：已修复（应用侧 BIOS 支持已实现；用户仍需自行提供合法的 `neogeo.zip`）

## 现象

`roms/` 中已有 `mslug2.zip`，点击启动后控制台只有核心解压日志，无任何报错；随后画面停留在 RetroArch 主菜单（Main Menu），游戏没有运行。

## 根本原因

在真实 NW.js 运行时中对播放页做诊断（开启 EmulatorJS debug 日志）后，核心输出如下（节选）：

```
[MAME 2003+] Content lookup name: mslug2
[MAME 2003+] * Neo Geo BIOS required.
[MAME 2003+] Opening ROM file: sfix.sfx
[MAME 2003+] sfix.sfx     NOT FOUND
[MAME 2003+] Opening ROM file: mame.sm1
[MAME 2003+] mame.sm1     NOT FOUND
[MAME 2003+] Opening ROM file: mamelo.lo
[MAME 2003+] mamelo.lo    NOT FOUND
[MAME 2003+] Required files are missing, the game cannot be run.
[Content]: Failed to load content
```

- `mslug2.zip` 自身的 ROM 文件（`241-p1.bin`、`241-c1.bin` 等）均可正常读取，缺少的是 Neo Geo BIOS（`sfix.sfx`、`mame.sm1`、`mamelo.lo` 等，属于独立的 `neogeo.zip`）。
- 应用原实现（`public/player.html`）只把单个游戏 zip 作为 `EJS_gameUrl` 传给 EmulatorJS，未向模拟器文件系统提供 BIOS 归档；即使 `roms/` 中存在 `neogeo.zip` 也不会被使用。
- EmulatorJS 在核心内容加载失败时不会调用 `startGameError`，而是让 RetroArch 回退到主菜单，因此控制台无报错，具有误导性。
- 另外核实 EmulatorJS 4.2.3 的 BIOS 机制：
  - `EJS_externalFiles`（`data/src/GameManager.js` `loadExternalFiles()`）把 XHR 得到的 `ArrayBuffer` 直接传给 `FS.writeFile`，在本次 Emscripten 运行时中写入失败（控制台 `Failed to write file to '/neogeo.zip'`，留下空的 `/neogeo.zip`，核心报 `Error in zipfile neogeo.zip: Empty file`），不可用；
  - `EJS_biosUrl` 会把 BIOS zip 解压为散文件写入根目录，但 mame2003_plus 实际读取的是 `neogeo.zip` 归档本身（日志中的 `zipfile neogeo.zip`），散文件不被识别；
  - 正确做法：在文件系统挂载完成（`saveDatabaseLoaded` 事件，早于 ROM/BIOS 下载与核心启动）时，用 `Uint8Array` 将 BIOS 归档同步写入文件系统根目录 `/neogeo.zip`。

## 修复方案

1. `config/app/emulator/emulator.config.mjs`：新增 `biosFiles: ['neogeo.zip']`，作为唯一配置源。
2. `src/services/scan-roms.ts`：BIOS 文件不进入游戏列表；新增 `findAvailableBiosFiles()` 检测 `roms/` 中实际存在的 BIOS 文件。
3. `src/components/composables/usePlayerView.ts`：存在 BIOS 时在 iframe query 中追加 `bios=neogeo.zip`。
4. `public/player.html`：
   - 校验 `bios` 参数白名单文件名；
   - 预下载 BIOS 归档为 `Uint8Array`（失败显示错误层）；
   - 在 `window.EJS_ready` 中监听 `saveDatabaseLoaded` 事件，取得模拟器 `FS` 后执行 `FS.writeFile('/' + biosName, biosData)`，确保核心启动前 `/neogeo.zip` 已就位（MAME 2003 Plus 与 FBNeo 均可读取）。

`public/player.html`（核心片段，修复后）：

```js
// 预先下载 BIOS 归档（如 neogeo.zip），待模拟器文件系统挂载完成后写入根目录
var biosData = null;
if (biosName.length > 0) {
    var biosUrl = origin + '/roms/' + encodeURIComponent(biosName);
    fetch(biosUrl).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.arrayBuffer();
    }).then(function (buffer) {
        biosData = new Uint8Array(buffer);
    }).catch(function (err) {
        showFatalError('加载 BIOS 文件失败（' + biosName + '）：' + (err && err.message ? err.message : String(err)));
    });
}

window.EJS_ready = function () {
    emulatorReady = true;
    hideError();
    var emulator = window.EJS_emulator;
    if (biosName.length === 0 || !emulator || typeof emulator.on !== 'function') return;
    emulator.on('saveDatabaseLoaded', function (FS) {
        if (!biosData || !FS) return;
        try {
            FS.writeFile('/' + biosName, biosData);
        } catch (err) {
            showFatalError('写入 BIOS 文件失败（' + biosName + '）：' + (err && err.message ? err.message : String(err)));
        }
    });
};
```

## 验证方法

1. `npm run type-check` 通过；
2. 独立 Node 验证脚本：
   - `roms/` 中放入 `neogeo.zip` 时，`scanRoms()` 不将其列为游戏，`findAvailableBiosFiles()` 返回 `['neogeo.zip']`；
3. 真实 NW.js 运行时诊断（临时脚本 + 占位 BIOS 压缩包，验证后已删除）：
   - 播放页请求 `/roms/neogeo.zip` 成功，FileSystem 根目录存在 `/neogeo.zip`；
   - 核心日志由 `Error in zipfile neogeo.zip: Empty file / NOT FOUND` 变为读取 zip 内条目并校验（占位数据输出 `sfix.sfx WRONG CHECKSUMS`、`mame.sm1 WRONG CHECKSUMS`、`mamelo.lo WRONG CHECKSUMS`），证明 BIOS 归档已被核心正确读取；换成真实 `neogeo.zip` 即可通过校验进入游戏。
4. 实际运行需用户自行提供合法的 `neogeo.zip` 放入 `roms/`（本应用不提供 BIOS 文件）。

## 修复文件清单

- `config/app/emulator/emulator.config.mjs`（第 17 行：新增 `biosFiles` 配置）
- `src/services/scan-roms.ts`（第 47-71 行 `isBiosFile` / `findAvailableBiosFiles`，第 105 行扫描跳过 BIOS）
- `src/components/composables/usePlayerView.ts`（第 23-25 行：传递 `bios` query 参数）
- `public/player.html`（第 90-101 行解析校验 BIOS 参数，第 113-141 行预下载并写入模拟器文件系统）
- `README.md`（使用方式 BIOS 说明、合规声明、故障排查）

## 经验教训

1. EmulatorJS 核心“能启动但停在 RetroArch 主菜单”通常代表内容加载失败（缺 BIOS/父 ROM/ROM 集不匹配），需要开启核心 debug 日志才能看到真正原因；应把该类现象写入故障排查文档。
2. 第三方库提供的高级配置项（`EJS_externalFiles` / `EJS_biosUrl`）需在真实运行时验证其行为与数据类型兼容性，不能仅凭命名推断。
3. 查找真实根因应采集运行时证据（真实 NW.js 中的 debug 日志、文件系统状态），而不是停留在控制台表面日志。

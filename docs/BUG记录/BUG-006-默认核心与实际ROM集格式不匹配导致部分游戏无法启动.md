# BUG-006：默认核心与实际 ROM 集格式不匹配，部分游戏启动后回退 RetroArch 主菜单

- **编号**：BUG-006
- **发现日期**：2026-12-20
- **严重级别**：严重（16 个游戏中 10 个无法进入：6 个缺 Neo Geo BIOS、4 个驱动不识别）
- **影响范围**：`mame2003_plus` 默认核心下的 ROM 加载；`config/app/emulator/emulator.config.mjs` 默认核心选择
- **状态**：已修复

## 现象

用户放入 16 个街机 ROM 后，部分游戏可直接进入，部分启动后跳到 RetroArch 主菜单（内容加载失败，无报错弹窗）。

## 根本原因（经无头浏览器批量实测）

对全部 16 个 ROM 在 `mame2003_plus` 与 `fbneo` 两个核心下逐一实测（采集核心日志），结论：

- 用户的 ROM 集合为 **FBNeo 格式**（含 KOF Plus/MSlug Plus 等 bootleg 套装，BIOS 未随包合并）；
- `mame2003_plus`（MAME 0.78 romset 口径）下：6 个 CPS1/CPS2/PGM 游戏直接可玩；6 个 Neo Geo 游戏驱动匹配成功但缺 `neogeo.zip` BIOS（`sfix.sfx`/`mame.sm1`/`mamelo.lo` NOT FOUND）；4 个（`kf2k1pls`、`kov2p`、`mslug3b6`、`sengoku3`）驱动不识别或自有文件缺失；
- **`fbneo`（2025 build）下 16 个全部内容加载成功（`Failed to load content` 均未出现、无 NOT FOUND），且无需任何 BIOS**。

默认核心配置为 `mame2003_plus` 与实际 ROM 集格式不匹配，即为根因。

## 修复方案

`config/app/emulator/emulator.config.mjs`：`defaultCore` 由 `mame2003_plus` 改为 `fbneo`（fbneo 对 Neo Geo/CPS1/CPS2/IGS PGM 全系列实测开箱即用）；`mame2003_plus` 保留在 `allowedCores` 白名单中，个别游戏可经 `src/data/config/arcade-games.json` 按 ROM 名覆盖回 MAME 核心（需配套 0.78 romset 与 BIOS）。README 同步更新默认核心说明与 BIOS 需求说明。

```js
// 修复前
defaultCore: 'mame2003_plus',

// 修复后
defaultCore: 'fbneo',
```

## 验证方法

1. 批量实测脚本（无头 Chrome + 本地资源服务，只读 ROM）：fbneo 核心 16/16 内容加载成功（无 `Failed to load content`、无 NOT FOUND）；
2. `npm run type-check` 通过；回归断言 34 项全部通过；
3. `emulator.config.mjs` 加载后 `defaultCore` 为 `fbneo`，`allowedCores`/`biosFiles` 保持完整。

## 修复文件清单

- `config/app/emulator/emulator.config.mjs`（第 10-13 行：`defaultCore` 切换与注释说明）
- `README.md`（默认核心说明、使用方式 BIOS 说明）

## 经验教训

默认核心的选择应基于实际 ROM 集格式实证校验（同一批 ROM 在不同 libretro 核心下的兼容性差异很大），而非按通用性假设；交付前用自动化批量加载测试验证核心与 ROM 的匹配度，可一次性暴露 BIOS 缺失与驱动不识别两类问题。

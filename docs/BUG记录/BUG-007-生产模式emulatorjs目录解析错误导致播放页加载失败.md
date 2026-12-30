# BUG-007：生产模式下 emulatorjs 目录解析错误，播放页加载 loader.js 失败

- **编号**：BUG-007
- **发现日期**：2026-12-20
- **严重级别**：严重（打包产物中点击任意游戏均报“无法启动模拟器：加载 EmulatorJS 资源失败”，模拟器完全不可用；开发模式不受影响）
- **影响范围**：`build:win` 打包产物的本地资源服务 `/emulatorjs/*` 路由；`src/services/runtime.ts` 生产路径解析
- **状态**：已修复

## 现象

`npm run build:win` 打包后运行应用：游戏列表正常显示（ROM 扫描与本地服务均工作），点击任意游戏后播放页显示错误：“无法启动模拟器：加载 EmulatorJS 资源失败（请确认 emulatorjs/data/loader.js 存在）”。

## 根本原因

- NW.js 生产模式加载应用包（package.nw 内的 index.html）使用的是**内部 `chrome-extension://` 协议**，而非 `file://`（经 NW.js 运行时实测：`window.location.protocol === 'chrome-extension:'`）。
- `src/services/runtime.ts` 的 `resolveEmulatorJsDir()`（修复前）仅处理 `file://`（`window.location.protocol === 'file:'` 时用 `fileURLToPath` 取文档目录）；chrome-extension 协议下返回 null，回落到 `resolveAppDir()`（exe 所在目录 = nw-builder 输出根目录），而实际资源位于输出根目录下的 **`package.nw/emulatorjs/`**。
- 结果：本地 HTTP 服务的 `/emulatorjs/*` 路由指向不存在的目录 → loader.js 请求 404 → 播放页 `script.onerror` 触发错误提示。
- 游戏列表正常的原因：`resolveRomDir()` 按设计解析为 exe 同级目录（输出根目录），与用户放置的 roms/ 一致，因此扫描工作正常。

## 修复方案

第一轮（不充分）：`resolveDocumentDir()` 增加 `chrome-extension://` 分支读取 `nw.App.startPath`。用户重新打包（产物已含该逻辑）后仍报同样错误——`nw.App.startPath` 在打包运行时中的实际行为与预期不符（或 `nw` 全局不可用）。

第二轮（最终）：放弃对运行时协议/全局行为的假设，改为**候选目录链 + 实际存在性验证**——按可靠度排序逐个候选验证 `<候选>/emulatorjs/<loaderPath>` 是否真实存在，命中即采用：

1. `nw.App.startPath`（chrome-extension:// 下应用包根目录）
2. `file://` 文档目录（`fileURLToPath(location.href)`）
3. **exe 同级 `package.nw/`**（nw-builder 实测产物布局：`dist-nw/arcadewn.exe` + `dist-nw/package.nw/emulatorjs/data/loader.js`，确定性兜底）
4. exe 同级（最后回落，命中失败时 logger.error 记录全部已尝试候选）

```ts
// 修复后核心逻辑（src/services/runtime.ts）
const candidates = collectEmulatorJsBaseCandidates(path);
for (const base of candidates) {
    const dir = path.join(base, projectConfig.paths.emulatorjsDir);
    if (fs.existsSync(path.join(dir, emulatorConfig.loaderPath))) return dir;
}

## 验证方法

1. 独立验证脚本构造与真实产物一致的目录树（`fake-dist/arcadewn.exe` + `fake-dist/package.nw/emulatorjs/data/loader.js`），四个场景全部通过：
   - `chrome-extension://` + `nw.App.startPath` → package.nw/emulatorjs（PASS）
   - `chrome-extension://` 且 nw 全局不可用 → 回落 exe 同级 package.nw（PASS）
   - `file://` → package.nw/emulatorjs（PASS）
   - ROM 目录 = exe 同级（PASS）
2. 回归测试套件全部通过；`npm run type-check` 通过。
3. 实际验证由用户重新执行 `npm run build:win` 并运行产物确认。

## 修复文件清单

- `src/services/runtime.ts`（第 70-117 行：`collectEmulatorJsBaseCandidates` 候选链 + `resolveEmulatorJsDir` 存在性验证，含 `nw.App.startPath` / `file://` / `exe 同级 package.nw` / exe 同级四级候选）

## 经验教训

1. NW.js 生产模式的应用包经内部 `chrome-extension://` 协议加载，且 `nw.App.startPath` 等全局入口在打包运行时中的行为不能凭假设依赖；路径解析必须以"资源文件实际存在"为最终判据。
2. 修复此类问题应先用用户磁盘上的真实打包产物核实布局（本次实锤：`dist-nw/arcadewn.exe` + `dist-nw/package.nw/emulatorjs/data/loader.js`），再设计带存在性验证的确定性回落链，避免"改一轮猜一轮"。
3. 修复产线问题时注意验证脚本的执行顺序（本例 prod-check 曾误用过旧转换产物导致假失败）。

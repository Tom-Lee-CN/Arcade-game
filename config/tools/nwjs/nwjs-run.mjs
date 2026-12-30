#!/usr/bin/env node

// ============================================================
// NW.js 开发启动脚本 (npm run dev:nw)
// ============================================================
// 流程：
// 1. 启动 Vite 开发服务器（config/project/vite.dev.mjs，带热更新与 TS sourcemap）
// 2. 等待开发服务器就绪
// 3. 生成 build/temp/nw-dev/package.json 并复制 devtools.js（main 指向开发服务器地址）
// 4. 启动 NW.js（SDK 版，自动打开 DevTools）；NW.js 窗口关闭时结束 Vite 进程
// 配置来源：config/project/project.config.mjs（端口、路径）、config/app/nw/nw.config.mjs（窗口等）
// ============================================================

import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'fs'
import { spawn, execSync } from 'child_process'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import http from 'http'
import { projectConfig } from '../../project/project.config.mjs'
import { nwConfig } from '../../app/nw/nw.config.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
// 脚本位于 config/tools/nwjs/，向上三级回到项目根目录
const rootDir = resolve(__dirname, '../../..')
// 开发清单目录（build/temp/nw-dev，dev:nw 运行时生成，随 build/ 整体 gitignore）
const devAppDir = resolve(rootDir, projectConfig.paths.nwDevAppDir)
const DEV_URL = nwConfig.dev.url

/** 轮询等待开发服务器就绪 */
function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now()
  return new Promise((resolveReady, reject) => {
    const check = () => {
      http.get(url, (res) => {
        res.resume()
        resolveReady()
      }).on('error', () => {
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`等待开发服务器超时: ${url}`))
        } else {
          setTimeout(check, 200)
        }
      })
    }
    check()
  })
}

console.log('[nwjs-run] 步骤 1/3: 启动 Vite 开发服务器...')
const viteBin = resolve(rootDir, 'node_modules', 'vite', 'bin', 'vite.js')
const vite = spawn(process.execPath, [viteBin, '--config', projectConfig.paths.viteDevConfig], {
  cwd: rootDir,
  stdio: 'inherit'
})
let viteExited = false
vite.on('exit', (code) => {
  viteExited = true
  if (code) {
    console.error(`[nwjs-run] Vite 开发服务器异常退出（code=${code}）`)
    process.exit(code)
  }
})
process.on('exit', () => {
  if (!viteExited) vite.kill()
})

try {
  await waitForServer(DEV_URL)
} catch (err) {
  console.error('[nwjs-run]', err.message)
  vite.kill()
  process.exit(1)
}
console.log(`[nwjs-run] 开发服务器已就绪: ${DEV_URL}`)

console.log('[nwjs-run] 步骤 2/3: 生成 NW.js 开发配置到 build/temp/nw-dev/...')
const rootPkg = JSON.parse(readFileSync(resolve(rootDir, 'package.json'), 'utf-8'))

const nwPkg = {
  // 生成标记：本文件为 dev:nw 运行时产物，配置源在 config/app/nw/nw.config.mjs，请勿手改
  _generated: '由 config/tools/nwjs/nwjs-run.mjs 根据 config/app/nw/nw.config.mjs 与根 package.json 自动生成，请勿手改',
  name: rootPkg.name,
  description: rootPkg.description,
  version: rootPkg.version,
  // 开发模式：直接加载 Vite 开发服务器（热更新 + TS sourcemap 调试）
  main: DEV_URL,
  // 窗口配置统一来自 config/app/nw/nw.config.mjs；开发模式直接显示
  window: { ...nwConfig.window, show: true },
  'chromium-args': nwConfig.chromiumArgs,
  'bg-script': 'devtools.js',
  // 远程页面允许使用 NW.js/Node API（仅开发模式需要）
  'node-remote': `${DEV_URL}/*`
}
// nw-dev 目录下没有 icon.png，去掉以免启动时产生图标告警
delete nwPkg.window.icon

mkdirSync(devAppDir, { recursive: true })
writeFileSync(resolve(devAppDir, 'package.json'), JSON.stringify(nwPkg, null, 2))
console.log('[nwjs-run] build/temp/nw-dev/package.json 已生成')

// 复制后台脚本：启动后自动打开 DevTools（仅 SDK 版有效，normal 版调用不报错）
const devtoolsSrc = readFileSync(resolve(rootDir, projectConfig.paths.nwConfigDir, 'devtools.js'), 'utf-8')
writeFileSync(
  resolve(devAppDir, 'devtools.js'),
  `// [自动生成] 由 dev:nw 从 config/app/nw/devtools.js 复制，请勿手改\n${devtoolsSrc}`,
  'utf-8'
)
console.log('[nwjs-run] build/temp/nw-dev/devtools.js 已复制（自动打开 DevTools，需 SDK 版 NW.js）')

console.log('[nwjs-run] 步骤 3/3: 启动 NW.js...')

/**
 * 解析本地已下载的 NW.js 可执行文件（nw 包 postinstall 下载到 node_modules/nw）。
 */
function resolveNwExecutable() {
  const exeParts = process.platform === 'win32'
    ? ['nw.exe']
    : process.platform === 'darwin'
      ? ['nwjs.app', 'Contents', 'MacOS', 'nwjs']
      : ['nw']
  const platformKey = process.platform === 'win32'
    ? 'win-x64'
    : process.platform === 'darwin'
      ? 'osx-x64'
      : 'linux-x64'

  const base = resolve(rootDir, 'node_modules', 'nw')
  if (!existsSync(base)) return null
  const dirs = readdirSync(base, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name.startsWith('nwjs-'))
    .map((d) => d.name)
    .sort((a, b) => (b.includes(platformKey) ? 1 : 0) - (a.includes(platformKey) ? 1 : 0))
  for (const dir of dirs) {
    const exe = resolve(base, dir, ...exeParts)
    if (existsSync(exe)) return exe
  }
  return null
}

let nwExe = resolveNwExecutable()
if (!nwExe) {
  console.warn('[nwjs-run] 未找到 nw 包运行时，执行 nw 包 postinstall 下载（与 npm install 相同方式，需网络）...')
  execSync('node src/postinstall.js', { cwd: resolve(rootDir, 'node_modules', 'nw'), stdio: 'inherit' })
  nwExe = resolveNwExecutable()
}
if (!nwExe) {
  console.error('[nwjs-run] NW.js 运行时下载失败或未找到，请检查网络（加速器）后重试')
  vite.kill()
  process.exit(1)
}
console.log(`[nwjs-run] 使用 nw 包运行时: ${nwExe}`)
// 注入项目根路径：NW.js 会把工作目录切到开发清单目录（build/temp/nw-dev），
// 渲染进程需要据此定位项目根下的 roms/ 与 public/emulatorjs/
const nw = spawn(nwExe, [devAppDir], {
  cwd: rootDir,
  stdio: 'inherit',
  env: { ...process.env, ARCADEWN_PROJECT_ROOT: rootDir }
})
nw.on('exit', () => {
  // NW.js 窗口关闭后结束 Vite 开发服务器
  vite.kill()
  process.exit(0)
})

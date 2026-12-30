#!/usr/bin/env node

// ============================================================
// NW.js 打包脚本 (npm run build:win / build:win32 / build:mac / build:linux / build:all)
// ============================================================
// 流程（简洁版，无资源加密 / 无本地服务器 / 无额外耦合）：
// 1. Vite 生产构建 → build/dist-web/
// 2. 生成 build/dist-web/package.json（NW.js 运行配置）
// 3. 生成 icon.ico（Windows 平台窗口/可执行文件图标）
// 4. 调用 nw-builder 打包到 build/dist-nw/（运行时缓存存放于 temp/nw-cache/）
// 配置来源：config/project/project.config.mjs（路径）、config/app/nw/nw.config.mjs（窗口、平台）
// ============================================================

import { readFileSync, writeFileSync, existsSync, unlinkSync, mkdirSync } from 'fs'
import { execSync } from 'child_process'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { projectConfig } from '../../project/project.config.mjs'
import { nwConfig } from '../../app/nw/nw.config.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
// 脚本位于 config/tools/nwjs/，向上三级回到项目根目录
const rootDir = resolve(__dirname, '../../..')
const distDir = resolve(rootDir, projectConfig.paths.outWeb)
const outDir = resolve(rootDir, projectConfig.paths.outNw)
const tempDir = resolve(rootDir, projectConfig.paths.tempDir)
const nwCacheDir = resolve(rootDir, projectConfig.paths.nwCacheDir)

const rootPkg = JSON.parse(readFileSync(resolve(rootDir, 'package.json'), 'utf-8'))

// NW.js 运行时版本统一取自 package.json 的 devDependencies.nw（形如 0.112.0-sdk），去掉 -sdk 后缀
const NW_VERSION = (rootPkg.devDependencies?.nw || '').split('-')[0]
if (!NW_VERSION) {
  console.error('[nwjs-build] 无法从 package.json 的 devDependencies.nw 解析 NW.js 版本')
  process.exit(1)
}

const args = process.argv.slice(2)
const target = args[0] || 'win'

// 目标平台映射：取自 config/app/nw/nw.config.mjs 的 targets，额外支持 all
const platformMap = { ...nwConfig.targets, all: null }

const platformInfo = platformMap[target]
if (!platformInfo && target !== 'all') {
  console.error(`[nwjs-build] 未知目标: ${target}`)
  console.error(`[nwjs-build] 可用: ${Object.keys(platformMap).join(', ')}`)
  process.exit(1)
}

console.log('[nwjs-build] ========================================')
console.log(`[nwjs-build] NW.js 打包 — 目标: ${target === 'all' ? '全平台' : `${platformInfo.platform} ${platformInfo.arch}`}`)
console.log('[nwjs-build] ========================================\n')

/* ====== 步骤 1: Vite 生产构建 ====== */
console.log('[nwjs-build] 步骤 1/4: Vite 生产构建...')
execSync(`npx vite build --config ${projectConfig.paths.viteProdConfig}`, { cwd: rootDir, stdio: 'inherit' })

/* ====== 步骤 2: 生成 NW.js 配置 ====== */
console.log('\n[nwjs-build] 步骤 2/4: 生成 NW.js 配置...')

const nwPkg = {
  name: rootPkg.name,
  description: rootPkg.description,
  version: rootPkg.version,
  // 生产入口页：统一来自 config/app/nw/nw.config.mjs（原根 package.json 的 main 字段已移除）
  main: nwConfig.entry,
  // 窗口配置统一来自 config/app/nw/nw.config.mjs
  // 初始隐藏（show: false），页面加载完成（深黑背景就绪）后由 inject-start.js 显示，避免白屏闪烁
  window: { ...nwConfig.window },
  'chromium-args': nwConfig.chromiumArgs,
  // 防白屏：DOM 构建前注入深黑背景，页面加载完成后显示窗口
  'inject_js_start': nwConfig.injectStartScript
}

writeFileSync(resolve(distDir, 'package.json'), JSON.stringify(nwPkg, null, 2))
console.log('[nwjs-build] build/dist-web/package.json 已生成')

// 注入脚本：源文件原样复制到产物目录（深黑背景 + 加载完成后显示窗口）
const injectStart = readFileSync(resolve(__dirname, 'inject-start.js'), 'utf-8')
writeFileSync(resolve(distDir, nwConfig.injectStartScript), injectStart, 'utf-8')
console.log('[nwjs-build] build/dist-web/inject-start.js 已生成（防白屏注入）')

/* ====== 步骤 3: 生成 icon.ico ====== */
console.log('\n[nwjs-build] 步骤 3/4: 生成 icon.ico...')
const iconPngPath = resolve(distDir, nwConfig.window.icon)
if (existsSync(iconPngPath)) {
  try {
    const pngData = readFileSync(iconPngPath)
    const icoHeader = Buffer.alloc(6)
    icoHeader.writeUInt16LE(0, 0)
    icoHeader.writeUInt16LE(1, 2)
    icoHeader.writeUInt16LE(1, 4)

    const pngWidth = pngData.readUInt32BE(16)
    const pngHeight = pngData.readUInt32BE(20)
    const entry = Buffer.alloc(16)
    entry.writeUInt8(pngWidth >= 256 ? 0 : pngWidth, 0)
    entry.writeUInt8(pngHeight >= 256 ? 0 : pngHeight, 1)
    entry.writeUInt8(0, 2)
    entry.writeUInt8(0, 3)
    entry.writeUInt16LE(1, 4)
    entry.writeUInt16LE(32, 6)
    entry.writeUInt32LE(pngData.length, 8)
    entry.writeUInt32LE(22, 12)

    const ico = Buffer.concat([icoHeader, entry, pngData])
    writeFileSync(resolve(distDir, 'icon.ico'), ico)
    console.log(`[nwjs-build] 已生成 icon.ico`)
  } catch (err) {
    console.warn(`[nwjs-build] 生成 .ico 失败: ${err.message}`)
  }
} else {
  console.warn(`[nwjs-build] 未找到 build/dist-web/${nwConfig.window.icon}，跳过 icon.ico 生成`)
}

/* ====== 步骤 4: 调用 nw-builder 打包 ====== */
console.log('\n[nwjs-build] 步骤 4/4: 调用 nw-builder 打包...')

const buildPlatforms = target === 'all'
  ? Object.values(nwConfig.targets).map((t) => ({ ...t }))
  : [{ ...platformInfo }]

for (const p of buildPlatforms) {
  console.log(`\n  --- 打包 ${p.label} (${p.platform}/${p.arch}) ---\n`)

  // 按平台生成 app 配置（Windows 用 .ico，macOS 用 bundle 标识，Linux 用 .png）
  const appBase = {
    name: rootPkg.name,
    version: rootPkg.version
  }
  const iconIco = resolve(distDir, 'icon.ico')
  const iconPng = resolve(distDir, nwConfig.window.icon)
  let appConfig
  if (p.platform === 'win') {
    appConfig = {
      ...appBase,
      icon: iconIco,
      company: rootPkg.author || rootPkg.name,
      fileDescription: rootPkg.description || rootPkg.name,
      fileVersion: rootPkg.version,
      internalName: rootPkg.name,
      originalFilename: rootPkg.name + '.exe',
      productName: nwConfig.window.title || rootPkg.name,
      productVersion: rootPkg.version
    }
  } else if (p.platform === 'osx') {
    appConfig = {
      ...appBase,
      CFBundleName: nwConfig.window.title || rootPkg.name,
      CFBundleDisplayName: nwConfig.window.title || rootPkg.name,
      CFBundleShortVersionString: rootPkg.version,
      CFBundleVersion: rootPkg.version,
      NSHumanReadableCopyright: rootPkg.author || ''
    }
  } else {
    appConfig = {
      ...appBase,
      icon: iconPng,
      comment: rootPkg.description || rootPkg.name
    }
  }

  const buildConfig = {
    srcDir: distDir,
    outDir: outDir,
    // 运行时缓存统一存放在 temp/nw-cache（nw-builder 默认 ./cache）
    cacheDir: nwCacheDir,
    platform: p.platform,
    arch: p.arch,
    app: appConfig
  }

  const buildScript = `
    import nwbuild from 'nw-builder';
    import * as urlModule from 'node:url';
    /* 兼容补丁：部分 nw-builder 版本使用未导入的 url 模块，注入全局命名空间 */
    globalThis.url = urlModule;
    const config = ${JSON.stringify(buildConfig)};
    try {
      await nwbuild({
        srcDir: config.srcDir,
        mode: 'build',
        version: '${NW_VERSION}',
        flavor: 'normal',
        platform: config.platform,
        arch: config.arch,
        outDir: config.outDir,
        cacheDir: config.cacheDir,
        app: config.app,
        glob: false
      });
      console.log('[nwjs-build] ✓ ${p.label} 打包完成: ' + config.outDir);
    } catch (err) {
      console.error('[nwjs-build] ✗ ${p.label} 打包失败:', err.message);
      process.exit(1);
    }
  `

  // 临时构建脚本统一存放在 temp/
  mkdirSync(tempDir, { recursive: true })
  const tmpScript = resolve(rootDir, projectConfig.paths.nwBuildTmpScript)
  writeFileSync(tmpScript, buildScript, 'utf-8')

  try {
    execSync(`node "${tmpScript}"`, { cwd: rootDir, stdio: 'inherit' })
  } catch (err) {
    console.error(`[nwjs-build] ✗ ${p.label} 打包失败`)
    console.error('[nwjs-build] 提示：若错误为 EBUSY，请先关闭运行中的打包产物程序后重试')
  } finally {
    if (existsSync(tmpScript)) unlinkSync(tmpScript)
  }
}

console.log(`\n[nwjs-build] ========================================`)
console.log('[nwjs-build] 打包完成！')
console.log(`[nwjs-build] 输出目录: ${outDir}`)
console.log('[nwjs-build] ========================================')

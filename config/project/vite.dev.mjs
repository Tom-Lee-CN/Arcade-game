import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath } from 'node:url';
import { projectConfig } from './project.config.mjs';

// src 目录相对本配置文件（config/project/）定位
const srcDir = fileURLToPath(new URL('../../src', import.meta.url));

export default defineConfig({
    // 相对路径：支持 NW.js 以 file:// 协议本地加载
    base: './',
    plugins: [vue()],
    resolve: {
        alias: {
            '@': srcDir,
            '~': srcDir
        }
    },
    build: {
        // 开发构建保留 sourcemap 且不压缩，便于 DevTools 直接调试 TS 源码
        // 产物目录与生产一致（build/dist-web），保持路径约定统一
        outDir: projectConfig.paths.outWeb,
        sourcemap: true,
        minify: false,
        rollupOptions: {
            // Node 内置模块不参与打包：运行时通过 NW.js 注入的 require 访问
            external: ['node:http', 'node:fs', 'node:path', 'node:stream', 'node:url']
        }
    },
    server: {
        port: projectConfig.devPort,
        // 端口被占用时直接报错退出，避免 dev:nw 等待到错误的端口
        strictPort: true
    }
});

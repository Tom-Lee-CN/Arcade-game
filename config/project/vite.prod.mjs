import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath } from 'node:url';
import { projectConfig } from './project.config.mjs';

// src 目录相对本配置文件（config/project/）定位
const srcDir = fileURLToPath(new URL('../../src', import.meta.url));

export default defineConfig({
    // 相对路径：支持 NW.js 以 file:// 协议本地加载
    base: './',
    logLevel: 'warning',
    plugins: [vue()],
    resolve: {
        alias: {
            '@': srcDir,
            '~': srcDir
        }
    },
    build: {
        // 生产产物目录（build/dist-web，同时作为 NW.js 打包源）
        outDir: projectConfig.paths.outWeb,
        rollupOptions: {
            // Node 内置模块不参与打包：运行时通过 NW.js 注入的 require 访问
            external: ['node:http', 'node:fs', 'node:path', 'node:stream', 'node:url']
        },
        minify: 'terser',
        terserOptions: {
            compress: {
                passes: 2,
                // 生产构建禁止 console 输出（T1-02 / T2-23）
                drop_console: true,
                drop_debugger: true
            },
            mangle: true,
            format: {
                comments: false
            }
        }
    }
});

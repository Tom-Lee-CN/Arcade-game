// 应用入口：启动本地资源服务后挂载 Vue 界面
import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import { startHttpServer } from '@/services/http-server';
import { logger } from '@/services/logger';

const app = createApp(App);
app.use(createPinia());

// 先启动本地资源服务（写入 window.__arcadeHttpPort），再挂载界面，确保点击游戏时端口已就绪
async function bootstrap(): Promise<void> {
    try {
        await startHttpServer();
    } catch (err) {
        logger.error(`本地资源服务启动失败：${err instanceof Error ? err.message : String(err)}`);
        window.__arcadeHttpPort = 0;
    }
    app.mount('#app');
}

bootstrap().catch((err: unknown) => {
    logger.error(`应用启动失败：${err instanceof Error ? err.message : String(err)}`);
});

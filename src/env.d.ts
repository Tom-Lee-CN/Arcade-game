/// <reference types="vite/client" />

declare module '*.vue' {
    import type { DefineComponent } from 'vue';
    const component: DefineComponent<object, object, unknown>;
    export default component;
}

interface Window {
    /** 本地资源 HTTP 服务实际监听端口（服务启动后写入，供 SPA/播放页使用） */
    __arcadeHttpPort?: number;
}

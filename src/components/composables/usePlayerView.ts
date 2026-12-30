// PlayerView 逻辑：组装播放页地址、处理返回（先置 about:blank 再移除 iframe）与 Esc 快捷键
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { usePlayerStore } from '@/stores/player';
import { findAvailableBiosFiles } from '@/services/scan-roms';

export function usePlayerView() {
    const playerStore = usePlayerStore();
    const { rom } = storeToRefs(playerStore);
    const iframeRef = ref<HTMLIFrameElement | null>(null);

    // 播放页地址：rom/core 由 SPA 解析后传入，port 为本地资源服务实际端口
    const iframeSrc = computed<string>(() => {
        const current = rom.value;
        if (!current) return 'about:blank';
        const port = window.__arcadeHttpPort ?? 0;
        const query = new URLSearchParams({
            rom: current.file,
            core: current.core,
            port: String(port),
            name: current.name
        });
        // roms/ 中存在 BIOS 文件（如 neogeo.zip）时随播放页传入，由播放页写入模拟器文件系统
        const biosFiles = findAvailableBiosFiles();
        if (biosFiles.length > 0) query.set('bios', biosFiles.join(','));
        // 开发模式开启核心日志（verbose），便于在 DevTools 定位“停在 RetroArch 主菜单”类问题
        if (import.meta.env.DEV) query.set('debug', '1');
        return `./player.html?${query.toString()}`;
    });

    // 销毁 iframe：先跳 about:blank 卸载播放页文档，再移除节点，促使 WASM 内存释放（T1-01）
    function destroyIframe(): void {
        const iframe = iframeRef.value;
        if (!iframe) return;
        iframe.src = 'about:blank';
        iframe.remove();
        iframeRef.value = null;
    }

    function handleBack(): void {
        destroyIframe();
        playerStore.stop();
    }

    function handleKeydown(event: KeyboardEvent): void {
        if (event.key === 'Escape') {
            event.preventDefault();
            handleBack();
        }
    }

    onMounted(() => {
        window.addEventListener('keydown', handleKeydown);
    });

    // 组件销毁时移除全局监听并确保 iframe 已销毁（T1-01/T2-11/T2-15）
    onBeforeUnmount(() => {
        window.removeEventListener('keydown', handleKeydown);
        destroyIframe();
    });

    return { rom, iframeRef, iframeSrc, handleBack };
}

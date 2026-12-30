// 游戏列表状态（扫描结果）
import { defineStore } from 'pinia';
import { ref } from 'vue';
import { scanRoms, type RomEntry } from '@/services/scan-roms';
import { logger } from '@/services/logger';

export const useGamesStore = defineStore('games', () => {
    const list = ref<RomEntry[]>([]);
    const loading = ref(false);
    const error = ref<string | null>(null);

    // 重新扫描 roms/；扫描中重复触发直接忽略
    async function scan(): Promise<void> {
        if (loading.value) return;
        loading.value = true;
        error.value = null;
        try {
            list.value = await scanRoms();
        } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            error.value = message;
            logger.error(`ROM 扫描失败：${message}`);
        } finally {
            loading.value = false;
        }
    }

    return { list, loading, error, scan };
});

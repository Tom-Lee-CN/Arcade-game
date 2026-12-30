// GameList 逻辑：读取 games store、刷新扫描、点击启动播放（经 composable 间接消费 store）
import { ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useGamesStore } from '@/stores/games';
import { usePlayerStore } from '@/stores/player';
import type { RomEntry } from '@/services/scan-roms';

export function useGameList() {
    const gamesStore = useGamesStore();
    const playerStore = usePlayerStore();
    const { list, loading, error } = storeToRefs(gamesStore);
    // 当前高亮项（点击/悬停/聚焦时更新）
    const selectedId = ref<string | null>(null);

    async function refresh(): Promise<void> {
        if (loading.value) return;
        selectedId.value = null;
        await gamesStore.scan();
    }

    // 文件大小显示为 MB（保留两位小数）
    function formatSize(bytes: number): string {
        return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
    }

    function select(entry: RomEntry): void {
        selectedId.value = entry.id;
    }

    function launch(entry: RomEntry): void {
        selectedId.value = entry.id;
        playerStore.start(entry);
    }

    return { list, loading, error, selectedId, refresh, formatSize, select, launch };
}

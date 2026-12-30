<script setup lang="ts">
// 应用外壳（编排层）：两态切换 —— 列表态 / 播放态；启动时确保 roms/ 存在并触发首次扫描
// 游戏化交互：禁用浏览器右键菜单与拖拽（iframe 内由播放页自行处理）
import { onBeforeUnmount, onMounted } from 'vue';
import { storeToRefs } from 'pinia';
import GameList from '@/components/GameList.vue';
import PlayerView from '@/components/PlayerView.vue';
import { useGamesStore } from '@/stores/games';
import { usePlayerStore } from '@/stores/player';
import { ensureRomDir } from '@/services/scan-roms';

const gamesStore = useGamesStore();
const playerStore = usePlayerStore();
const { active } = storeToRefs(playerStore);

function handleContextmenu(event: MouseEvent): void {
    event.preventDefault();
}

function handleDragstart(event: DragEvent): void {
    event.preventDefault();
}

onMounted(() => {
    ensureRomDir();
    void gamesStore.scan();
    document.addEventListener('contextmenu', handleContextmenu);
    document.addEventListener('dragstart', handleDragstart);
});

// 组件销毁时移除全局监听（T2-11/T2-15）
onBeforeUnmount(() => {
    document.removeEventListener('contextmenu', handleContextmenu);
    document.removeEventListener('dragstart', handleDragstart);
});
</script>

<template>
    <div class="app-shell">
        <PlayerView v-if="active" />
        <GameList v-else />
    </div>
</template>

<style scoped>
.app-shell {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    background: #0d0d0d;
}
</style>

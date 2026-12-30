<script setup lang="ts">
// 列表态：顶部栏（标题/ROM 数量/刷新按钮）+ 竖向游戏列表（名称 + 文件大小）+ 空态引导
import { useGameList } from '@/components/composables/useGameList';

const { list, loading, error, selectedId, refresh, formatSize, select, launch } = useGameList();
</script>

<template>
    <section class="game-list-page">
        <header class="top-bar">
            <div class="title-group">
                <h1 class="app-title">ArcadeNW</h1>
                <span class="rom-count">共 {{ list.length }} 个游戏</span>
            </div>
            <button class="refresh-btn" type="button" :disabled="loading" @click="refresh">
                {{ loading ? '扫描中...' : '刷新' }}
            </button>
        </header>

        <p v-if="error" class="error-text" role="alert">{{ error }}</p>

        <div v-if="list.length === 0" class="empty-state">
            <template v-if="loading">
                <p class="empty-desc">正在扫描 roms/ 文件夹...</p>
            </template>
            <template v-else>
                <p class="empty-title">未找到游戏</p>
                <p class="empty-desc">
                    未找到 roms 文件夹或目录内没有游戏。请将街机 ROM（*.zip）放入应用目录下的 roms/
                    文件夹，然后点击“刷新”。
                </p>
            </template>
        </div>

        <ul v-else class="rom-list">
            <li v-for="game in list" :key="game.id">
                <button
                    type="button"
                    class="rom-item"
                    :class="{ 'is-selected': selectedId === game.id }"
                    @click="launch(game)"
                    @focus="select(game)"
                    @mouseenter="select(game)"
                >
                    <span class="rom-name">{{ game.name }}</span>
                    <span class="rom-size">{{ formatSize(game.size) }}</span>
                </button>
            </li>
        </ul>
    </section>
</template>

<style scoped>
.game-list-page {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    background: #0d0d0d;
}

.top-bar {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 64px;
    padding: 0 24px;
    background: #111111;
    border-bottom: 1px solid #1f1f1f;
}

.title-group {
    display: flex;
    align-items: baseline;
    gap: 12px;
}

.app-title {
    font-size: 20px;
    font-weight: 600;
    letter-spacing: 2px;
    color: #ffb300;
}

.rom-count {
    font-size: 13px;
    color: #8a8a8a;
}

.refresh-btn {
    padding: 8px 18px;
    border-radius: 6px;
    border: 1px solid #3a3a3a;
    background: #1a1a1a;
    color: #e8e8e8;
    font-size: 14px;
    transition: background-color 0.15s, border-color 0.15s, color 0.15s;
}

.refresh-btn:hover:not(:disabled) {
    background: #262626;
    border-color: #ffb300;
    color: #ffb300;
}

.refresh-btn:disabled {
    opacity: 0.5;
    cursor: default;
}

.error-text {
    flex: 0 0 auto;
    margin: 12px 24px 0;
    padding: 10px 14px;
    border-radius: 6px;
    border: 1px solid #5c2b2b;
    background: #241414;
    color: #ff8a80;
    font-size: 13px;
    /* 错误提示保留可选中，便于用户复制反馈 */
    user-select: text;
}

.empty-state {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    padding: 24px;
    text-align: center;
}

.empty-title {
    font-size: 18px;
    color: #cfcfcf;
}

.empty-desc {
    max-width: 520px;
    font-size: 14px;
    line-height: 1.8;
    color: #8a8a8a;
}

.rom-list {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    list-style: none;
    padding: 12px 24px 24px;
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.rom-item {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 18px;
    text-align: left;
    border-radius: 8px;
    border: 1px solid #1f1f1f;
    background: #141414;
    color: #e8e8e8;
    font-size: 15px;
    transition: background-color 0.15s, border-color 0.15s, color 0.15s;
}

.rom-item:hover {
    background: #1c1c1c;
    border-color: #333333;
}

.rom-item.is-selected {
    background: #1f1a0e;
    border-color: #ffb300;
    color: #ffd166;
}

.rom-name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.rom-size {
    flex: 0 0 auto;
    margin-left: 16px;
    font-size: 13px;
    color: #8a8a8a;
    font-variant-numeric: tabular-nums;
}

.rom-item.is-selected .rom-size {
    color: #c99a3c;
}

.rom-list::-webkit-scrollbar {
    width: 10px;
}

.rom-list::-webkit-scrollbar-thumb {
    background: #2c2c2c;
    border-radius: 5px;
}

.rom-list::-webkit-scrollbar-thumb:hover {
    background: #3a3a3a;
}
</style>

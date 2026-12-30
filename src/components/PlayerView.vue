<script setup lang="ts">
// 播放态：顶部返回栏（返回按钮 + 当前游戏名 + 核心名）+ iframe 播放区
import { usePlayerView } from '@/components/composables/usePlayerView';

const { rom, iframeRef, iframeSrc, handleBack } = usePlayerView();
</script>

<template>
    <section class="player-page">
        <header class="player-bar">
            <button class="back-btn" type="button" @click="handleBack">← 返回列表</button>
            <div class="player-info">
                <span class="player-name">{{ rom?.name ?? '' }}</span>
                <span class="player-core">核心：{{ rom?.core ?? '' }}</span>
            </div>
        </header>
        <div class="player-stage">
            <iframe
                ref="iframeRef"
                class="player-frame"
                :src="iframeSrc"
                title="EmulatorJS 播放页"
                allowfullscreen
            ></iframe>
        </div>
    </section>
</template>

<style scoped>
.player-page {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    background: #0d0d0d;
}

.player-bar {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    gap: 16px;
    height: 56px;
    padding: 0 16px;
    background: #111111;
    border-bottom: 1px solid #1f1f1f;
}

.back-btn {
    flex: 0 0 auto;
    padding: 8px 14px;
    border-radius: 6px;
    border: 1px solid #3a3a3a;
    background: #1a1a1a;
    color: #e8e8e8;
    font-size: 14px;
    transition: background-color 0.15s, border-color 0.15s, color 0.15s;
}

.back-btn:hover {
    background: #262626;
    border-color: #ffb300;
    color: #ffb300;
}

.player-info {
    display: flex;
    align-items: baseline;
    gap: 12px;
    min-width: 0;
}

.player-name {
    font-size: 15px;
    color: #f5f5f5;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.player-core {
    flex: 0 0 auto;
    font-size: 12px;
    color: #8a8a8a;
    white-space: nowrap;
}

.player-stage {
    flex: 1;
    min-height: 0;
    position: relative;
    background: #000000;
}

.player-frame {
    display: block;
    width: 100%;
    height: 100%;
    border: 0;
    background: #0d0d0d;
}
</style>

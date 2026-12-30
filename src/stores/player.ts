// 当前播放状态（rom/core/是否运行）
import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { RomEntry } from '@/services/scan-roms';

export const usePlayerStore = defineStore('player', () => {
    const active = ref(false);
    const rom = ref<RomEntry | null>(null);

    // 启动播放：同一时刻只运行一个 iframe 实例
    function start(entry: RomEntry): void {
        rom.value = entry;
        active.value = true;
    }

    // 停止播放：清空引用，由 PlayerView 负责销毁 iframe 释放 WASM 内存
    function stop(): void {
        active.value = false;
        rom.value = null;
    }

    return { active, rom, start, stop };
});

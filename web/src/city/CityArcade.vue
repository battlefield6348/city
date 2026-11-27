<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { ArcadeSession } from './arcade/cabinets';

// 住家遊戲室街機（S204）：遊戲畫在機台的 3D 螢幕上，這裡只負責操作說明、離開與讀取失敗重試；紙條則放大給人看
const props = defineProps<{ session: ArcadeSession | null }>();
const emit = defineEmits<{ (e: 'close'): void; (e: 'retry'): void }>();

const paperHost = ref<HTMLElement | null>(null);
const state = ref('');
const isNote = computed(() => props.session?.note != null);
const COMMON = ['共通', 'P 暫停　M 靜音　F 放大畫面　手把可用'];
const controls = computed(() => props.session?.id === 'duel'
  ? [['P1', 'WASD 移動　J K L 輕中重拳　U I O 輕中重腳　Space 投技'], ['P2', '方向鍵　, . / 拳　; \' [ 腳　Enter 投技'], COMMON]
  : [['P1', 'WASD 移動　J 攻擊　K 跳　L 防禦　L+J 技能（再加 W/S 是技能B）'], ['P2', '方向鍵　, 攻擊　. 跳　/ 防禦　/+, 技能'], COMMON]);

// 放大／全螢幕：把同一張遊戲畫布搬進覆蓋層（機台螢幕的貼圖照樣更新，不另外再畫一份）
const zoomed = ref(false);
const zoomHost = ref<HTMLElement | null>(null);
async function setZoom(on: boolean) {
  const canvas = props.session?.canvas;
  if (!canvas) return;
  zoomed.value = on;
  await nextTick();
  if (on && zoomHost.value) zoomHost.value.replaceChildren(canvas);
  else { canvas.remove(); if (document.fullscreenElement) void document.exitFullscreen(); }
}
function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void zoomHost.value?.parentElement?.requestFullscreen?.();
}

function sync() { state.value = props.session?.canvas.dataset.arcadeState ?? ''; }
let watched: HTMLCanvasElement | null = null;
watch(() => props.session, async session => {
  if (zoomed.value) { zoomed.value = false; if (document.fullscreenElement) void document.exitFullscreen(); }
  watched?.removeEventListener('arcade-state', sync);
  watched = session?.canvas ?? null;
  watched?.addEventListener('arcade-state', sync);
  sync();
  if (session) (document.activeElement as HTMLElement | null)?.blur();
  await nextTick();
  if (session?.paper && paperHost.value) paperHost.value.replaceChildren(session.paper);
}, { immediate: true });

function onKey(e: KeyboardEvent) {
  if (!props.session || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape' || (isNote.value && e.code === 'KeyE')) {
    e.preventDefault();
    e.stopImmediatePropagation(); // 離開的按鍵不可再傳給城市而重新打開機台
    emit('close');
  } else if (e.code === 'KeyF' && !isNote.value && !e.repeat) {
    e.preventDefault();
    void setZoom(!zoomed.value);
  }
}
onMounted(() => window.addEventListener('keydown', onKey, true));
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey, true);
  watched?.removeEventListener('arcade-state', sync);
  if (document.fullscreenElement) void document.exitFullscreen();
});
</script>

<template>
  <div v-if="session && isNote" class="arcade-note" role="dialog" aria-modal="true" :aria-label="session.id === 'duel' ? '擂台招式筆記' : '機台旁的紙條'" data-testid="arcade-note" @click.self="emit('close')">
    <div ref="paperHost" class="paper"></div>
    <button class="arcade-exit" type="button" @click="emit('close')"><kbd>E</kbd> 放回去 <span>／ Esc</span></button>
  </div>
  <div v-else-if="session" class="arcade-bar" role="group" aria-label="街機操作" :data-arcade-state="state" data-testid="arcade-bar">
    <div class="rows">
      <div v-for="[who, keys] in controls" :key="who" class="row"><b>{{ who }}</b><span>{{ keys }}</span></div>
    </div>
    <div v-if="state === 'loading'" class="status">機台開機中…</div>
    <button v-else-if="state === 'error'" class="retry" type="button" @click="emit('retry')">讀取失敗，重試</button>
    <button class="arcade-exit" type="button" data-testid="arcade-zoom" @click="setZoom(!zoomed)">{{ zoomed ? '縮回機台' : '放大畫面' }} <span>F</span></button>
    <button class="arcade-exit" type="button" @click="emit('close')">離開機台 <span>Esc</span></button>
  </div>
  <div v-if="session && !isNote && zoomed" class="arcade-zoom" data-testid="arcade-zoomed" @click.self="setZoom(false)">
    <div ref="zoomHost" class="zoom-host"></div>
    <div class="zoom-tools">
      <button class="arcade-exit" type="button" @click="toggleFullscreen">全螢幕</button>
      <button class="arcade-exit" type="button" @click="setZoom(false)">縮回機台 <span>F</span></button>
      <button class="arcade-exit" type="button" @click="emit('close')">離開機台 <span>Esc</span></button>
    </div>
  </div>
</template>

<style scoped>
.arcade-bar { position: absolute; left: 50%; width: max-content; bottom: 14px; transform: translateX(-50%); z-index: 26; display: flex; align-items: center; gap: 18px; max-width: calc(100% - 24px); padding: 10px 14px; background: #0b1020e6; border: 1px solid #ffffff2e; border-radius: 10px; color: #f1ecd8; font-size: 13px; box-shadow: 0 6px 24px #0008; }
.rows { display: grid; gap: 3px; }
.row { display: flex; gap: 10px; align-items: baseline; }
.row b { width: 34px; color: #ffcf72; }
.status { color: #8fe3d2; }
.retry { cursor: pointer; padding: 5px 10px; color: #0b1020; background: #ffcf72; border: 0; border-radius: 6px; font-weight: bold; }
.arcade-exit { cursor: pointer; padding: 6px 12px; color: #f1ecd8; background: #ffffff1c; border: 1px solid #ffffff3a; border-radius: 6px; white-space: nowrap; }
.arcade-exit span { opacity: 0.6; margin-left: 4px; }
.arcade-exit kbd { padding: 0 5px; border: 1px solid #ffffff66; border-radius: 4px; margin-right: 4px; }
.arcade-zoom { position: absolute; inset: 0; z-index: 27; display: grid; place-items: center; align-content: center; gap: 10px; background: #02040a; }
.arcade-zoom:fullscreen { width: 100vw; height: 100vh; }
.zoom-host { display: grid; place-items: center; width: 100%; height: calc(100% - 52px); }
.zoom-host :deep(canvas) { display: block; aspect-ratio: 4 / 3; width: min(98vw, calc((100vh - 60px) * 4 / 3)); height: auto; image-rendering: pixelated; outline: none; background: #000; }
.zoom-tools { display: flex; gap: 10px; height: 36px; }
.arcade-note { position: absolute; inset: 0; z-index: 26; display: grid; place-items: center; align-content: center; gap: 16px; background: #05080dcc; }
.paper { width: min(760px, 88vw); filter: drop-shadow(0 12px 30px #000a); }
.paper :deep(canvas) { display: block; width: 100%; height: auto; transform: rotate(-1.2deg); }
</style>

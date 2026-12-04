<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = defineProps<{ show: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();
const src = `${import.meta.env.BASE_URL}tv-media/${encodeURIComponent('快逃.jpg')}`;
const windows = ref<{ id: number; x: number; y: number }[]>([]);
let timer: ReturnType<typeof setInterval> | undefined;
let sequence = 0;

function stop() {
  clearInterval(timer);
  timer = undefined;
}
function addWindow() {
  const id = sequence++;
  const step = id % 16;
  const batch = Math.floor(id / 16);
  windows.value = [...windows.value.slice(-35), {
    id,
    x: (0.12 + step * 0.035 + batch * 0.19) % 0.92,
    y: (0.08 + step * 0.043 + batch * 0.13) % 0.9
  }];
}
watch(() => props.show, show => {
  stop();
  windows.value = [];
  sequence = 0;
  if (!show) return;
  addWindow();
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (let i = 0; i < 7; i++) addWindow();
    return;
  }
  timer = setInterval(() => { if (!document.hidden) addWindow(); }, 150);
}, { immediate: true });

function onKey(e: KeyboardEvent) {
  if (!props.show || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code !== 'KeyE' && e.code !== 'Escape') return;
  e.preventDefault();
  e.stopImmediatePropagation(); // 離開的 E 不可繼續傳給城市而再次打開電腦
  emit('close');
}
onMounted(() => window.addEventListener('keydown', onKey, true));
onBeforeUnmount(() => {
  stop();
  window.removeEventListener('keydown', onKey, true);
});
</script>

<template>
  <div v-if="show" class="pc-backdrop" role="dialog" aria-modal="true" aria-label="電腦：快逃，系統沒有回應" data-testid="home-computer">
    <div class="pc-desktop">
      <div class="desktop-icon" aria-hidden="true"><span>▣</span>我的電腦</div>
      <div class="desktop-icon recycle" aria-hidden="true"><span>▤</span>資源回收筒</div>
      <div class="desktop-label" aria-hidden="true">IINI OS</div>
      <div class="window-area" aria-hidden="true">
        <div v-for="w in windows" :key="w.id" class="error-window" :style="{ left: `calc((100% - var(--window-w)) * ${w.x})`, top: `calc((100% - var(--window-h)) * ${w.y})` }" data-testid="crash-window">
          <div class="window-title"><span>▧ 快逃.jpg — 圖片檢視器（沒有回應）</span><span class="window-controls">_ □ ×</span></div>
          <div class="window-menu">檔案(F)　編輯(E)　檢視(V)　說明(H)</div>
          <img :src="src" alt="" draggable="false" />
          <div class="window-status">系統資源不足。請稍候…</div>
        </div>
      </div>
      <div class="taskbar" aria-hidden="true"><span class="start">▦ 開始</span><span class="task">▧ 快逃.jpg（沒有回應）</span><span class="clock">下午 03:00</span></div>
    </div>
    <button class="pc-exit" type="button" @click="emit('close')"><kbd>E</kbd> 離開電腦 <span>／ Esc</span></button>
  </div>
</template>

<style scoped>
.pc-backdrop { position: absolute; inset: 0; z-index: 26; display: grid; place-items: center; padding: 3% 3% 74px; background: #05080de6; font-family: Tahoma, 'Microsoft JhengHei', sans-serif; }
.pc-desktop { position: relative; width: min(1120px, 100%); height: min(720px, 100%); min-height: 240px; background: #008080; border: 3px solid; border-color: #dfdfdf #505050 #505050 #dfdfdf; box-shadow: 0 14px 60px #0009; overflow: hidden; }
.desktop-icon { position: absolute; left: 20px; top: 20px; width: 90px; display: grid; justify-items: center; gap: 6px; color: white; font-size: 14px; text-shadow: 1px 1px #000; }
.desktop-icon span { font-size: 36px; color: #ddd; line-height: 1; }
.recycle { top: 112px; }
.desktop-label { position: absolute; bottom: 70px; right: 30px; font-size: clamp(24px, 5vw, 60px); color: #ffffff20; font-weight: bold; font-style: italic; }
.window-area { position: absolute; inset: 12px 12px 48px; --window-w: min(460px, 88%); --window-h: min(350px, 84%); pointer-events: none; }
.error-window { position: absolute; width: var(--window-w); height: var(--window-h); display: flex; flex-direction: column; padding: 3px; background: #c0c0c0; border: 2px solid; border-color: #fff #404040 #404040 #fff; box-shadow: 2px 2px #0007; }
.window-title { display: flex; justify-content: space-between; align-items: center; gap: 6px; height: 26px; flex-shrink: 0; padding: 0 5px; background: linear-gradient(90deg, #000080, #1084d0); color: white; font-size: 14px; font-weight: bold; }
.window-title > span:first-child { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.window-controls { flex-shrink: 0; background: #c0c0c0; color: black; padding: 0 3px; box-shadow: inset 1px 1px white, inset -1px -1px #404040; }
.window-menu, .window-status { flex-shrink: 0; padding: 5px 6px; font-size: 14px; color: #202020; white-space: nowrap; overflow: hidden; }
.window-status { border: 1px solid; border-color: #808080 #fff #fff #808080; }
.error-window img { display: block; min-height: 0; width: 100%; flex: 1; object-fit: contain; background: #fff; border: 2px solid; border-color: #808080 #fff #fff #808080; }
.taskbar { position: absolute; bottom: 0; width: 100%; height: 38px; display: flex; align-items: center; gap: 6px; padding: 3px 5px; background: #c0c0c0; border-top: 2px solid #fff; color: #101010; font-size: 14px; }
.start, .task { border: 2px solid; border-color: #fff #404040 #404040 #fff; padding: 3px 8px; white-space: nowrap; }
.start { font-weight: bold; }
.task { max-width: 55%; overflow: hidden; text-overflow: ellipsis; border-color: #808080 #fff #fff #808080; }
.clock { margin-left: auto; padding: 4px; white-space: nowrap; }
.pc-exit { position: absolute; bottom: 20px; justify-self: center; min-height: 42px; padding: 8px 20px; border: 1px solid #a8b0bd; border-radius: 6px; background: #171d28; color: white; font: inherit; font-size: 16px; cursor: pointer; box-shadow: 0 4px 15px #0007; }
.pc-exit kbd { margin-right: 6px; padding: 2px 6px; border: 1px solid #abb2c0; border-radius: 3px; font: inherit; font-weight: bold; }
.pc-exit span { color: #b7c0cf; font-size: 14px; }
.pc-exit:focus-visible { outline: 3px solid #ffd76d; outline-offset: 3px; }
@media (max-width: 500px) { .pc-backdrop { padding: 2% 2% 74px; } .clock { display: none; } .task { max-width: 70%; } }
</style>

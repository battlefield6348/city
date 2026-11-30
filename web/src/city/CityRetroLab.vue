<script setup lang="ts">
// Retro Visual Lab（S210，開發用；S213 起方案 B 定案、A 拿掉）：網址 ?retro=shear（或 tilt，可加 &art=none 看沒處理的反例）開 Retro 鏡頭，右下角調投影、俯角、方向、縮放、遮擋半徑，
// 即時看 FPS 與這格的繪製呼叫、三角形。可另帶 &pitch=&yaw=&zoom= 當初始值。離開城市頁就關掉。
// 效能比較用 ?bench=retro（見 docs/designs/2026-11-30-city-retro-25d-perf.md），這裡只是調畫面時順便看。
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import type { CityScene } from './CityScene';
import { DEFAULT_RETRO, HEIGHT_RANGE, PITCH_RANGE, type RetroProjection } from './retro/camera';
import { CUT_RADIUS } from './retro/cutaway';
import { DEFAULT_ART } from './retro/look';

const props = defineProps<{ scene: CityScene; query: Record<string, unknown> }>();

function num(key: string, fallback: number): number {
  const v = props.query[key];
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

const p = reactive({
  projection: (props.query.retro === 'tilt' || props.query.retro === 'shear' ? props.query.retro : DEFAULT_RETRO.projection) as RetroProjection,
  pitch: num('pitch', DEFAULT_RETRO.pitch),
  yaw: num('yaw', DEFAULT_RETRO.yaw),
  height: num('zoom', DEFAULT_RETRO.height),
  cut: CUT_RADIUS,
  art: props.query.art !== 'none',
  pixel: num('pixel', DEFAULT_ART.pixel),
  bands: num('bands', DEFAULT_ART.bands),
  levels: num('levels', DEFAULT_ART.levels)
});
const stats = ref({ fps: 0, calls: 0, triangles: 0 });
const open = ref(true);
const cull = ref(true);
let timer = 0;

/** 調完把焦點還給畫面，不然 WASD 被滑桿吃掉（面板擋了 keydown 往外傳） */
function blurControl(e: Event) {
  (e.target as HTMLElement | null)?.blur();
}

function apply() {
  props.scene.setRetro({ projection: p.projection, pitch: p.pitch, yaw: p.yaw, height: p.height });
  props.scene.retroCut = p.cut;
  props.scene.retroArt = { on: p.art, pixel: p.pixel, bands: p.bands, levels: p.levels };
}

onMounted(() => {
  apply();
  timer = window.setInterval(() => {
    const r = props.scene.benchRenderer().info.render;
    stats.value = { fps: props.scene.fps, calls: r.calls, triangles: r.triangles };
  }, 500);
});

// 不在這裡關 Retro：正式的畫面模式（右上「畫面」按鈕）由 CityView 管，離開城市頁場景會整個收掉
onBeforeUnmount(() => window.clearInterval(timer));
</script>

<template>
  <div class="lab" data-testid="city-retro-lab" @keydown.stop @pointerdown.stop @change="blurControl">
    <button type="button" class="lab-head" @click="open = !open">Retro Lab · {{ stats.fps }} FPS · {{ stats.calls }} 呼叫 · {{ Math.round(stats.triangles / 1000) }}k 三角形 {{ open ? '▾' : '▸' }}</button>
    <div v-if="open" class="lab-body">
      <label>
        投影
        <select v-model="p.projection" @change="apply">
          <option value="tilt">tilt 傾斜正交</option>
          <option value="shear">shear 正上方加剪切</option>
        </select>
      </label>
      <label>俯角 {{ p.pitch }}°<input v-model.number="p.pitch" type="range" :min="PITCH_RANGE[0]" :max="PITCH_RANGE[1]" step="1" @input="apply" /></label>
      <label>方向 {{ p.yaw }}°<input v-model.number="p.yaw" type="range" min="0" max="359" step="15" @input="apply" /></label>
      <label>畫面高 {{ p.height }}<input v-model.number="p.height" type="range" min="2" :max="HEIGHT_RANGE[1]" step="1" @input="apply" /></label>
      <label class="lab-check"><input v-model="p.art" type="checkbox" @change="apply" />Retro 畫面處理（關掉是只換鏡頭的反例）</label>
      <template v-if="p.art">
        <label>低解析度 {{ p.pixel }}×<input v-model.number="p.pixel" type="range" min="1" max="6" step="1" @input="apply" /></label>
        <label>光照分段 {{ p.bands || '關' }}<input v-model.number="p.bands" type="range" min="0" max="6" step="1" @input="apply" /></label>
        <label>色階 {{ p.levels || '關' }}<input v-model.number="p.levels" type="range" min="0" max="32" step="2" @input="apply" /></label>
      </template>
      <label class="lab-check"><input v-model="cull" type="checkbox" @change="scene.retroCull = cull" />畫面外的不畫（S217）</label>
      <label>遮擋半徑 {{ p.cut }}<input v-model.number="p.cut" type="range" min="0" max="4" step="0.2" @input="apply" /></label>
      <p>只在走路時用 Retro 鏡頭；WASD 照畫面方向走，游標不鎖。</p>
    </div>
  </div>
</template>

<style scoped>
.lab {
  position: absolute;
  right: 12px;
  bottom: 12px;
  z-index: 40;
  width: 280px;
  border-radius: 8px;
  background: rgba(16, 16, 20, 0.88);
  color: #f4f4f5;
  font: 12px/1.5 ui-monospace, monospace;
}
.lab-head {
  width: 100%;
  padding: 6px 10px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.lab-body {
  display: grid;
  gap: 6px;
  padding: 0 10px 10px;
}
.lab-body label {
  display: grid;
  gap: 2px;
}
.lab-check {
  display: flex !important;
  gap: 6px;
  align-items: center;
}
.lab-body p {
  margin: 0;
  color: #a1a1aa;
}
</style>

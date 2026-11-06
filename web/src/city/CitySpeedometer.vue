<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';

import type { CityScene } from './CityScene';

// 時速表（S54）：自己開車、騎車時右下角的圓形表，每格讀 scene.speedometer()。
// 指針與數字直接改 DOM（每格都變，放進響應式會每秒重繪幾十次），只有顯示與否走 Vue
const props = defineProps<{ scene: CityScene | null }>();
const emit = defineEmits<{ visible: [shown: boolean] }>();

const MAX = 300; // 表上最大刻度（公里）；2026-11-06 起車子沒有極速（120 以後越來越慢），超過就停在最右邊、數字照實際顯示
const SWEEP = 240; // 0 到 MAX 轉幾度，從左下到右下
const R = 54;
const angle = (kmh: number) => -SWEEP / 2 + (Math.min(kmh, MAX) / MAX) * SWEEP;
const at = (deg: number, r: number) => ({ x: 70 + Math.sin((deg * Math.PI) / 180) * r, y: 70 - Math.cos((deg * Math.PI) / 180) * r });
const TICKS = Array.from({ length: MAX / 20 + 1 }, (_, i) => i * 20).map((v) => ({ v, a: at(angle(v), R), b: at(angle(v), v % 40 ? R - 5 : R - 9), label: at(angle(v), R - 18) }));
const start = at(-SWEEP / 2, R);
const end = at(SWEEP / 2, R);
const ARC = `M ${start.x} ${start.y} A ${R} ${R} 0 1 1 ${end.x} ${end.y}`;

const shown = ref(false);
const needle = ref<SVGGElement | null>(null);
const value = ref<HTMLElement | null>(null);
let frame = 0;
let last = '';

function tick() {
  frame = requestAnimationFrame(tick);
  const s = props.scene?.speedometer() ?? null;
  if (!!s !== shown.value) {
    shown.value = !!s;
    emit('visible', shown.value);
  }
  if (!s) return;
  needle.value?.setAttribute('transform', `rotate(${angle(s.kmh)} 70 70)`);
  const text = s.reverse ? 'R' : String(s.kmh);
  if (text !== last && value.value) value.value.textContent = last = text;
}
onMounted(tick);
onBeforeUnmount(() => cancelAnimationFrame(frame));
</script>

<template>
  <div v-show="shown" class="speedo" role="img" aria-label="時速表" data-testid="city-speedo">
    <svg viewBox="0 0 140 140" aria-hidden="true">
      <circle cx="70" cy="70" r="66" class="speedo-face" />
      <path :d="ARC" class="speedo-arc" />
      <g v-for="t in TICKS" :key="t.v">
        <line :x1="t.a.x" :y1="t.a.y" :x2="t.b.x" :y2="t.b.y" class="speedo-tick" />
        <text v-if="t.v % 40 === 0" :x="t.label.x" :y="t.label.y + 3" class="speedo-label">{{ t.v }}</text>
      </g>
      <g ref="needle" transform="rotate(-120 70 70)">
        <line x1="70" y1="78" x2="70" y2="22" class="speedo-needle" />
      </g>
      <circle cx="70" cy="70" r="5" class="speedo-hub" />
    </svg>
    <div class="speedo-read">
      <span ref="value" class="speedo-value" data-testid="city-speedo-value">0</span>
      <span class="speedo-unit">km/h</span>
    </div>
  </div>
</template>

<style scoped>
/* HUD 固定深底白字（同擊殺通知），白天夜晚都一樣 */
.speedo {
  position: absolute;
  z-index: 2;
  right: 16px;
  bottom: 16px;
  width: 150px;
  height: 150px;
  pointer-events: none;
}
.speedo svg {
  width: 100%;
  height: 100%;
}
.speedo-face {
  fill: rgba(16, 18, 24, 0.72);
  stroke: rgba(255, 255, 255, 0.25);
  stroke-width: 2;
}
.speedo-arc {
  fill: none;
  stroke: rgba(255, 255, 255, 0.35);
  stroke-width: 2;
}
.speedo-tick {
  stroke: #fff;
  stroke-width: 1.5;
}
.speedo-label {
  fill: #fff;
  font-size: 9px;
  text-anchor: middle;
}
.speedo-needle {
  stroke: #ff5a3c;
  stroke-width: 3;
  stroke-linecap: round;
}
.speedo-hub {
  fill: #ff5a3c;
}
.speedo-read {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 22px;
  display: flex;
  flex-direction: column;
  align-items: center;
  color: #fff;
  line-height: 1;
}
.speedo-value {
  font-size: 22px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.speedo-unit {
  margin-top: 2px;
  font-size: 10px;
  opacity: 0.8;
}
</style>

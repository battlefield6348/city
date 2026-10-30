<script setup lang="ts">
// 走路、開車時按 M 打開的全螢幕地圖（S34）：整座城市塞滿畫面、上方固定是 −z；點建築跳出小卡
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NButton, NTag } from 'naive-ui';

import { STATUS_LABELS, STATUS_TAG } from '@/api/issues';
import CityLegend from './CityLegend.vue';
import type { CityScene } from './CityScene';
import { ROAD, type CityLayout } from './layout';
import { MAP_OUTSIDE, PEER, TASK, paintBase, peerDot, pulseRing, selfIcon, taskFrame, type MapBase } from './mapDraw';
import { buildingAt, fitView, fromMap, toMap } from './minimap';

const props = defineProps<{
  scene: CityScene | null;
  layout: CityLayout;
  dimmed: Set<string>;
  // 跟小地圖共用的底圖（CityView 算一次）
  base: MapBase;
  tasks: string[];
  selected: string | null;
}>();
const emit = defineEmits<{ open: [key: string]; travel: [key: string]; select: [key: string]; close: [] }>();

const MARGIN = 16;
const CARD_W = 240;
const CARD_H = 130;

const wrap = ref<HTMLDivElement | null>(null);
const canvas = ref<HTMLCanvasElement | null>(null);
const size = ref({ w: 0, h: 0 });
const view = computed(() => fitView({ width: props.layout.width + ROAD * 2, depth: props.layout.depth + ROAD * 2 }, size.value.w, size.value.h, MARGIN));

const byKey = computed(() => new Map(props.layout.buildings.map((x) => [x.key, x])));

// 點到的建築與小卡位置（容器內座標）；城市重建後建築可能移位，收起來
const picked = ref<{ key: string; x: number; y: number } | null>(null);
watch(
  () => props.layout,
  () => (picked.value = null)
);
const pickedBuilding = computed(() => (picked.value ? (byKey.value.get(picked.value.key) ?? null) : null));
const cardStyle = computed(() => {
  if (!picked.value) return {};
  const { x, y } = picked.value;
  const left = Math.max(Math.min(x + 12, size.value.w - CARD_W - 8), 8);
  const top = y + 12 + CARD_H > size.value.h ? y - 12 - CARD_H : y + 12;
  return { left: `${left}px`, top: `${Math.max(top, 8)}px`, width: `${CARD_W}px` };
});
function onClick(e: MouseEvent) {
  const rect = canvas.value!.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const p = fromMap({ x: x - size.value.w / 2, y: y - size.value.h / 2 }, view.value);
  // 篩選掉的建築跟 3D 一樣點不到
  const b = buildingAt(p, props.layout.buildings.filter((bd) => !props.dimmed.has(bd.key)));
  picked.value = b ? { key: b.key, x, y } : null;
}

let raf = 0;
function frame(now: number) {
  raf = requestAnimationFrame(frame);
  const el = canvas.value;
  const { w, h } = size.value;
  if (!el || !w || !h) return;
  const v = view.value;
  const dpr = window.devicePixelRatio || 1;
  if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
    el.width = Math.round(w * dpr);
    el.height = Math.round(h * dpr);
  }
  const ctx = el.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = MAP_OUTSIDE;
  ctx.fillRect(0, 0, w, h);
  paintBase(ctx, props.base, v, dpr, w / 2, h / 2);
  for (const key of props.tasks) {
    const b = byKey.value.get(key);
    if (b) taskFrame(ctx, b, key === props.selected, v.scale);
  }

  ctx.setTransform(dpr, 0, 0, dpr, (dpr * w) / 2, (dpr * h) / 2);
  const sel = props.selected ? byKey.value.get(props.selected) : undefined;
  if (sel && props.tasks.includes(sel.key)) {
    const m = toMap(sel, v);
    pulseRing(ctx, m.x, m.y, now);
  }
  for (const p of props.scene?.peerDots() ?? []) {
    const m = toMap(p, v);
    peerDot(ctx, m.x, m.y);
  }
  const me = props.scene?.mapView();
  if (me) {
    const m = toMap(me, v);
    // 上方是 −z：面對 (sin h, cos h) 在畫面上就是 (sin h, cos h)
    selfIcon(ctx, m.x, m.y, Math.atan2(Math.sin(me.heading), -Math.cos(me.heading)), me.driving);
  }
}

let observer: ResizeObserver | null = null;
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    const r = entry!.contentRect;
    size.value = { w: r.width, h: r.height };
    picked.value = null;
  });
  observer.observe(wrap.value!);
  raf = requestAnimationFrame(frame);
});
onBeforeUnmount(() => {
  cancelAnimationFrame(raf);
  observer?.disconnect();
});
</script>

<template>
  <div class="map" role="dialog" aria-modal="true" aria-label="地圖" data-testid="city-map">
    <div ref="wrap" class="map-canvas">
      <canvas ref="canvas" :style="{ width: `${size.w}px`, height: `${size.h}px` }" @click="onClick" />
      <div v-if="pickedBuilding" class="card" :style="cardStyle" data-testid="map-card">
        <div class="card-top">
          <span class="card-key">{{ pickedBuilding.key }}</span>
          <n-tag size="small" :type="STATUS_TAG[pickedBuilding.status]" :bordered="false">{{ STATUS_LABELS[pickedBuilding.status] }}</n-tag>
        </div>
        <div class="card-summary">{{ pickedBuilding.summary }}</div>
        <div class="card-actions">
          <n-button v-if="tasks.includes(pickedBuilding.key)" size="tiny" data-testid="map-select" @click="emit('select', pickedBuilding.key)">
            {{ pickedBuilding.key === selected ? '取消標記' : '標記' }}
          </n-button>
          <n-button size="tiny" @click="emit('open', pickedBuilding.key)">開單</n-button>
          <n-button size="tiny" type="primary" data-testid="map-travel" @click="emit('travel', pickedBuilding.key)">前往</n-button>
        </div>
      </div>
    </div>
    <aside class="map-side">
      <div class="map-head">
        <span class="map-title">地圖</span>
        <n-button text size="small" @click="emit('close')">關閉（M）</n-button>
      </div>
      <div class="map-note">點建築可以開單、前往</div>
      <div class="legend-title">記號</div>
      <div class="legend-row"><span class="mark mark--me" />你</div>
      <div class="legend-row"><span class="mark mark--task" />我的任務（標記的會閃）</div>
      <div class="legend-row"><span class="mark mark--peer" />在線的人</div>
      <city-legend />
    </aside>
  </div>
</template>

<style scoped>
/* 蓋住整個城市畫面（z-index 同手機，兩個不會同時開） */
.map {
  position: absolute;
  z-index: 4;
  inset: 0;
  display: flex;
  background: v-bind(MAP_OUTSIDE);
}
.map-canvas {
  position: relative;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}
.map-canvas canvas {
  display: block;
  cursor: pointer;
}
.map-side {
  width: 220px;
  flex: none;
  padding: 12px 14px;
  overflow-y: auto;
  background: var(--iini-card);
  font-size: 12px;
  line-height: 1.8;
}
.map-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.map-title {
  font-weight: 600;
  font-size: 14px;
}
.map-note {
  color: var(--iini-text-muted);
  margin-bottom: 4px;
}
.legend-title {
  font-weight: 700;
  color: var(--iini-text-strong);
  margin-top: 4px;
}
.legend-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.mark {
  width: 14px;
  height: 14px;
  flex: none;
}
/* 白色箭頭放在地圖底色上，淺色主題的白底面板才看得到 */
.mark--me {
  position: relative;
  background: v-bind(MAP_OUTSIDE);
  border-radius: 3px;
}
.mark--me::after {
  content: '';
  position: absolute;
  inset: 2px;
  background: #ffffff;
  clip-path: polygon(50% 0, 100% 100%, 50% 75%, 0 100%);
}
/* 深色描邊：淺色主題的白底面板上黃框才看得到 */
.mark--task {
  border: 2px solid v-bind(TASK);
  border-radius: 2px;
  outline: 1px solid v-bind(MAP_OUTSIDE);
}
.mark--peer {
  width: 8px;
  height: 8px;
  margin: 0 3px;
  border-radius: 50%;
  background: v-bind(PEER);
}
.card {
  position: absolute;
  background: var(--iini-card);
  border-radius: 8px;
  padding: 8px 10px;
  box-shadow: 0 4px 14px var(--iini-shadow);
  font-size: 13px;
}
.card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.card-key {
  font-family: monospace;
  font-size: 12px;
  color: var(--iini-text-key);
}
.card-summary {
  font-weight: 600;
  margin: 2px 0 6px;
}
.card-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}
</style>

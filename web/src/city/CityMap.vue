<script setup lang="ts">
// 走路、開車時按 M 打開的全螢幕地圖（S34）：整座城市塞滿畫面、上方固定是 −z；點建築跳出小卡
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NButton } from 'naive-ui';

import StatusTag from '@/issues/StatusTag.vue';
import CityLegend from './CityLegend.vue';
import type { CityScene } from './CityScene';
import { ROAD, type CityLayout } from './layout';
import { MAP_OUTSIDE, PEER, TASK, outerBase, paintBase, peerDot, placePin, pulseRing, selfIcon, taskFrame, type MapBase } from './mapDraw';
import { mapRenderSnapshot } from './mapRenderSnapshot';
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
// 地點標記超出畫面就夾到邊緣（留標籤的寬高：寬 48、上方標籤約 28）
function clampPin(m: { x: number; y: number }, w: number, h: number) {
  const maxW = w / 2 - 48;
  const maxH = h / 2 - 28;
  return { x: Math.max(-maxW, Math.min(maxW, m.x)), y: Math.max(-maxH, Math.min(maxH, m.y)) };
}

function onClick(e: MouseEvent) {
  const rect = canvas.value!.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const mx = x - size.value.w / 2;
  const my = y - size.value.h / 2;
  const spots = props.scene?.specialSpots();
  if (spots?.home) {
    const hm = clampPin(toMap(spots.home, view.value), size.value.w, size.value.h); // 同畫的位置：超出範圍夾到邊緣
    if (Math.hypot(mx - hm.x, my - (hm.y - 12)) < 36) {
      props.scene?.goToHome();
      emit('close');
      return;
    }
  }
  if (spots?.costco) {
    const cm = toMap(spots.costco, view.value);
    const maxW = size.value.w / 2 - 48;
    const maxH = size.value.h / 2 - 28;
    const cx = Math.max(-maxW, Math.min(maxW, cm.x));
    const cy = Math.max(-maxH, Math.min(maxH, cm.y));
    if (Math.hypot(mx - cx, my - (cy - 12)) < 36) {
      props.scene?.goToCostco();
      emit('close');
      return;
    }
  }
  const p = fromMap({ x: mx, y: my }, view.value);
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
  const { world, peers, spots, player: me } = mapRenderSnapshot(props.scene);
  if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
    el.width = Math.round(w * dpr);
    el.height = Math.round(h * dpr);
  }
  const ctx = el.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = MAP_OUTSIDE;
  ctx.fillRect(0, 0, w, h);
  paintBase(ctx, props.base, v, dpr, w / 2, h / 2, outerBase(world));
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
  for (const p of peers) {
    const m = toMap(p, v);
    peerDot(ctx, m.x, m.y);
  }
  // 地圖上的住家用一般住宅色；好市多維持賣場標記
  if (spots?.home) {
    // 住家在城市南邊外圍道路外側，常常超出地圖範圍（使用者回報標籤被切掉一半）：同好市多夾到邊緣
    const hm = clampPin(toMap(spots.home, v), w, h);
    placePin(ctx, hm.x, hm.y, '住家', '#d6c3a1', '#78716c', '#1c1917');
  }
  if (spots?.costco) {
    const cm = toMap(spots.costco, v);
    const maxW = w / 2 - 48;
    const maxH = h / 2 - 28;
    const cx = Math.max(-maxW, Math.min(maxW, cm.x));
    const cy = Math.max(-maxH, Math.min(maxH, cm.y));
    placePin(ctx, cx, cy, '🛒 好市多', '#14532d', '#4ade80', '#ecfdf5');
  }
  // OFFICE 側門（S162，使用者要隱密一點）：不寫字、不加圖示，只有一個小小的粉紅霓虹圈慢慢呼吸
  if (spots?.office) {
    const om = toMap(spots.office, v);
    const breath = 0.55 + 0.25 * Math.sin(performance.now() / 600);
    ctx.save();
    ctx.globalAlpha = breath;
    ctx.strokeStyle = '#ff5fd2';
    ctx.shadowColor = '#ff5fd2';
    ctx.shadowBlur = 6;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(om.x, om.y, 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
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
          <status-tag :status="pickedBuilding.status" />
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
      <div class="legend-title">特色地點（點擊直接前往）</div>
      <div class="map-quick-spots">
        <n-button size="small" type="primary" secondary block data-testid="map-go-home" @click="props.scene?.goToHome(); emit('close')">
          前往住家（城市邊陲）
        </n-button>
        <n-button size="small" type="primary" secondary block data-testid="map-go-costco" @click="props.scene?.goToCostco(); emit('close')">
          🛒 前往郊區好市多（Costco）
        </n-button>
      </div>
      <div class="legend-title">記號</div>
      <div class="legend-row"><span class="mark mark--me" />你</div>
      <div class="legend-row"><span class="mark mark--home" />住家（東南邊陲路邊）</div>
      <div class="legend-row"><span class="mark mark--costco" />🛒 好市多（外環道路旁）</div>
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
.mark--home {
  width: 10px;
  height: 10px;
  margin: 0 2px;
  border-radius: 3px;
  background: #d6c3a1;
  border: 2px solid #78716c;
}
.mark--costco {
  width: 10px;
  height: 10px;
  margin: 0 2px;
  border-radius: 3px;
  background: #14532d;
  border: 2px solid #4ade80;
}
.map-quick-spots {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 4px 0 8px;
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

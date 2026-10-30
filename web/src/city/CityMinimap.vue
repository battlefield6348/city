<script setup lang="ts">
// 城市左下角的小地圖（S33）：以人為中心、跟著轉；底圖與標記畫法跟全螢幕地圖共用（mapDraw.ts）
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import type { CityScene } from './CityScene';
import type { CityLayout } from './layout';
import { MAP_OUTSIDE, TASK, makeBase, paintBase, peerDot, pulseRing, selfIcon, taskFrame, type MapBase } from './mapDraw';
import { MAP_RADIUS_DRIVE, MAP_RADIUS_WALK, toEdge, toMap } from './minimap';

const props = defineProps<{
  scene: CityScene | null;
  layout: CityLayout;
  dimmed: Set<string>;
  // 我的任務（跟手機同一份）與標記的那張
  tasks: string[];
  selected: string | null;
}>();

const SIZE = 180;
const R = SIZE / 2;
const ARROW_INSET = 8; // 邊緣箭頭離圓周多遠
const ZOOM_RATE = 4; // 上下車時範圍多快變過去

const canvas = ref<HTMLCanvasElement | null>(null);
const visible = ref(false);

let base: MapBase | null = null;
watch(
  () => [props.layout, props.dimmed],
  () => (base = makeBase(props.layout, props.dimmed))
);

let raf = 0;
let radius = MAP_RADIUS_WALK;
let last = 0;
function frame(now: number) {
  raf = requestAnimationFrame(frame);
  const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
  last = now;
  const view = props.scene?.mapView() ?? null;
  visible.value = !!view;
  const el = canvas.value;
  if (!view || !el || !base) return;
  const want = view.driving ? MAP_RADIUS_DRIVE : MAP_RADIUS_WALK;
  radius += (want - radius) * Math.min(1, dt * ZOOM_RATE);
  const v = { x: view.x, z: view.z, heading: view.heading, scale: R / radius };

  const dpr = window.devicePixelRatio || 1;
  if (el.width !== SIZE * dpr) el.width = el.height = SIZE * dpr;
  const ctx = el.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.save();
  ctx.beginPath();
  ctx.arc(R, R, R - 1, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = MAP_OUTSIDE;
  ctx.fillRect(0, 0, SIZE, SIZE);
  paintBase(ctx, base, v, dpr, R, R);

  const byKey = new Map(props.layout.buildings.map((x) => [x.key, x]));
  const arrows: { x: number; y: number; angle: number; on: boolean }[] = [];
  // 標記的那張在地圖像素上的位置（範圍外是邊緣箭頭的位置），最後畫擴散的圈
  let pulse: { x: number; y: number } | null = null;
  for (const key of props.tasks) {
    const bd = byKey.get(key);
    if (!bd) continue;
    const on = key === props.selected;
    const m = toMap(bd, v);
    const edge = toEdge(m, R - ARROW_INSET);
    if (on) pulse = edge ?? m;
    if (edge) arrows.push({ ...edge, on });
    else taskFrame(ctx, bd, on, v.scale);
  }

  // 以下是地圖像素座標
  ctx.setTransform(dpr, 0, 0, dpr, dpr * R, dpr * R);
  for (const p of props.scene!.peerDots()) {
    const m = toMap(p, v);
    if (!toEdge(m, R - 3)) peerDot(ctx, m.x, m.y);
  }
  if (pulse) pulseRing(ctx, pulse.x, pulse.y, now);
  // 標記的畫在最上面
  arrows.sort((p, q) => Number(p.on) - Number(q.on));
  for (const ar of arrows) {
    const s = ar.on ? 1.6 : 1;
    ctx.save();
    ctx.translate(ar.x, ar.y);
    ctx.rotate(ar.angle);
    ctx.globalAlpha = ar.on ? 1 : 0.9;
    ctx.beginPath();
    ctx.moveTo(0, -6 * s);
    ctx.lineTo(5 * s, 3 * s);
    ctx.lineTo(-5 * s, 3 * s);
    ctx.closePath();
    ctx.fillStyle = TASK;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = MAP_OUTSIDE;
    ctx.stroke();
    ctx.restore();
  }
  // 自己在中間、朝上
  selfIcon(ctx, 0, 0, 0, view.driving);
  ctx.restore();

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.beginPath();
  ctx.arc(R, R, R - 1.5, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.stroke();
}

onMounted(() => {
  base = makeBase(props.layout, props.dimmed);
  raf = requestAnimationFrame(frame);
});
onBeforeUnmount(() => cancelAnimationFrame(raf));
</script>

<template>
  <canvas v-show="visible" ref="canvas" class="minimap" :style="{ width: `${SIZE}px`, height: `${SIZE}px` }" aria-label="小地圖" data-testid="city-minimap" />
</template>

<style scoped>
/* 左下角（走路時圖例收起來，原本的位置給小地圖） */
.minimap {
  position: absolute;
  z-index: 2;
  left: 12px;
  bottom: 12px;
  border-radius: 50%;
  box-shadow: 0 4px 14px var(--iini-shadow);
  pointer-events: none;
}
</style>

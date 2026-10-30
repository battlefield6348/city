<script setup lang="ts">
// 城市左下角的小地圖（S33）：以人為中心、跟著轉；街區、建築畫成一張底圖（重建、篩選變了才重畫），每格依位置朝向貼上再疊標記
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { CRANE, FLAG, LOT_COLOR, SCAFFOLD, TYPE_COLORS, type CityScene } from './CityScene';
import type { Building, CityLayout, Stage } from './layout';
import { MAP_RADIUS_DRIVE, MAP_RADIUS_WALK, mapMatrix, toEdge, toMap } from './minimap';

const props = defineProps<{
  scene: CityScene | null;
  layout: CityLayout;
  dimmed: Set<string>;
  // 我的任務（跟手機同一份）與手機選取的那張
  tasks: string[];
  selected: string | null;
}>();

const SIZE = 180;
const R = SIZE / 2;
const ARROW_INSET = 8; // 邊緣箭頭離圓周多遠
const GROUND_MARGIN = 12; // 地面比城市每邊多出的寬，同 CityScene 的地面
const BASE_SCALE = 5; // 底圖每單位幾像素（走路時約 2.25 px／單位，乘上高解析度螢幕還夠清楚）
const BASE_MAX = 4096;
const ZOOM_RATE = 4; // 上下車時範圍多快變過去

const OUTSIDE = '#1b1f24';
const ROAD = '#383e45';
const SIDEWALK = '#6b737c';
const PULSE_PERIOD = 900; // 選取的那張往外擴散的圈多久一次（毫秒）
const PULSE_FROM = 5;
const PULSE_TO = 16;
const TASK = '#ffd400';
const PEER = '#4aa3ff';
const STAGE_COLOR: Record<Exclude<Stage, 'done'>, string> = { lot: LOT_COLOR, scaffold: SCAFFOLD, construction: CRANE, review: FLAG };
const colorOf = (b: Building) => (b.stage === 'done' ? TYPE_COLORS[b.type as keyof typeof TYPE_COLORS] : STAGE_COLOR[b.stage]);

const canvas = ref<HTMLCanvasElement | null>(null);
const visible = ref(false);

// 底圖：世界座標 (ox, oz) 起，每單位 k 像素
let base: { img: HTMLCanvasElement; ox: number; oz: number; k: number } | null = null;
function drawBase() {
  const { layout, dimmed } = props;
  const w = layout.width + GROUND_MARGIN * 2;
  const d = layout.depth + GROUND_MARGIN * 2;
  const k = Math.min(BASE_SCALE, BASE_MAX / Math.max(w, d, 1));
  const img = document.createElement('canvas');
  img.width = Math.ceil(w * k);
  img.height = Math.ceil(d * k);
  const ctx = img.getContext('2d')!;
  const ox = -w / 2;
  const oz = -d / 2;
  ctx.setTransform(k, 0, 0, k, -ox * k, -oz * k);
  // 地面整片是道路，街區是人行道
  ctx.fillStyle = ROAD;
  ctx.fillRect(ox, oz, w, d);
  ctx.fillStyle = SIDEWALK;
  for (const dt of layout.districts) ctx.fillRect(dt.x, dt.z, dt.width, dt.depth);
  for (const b of layout.buildings) {
    ctx.globalAlpha = dimmed.has(b.key) ? 0.3 : 1;
    ctx.fillStyle = colorOf(b);
    ctx.fillRect(b.x - b.size / 2, b.z - b.size / 2, b.size, b.size);
  }
  base = { img, ox, oz, k };
}
watch(() => [props.layout, props.dimmed], drawBase);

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
  ctx.fillStyle = OUTSIDE;
  ctx.fillRect(0, 0, SIZE, SIZE);

  // 世界座標：先移到地圖中心，再套跟著轉的矩陣
  const [a, b, c, d, e, f] = mapMatrix(v);
  ctx.setTransform(dpr * a, dpr * b, dpr * c, dpr * d, dpr * (e + R), dpr * (f + R));
  ctx.drawImage(base.img, base.ox, base.oz, base.img.width / base.k, base.img.height / base.k);

  const byKey = new Map(props.layout.buildings.map((x) => [x.key, x]));
  const arrows: { x: number; y: number; angle: number; on: boolean }[] = [];
  // 選取的那張在地圖像素上的位置（範圍外是邊緣箭頭的位置），最後畫閃爍的圈
  let pulse: { x: number; y: number } | null = null;
  ctx.strokeStyle = TASK;
  for (const key of props.tasks) {
    const bd = byKey.get(key);
    if (!bd) continue;
    const on = key === props.selected;
    const m = toMap(bd, v);
    const edge = toEdge(m, R - ARROW_INSET);
    if (on) pulse = edge ?? m;
    if (edge) {
      arrows.push({ ...edge, on });
      continue;
    }
    const pad = on ? 0.6 : 0.3;
    ctx.lineWidth = (on ? 3 : 2) / v.scale;
    ctx.strokeRect(bd.x - bd.size / 2 - pad, bd.z - bd.size / 2 - pad, bd.size + pad * 2, bd.size + pad * 2);
  }

  // 以下是地圖像素座標
  ctx.setTransform(dpr, 0, 0, dpr, dpr * R, dpr * R);
  ctx.fillStyle = PEER;
  for (const p of props.scene!.peerDots()) {
    const m = toMap(p, v);
    if (toEdge(m, R - 3)) continue;
    ctx.beginPath();
    ctx.arc(m.x, m.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (pulse) {
    const t = (now % PULSE_PERIOD) / PULSE_PERIOD;
    ctx.globalAlpha = 1 - t;
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = TASK;
    ctx.beginPath();
    ctx.arc(pulse.x, pulse.y, PULSE_FROM + (PULSE_TO - PULSE_FROM) * t, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // 選取的畫在最上面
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
    ctx.strokeStyle = OUTSIDE;
    ctx.stroke();
    ctx.restore();
  }

  // 自己：走路是箭頭、開車是車（都朝上）
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = OUTSIDE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (view.driving) {
    ctx.roundRect(-4.5, -7, 9, 14, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = OUTSIDE;
    ctx.fillRect(-3, -4, 6, 2.5);
  } else {
    ctx.moveTo(0, -7);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.beginPath();
  ctx.arc(R, R, R - 1.5, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.stroke();
}

onMounted(() => {
  drawBase();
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

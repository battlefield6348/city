<script setup lang="ts">
// 實驗室課程的斜角畫布（S193）：照場景畫方塊、連線、標籤、地面區塊，動畫參考 byte-sized-algorithms（使用者 2026-11-26 要求豐富一點）：
// - 鏡頭：每一步照這一步的範圍縮放（`camera`），換步驟時平滑拉近拉遠；底下是跟著鏡頭縮放的等角格線、邊緣淡掉
// - 方塊：新的從上方（或 `Block.from` 那顆方塊）沿弧線飛下來、飛在空中地上有影子；換位置的跳一下再落定；不見的淡出往下沉；新的一顆一顆來
// - 連線：兩頭的方塊落定後一筆畫出來，之後跟著方塊走；標籤在方塊落定後彈出來
// - 閒置：小封包上下浮、主色方塊底下一圈光擴散、連線上的光點（`flow`）
// 動畫用 requestAnimationFrame 自己算（位置要沿弧線走、連線端點要跟著方塊，CSS 過場做不到）；系統設定減少動態效果時直接跳到結果。
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, useId, watch } from 'vue';
import { UNIT, half, project, sceneBounds, type Block, type Scene } from './iso';

const props = defineProps<{ scene: Scene }>();
const pid = `hatch-${useId()}`;
const gid = `fade-${useId()}`;

// ---------------------------------------------------------------- 方塊的動畫

interface Pose { x: number; y: number; z: number; op: number }
interface Track { block: Block; from: Pose; to: Pose; at: number; dur: number; arc: number; gone: boolean }
const MOVE_MS = 750, ENTER_MS = 700, LEAVE_MS = 350, STAGGER_MS = 70, CAMERA_MS = 850;
const tracks = new Map<string, Track>();
const drawn = new Set<string>(); // 畫過的連線：之後方塊移動時線跟著走，不再重畫一次
const now = ref(performance.now());
const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** 這一刻畫在哪：照起點終點內插，中間往上拱 arc 格。 */
function poseAt(tr: Track, t: number): Pose {
  if (reduce) return tr.to;
  const k = Math.min(1, Math.max(0, (t - tr.at) / tr.dur));
  const e = ease(k);
  const lerp = (a: number, b: number) => a + (b - a) * e;
  return { x: lerp(tr.from.x, tr.to.x), y: lerp(tr.from.y, tr.to.y), z: lerp(tr.from.z, tr.to.z) + Math.sin(Math.PI * k) * tr.arc, op: lerp(tr.from.op, tr.to.op) };
}

/** 換到新的一步：每顆方塊從現在畫的位置出發，往新的位置走。 */
function retarget(scene: Scene) {
  const t = performance.now();
  const ids = new Set(scene.blocks.map((b) => b.id));
  let order = 0;
  for (const b of scene.blocks) {
    const to: Pose = { x: b.x, y: b.y, z: b.z ?? 0, op: 1 };
    const old = tracks.get(b.id);
    if (old && !old.gone) {
      const cur = poseAt(old, t);
      const dist = Math.hypot(to.x - cur.x, to.y - cur.y);
      const moved = dist > 0.01 || Math.abs(to.z - cur.z) > 0.01;
      tracks.set(b.id, { block: b, from: cur, to, at: t, dur: moved ? MOVE_MS : 1, arc: dist > 0.01 ? Math.min(1.4, 0.35 + dist * 0.18) : 0, gone: false });
      continue;
    }
    // 新的：從 from 那顆的位置長出來，沒有就從上方落下
    const src = b.from ? tracks.get(b.from) : undefined;
    const start = src ? { ...poseAt(src, t), op: 0 } : { ...to, z: to.z + 2.6, op: 0 };
    tracks.set(b.id, { block: b, from: start, to, at: t + order++ * STAGGER_MS, dur: ENTER_MS, arc: src ? 0.9 : 0, gone: false });
  }
  for (const [id, tr] of tracks) {
    if (ids.has(id) || tr.gone) continue;
    const cur = poseAt(tr, t);
    tracks.set(id, { ...tr, from: cur, to: { ...cur, z: cur.z - 0.4, op: 0 }, at: t, dur: LEAVE_MS, arc: 0, gone: true });
  }
  const linkIds = new Set((scene.links ?? []).map((l) => l.id));
  for (const id of drawn) if (!linkIds.has(id)) drawn.delete(id);
  aimCamera(scene, t);
}

// ---------------------------------------------------------------- 鏡頭（viewBox）

type Box = { x: number; y: number; w: number; h: number };
const MIN_W = 620, MIN_H = 420; // 只有一兩顆方塊時不要放太大
const cam = reactive({ from: null as Box | null, to: { x: -310, y: -210, w: MIN_W, h: MIN_H } as Box, at: 0 });
const camera = computed<Box>(() => {
  const { from, to, at } = cam;
  if (!from || reduce) return to;
  const e = ease(Math.min(1, (now.value - at) / CAMERA_MS));
  return { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, w: from.w + (to.w - from.w) * e, h: from.h + (to.h - from.h) * e };
});
function aimCamera(scene: Scene, t: number) {
  const b = sceneBounds([scene], 56);
  const w = Math.max(MIN_W, b.w), h = Math.max(MIN_H, b.h);
  const first = cam.at === 0;
  cam.from = first ? null : { ...camera.value };
  cam.to = { x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - h / 2, w, h };
  cam.at = t;
}

// ---------------------------------------------------------------- 每格

interface Shown { id: string; block: Block; pose: Pose; settled: boolean; gone: boolean }
let raf = 0;
const frame = shallowRef<Shown[]>([]);
function tick() {
  const t = (now.value = performance.now());
  const out: Shown[] = [];
  for (const [id, tr] of tracks) {
    if (tr.gone && t - tr.at >= tr.dur) { tracks.delete(id); continue; }
    out.push({ id, block: tr.block, pose: poseAt(tr, t), settled: reduce || t - tr.at >= tr.dur, gone: tr.gone });
  }
  // 畫的順序：離鏡頭遠的（x + y 小、低的）先畫
  out.sort((a, b) => a.pose.x + a.pose.y - (b.pose.x + b.pose.y) || a.pose.z - b.pose.z);
  frame.value = out;
  const settled = new Set(out.filter((f) => f.settled && !f.gone).map((f) => f.id));
  for (const l of props.scene.links ?? []) if (settled.has(l.from) && settled.has(l.to)) drawn.add(l.id);
  raf = requestAnimationFrame(tick);
}
onMounted(() => { retarget(props.scene); tick(); });
onBeforeUnmount(() => cancelAnimationFrame(raf));
watch(() => props.scene, (s) => retarget(s));

// ---------------------------------------------------------------- 畫

const byId = computed(() => new Map(frame.value.map((f) => [f.id, f])));
const pts = (list: [number, number, number][]) => list.map(([x, y, z]) => { const p = project(x, y, z); return `${p.px.toFixed(1)},${p.py.toFixed(1)}`; }).join(' ');
function faces(b: Block) {
  const h = half(b), t = h * 2;
  return {
    top: pts([[-h, -h, t], [h, -h, t], [h, h, t], [-h, h, t]]),
    left: pts([[-h, h, 0], [h, h, 0], [h, h, t], [-h, h, t]]), // y+ 面，畫面左下
    right: pts([[h, -h, 0], [h, h, 0], [h, h, t], [h, -h, t]]), // x+ 面，畫面右下
    labelAt: project(0, h, h), // 左側面中心
    nameAt: project(-h * 0.2, h + 0.3, 0), // 左下方的空地（一排方塊是往右下排，名字往左寫不會壓到隔壁）
  };
}
const smallLabel = (s: string) => [...s].length > 2 || (/[\u3000-\u9fff]/.test(s) && [...s].length > 1); // 中文兩個字以上縮小（D′ 的「′」不算）
const bob = (f: Shown) => (!reduce && f.settled && f.block.small && (f.block.z ?? 0) > 0 ? Math.sin(now.value / 420 + f.block.x * 1.7) * 0.07 : 0); // 浮在空中的小封包上下浮
const place = (p: Pose, dz = 0) => { const q = project(p.x, p.y, p.z + dz); return `translate(${q.px.toFixed(1)}px, ${q.py.toFixed(1)}px)`; };
const shadows = computed(() => frame.value.filter((f) => f.pose.z > 0.05).map((f) => {
  const g = project(f.pose.x, f.pose.y, 0), lift = f.pose.z;
  return { id: f.id, cx: g.px, cy: g.py, rx: UNIT * half(f.block) * 1.3 * (1 - Math.min(0.5, lift / 8)), op: f.pose.op * Math.max(0.08, 0.3 - lift * 0.05) };
}));
const rings = computed(() => frame.value.filter((f) => f.settled && !f.gone && f.block.tone === 'accent' && !f.block.small).map((f) => ({ id: f.id, ...project(f.pose.x, f.pose.y, 0), r: UNIT * half(f.block) * 1.6 })));
const links = computed(() => (props.scene.links ?? []).flatMap((l) => {
  const a = byId.value.get(l.from), b = byId.value.get(l.to);
  if (!a || !b) return [];
  const p = project(a.pose.x, a.pose.y, a.pose.z + half(a.block)), q = project(b.pose.x, b.pose.y, b.pose.z + half(b.block));
  const k = (now.value / 1400 + l.id.length * 0.13) % 1; // 光點跑到哪
  return [{ ...l, d: `M${p.px.toFixed(1)},${p.py.toFixed(1)} L${q.px.toFixed(1)},${q.py.toFixed(1)}`, ready: drawn.has(l.id), dot: { x: p.px + (q.px - p.px) * k, y: p.py + (q.py - p.py) * k } }];
}));
const tags = computed(() => (props.scene.tags ?? []).flatMap((t) => {
  const f = byId.value.get(t.at);
  if (!f || !f.settled || f.gone) return [];
  const top = project(f.pose.x, f.pose.y, f.pose.z + half(f.block) * 2);
  const stem = (t.up ?? 1.25) * UNIT * 0.6;
  return [{ ...t, key: `${t.id}:${t.text}`, x: top.px, y: top.py - stem, stem }];
}));
const zones = computed(() => (props.scene.zones ?? []).map((z) => ({
  ...z,
  poly: pts([[z.x, z.y, 0], [z.x + z.w, z.y, 0], [z.x + z.w, z.y + z.d, 0], [z.x, z.y + z.d, 0]]),
  labelAt: project(z.x + z.w, z.y + z.d, 0), // 右下那條邊的尾端，不會被方塊擋住
})));
// 等角格線：鏡頭範圍內每一格一條（格線在格子之間），跟著鏡頭縮放，外圈淡掉
const grid = computed(() => {
  const c = camera.value, lines: string[] = [];
  const inv = (px: number, py: number) => { const a = px / (Math.cos(Math.PI / 6) * UNIT), b = py / (0.5 * UNIT); return { x: (a + b) / 2, y: (b - a) / 2 }; };
  const corners = [inv(c.x, c.y), inv(c.x + c.w, c.y), inv(c.x, c.y + c.h), inv(c.x + c.w, c.y + c.h)];
  const xs = corners.map((p) => p.x), ys = corners.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.floor(Math.min(...xs)) - 1, Math.ceil(Math.max(...xs)) + 1, Math.floor(Math.min(...ys)) - 1, Math.ceil(Math.max(...ys)) + 1];
  const seg = (a: [number, number], b: [number, number]) => { const p = project(a[0], a[1]), q = project(b[0], b[1]); lines.push(`M${p.px.toFixed(0)},${p.py.toFixed(0)}L${q.px.toFixed(0)},${q.py.toFixed(0)}`); };
  for (let x = x0; x <= x1; x++) seg([x - 0.5, y0], [x - 0.5, y1]);
  for (let y = y0; y <= y1; y++) seg([x0, y - 0.5], [x1, y - 0.5]);
  return { d: lines.join(''), cx: c.x + c.w / 2, cy: c.y + c.h / 2, r: Math.max(c.w, c.h) * 0.62 };
});
// 標籤框寬度照字數估（中文一個字約 15px、英數 8px）
const textW = (s: string) => [...s].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 15 : 8.2), 0) + 22;
const viewBox = computed(() => { const c = camera.value; return `${c.x.toFixed(1)} ${c.y.toFixed(1)} ${c.w.toFixed(1)} ${c.h.toFixed(1)}`; });
</script>

<template>
  <svg class="iso" :viewBox="viewBox" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <defs>
      <pattern :id="pid" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="6" height="6" class="hatch-bg" />
        <line x1="0" y1="0" x2="0" y2="6" class="hatch-line" />
      </pattern>
      <radialGradient :id="gid" :cx="grid.cx" :cy="grid.cy" :r="grid.r" gradientUnits="userSpaceOnUse">
        <stop offset="0.35" stop-color="#fff" stop-opacity="1" />
        <stop offset="1" stop-color="#fff" stop-opacity="0" />
      </radialGradient>
      <mask :id="`${gid}-m`" maskUnits="userSpaceOnUse" :x="grid.cx - grid.r" :y="grid.cy - grid.r" :width="grid.r * 2" :height="grid.r * 2">
        <rect :x="grid.cx - grid.r" :y="grid.cy - grid.r" :width="grid.r * 2" :height="grid.r * 2" :fill="`url(#${gid})`" />
      </mask>
    </defs>
    <path class="grid" :d="grid.d" :mask="`url(#${gid}-m)`" />
    <TransitionGroup name="iso-fade" tag="g">
      <g v-for="z in zones" :key="`z-${z.id}`" class="zone">
        <polygon :points="z.poly" />
        <text :x="z.labelAt.px" :y="z.labelAt.py + 18" text-anchor="end">{{ z.label }}</text>
      </g>
    </TransitionGroup>
    <ellipse v-for="r in rings" :key="`r-${r.id}`" class="ring" :cx="r.px" :cy="r.py" :rx="r.r" :ry="r.r * 0.5" />
    <ellipse v-for="s in shadows" :key="`s-${s.id}`" class="shadow" :cx="s.cx" :cy="s.cy" :rx="s.rx" :ry="s.rx * 0.5" :opacity="s.op" />
    <g v-for="l in links" :key="`l-${l.id}`" class="link" :class="{ dashed: l.dashed, ready: l.ready }">
      <path :d="l.d" pathLength="1" />
      <circle v-if="l.flow && l.ready" r="4.5" class="flow" :cx="l.dot.x" :cy="l.dot.y" />
    </g>
    <g v-for="f in frame" :key="`b-${f.id}`" class="block" :class="`tone-${f.block.tone ?? 'hatch'}`" :style="{ transform: place(f.pose, bob(f)), opacity: f.pose.op }">
      <polygon :points="faces(f.block).left" class="face-left" />
      <polygon :points="faces(f.block).right" class="face-right" :style="(f.block.tone ?? 'hatch') === 'hatch' ? { fill: `url(#${pid})` } : undefined" /> <!-- 斜線要用行內樣式：屬性的 fill 會被 .face-right 的 CSS 蓋掉 -->
      <polygon :points="faces(f.block).top" class="face-top" />
      <text v-if="f.block.label" class="label" :class="{ small: smallLabel(f.block.label), tiny: f.block.small }" :x="faces(f.block).labelAt.px" :y="faces(f.block).labelAt.py">{{ f.block.label }}</text>
      <text v-if="f.block.name" class="name" :x="faces(f.block).nameAt.px" :y="faces(f.block).nameAt.py + 4" text-anchor="end">{{ f.block.name }}</text>
    </g>
    <g v-for="t in tags" :key="`t-${t.key}`" class="tag" :class="`tag-${t.tone ?? 'accent'}`" :style="{ transform: `translate(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px)` }">
      <g class="pop">
        <line x1="0" y1="0" x2="0" :y2="t.stem" />
        <circle cx="0" :cy="t.stem" r="3.5" />
        <rect :x="-textW(t.text) / 2" y="-30" :width="textW(t.text)" height="28" rx="6" />
        <text x="0" y="-11">{{ t.text }}</text>
      </g>
    </g>
  </svg>
</template>

<style scoped>
.iso { display: block; width: 100%; height: 100%; overflow: visible; }
.grid { fill: none; stroke: var(--lab-grid-line); stroke-width: 1; }
.block polygon { stroke: var(--lab-ink); stroke-width: 1.6; stroke-linejoin: round; transition: fill 0.4s; }
.face-top { fill: var(--lab-face-top); }
.face-left { fill: var(--lab-face-left); }
.face-right { fill: var(--lab-face-left); }
.hatch-bg { fill: var(--lab-accent); }
.hatch-line { stroke: var(--lab-face-top); stroke-width: 2.4; }
.tone-plain .face-right { fill: var(--lab-face-right); }
.tone-accent .face-top { fill: var(--lab-accent-soft); }
.tone-accent .face-left, .tone-accent .face-right { fill: var(--lab-accent); }
.tone-dark .face-top { fill: #5a5350; }
.tone-dark .face-left, .tone-dark .face-right { fill: #3a3432; }
.tone-dark .label { fill: #fff; }
.tone-ghost polygon { stroke-dasharray: 3 3; fill: transparent !important; }
.tone-ghost > * { opacity: 0.35; }
.label { fill: var(--lab-ink); font-size: 19px; font-weight: 700; text-anchor: middle; dominant-baseline: middle; }
.label.small { font-size: 12px; }
.label.tiny { font-size: 9px; }
.tone-accent .label { fill: #fff; }
.name { fill: var(--lab-muted); font-size: 11px; }
.shadow { fill: var(--lab-ink); }
.ring { fill: none; stroke: var(--lab-accent); stroke-width: 2; animation: ring 2.4s ease-out infinite; transform-box: fill-box; transform-origin: center; }
@keyframes ring { from { opacity: 0.55; transform: scale(0.7); } to { opacity: 0; transform: scale(1.6); } }
/* 連線：pathLength=1，兩頭落定才從頭畫到尾 */
.link path { fill: none; stroke: var(--lab-ink); stroke-width: 1.6; opacity: 0.8; stroke-dasharray: 1; stroke-dashoffset: 1; }
.link.ready path { animation: draw 0.55s ease-out forwards; }
@keyframes draw { to { stroke-dashoffset: 0; } }
.link.dashed path { stroke-dasharray: 0.015 0.015; stroke-dashoffset: 0; opacity: 0; transition: opacity 0.4s; }
.link.dashed.ready path { animation: none; opacity: 0.5; }
.flow { fill: var(--lab-accent); filter: drop-shadow(0 0 4px var(--lab-accent)); }
.zone polygon { fill: var(--lab-zone); stroke: var(--lab-muted); stroke-width: 1.2; stroke-dasharray: 6 5; }
.zone text { fill: var(--lab-muted); font-size: 12px; font-weight: 600; letter-spacing: 0.04em; }
.pop { animation: pop 0.42s cubic-bezier(0.34, 1.56, 0.64, 1) both; transform-box: fill-box; transform-origin: 50% 100%; }
@keyframes pop { from { opacity: 0; transform: translateY(8px) scale(0.6); } to { opacity: 1; transform: none; } }
.tag line { stroke: var(--lab-accent); stroke-width: 2; }
.tag circle { fill: var(--lab-accent); }
.tag rect { fill: var(--lab-accent); }
.tag text { fill: #fff; font-size: 14px; font-weight: 600; text-anchor: middle; }
.tag-plain rect { fill: var(--lab-card); stroke: var(--lab-ink); stroke-width: 1.4; }
.tag-plain text { fill: var(--lab-ink); }
.tag-plain line, .tag-plain circle { stroke: var(--lab-ink); fill: var(--lab-ink); }
.iso-fade-enter-from, .iso-fade-leave-to { opacity: 0; }
.iso-fade-enter-active { transition: opacity 0.5s 0.2s; }
.iso-fade-leave-active { transition: opacity 0.3s; }
@media (prefers-reduced-motion: reduce) {
  .ring, .pop, .link.ready path { animation: none; }
  .link path { stroke-dashoffset: 0; }
  .iso-fade-enter-active, .iso-fade-leave-active { transition: none; }
}
</style>

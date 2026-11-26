<script setup lang="ts">
// 實驗室課程的斜角畫布（S193）：照場景畫方塊、連線、標籤、地面區塊。
// 同一個 id 在下一步換了位置，就用 CSS 過場移過去；新出現的淡入、消失的淡出（參考網站「按下一步圖就動一點」）。
import { computed, useId } from 'vue';
import { UNIT, half, project, type Block, type Scene } from './iso';

const props = defineProps<{ scene: Scene; view: { x: number; y: number; w: number; h: number } }>();
const pid = `hatch-${useId()}`;

const byId = computed(() => new Map(props.scene.blocks.map((b) => [b.id, b])));
const pts = (list: [number, number, number][]) => list.map(([x, y, z]) => { const p = project(x, y, z); return `${p.px.toFixed(1)},${p.py.toFixed(1)}`; }).join(' ');

// 方塊以自己的地面中心為原點畫，位置交給 transform（才有過場）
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
const place = (b: Block) => { const p = project(b.x, b.y, b.z ?? 0); return `translate(${p.px.toFixed(1)}px, ${p.py.toFixed(1)}px)`; };
const center = (b: Block) => project(b.x, b.y, (b.z ?? 0) + half(b));
const tagAt = (at: string, up = 1.25) => {
  const b = byId.value.get(at);
  if (!b) return { px: 0, py: 0, top: 0 };
  const top = project(b.x, b.y, (b.z ?? 0) + half(b) * 2);
  return { px: top.px, py: top.py - up * UNIT * 0.6, top: top.py };
};
const links = computed(() => (props.scene.links ?? []).flatMap((l) => {
  const a = byId.value.get(l.from), b = byId.value.get(l.to);
  if (!a || !b) return [];
  const p = center(a), q = center(b);
  return [{ ...l, d: `M${p.px.toFixed(1)},${p.py.toFixed(1)} L${q.px.toFixed(1)},${q.py.toFixed(1)}`, key: `${l.id}:${a.x},${a.y},${b.x},${b.y}` }];
}));
const zones = computed(() => (props.scene.zones ?? []).map((z) => ({
  ...z,
  poly: pts([[z.x, z.y, 0], [z.x + z.w, z.y, 0], [z.x + z.w, z.y + z.d, 0], [z.x, z.y + z.d, 0]]),
  labelAt: project(z.x + z.w, z.y + z.d, 0), // 右下那條邊的尾端，不會被方塊擋住
})));
// 標籤框寬度照字數估（中文一個字約 15px、英數 8px）
const textW = (s: string) => [...s].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 15 : 8.2), 0) + 22;
</script>

<template>
  <svg class="iso" :viewBox="`${view.x} ${view.y} ${view.w} ${view.h}`" :width="view.w" :height="view.h" aria-hidden="true">
    <defs>
      <pattern :id="pid" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="6" height="6" class="hatch-bg" />
        <line x1="0" y1="0" x2="0" y2="6" class="hatch-line" />
      </pattern>
    </defs>
    <TransitionGroup name="iso-fade" tag="g">
      <g v-for="z in zones" :key="`z-${z.id}`" class="zone">
        <polygon :points="z.poly" />
        <text :x="z.labelAt.px" :y="z.labelAt.py + 18" text-anchor="end">{{ z.label }}</text>
      </g>
      <g v-for="l in links" :key="`l-${l.key}`" class="link" :class="{ dashed: l.dashed }">
        <path :d="l.d" />
        <circle v-if="l.flow" r="4" class="flow"><animateMotion :path="l.d" dur="1.4s" repeatCount="indefinite" /></circle>
      </g>
      <g v-for="b in scene.blocks" :key="`b-${b.id}`" class="block" :class="`tone-${b.tone ?? 'hatch'}`" :style="{ transform: place(b) }">
        <polygon :points="faces(b).left" class="face-left" />
        <polygon :points="faces(b).right" class="face-right" :fill="(b.tone ?? 'hatch') === 'hatch' ? `url(#${pid})` : undefined" />
        <polygon :points="faces(b).top" class="face-top" />
        <text v-if="b.label" class="label" :class="{ small: [...b.label].length > 2 || /[^\x00-\xff]/.test(b.label) && b.label.length > 1, tiny: b.small }" :x="faces(b).labelAt.px" :y="faces(b).labelAt.py">{{ b.label }}</text>
        <text v-if="b.name" class="name" :x="faces(b).nameAt.px" :y="faces(b).nameAt.py + 4" text-anchor="end">{{ b.name }}</text>
      </g>
      <g v-for="t in scene.tags ?? []" :key="`t-${t.id}`" class="tag" :class="`tag-${t.tone ?? 'accent'}`" :style="{ transform: `translate(${tagAt(t.at, t.up).px.toFixed(1)}px, ${tagAt(t.at, t.up).py.toFixed(1)}px)` }">
        <line x1="0" y1="0" x2="0" :y2="tagAt(t.at, t.up).top - tagAt(t.at, t.up).py" />
        <circle cx="0" :cy="tagAt(t.at, t.up).top - tagAt(t.at, t.up).py" r="3.5" />
        <rect :x="-textW(t.text) / 2" y="-30" :width="textW(t.text)" height="28" rx="6" />
        <text x="0" y="-11">{{ t.text }}</text>
      </g>
    </TransitionGroup>
  </svg>
</template>

<style scoped>
.iso { display: block; max-width: 100%; max-height: 100%; height: auto; overflow: visible; } /* 1:1 畫，畫布不夠才縮 */
.block, .tag { transition: transform 0.7s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.5s; }
.block polygon { stroke: var(--lab-ink); stroke-width: 1.6; stroke-linejoin: round; transition: fill 0.4s, opacity 0.4s; }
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
.tone-ghost { opacity: 0.32; }
.tone-ghost polygon { stroke-dasharray: 3 3; fill: transparent !important; }
.label { fill: var(--lab-ink); font-size: 19px; font-weight: 700; text-anchor: middle; dominant-baseline: middle; }
.label.small { font-size: 12px; }
.label.tiny { font-size: 9px; }
.tone-accent .label { fill: #fff; }
.name { fill: var(--lab-muted); font-size: 11px; }
.link path { fill: none; stroke: var(--lab-ink); stroke-width: 1.6; opacity: 0.75; }
.link.dashed path { stroke-dasharray: 5 5; opacity: 0.5; }
.flow { fill: var(--lab-accent); }
.zone polygon { fill: var(--lab-zone); stroke: var(--lab-muted); stroke-width: 1.2; stroke-dasharray: 6 5; }
.zone text { fill: var(--lab-muted); font-size: 12px; font-weight: 600; letter-spacing: 0.04em; }
.tag line { stroke: var(--lab-accent); stroke-width: 2; }
.tag circle { fill: var(--lab-accent); }
.tag rect { fill: var(--lab-accent); }
.tag text { fill: #fff; font-size: 14px; font-weight: 600; text-anchor: middle; }
.tag-plain rect { fill: var(--lab-card); stroke: var(--lab-ink); stroke-width: 1.4; }
.tag-plain text { fill: var(--lab-ink); }
.tag-plain line, .tag-plain circle { stroke: var(--lab-ink); fill: var(--lab-ink); }
.iso-fade-enter-from, .iso-fade-leave-to { opacity: 0; }
.iso-fade-enter-active { transition: opacity 0.5s 0.25s; }
.iso-fade-leave-active { transition: opacity 0.3s; }
@media (prefers-reduced-motion: reduce) {
  .block, .tag, .iso-fade-enter-active, .iso-fade-leave-active { transition: none; }
}
</style>

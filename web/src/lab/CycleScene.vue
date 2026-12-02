<script setup lang="ts">
// 實驗室：Scrum 循環圖（使用者 2026-12-01：菱形四顆方塊看不出是一圈、站會每天都開也看不出來）。
// 大圓環＝兩週的 Sprint，順時針箭頭；開案在最上面、Review 與回顧在左下；右邊掛一個每天轉的站會小圈（×10）。
// 跟斜角方塊同一套風格與節奏：圓環一筆畫出 → 會議卡片依序彈出 → 標籤彈出；環上光點照時間跑。
// carry：一顆小方塊沿著環從回顧飛回開案（回顧的改進帶進下一次開案）。
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import type { CycleScene, CycleStop } from './iso';

const props = defineProps<{ scene: CycleScene }>();

const CX = 330, CY = 255, R = 165;
const at = (deg: number) => { const a = (deg * Math.PI) / 180; return { x: CX + R * Math.cos(a), y: CY + R * Math.sin(a) }; };
// 角度：0 在右、順時針為正（SVG 的 y 往下）
const DEG: Record<Exclude<CycleStop, 'daily'>, number> = { plan: -90, review: 125, retro: 205 };
const STOPS: { id: CycleStop; label: string; sub: string; x: number; y: number }[] = [
  { id: 'plan', label: '開案', sub: 'Sprint Planning', ...at(DEG.plan) },
  { id: 'review', label: 'Review', sub: 'Sprint Review', ...at(DEG.review) },
  { id: 'retro', label: '回顧', sub: 'Retrospective', ...at(DEG.retro) },
  { id: 'daily', label: '站會', sub: '每天早上 5–10 分', x: 600, y: 350 },
];
const DAILY = { x: 600, y: CY - 15, r: 34 }; // 站會小圈
const JOIN = at(0); // 站會小圈接到大環的地方
const DAILY_ARC = `M ${DAILY.r} 0 A ${DAILY.r} ${DAILY.r} 0 1 1 ${DAILY.r * Math.cos(-0.6)} ${DAILY.r * Math.sin(-0.6)}`; // 小圈上缺一角的箭頭弧

/** 一段順時針的弧（兩頭各留 pad 度，箭頭才不會被卡片蓋住）。 */
function arc(from: number, to: number, pad = 24) {
  const a = from + pad, b = to - pad, p = at(a), q = at(b);
  return `M ${p.x} ${p.y} A ${R} ${R} 0 ${b - a > 180 ? 1 : 0} 1 ${q.x} ${q.y}`;
}
const SEGMENTS = [arc(DEG.plan, DEG.review - 4), arc(DEG.review, DEG.retro), arc(DEG.retro, DEG.plan + 360)]; // 第一段終點多留 4 度，箭頭尖才不會壓進 Review 卡片的陰影
const RING = `M ${CX + R} ${CY} A ${R} ${R} 0 1 1 ${CX - R} ${CY} A ${R} ${R} 0 1 1 ${CX + R} ${CY}`; // 整圈（光點跑的路）
const CARRY_PATH = arc(DEG.retro, DEG.plan + 360, 0);
const CARRY_END = at(DEG.plan); // 不放動畫時小方塊直接停在開案上方

const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const tags = computed(() => STOPS.flatMap((s) => { const text = props.scene.tags?.[s.id]; return text ? [{ ...s, text }] : []; }));
const TAG_DX: Partial<Record<CycleStop, number>> = { retro: -40 }; // 回顧的標籤往左挪，不蓋住回顧→開案那段箭頭
// 換步驟時元件會沿用（同一種場景），SVG 的動畫時間軸不會重來；carry 出現時歸零，從第 16 步跳回第 11 步才會再飛一次
const svg = ref<SVGSVGElement | null>(null);
const restart = () => nextTick(() => { if (props.scene.carry) svg.value?.setCurrentTime?.(0); });
onMounted(restart);
watch(() => props.scene.carry, restart);
const tagW = (t: string) => 22 + [...t].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 13 : 7.2), 0);
</script>

<template>
  <svg ref="svg" class="cycle" viewBox="0 0 720 500" role="img" aria-label="Scrum 循環：開案、每天站會、Review、回顧，再回到開案">
    <defs>
      <marker id="cy-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0 0 L10 5 L0 10 z" style="fill: var(--lab-ink)" />
      </marker>
    </defs>

    <!-- 大環與中間的字 -->
    <circle :cx="CX" :cy="CY" :r="R" class="ring-soft" />
    <path v-for="(d, i) in SEGMENTS" :key="d" :d="d" class="seg" pathLength="1" marker-end="url(#cy-arrow)" :style="{ '--i': i }" />
    <text :x="CX" :y="CY - 6" class="center">Sprint</text>
    <text :x="CX" :y="CY + 20" class="center-sub">兩週</text>
    <circle v-if="!reduce" r="5" class="dot"><animateMotion :path="RING" dur="7s" repeatCount="indefinite" /></circle>

    <!-- 站會小圈：每天轉一圈 -->
    <line :x1="JOIN.x" :y1="JOIN.y" :x2="DAILY.x - DAILY.r" :y2="DAILY.y" class="tie" />
    <g :transform="`translate(${DAILY.x} ${DAILY.y})`" class="daily" :class="{ hot: scene.hot === 'daily' }">
      <circle :r="DAILY.r" class="daily-ring" />
      <g><animateTransform v-if="!reduce" attributeName="transform" type="rotate" from="0" to="360" dur="2.4s" repeatCount="indefinite" /><path :d="DAILY_ARC" class="daily-arc" marker-end="url(#cy-arrow)" /></g>
      <text y="6" class="times">×10</text>
    </g>

    <!-- 會議卡片 -->
    <g v-for="(s, i) in STOPS" :key="s.id" class="stop" :class="{ hot: scene.hot === s.id }" :transform="`translate(${s.x} ${s.y})`" :style="{ '--i': i }">
      <g class="pop">
        <rect x="-56" y="-22" width="112" height="46" rx="10" class="shadow" transform="translate(5 6)" />
        <rect x="-56" y="-22" width="112" height="46" rx="10" class="card" />
        <text y="-1" class="label">{{ s.label }}</text>
        <text y="15" class="sub">{{ s.sub }}</text>
      </g>
    </g>

    <!-- 標籤（換步驟時照內容重新彈出） -->
    <g v-for="t in tags" :key="`${t.id}:${t.text}`" :transform="`translate(${t.x} ${t.y - 22})`" class="tag" :class="{ hot: scene.hot === t.id }">
      <line x1="0" y1="0" x2="0" y2="-18" class="stem" />
      <g class="pop late">
        <rect :x="(TAG_DX[t.id] ?? 0) - tagW(t.text) / 2" y="-44" :width="tagW(t.text)" height="26" rx="6" class="tag-box" />
        <text :x="TAG_DX[t.id] ?? 0" y="-26" class="tag-text">{{ t.text }}</text>
      </g>
    </g>

    <!-- 帶進開案的小方塊：沿著環從回顧飛到開案上方 -->
    <g v-if="scene.carry" :key="`carry:${scene.carry}`" class="carry">
      <g v-if="!reduce" opacity="0">
        <set attributeName="opacity" to="1" begin="0.7s" fill="freeze" />
        <animateMotion :path="CARRY_PATH" dur="1.4s" begin="0.7s" fill="freeze" calcMode="spline" keySplines="0.4 0 0.2 1" keyTimes="0;1" />
        <g transform="translate(0 -40)"><rect x="-13" y="-13" width="26" height="26" rx="5" class="carry-box" /><text y="5" class="carry-text">{{ scene.carry }}</text></g>
      </g>
      <g v-else :transform="`translate(${CARRY_END.x} ${CARRY_END.y - 40})`"><rect x="-13" y="-13" width="26" height="26" rx="5" class="carry-box" /><text y="5" class="carry-text">{{ scene.carry }}</text></g>
    </g>
  </svg>
</template>

<style scoped>
.cycle { width: 100%; height: 100%; max-height: 100%; display: block; font-family: system-ui, sans-serif; }
.ring-soft { fill: var(--lab-zone); stroke: none; }
.seg { fill: none; stroke: var(--lab-ink); stroke-width: 2; stroke-dasharray: 1; stroke-dashoffset: 1; animation: draw 0.7s cubic-bezier(0.4, 0, 0.2, 1) forwards; animation-delay: calc(var(--i) * 0.25s); }
.center { text-anchor: middle; font-size: 26px; font-weight: 700; fill: var(--lab-ink); }
.center-sub { text-anchor: middle; font-size: 14px; fill: var(--lab-muted); }
.dot { fill: var(--lab-accent); }
.tie { stroke: var(--lab-ink); stroke-width: 1.6; stroke-dasharray: 4 4; }
.daily-ring { fill: var(--lab-card); stroke: var(--lab-line); stroke-width: 1.5; }
.daily-arc { fill: none; stroke: var(--lab-ink); stroke-width: 2; }
.daily.hot .daily-arc { stroke: var(--lab-accent); }
.times { text-anchor: middle; font-size: 15px; font-weight: 700; fill: var(--lab-ink); }
.stop .pop { animation: pop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) both; animation-delay: calc(0.35s + var(--i) * 0.12s); transform-box: fill-box; transform-origin: center; }
.shadow { fill: var(--lab-face-right); }
.card { fill: var(--lab-face-top); stroke: var(--lab-ink); stroke-width: 1.6; }
.label { text-anchor: middle; font-size: 15px; font-weight: 700; fill: var(--lab-ink); }
.sub { text-anchor: middle; font-size: 10.5px; fill: var(--lab-muted); }
.hot .card { fill: var(--lab-accent); }
.hot .label, .hot .sub { fill: #fff; }
.tag .stem { stroke: var(--lab-ink); stroke-width: 1.5; }
.tag.hot .stem { stroke: var(--lab-accent); }
.tag .pop { animation: pop 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) both; animation-delay: 0.9s; transform-box: fill-box; transform-origin: bottom center; }
.tag-box { fill: var(--lab-card); stroke: var(--lab-ink); stroke-width: 1.4; }
.tag.hot .tag-box { fill: var(--lab-accent); stroke: var(--lab-accent); }
.tag-text { text-anchor: middle; font-size: 13px; font-weight: 600; fill: var(--lab-ink); }
.tag.hot .tag-text { fill: #fff; }
.carry-box { fill: var(--lab-accent); stroke: var(--lab-ink); stroke-width: 1.4; }
.carry-text { text-anchor: middle; font-size: 13px; font-weight: 700; fill: #fff; }
@keyframes draw { to { stroke-dashoffset: 0; } }
@keyframes pop { from { opacity: 0; transform: translateY(8px) scale(0.7); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) {
  .seg { animation: none; stroke-dashoffset: 0; }
  .stop .pop, .tag .pop { animation: none; }
}
</style>

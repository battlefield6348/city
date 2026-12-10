<script setup lang="ts">
// 實驗室：長條圖（S246）。比大小用（兩段式建置前後的 image 大小），條從 0 長到照最大值的比例，前後步驟同一個 id 的條直接伸縮過去；
// tone accent 主色（重點）、ghost 虛線淡色（被丟掉的那段）。
import { computed, onMounted, ref } from 'vue';
import type { BarsScene } from './iso';

const props = defineProps<{ scene: BarsScene }>();
const grown = ref(false); // 掛上去的下一個 frame 才給寬度，條才會從 0 長出來
onMounted(() => requestAnimationFrame(() => (grown.value = true)));
const max = computed(() => Math.max(...props.scene.rows.map((r) => r.value)));
</script>

<template>
  <div class="bars-stage">
    <div class="sheet">
      <div class="head">{{ scene.title }}</div>
      <TransitionGroup tag="div" name="row" class="rows" appear>
        <div v-for="(r, i) in scene.rows" :key="r.id" class="row" :class="r.tone" :style="{ '--i': i }">
          <span class="label">{{ r.label }}</span>
          <span class="track"><span class="fill" :style="{ width: grown ? `${Math.max(1.5, (r.value / max) * 100)}%` : '0%' }" /></span>
          <span class="text">{{ r.text }}</span>
        </div>
      </TransitionGroup>
    </div>
  </div>
</template>

<style scoped>
.bars-stage { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; padding: 12px; box-sizing: border-box; }
.sheet { width: min(100%, 600px); border: 1.6px solid var(--lab-ink); border-radius: 12px; background: var(--lab-card); box-shadow: 5px 6px 0 var(--lab-face-right); overflow: hidden; animation: pop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) both; }
.head { padding: 10px 14px; border-bottom: 1.6px solid var(--lab-ink); background: var(--lab-face-left); font-weight: 700; }
.rows { padding: 14px 16px; display: grid; gap: 12px; }
.row { display: grid; grid-template-columns: minmax(90px, auto) 1fr 72px; align-items: center; gap: 12px; font-size: 14px; }
.label { color: var(--lab-muted); font-weight: 600; white-space: nowrap; }
.track { height: 22px; border-radius: 6px; background: var(--lab-face-left); overflow: hidden; }
.fill { display: block; height: 100%; border-radius: 6px; background: var(--lab-face-right); border: 1.4px solid var(--lab-ink); box-sizing: border-box; transition: width 0.9s cubic-bezier(0.4, 0, 0.2, 1); transition-delay: calc(var(--i) * 120ms); }
.row.accent .fill { background: var(--lab-accent); border-color: var(--lab-accent); }
.row.ghost .fill { background: none; border-style: dashed; border-color: var(--lab-muted); }
.row.ghost .text, .row.ghost .label { opacity: 0.6; }
.text { font-weight: 700; font-variant-numeric: tabular-nums; text-align: right; }
.row.accent .text { color: var(--lab-accent); }
.row-enter-active { transition: opacity 0.35s; transition-delay: calc(var(--i) * 120ms); }
.row-enter-from { opacity: 0; }
@keyframes pop { from { opacity: 0; transform: translateY(10px) scale(0.94); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .sheet { animation: none; } .fill, .row-enter-active { transition: none; } }
</style>

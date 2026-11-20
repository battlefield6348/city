<script setup lang="ts">
// 建築外觀與類型的圖例：俯瞰時在城市左下角，走路時在手機的「圖例」分頁（S34）
import { TYPE_LABELS } from '@/api/issues';
import { BLUEPRINT, CRANE, FLAG, LOT_COLOR, SCAFFOLD, TYPE_COLORS } from './CityScene';
import { STAGE_LABELS, type Stage } from './layout';

const stageSwatches: { stage: Stage; color: string }[] = [
  { stage: 'lot', color: LOT_COLOR },
  { stage: 'scaffold', color: SCAFFOLD },
  { stage: 'construction', color: CRANE },
  { stage: 'review', color: FLAG },
  { stage: 'done', color: TYPE_COLORS.story }
];
const typeSwatches = (Object.keys(TYPE_COLORS) as (keyof typeof TYPE_COLORS)[]).map((t) => ({ t, color: TYPE_COLORS[t] }));
</script>

<template>
  <div class="legend-title">建築外觀</div>
  <div v-for="s in stageSwatches" :key="s.stage" class="legend-row">
    <span class="swatch" :class="`swatch--${s.stage}`" :style="{ '--c': s.color, '--bp': BLUEPRINT }" />
    {{ STAGE_LABELS[s.stage] }}
  </div>
  <div class="legend-note">藍圖樓層＝還沒 Done</div>
  <div class="legend-note">高度＝點數（1 點 1 層，沒估點 1 層；To Do 是空地）</div>
  <div class="legend-note">屋頂＝負責人的顏色（右上角選單「選擇顏色」）</div>
  <div class="legend-title">類型（沒指派的屋頂）</div>
  <div v-for="s in typeSwatches" :key="s.t" class="legend-row">
    <span class="swatch" :style="{ background: s.color }" />
    {{ TYPE_LABELS[s.t] }}
  </div>
</template>

<style scoped>
.legend-title {
  font-weight: 700;
  color: var(--iini-text-strong);
  margin-top: 4px;
}
.legend-note {
  color: var(--iini-text-muted);
  font-size: 11px;
}
.legend-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.swatch {
  width: 14px;
  height: 14px;
  border-radius: 3px;
  background: var(--c);
  flex: none;
}
/* 空地：平的地基；鷹架、施工、驗收：藍圖框加上各自的標記色；完工：實心 */
.swatch--lot {
  height: 6px;
  margin: 4px 0;
}
.swatch--scaffold {
  background: transparent;
  border: 2px solid var(--c);
}
.swatch--construction,
.swatch--review {
  background: linear-gradient(var(--c) 0 35%, rgba(255, 255, 255, 0.6) 35%);
  outline: 1px solid var(--bp);
}
</style>

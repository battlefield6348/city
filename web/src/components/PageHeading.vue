<script setup lang="ts">
// 頁面標題（看板、Backlog、單共用）：標題一行、說明（日期、張數、點數…）在下一行小字，右邊放頁面動作按鈕。
// 2026-11-05 使用者要三頁的標題排法比照看板（原本 Backlog、單把說明接在標題右邊）。
// 用法：`title` 給標題；預設 slot 是說明那一行（沒有就不畫）；`actions` slot 放按鈕。
defineProps<{ title: string }>();
</script>

<template>
  <div class="page-heading">
    <div class="page-heading-copy">
      <h2>{{ title }}</h2>
      <div v-if="$slots.default" class="page-heading-meta"><slot /></div>
    </div>
    <div v-if="$slots.actions" class="page-heading-actions"><slot name="actions" /></div>
  </div>
</template>

<style scoped>
.page-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 12px; }
.page-heading-copy { min-width: 0; }
.page-heading h2 { margin: 0; font-size: 22px; line-height: 1.35; }
.page-heading-meta { margin-top: 2px; color: var(--iini-text-muted); font-size: 12px; }
.page-heading-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; }
</style>

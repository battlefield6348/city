<script setup lang="ts">
// 篩選列的共用版面（S70）：單清單與 Backlog 各自決定有哪些篩選欄位，版面、欄位寬度、手機版換行都在這裡。
// 用法：`fields` 放搜尋框與下拉，`shortcuts` 放快捷按鈕與開關；子元件加上 class——
//   搜尋框 `filter-search`、下拉 `filter-select`（負責人這種要比較寬的再加 `filter-select--wide`），寬度由這裡的樣式決定。
// divided：快捷列下面畫一條分隔線（下面接表格時用）。
defineProps<{ divided?: boolean }>();
</script>

<template>
  <div class="filter-bar">
    <div class="filter-fields"><slot name="fields" /></div>
    <div v-if="$slots.shortcuts" class="filter-shortcuts" :class="{ divided }"><slot name="shortcuts" /></div>
  </div>
</template>

<style scoped>
.filter-bar { display: flex; flex-direction: column; gap: 8px; }
.filter-fields,
.filter-shortcuts { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.filter-shortcuts { gap: 6px; }
.filter-shortcuts.divided { padding-bottom: 12px; border-bottom: 1px solid var(--iini-border); }
.filter-fields :slotted(.filter-search) { flex: 1 1 240px; max-width: 340px; }
.filter-fields :slotted(.filter-select) { flex: 0 1 165px; min-width: 145px; }
.filter-fields :slotted(.filter-select--wide) { flex-basis: 220px; }
@media (max-width: 700px) {
  .filter-fields :slotted(.filter-search) { max-width: none; }
  .filter-fields :slotted(.filter-select) { flex-grow: 1; }
}
</style>

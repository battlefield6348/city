<script setup lang="ts">
// 篩選列的共用版面（S70）：單清單與 Backlog 各自決定有哪些篩選欄位，版面、欄位寬度、手機版換行都在這裡。
// 用法：`fields` 放搜尋框與下拉，`shortcuts` 放快捷按鈕與開關；子元件加上 class——
//   搜尋框 `filter-search`、下拉 `filter-select`（負責人這種要比較寬的再加 `filter-select--wide`），寬度由這裡的樣式決定。
//   `view` 放「檢視」選項（`<view-options>`），固定在快捷列最右邊；開關不要直接攤在快捷列上，三頁的位置才會一致。
// 跟下面內容的間距（20px）也由這裡決定，三頁一致；頁面不要再自己加 margin（2026-11-05 使用者要求三頁上方的排列與間距一致）。
</script>

<template>
  <div class="filter-bar">
    <div class="filter-fields"><slot name="fields" /></div>
    <div v-if="$slots.shortcuts || $slots.view" class="filter-shortcuts">
      <slot name="shortcuts" />
      <div v-if="$slots.view" class="filter-view"><slot name="view" /></div>
    </div>
  </div>
</template>

<style scoped>
.filter-bar { display: flex; flex-direction: column; gap: 8px; margin-bottom: 20px; }
.filter-fields,
.filter-shortcuts { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.filter-shortcuts { gap: 6px; }
.filter-view { display: flex; align-items: center; gap: 6px; margin-left: auto; }
.filter-fields :slotted(.filter-search) { flex: 1 1 240px; max-width: 340px; }
.filter-fields :slotted(.filter-select) { flex: 0 1 165px; min-width: 145px; }
.filter-fields :slotted(.filter-select--wide) { flex-basis: 220px; }
.filter-fields :slotted(.epic-filter-select) { flex: 0 1 280px; min-width: 220px; }
@media (max-width: 700px) {
  .filter-fields :slotted(.filter-search) { max-width: none; }
  .filter-fields :slotted(.filter-select) { flex-grow: 1; }
  .filter-fields :slotted(.epic-filter-select) { flex-grow: 1; min-width: 0; }
}
</style>

<script setup lang="ts">
// 篩選列右邊的一排開關（看板、Backlog、單共用），放在 FilterBar 的 `view` slot。
// 常用的開關要一眼看得到（使用者決定，2026-11-05），所以攤開、不收進選單；三頁的順序一致：
//   包含已完成 → 依大型工作分區塊 → 展開子任務 → 子任務負責人也算，各頁只放用得到的。
// 用法：預設 slot 放 `<label class="view-option"><n-switch …/>文字</label>`。
</script>

<template>
  <div class="view-options" role="group" aria-label="顯示選項">
    <slot />
  </div>
</template>

<style scoped>
.view-options { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 16px; }
.view-options :slotted(.view-option) {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--iini-text-muted);
  font-size: 13px;
  white-space: nowrap;
  cursor: pointer;
}
</style>

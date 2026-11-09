<template>
  <div class="issue-detail-row"><slot /></div>
</template>
<style scoped>
.issue-detail-row { box-sizing: border-box; display: flex; align-items: center; gap: 8px; min-height: 42px; padding: 7px 8px; border-radius: 6px; }
.issue-detail-row:hover { background: var(--iini-sunken); }
</style>

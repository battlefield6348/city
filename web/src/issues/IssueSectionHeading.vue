<script setup lang="ts">
defineProps<{ title: string; count?: number }>();
</script>
<template>
  <div class="issue-section-heading">
    <h4>{{ title }}<span v-if="count !== undefined" class="count">{{ count }}</span></h4>
    <div v-if="$slots.action" class="action"><slot name="action" /></div>
  </div>
</template>
<style scoped>
.issue-section-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 28px; margin-bottom: 8px; }
h4 { margin: 0; color: var(--iini-text-strong); font-size: 16px; font-weight: 500; }
.count { margin-left: 8px; color: var(--iini-text-muted); font-size: 13px; font-weight: 400; }
.action { display: flex; align-items: center; flex: none; }
</style>

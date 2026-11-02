<script setup lang="ts">
import { TYPE_LABELS, type IssueType } from '@/api/issues';
defineProps<{ type: IssueType }>();
</script>

<template>
  <span class="issue-type-tag" :class="`issue-type-${type}`">{{ TYPE_LABELS[type] }}</span>
</template>

<style scoped>
.issue-type-tag {
  display: inline-flex;
  align-items: center;
  white-space: nowrap;
  padding: 1px 6px;
  border-radius: 4px;
  border: 1px solid color-mix(in srgb, var(--type-color) 35%, transparent);
  background: color-mix(in srgb, var(--type-color) 10%, var(--iini-card));
  color: var(--type-color);
  font-size: 12px;
  line-height: 20px;
  font-weight: 600;
}
.issue-type-story { --type-color: var(--iini-type-story); }
.issue-type-task { --type-color: var(--iini-type-task); }
.issue-type-feature { --type-color: var(--iini-type-feature); }
.issue-type-bug { --type-color: var(--iini-type-bug); }
.issue-type-epic { --type-color: var(--iini-type-epic); }
.issue-type-subtask { --type-color: var(--iini-type-subtask); }
</style>

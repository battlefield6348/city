<script setup lang="ts">
import { computed } from 'vue';
import { isOverdue } from './dueDate';
import type { IssueStatus } from '@/api/issues';
const props = defineProps<{ date: string | null; status: IssueStatus; today: string }>();
const state = computed(() => !props.date || props.status === 'done' ? '' : isOverdue({ due_date: props.date, status: props.status }, props.today) ? 'overdue' : props.date === props.today ? 'today' : '');
const days = computed(() => {
  const utc = (s: string) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y!, m! - 1, d!); };
  return Math.round((utc(props.today) - utc(props.date!)) / 86400000);
});
</script>
<template>
  <span v-if="date" class="due-date" :class="state" :title="state === 'overdue' ? `逾期 ${days} 天` : state === 'today' ? '今天到期' : undefined">
    {{ date.replace(/-/g, '/') }}
  </span>
</template>
<style scoped>
.due-date { display: inline-flex; align-items: center; gap: 5px; color: var(--iini-text-muted); font-size: 12px; font-variant-numeric: tabular-nums; line-height: 1.4; white-space: nowrap; }
.overdue { color: var(--iini-error); }
</style>

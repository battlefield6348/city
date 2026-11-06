<script setup lang="ts">
import { NSpin } from 'naive-ui';
import type { IssueRow } from './nestSubtasks';
import SubtaskRow from './SubtaskRow.vue';
import IssueTypeTag from './IssueTypeTag.vue';
import IssueLabelFilterTag from './IssueLabelFilterTag.vue';
import DueDateLabel from './DueDateLabel.vue';
defineProps<{ rows: IssueRow[]; collapsed: Set<string>; expandSubtasks: boolean; today: string; deleted: boolean; loading: boolean }>();
const emit = defineEmits<{ open: [key: string]; toggle: [key: string]; label: [label: string] }>();
</script>
<template>
  <n-spin :show="loading">
  <div class="rows-scroll">
    <div class="rows" :class="{ 'rows--deleted': deleted }">
      <div class="row table-head">
        <span class="expander-slot" />
        <span class="key">單號</span>
        <span class="type">類型</span>
        <span class="summary">標題</span>
        <span class="priority">優先度</span>
        <span class="status">狀態</span>
        <span class="points">點數</span>
        <span class="assignee">負責人</span>
        <span class="due">到期日</span>
        <span v-if="deleted" class="restore">操作</span>
      </div>
      <p v-if="!rows.length" class="empty">沒有符合的單</p>
      <template v-for="i in rows" :key="i.key">
        <div class="row" :data-key="i.key" @click="!deleted && emit('open', i.key)">
          <button v-if="i.children?.length" type="button" class="expander" :aria-expanded="(expandSubtasks !== collapsed.has(i.key))" :aria-label="`${(expandSubtasks !== collapsed.has(i.key)) ? '收合' : '展開'} ${i.key} 的子任務`" @click.stop="emit('toggle', i.key)">{{ (expandSubtasks !== collapsed.has(i.key)) ? '▾' : '▸' }}</button>
          <span v-else class="expander-slot" />
          <span class="key">{{ i.key }}</span>
          <span class="type"><issue-type-tag :type="i.type" /></span>
          <span class="summary" :title="i.summary">{{ i.summary }}</span>
          <span class="labels"><issue-label-filter-tag v-for="label in i.labels" :key="label" :label="label" @select="emit('label', label)" /></span>
          <span class="priority" @click.stop><slot name="priority" :issue="i" /></span>
          <span class="status" @click.stop><slot name="status" :issue="i" /></span>
          <span class="points" @click.stop><slot name="points" :issue="i" /></span>
          <span class="assignee" @click.stop><slot name="assignee" :issue="i" /></span>
          <span class="due"><due-date-label :date="i.due_date" :status="i.status" :today="today" /></span>
          <span v-if="deleted" class="restore" @click.stop><slot name="restore" :issue="i" /></span>
        </div>
        <template v-if="(expandSubtasks !== collapsed.has(i.key))">
          <subtask-row v-for="c in i.children" :key="c.key" :issue="c" variant="row" :dim-done="false" @open="(key) => !deleted && emit('open', key)">
            <template #status><slot name="status" :issue="c" /></template>
            <template #points><span @click.stop><slot name="points" :issue="c" /></span></template>
            <template #assignee><span @click.stop><slot name="assignee" :issue="c" /></span></template>
            <template #tail><due-date-label :date="c.due_date" :status="c.status" :today="today" /><span v-if="deleted" @click.stop><slot name="restore" :issue="c" /></span></template>
          </subtask-row>
        </template>
      </template>
    </div>
  </div>
  </n-spin>
</template>
<style scoped>
.rows-scroll { overflow-x: auto; }
.rows { min-width: 1030px; }
.rows--deleted :deep(.slot-sprint) { width: 206px; flex-basis: 206px; display: flex; align-items: center; gap: 8px; }
.row { display: flex; align-items: center; gap: 8px; min-height: 34px; padding: 5px 8px; border-bottom: 1px solid var(--iini-border); cursor: pointer; }
.table-head { color: var(--iini-text-muted); font-size: 12px; cursor: default; background: var(--iini-sunken); }
.table-head .key, .table-head .summary { color: inherit; font: inherit; }
.restore { flex: 0 0 48px; }
.row:hover { background: var(--iini-sunken); }
.expander, .expander-slot { width: 18px; flex: 0 0 18px; }
.expander { height: 22px; padding: 0; border: 0; border-radius: 4px; background: transparent; color: var(--iini-text-muted); font-size: 12px; cursor: pointer; }
.expander:hover { background: var(--iini-sunken); color: var(--iini-text-strong); }
.key { flex: 0 0 68px; font-family: monospace; font-size: 12px; color: var(--iini-text-key); white-space: nowrap; }
.type { flex: 0 0 66px; display: flex; align-items: center; }
.summary { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--iini-text-strong); font-weight: 500; }
.labels { display: flex; gap: 4px; max-width: 200px; overflow: hidden; }
.labels:empty { display: none; }
.priority { width: var(--iini-col-priority); flex: 0 0 var(--iini-col-priority); }
.status { width: var(--iini-col-status); flex: 0 0 var(--iini-col-status); }
.points { display: flex; justify-content: flex-end; width: var(--iini-col-points); flex: 0 0 var(--iini-col-points); }
.assignee { width: var(--iini-col-assignee-editor); flex: 0 0 var(--iini-col-assignee-editor); }
.due { width: 150px; flex: 0 0 150px; }
.empty { color: var(--iini-text-muted); text-align: center; }
.row :deep(.n-base-selection-label), .row :deep(.n-base-selection-tags) { background: transparent; }
</style>

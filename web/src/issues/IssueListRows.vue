<script setup lang="ts">
import { ref } from 'vue';
import { NSpin } from 'naive-ui';
import type { IssueRow } from './nestSubtasks';
import SubtaskRow from './SubtaskRow.vue';
import IssueTypeTag from './IssueTypeTag.vue';
import IssueLabelFilterTag from './IssueLabelFilterTag.vue';
import DueDateLabel from './DueDateLabel.vue';
const dragged = ref<string | null>(null);
const overKey = ref<string | null>(null);
function startDrag(event: DragEvent, key: string) {
  dragged.value = key;
  event.dataTransfer?.setData('application/x-iini-issue', key);
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
}
function dropRow(event: DragEvent, key: string) {
  const from = event.dataTransfer?.getData('application/x-iini-issue') || dragged.value;
  if (from && from !== key) emit('reorder', from, key);
  dragged.value = null; overKey.value = null;
}

defineProps<{ sortField?: string; descending?: boolean; rows: IssueRow[]; collapsed: Set<string>; expandSubtasks: boolean; today: string; deleted: boolean; loading: boolean }>();
const emit = defineEmits<{ open: [key: string]; toggle: [key: string]; label: [label: string]; sort: [field: string]; reorder: [from: string, to: string] }>();
</script>
<template>
  <n-spin :show="loading">
  <div class="rows-scroll">
    <div class="rows" :class="{ 'rows--deleted': deleted }">
      <div class="row table-head">
        <span class="expander-slot" />
        <button type="button" class="key sort-button" @click="emit('sort', 'key')">單號 <svg class="sort-arrow" viewBox="0 0 16 16" aria-hidden="true"><path v-if="sortField !== 'key' || !descending" d="M5 12V3m-3 3 3-3 3 3" /><path v-if="sortField !== 'key' || descending" d="M11 4v9m-3-3 3 3 3-3" /></svg></button>
        <button type="button" class="type sort-button" @click="emit('sort', 'type')">類型 <svg class="sort-arrow" viewBox="0 0 16 16" aria-hidden="true"><path v-if="sortField !== 'type' || !descending" d="M5 12V3m-3 3 3-3 3 3" /><path v-if="sortField !== 'type' || descending" d="M11 4v9m-3-3 3 3 3-3" /></svg></button>
        <button type="button" class="summary sort-button" @click="emit('sort', 'summary')">標題 <svg class="sort-arrow" viewBox="0 0 16 16" aria-hidden="true"><path v-if="sortField !== 'summary' || !descending" d="M5 12V3m-3 3 3-3 3 3" /><path v-if="sortField !== 'summary' || descending" d="M11 4v9m-3-3 3 3 3-3" /></svg></button>
        <button type="button" class="priority sort-button" @click="emit('sort', 'priority')">優先度 <svg class="sort-arrow" viewBox="0 0 16 16" aria-hidden="true"><path v-if="sortField !== 'priority' || !descending" d="M5 12V3m-3 3 3-3 3 3" /><path v-if="sortField !== 'priority' || descending" d="M11 4v9m-3-3 3 3 3-3" /></svg></button>
        <button type="button" class="status sort-button" @click="emit('sort', 'status')">狀態 <svg class="sort-arrow" viewBox="0 0 16 16" aria-hidden="true"><path v-if="sortField !== 'status' || !descending" d="M5 12V3m-3 3 3-3 3 3" /><path v-if="sortField !== 'status' || descending" d="M11 4v9m-3-3 3 3 3-3" /></svg></button>
        <button type="button" class="points sort-button" @click="emit('sort', 'story_points')">點數 <svg class="sort-arrow" viewBox="0 0 16 16" aria-hidden="true"><path v-if="sortField !== 'story_points' || !descending" d="M5 12V3m-3 3 3-3 3 3" /><path v-if="sortField !== 'story_points' || descending" d="M11 4v9m-3-3 3 3 3-3" /></svg></button>
        <button type="button" class="assignee sort-button" @click="emit('sort', 'assignee_id')">負責人 <svg class="sort-arrow" viewBox="0 0 16 16" aria-hidden="true"><path v-if="sortField !== 'assignee_id' || !descending" d="M5 12V3m-3 3 3-3 3 3" /><path v-if="sortField !== 'assignee_id' || descending" d="M11 4v9m-3-3 3 3 3-3" /></svg></button>
        <button type="button" class="due sort-button" @click="emit('sort', 'due_date')">到期日 <svg class="sort-arrow" viewBox="0 0 16 16" aria-hidden="true"><path v-if="sortField !== 'due_date' || !descending" d="M5 12V3m-3 3 3-3 3 3" /><path v-if="sortField !== 'due_date' || descending" d="M11 4v9m-3-3 3 3 3-3" /></svg></button>
        <span v-if="deleted" class="restore">操作</span>
      </div>
      <p v-if="!rows.length" class="empty">沒有符合的單</p>
      <template v-for="i in rows" :key="i.key">
        <div class="row" :data-key="i.key" draggable="true" @dragstart="startDrag($event, i.key)" @dragover.prevent="overKey = i.key" @dragleave="overKey = null" @drop.prevent="dropRow($event, i.key)" @dragend="dragged = null; overKey = null" :class="{ 'drop-target': overKey === i.key && dragged !== i.key, 'dragging': dragged === i.key }" @click="!deleted && emit('open', i.key)">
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
.sort-button { position: relative; display: flex; align-items: center; gap: 3px; min-width: 0; white-space: nowrap; border: 0; background: transparent; color: inherit; font: inherit; line-height: 20px; text-align: left; padding: 0; cursor: pointer; }
.sort-arrow { display: block; flex: 0 0 12px; width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 1.25; stroke-linecap: round; stroke-linejoin: round; }
.table-head .points { justify-content: flex-start; gap: 0; overflow: visible; }

.sort-button:focus-visible { outline: 2px solid var(--iini-accent); outline-offset: 2px; }
.row.drop-target { box-shadow: inset 0 2px var(--iini-accent); }
.row.dragging { opacity: 0.45; }
.rows-scroll { overflow-x: auto; }
.rows { min-width: 1030px; }
.rows--deleted :deep(.slot-sprint) { width: 206px; flex-basis: 206px; display: flex; align-items: center; gap: 8px; }
.row { display: flex; align-items: center; gap: 8px; min-height: 34px; padding: 5px 8px; border-bottom: 1px solid var(--iini-border); cursor: grab; }
.row:active { cursor: grabbing; }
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

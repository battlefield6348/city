<script setup lang="ts">
import { computed, h, ref } from 'vue';
import IssueMenuTrigger from './IssueMenuTrigger.vue';
import { NDropdown, NTag } from 'naive-ui';
import { STATUS_LABELS, STATUS_TAG, type IssueStatus } from '@/api/issues';

const props = defineProps<{
  issueKey: string;
  status: IssueStatus;
  editable: boolean;
  saving?: boolean;
}>();
const emit = defineEmits<{
  change: [status: IssueStatus];
  editing: [open: boolean];
}>();

const open = ref(false);
const options = computed(() => (Object.keys(STATUS_LABELS) as IssueStatus[]).map((status) => ({
  key: status,
  label: STATUS_LABELS[status]
})));

function updateOpen(value: boolean) {
  open.value = value;
  emit('editing', value);
}
function selectStatus(key: string | number) {
  if (props.saving || !props.editable || !(key in STATUS_LABELS)) return;
  const status = key as IssueStatus;
  if (status !== props.status) emit('change', status);
}
function renderLabel(option: { key?: string | number }) {
  const status = option.key as IssueStatus;
  if (!(status in STATUS_LABELS)) return null;
  return h('span', { style: 'display:flex;align-items:center;justify-content:space-between;width:100%;line-height:1;gap:12px' }, [
    h(NTag, { size: 'small', type: STATUS_TAG[status], bordered: false }, () => STATUS_LABELS[status]),
    status === props.status ? h('span', { style: 'font-size:13px;opacity:.65', 'aria-label': '目前狀態' }, '✓') : null
  ]);
}
</script>

<template>
  <n-dropdown
    v-if="editable"
    :show="open"
    :options="options"
    :render-label="renderLabel"
    :node-props="() => ({ class: 'issue-status-option' })"
    :disabled="saving"
    :width="184"
    trigger="click"
    placement="bottom-start"
    @update:show="updateOpen"
    @select="selectStatus"
  >
    <issue-menu-trigger :disabled="saving" :open="open" :label="`${issueKey} 狀態：${STATUS_LABELS[status]}，點擊變更`">
      <n-tag size="small" :type="STATUS_TAG[status]" :bordered="false">{{ STATUS_LABELS[status] }}</n-tag>
    </issue-menu-trigger>
  </n-dropdown>
  <n-tag v-else size="small" :type="STATUS_TAG[status]" :bordered="false">{{ STATUS_LABELS[status] }}</n-tag>
</template>



<style>
.issue-status-option .n-dropdown-option-body__label {
  display: flex;
  align-items: center;
  height: 100%;
  line-height: normal;
}
</style>

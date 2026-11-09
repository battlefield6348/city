<script setup lang="ts">
import './issueMenu.css';
import { ref, watch } from 'vue';
import { NDropdown } from 'naive-ui';
import { PRIORITY_LABELS, type IssuePriority } from '@/api/issues';
import { renderPriorityOption } from './issueSelectLabels';
import IssueMenuTrigger from './IssueMenuTrigger.vue';
const props = defineProps<{ issueKey: string; priority: IssuePriority; disabled?: boolean; saving?: boolean }>();
const emit = defineEmits<{ change: [priority: IssuePriority]; editing: [open: boolean] }>();
const options = (Object.keys(PRIORITY_LABELS) as IssuePriority[]).map(priority => ({
  key: priority, label: () => renderPriorityOption({ value: priority })
}));
const open = ref(false);
function setOpen(value: boolean) { open.value = value; emit('editing', value); }
function select(key: string | number) {
  if (!props.disabled && !props.saving && key !== props.priority) emit('change', key as IssuePriority);
}
watch(() => props.saving, (saving) => { if (saving) setOpen(false); });
</script>
<template>
  <div class="priority-editor" @click.stop>
    <n-dropdown :show="open" :options="options" :disabled="disabled || saving" :width="184"
      :node-props="() => ({ class: 'issue-status-option' })"
      trigger="click" placement="bottom-start" @update:show="setOpen" @select="select">
      <issue-menu-trigger :disabled="disabled || saving" :open="open" :label="`${issueKey} 優先度`">
        <component :is="renderPriorityOption({ value: priority })" />
      </issue-menu-trigger>
    </n-dropdown>
  </div>
</template>
<style scoped>
.priority-editor { width: var(--iini-col-priority); flex: 0 0 var(--iini-col-priority); }
</style>

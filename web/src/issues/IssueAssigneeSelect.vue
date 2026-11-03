<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NSelect, type SelectOption } from 'naive-ui';
import { useAuthStore } from '@/stores/auth';
import PersonLabel from '@/issues/PersonLabel.vue';
import { usePersonLabel } from '@/issues/usePersonLabel';
import { usePeopleStore } from '@/stores/people';

const props = defineProps<{ issueKey: string; assigneeId: number | null; saving: boolean }>();
const emit = defineEmits<{ change: [id: number | null]; editing: [open: boolean] }>();
const auth = useAuthStore();
const people = usePeopleStore();
const { renderPersonLabel } = usePersonLabel();
const open = ref(false);
const options = computed<SelectOption[]>(() => {
  const list: SelectOption[] = [...people.assigneeOptions];
  if (props.assigneeId !== null && !list.some((o) => o.value === props.assigneeId)) {
    const why = people.people.find((p) => p.id === props.assigneeId)?.active ? '檢視者' : '停用';
    list.unshift({ label: `${people.nameOf(props.assigneeId)}（${why}）`, value: props.assigneeId, disabled: true });
  }
  return auth.user ? [{ label: '指派給我', value: 'self', disabled: props.assigneeId === auth.user.id }, ...list] : list;
});
function setOpen(value: boolean) {
  open.value = value;
  emit('editing', value);
}
function change(value: number | 'self' | null) {
  const id = value === 'self' ? auth.user?.id ?? null : value;
  if (props.saving || !auth.canEdit) return;
  emit('change', id);
  setOpen(false);
}
watch(() => props.saving, (saving) => { if (saving) setOpen(false); });
</script>

<template>
  <div v-if="auth.canEdit" class="assignee-editor" @click.stop>
    <n-select
      :value="assigneeId"
      :options="options"
      :render-label="renderPersonLabel"
      :show="open"
      :disabled="saving"
      :loading="saving"
      :aria-label="`${issueKey} 負責人`"
      size="small"
      :bordered="false"
      clearable
      filterable
      placeholder="未指派"
      @update:show="setOpen"
      @update:value="change"
    />
  </div>
  <person-label v-else :person-id="assigneeId" />
</template>

<style scoped>
.assignee-editor {
  width: 140px;
  min-width: 140px;
  flex: 0 0 140px;
}
.assignee-editor :deep(.n-base-selection-label),
.assignee-editor :deep(.n-base-selection-tags) { background-color: transparent; }
.assignee-editor :deep(.n-base-selection-label:hover) { background-color: var(--iini-sunken); }
</style>

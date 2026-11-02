<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NButton, NSelect, type SelectOption } from 'naive-ui';
import { useAuthStore } from '@/stores/auth';
import { usePeopleStore } from '@/stores/people';

const props = defineProps<{ issueKey: string; assigneeId: number | null; saving: boolean }>();
const emit = defineEmits<{ change: [id: number | null]; editing: [open: boolean] }>();
const auth = useAuthStore();
const people = usePeopleStore();
const open = ref(false);
const options = computed<SelectOption[]>(() => {
  const list: SelectOption[] = [...people.assigneeOptions];
  if (props.assigneeId !== null && !list.some((o) => o.value === props.assigneeId)) {
    list.unshift({ label: people.nameOf(props.assigneeId), value: props.assigneeId, disabled: true });
  }
  return list;
});
function setOpen(value: boolean) {
  open.value = value;
  emit('editing', value);
}
function change(id: number | null) {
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
      :show="open"
      :disabled="saving"
      :loading="saving"
      :aria-label="`${issueKey} 負責人`"
      size="small"
      clearable
      filterable
      placeholder="未指派"
      @update:show="setOpen"
      @update:value="change"
    />
    <n-button v-if="auth.user && assigneeId !== auth.user.id" text size="tiny" :disabled="saving" @click="change(auth.user!.id)">指派給我</n-button>
  </div>
  <span v-else>{{ people.nameOf(assigneeId) }}</span>
</template>

<style scoped>
.assignee-editor { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; min-width: 140px; }
</style>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import IssueSearchMenu, { type ChoiceOption } from './IssueSearchMenu.vue';
import { useAuthStore } from '@/stores/auth';
import PersonLabel from '@/issues/PersonLabel.vue';
import { usePeopleStore } from '@/stores/people';

const props = defineProps<{ issueKey: string; assigneeId: number | null; saving: boolean }>();
const emit = defineEmits<{ change: [id: number | null]; editing: [open: boolean] }>();
const auth = useAuthStore();
const people = usePeopleStore();
const open = ref(false);
const options = computed<ChoiceOption[]>(() => {
  const list: ChoiceOption[] = [...people.assigneeOptions];
  if (props.assigneeId !== null && !list.some((o) => o.value === props.assigneeId)) {
    const why = people.people.find((p) => p.id === props.assigneeId)?.active ? '檢視者' : '停用';
    list.unshift({ label: `${people.nameOf(props.assigneeId)}（${why}）`, value: props.assigneeId, disabled: true });
  }
  return list;
});
const shortcuts = computed(() => auth.user
  ? [{ label: '指派給我', value: 'self', disabled: props.assigneeId === auth.user.id }] : []);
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
    <issue-search-menu :value="assigneeId" :options="options" :shortcuts="shortcuts" :saving="saving" label="負責人" clearable clear-label="未指派" keep-order
      @editing="setOpen" @change="(value) => change(value as number | 'self' | null)">
      <person-label v-if="assigneeId !== null" :person-id="assigneeId" />
      <span v-else class="unassigned">未指派</span>
      <template #option="{ option }">
        <person-label v-if="typeof option.value === 'number'" :person-id="option.value" :label="option.label" />
        <span v-else>{{ option.label }}</span>
      </template>
    </issue-search-menu>
  </div>
  <person-label v-else :person-id="assigneeId" />
</template>

<style scoped>
.assignee-editor {
  width: 140px;
  min-width: 140px;
  flex: 0 0 140px;
}
.unassigned { color: var(--iini-text-muted); }
</style>

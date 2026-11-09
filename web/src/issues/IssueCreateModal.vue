<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { NButton, NCollapse, NCollapseItem, NForm, NFormItem, NInput, NModal, NSelect, NSpace, useMessage, type InputInst } from 'naive-ui';
import IssueTypeHelp from '@/guide/IssueTypeHelp.vue';
import { api } from '@/api/client';
import { PRIORITY_LABELS, TYPE_LABELS, parentTypesFor, toOptions, type IssueDetail, type IssueSummary, type IssueType, type IssuePriority } from '@/api/issues';
import { SPRINT_TYPES } from '@/api/sprints';
import { useSprintsStore } from '@/stores/sprints';
import { useAuthStore } from '@/stores/auth';
import { usePersonLabel } from '@/issues/usePersonLabel';
import { renderPriorityOption } from '@/issues/issueSelectLabels';
import { usePeopleStore } from '@/stores/people';

const show = defineModel<boolean>('show', { required: true });
// 從某張工單的詳情「新增」進來時，類型與父層先填好、類型只能選這張工單底下可以放的（S81）；沒給就是一般的新增單
const props = defineProps<{ presetType?: IssueType; presetParent?: string; types?: readonly IssueType[] }>();
const typeOptions = computed(() => toOptions(TYPE_LABELS).filter((o) => !props.types || (props.types as readonly string[]).includes(String(o.value))));
const emit = defineEmits<{ created: [issue: IssueDetail, keepOpen: boolean] }>();
const message = useMessage();
const people = usePeopleStore();
const { renderPersonLabel } = usePersonLabel();
const auth = useAuthStore();
const assigneeOptions = computed(() => auth.user ? [{ label: '指派給我', value: 'self', disabled: form.assignee_id === auth.user.id }, ...people.assigneeOptions] : people.assigneeOptions);
function setAssignee(value: number | 'self' | null) { form.assignee_id = value === 'self' ? auth.user?.id ?? null : value; }
const titleInput = ref<InputInst | null>(null);
const form = reactive({
  type: 'story' as IssueType,
  summary: '',
  parent_key: null as string | null,
  assignee_id: null as number | null,
  priority: 'medium' as IssuePriority,
  sprint_id: null as number | null
});
const saving = ref(false);
const sprintStore = useSprintsStore();
const candidates = ref<IssueSummary[]>([]);
const canSprint = computed(() => (SPRINT_TYPES as readonly string[]).includes(form.type));
const sprintOptions = computed(() => sprintStore.list.filter((s) => s.state !== 'closed').map((s) => ({ label: s.name, value: s.id })));
const parentOptions = computed(() => candidates.value.map((i) => ({ label: `${i.key} ${i.summary}`, value: i.key })));
let candidateSeq = 0;
/** 回傳這次載入是不是最新的一次；被後來的請求取代時不更新候選，呼叫端也不該拿 `candidates` 做判斷（那還是舊類型的清單） */
async function loadCandidates(): Promise<boolean> {
  const seq = ++candidateSeq;
  const allowed = parentTypesFor(form.type);
  const list = allowed.length ? await api<IssueSummary[]>('GET', `/issues?type=${allowed.join(',')}`) : [];
  if (seq !== candidateSeq) return false;
  candidates.value = list;
  return true;
}
watch(show, (v) => {
  if (!v) return;
  const type = props.presetType ?? 'story';
  Object.assign(form, { type, summary: '', parent_key: props.presetParent ?? null, assignee_id: null, priority: 'medium', sprint_id: null });
  Promise.all([loadCandidates(), people.ensure(), sprintStore.ensure()])
    .catch((e) => message.error((e as Error).message));
}, { immediate: true }); // 元件掛上來時 show 就已經是 true（詳情的「新增 Sub-task」第一次開時才掛載）也要初始化
// 類型一變就重抓父層候選；原本選的父層還在候選裡就留著（大型工作底下新增時，在 Story／Task／Bug／Feature 之間換類型不用重選），不在了才清掉
watch(() => form.type, async () => {
  if (!canSprint.value) form.sprint_id = null;
  try {
    if (await loadCandidates() && form.parent_key && !candidates.value.some((c) => c.key === form.parent_key)) form.parent_key = null;
  } catch (e) {
    message.error((e as Error).message);
  }
});
async function save(keepOpen = false) {
  if (saving.value) return;
  if (!form.summary.trim()) {
    message.error('請填寫標題');
    titleInput.value?.focus();
    return;
  }
  if (form.type === 'subtask' && !form.parent_key) {
    message.error('Sub-task 必須選擇父層');
    return;
  }
  saving.value = true;
  try {
    const issue = await api<IssueDetail>('POST', '/issues', { ...form, summary: form.summary.trim() });
    message.success(`已建立 ${issue.key}`);
    if (keepOpen) form.summary = '';
    else show.value = false;
    emit('created', issue, keepOpen);
  } catch (e) {
    message.error((e as Error).message);
  } finally {
    saving.value = false;
    if (keepOpen && show.value) {
      await nextTick();
      titleInput.value?.focus();
    }
  }
}
</script>

<template>
  <n-modal v-model:show="show" preset="card" :title="presetParent ? `新增工單（${presetParent} 底下）` : '新增工單'" :mask-closable="!saving" :close-on-esc="!saving" :closable="!saving" style="max-width: 480px" @after-enter="titleInput?.focus()">
    <n-form :disabled="saving" @submit.prevent="save(false)">
      <n-form-item label="類型"><n-select v-model:value="form.type" aria-label="新增類型" :options="typeOptions" /></n-form-item>
      <issue-type-help :type="form.type" mode="choice" />
      <n-form-item label="標題"><n-input ref="titleInput" v-model:value="form.summary" maxlength="255" aria-label="標題" /></n-form-item>
      <n-form-item v-if="form.type !== 'epic'" :label="form.type === 'subtask' ? '父層（必填）' : '父層（選填）'">
        <n-select v-model:value="form.parent_key" aria-label="新增父層" :options="parentOptions" filterable clearable />
      </n-form-item>
      <n-collapse>
        <n-collapse-item title="更多欄位（選填）" name="optional">
          <n-form-item label="負責人"><n-select :value="form.assignee_id" :options="assigneeOptions" :render-label="renderPersonLabel" @update:value="setAssignee" clearable filterable placeholder="未指派" aria-label="新增負責人" /></n-form-item>
          <n-form-item label="優先度"><n-select v-model:value="form.priority" :options="toOptions(PRIORITY_LABELS)" :render-label="renderPriorityOption" aria-label="新增優先度" /></n-form-item>
          <n-form-item v-if="canSprint" label="Sprint"><n-select v-model:value="form.sprint_id" :options="sprintOptions" clearable placeholder="Backlog" aria-label="新增 Sprint" /></n-form-item>
        </n-collapse-item>
      </n-collapse>
      <n-space justify="end" style="margin-top: 20px">
        <n-button :disabled="saving" @click="save(true)">建立並繼續新增</n-button>
        <n-button type="primary" attr-type="submit" :loading="saving">建立</n-button>
      </n-space>
    </n-form>
  </n-modal>
</template>

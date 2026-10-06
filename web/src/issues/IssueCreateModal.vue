<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { NButton, NForm, NFormItem, NInput, NModal, NSelect, useMessage } from 'naive-ui';

import { api } from '@/api/client';
import { TYPE_LABELS, parentTypesFor, toOptions, type IssueDetail, type IssueSummary, type IssueType } from '@/api/issues';

const show = defineModel<boolean>('show', { required: true });
const emit = defineEmits<{ created: [issue: IssueDetail] }>();
const message = useMessage();

const form = reactive({ type: 'story' as IssueType, summary: '', parent_key: null as string | null });
const saving = ref(false);

// 父層候選直接向後端查能掛的類型（不受清單篩選影響），換類型時重查
const candidates = ref<IssueSummary[]>([]);
async function loadCandidates() {
  const allowed = parentTypesFor(form.type);
  candidates.value = allowed.length ? await api<IssueSummary[]>('GET', `/issues?type=${allowed.join(',')}`) : [];
}

watch(show, (v) => {
  if (v) {
    Object.assign(form, { type: 'story', summary: '', parent_key: null });
    loadCandidates().catch((e) => message.error((e as Error).message));
  }
});
// 換類型後原本選的父層可能不合法
watch(
  () => form.type,
  () => {
    form.parent_key = null;
    loadCandidates().catch((e) => message.error((e as Error).message));
  }
);

const parentOptions = computed(() => candidates.value.map((i) => ({ label: `${i.key} ${i.summary}`, value: i.key })));

async function save() {
  saving.value = true;
  try {
    const issue = await api<IssueDetail>('POST', '/issues', { ...form });
    message.success(`已建立 ${issue.key}`);
    show.value = false;
    emit('created', issue);
  } catch (e) {
    message.error((e as Error).message);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <n-modal v-model:show="show" preset="card" title="新增單" style="max-width: 480px">
    <n-form @submit.prevent="save">
      <n-form-item label="類型">
        <n-select v-model:value="form.type" :options="toOptions(TYPE_LABELS)" />
      </n-form-item>
      <n-form-item label="標題">
        <n-input v-model:value="form.summary" maxlength="255" />
      </n-form-item>
      <n-form-item v-if="form.type !== 'epic'" :label="form.type === 'subtask' ? '父層（必填）' : '父層（選填）'">
        <n-select v-model:value="form.parent_key" :options="parentOptions" filterable clearable />
      </n-form-item>
      <n-button type="primary" attr-type="submit" block :loading="saving">建立</n-button>
    </n-form>
  </n-modal>
</template>

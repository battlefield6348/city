<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { NButton, useMessage } from 'naive-ui';
import IssueMultiSelectMenu from '@/issues/IssueMultiSelectMenu.vue';
import { api } from '@/api/client';
import type { DeploymentState } from '@/api/deployments';
import { useAuthStore } from '@/stores/auth';
import { onDataChange } from '@/realtime';
const props = defineProps<{ issueKey: string; status: string; parentKey: string | null }>();
const deployable = () => props.status === 'in_review' || props.status === 'done'; // 跟後端 deployableStatuses 一致（S155）
const auth = useAuthStore(); const message = useMessage();
const state = ref<DeploymentState | null>(null); const loading = ref(false); const saving = ref(false); const error = ref('');
let seq = 0; let disposed = false; let pending = false;
async function load() {
  if (saving.value) { pending = true; return; }
  const request = ++seq; loading.value = true; error.value = '';
  try { const data = await api<DeploymentState>('GET', `/issues/${props.issueKey}/deployments`); if (!disposed && request === seq) state.value = data; }
  catch (e) { if (!disposed && request === seq) error.value = (e as Error).message; }
  finally { if (request === seq) loading.value = false; }
}
watch(() => [props.issueKey, props.status, props.parentKey], () => { state.value = null; void load(); }, { immediate: true });
async function save(ids: number[]) {
  if (saving.value || !auth.canEdit || !deployable()) return;
  const key = props.issueKey; saving.value = true; seq++; loading.value = false;
  try { const data = await api<DeploymentState>('PUT', `/issues/${key}/deployments`, { environment_ids: ids.filter(id => id !== 0), not_required: ids.includes(0) }); if (key === props.issueKey && !disposed) { state.value = data; message.success('已更新部署環境'); } }
  catch (e) { if (!disposed) { message.error((e as Error).message); pending = true; } }
  finally { saving.value = false; if (pending && !disposed) { pending = false; void load(); } }
}
const off = onDataChange(() => { if (!disposed) void load(); }, ['issues']);
onBeforeUnmount(() => { disposed = true; seq++; off(); });
</script>
<template>
  <div class="issue-deployments" data-testid="issue-deployments">
    <p v-if="error" role="alert">{{ error }} <n-button size="tiny" @click="load">重試</n-button></p>
    <template v-else>
      <issue-multi-select-menu :value="state?.environment_ids ?? []" allow-not-required :not-required="state?.not_required" :options="state?.environments.map(e => ({ label: e.name, value: e.id })) ?? []" :times="state?.deployed_at ?? {}" :editable="auth.canEdit" :saving="saving" :loading="loading" :disabled="!deployable() || !state?.epic_key" :label="`${issueKey} 部署環境`" @change="save" />
      <p v-if="!deployable()">In Review 或 Done 後才能選擇；既有部署紀錄會保留。</p>
      <p v-else-if="state && !state.epic_key">請先將工單歸到 Epic（專案）。</p>
      <p v-else-if="state && !state.environments.length">需要部署時，請先在所屬 Epic 設定環境；也可以選擇「不需部署」。</p>
    </template>
  </div>
</template>
<style scoped>
p { margin: 5px 0; font-size: 12px; line-height: 1.6; color: var(--iini-text-muted); }
.issue-deployments { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; min-width: 0; }
</style>

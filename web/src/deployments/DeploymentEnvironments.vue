<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { NButton, NEmpty, NForm, NFormItem, NInput, NModal, NPopconfirm, NSpin, useMessage } from 'naive-ui';
import IssueDetailRow from '@/issues/IssueDetailRow.vue';
import IssueSectionHeading from '@/issues/IssueSectionHeading.vue';
import { api } from '@/api/client';
import type { DeploymentEnvironment } from '@/api/deployments';
import { useAuthStore } from '@/stores/auth';
import { onDataChange } from '@/realtime';
const props = withDefaults(defineProps<{ epicKey: string; showHeading?: boolean }>(), { showHeading: true });
const emit = defineEmits<{ changed: [] }>();
const auth = useAuthStore();
const message = useMessage();
const environments = ref<DeploymentEnvironment[]>([]);
const name = ref(''); const url = ref(''); const editing = ref<number | null>(null);
const showForm = ref(false);
const loading = ref(false); const saving = ref(false); const error = ref('');
let seq = 0; let disposed = false;
async function load() {
  if (saving.value) return;
  const request = ++seq; loading.value = true; error.value = '';
  try { const data = await api<DeploymentEnvironment[]>('GET', `/issues/${props.epicKey}/environments`); if (!disposed && request === seq) environments.value = data; }
  catch (e) { if (!disposed && request === seq) error.value = (e as Error).message; }
  finally { if (request === seq) loading.value = false; }
}
function cancel() { showForm.value = false; editing.value = null; name.value = ''; url.value = ''; }
function openCreate() { cancel(); showForm.value = true; }
watch(() => props.epicKey, () => { environments.value = []; cancel(); void load(); }, { immediate: true });
function edit(env: DeploymentEnvironment) { editing.value = env.id; name.value = env.name; url.value = env.url; showForm.value = true; }
async function save() {
  if (!auth.canEdit || saving.value || !name.value.trim()) return;
  const key = props.epicKey; saving.value = true; seq++; loading.value = false;
  try {
    await api(editing.value ? 'PATCH' : 'POST', `/issues/${key}/environments${editing.value ? `/${editing.value}` : ''}`, { name: name.value.trim(), url: url.value.trim() });
    if (disposed || key !== props.epicKey) return;
    cancel(); message.success('已儲存部署環境'); emit('changed');
  } catch (e) { if (!disposed) message.error((e as Error).message); }
  finally { saving.value = false; if (!disposed) void load(); }
}
async function remove(env: DeploymentEnvironment) {
  if (!auth.canEdit || saving.value) return;
  const key = props.epicKey; saving.value = true; seq++; loading.value = false;
  try { await api('DELETE', `/issues/${key}/environments/${env.id}`); if (key === props.epicKey && !disposed) { if (editing.value === env.id) cancel(); emit('changed'); message.success('已刪除部署環境'); } }
  catch (e) { if (!disposed) message.error((e as Error).message); }
  finally { saving.value = false; if (!disposed) void load(); }
}
const off = onDataChange(() => { if (!disposed) void load(); }, ['issues']);
onBeforeUnmount(() => { disposed = true; seq++; off(); });
</script>
<template>
  <section class="environment-manager" aria-label="管理部署環境">
    <issue-section-heading v-if="showHeading" title="部署環境" :count="environments.length || undefined">
      <template #action><router-link class="tracking-link" :to="{ name: 'deployments', query: { epic: epicKey } }">查看部署追蹤 ↗</router-link><n-button v-if="auth.canEdit" size="tiny" quaternary :disabled="saving" @click="openCreate">＋ 新增環境</n-button></template>
    </issue-section-heading>
    <div v-else-if="auth.canEdit" class="environment-actions"><n-button size="small" :disabled="saving" @click="openCreate">新增環境</n-button></div>
    <n-spin :show="loading">
      <p v-if="error" role="alert">{{ error }} <n-button size="tiny" @click="load">重試</n-button></p>
      <n-empty v-else-if="!environments.length && !loading" description="沒有部署環境" size="small" />
      <ul class="environment-list">
        <li v-for="env in environments" :key="env.id">
          <issue-detail-row>
          <span class="environment-name" :title="env.name">{{ env.name }}</span>
          <a v-if="env.url" class="environment-url" :href="env.url" :title="env.url" target="_blank" rel="noopener noreferrer">{{ env.url }} ↗</a>
          <span v-else class="environment-url environment-muted">未填網址</span>
          <span v-if="auth.canEdit" class="environment-row-actions">
          <n-button size="tiny" quaternary :disabled="saving" :aria-label="`編輯 ${env.name}`" @click="edit(env)">編輯</n-button><n-popconfirm @positive-click="remove(env)"><template #trigger><n-button size="tiny" quaternary :disabled="saving" :aria-label="`刪除 ${env.name}`">刪除</n-button></template>確定刪除「{{ env.name }}」？已有部署紀錄的環境會保留。</n-popconfirm>
          </span>
          </issue-detail-row>
        </li>
      </ul>
    </n-spin>
    <n-modal v-model:show="showForm" preset="card" :title="editing ? '編輯部署環境' : '新增部署環境'" :mask-closable="!saving" :close-on-esc="!saving" :closable="!saving" style="width: 440px; max-width: calc(100vw - 32px)">
    <n-form v-if="auth.canEdit" :disabled="saving" @submit.prevent="save">
      <n-form-item label="環境名稱"><n-input v-model:value="name" :disabled="saving" maxlength="80" placeholder="例如：測試站、正式站" :input-props="{ 'aria-label': '部署環境名稱' }" /></n-form-item>
      <n-form-item label="網址（選填）"><n-input v-model:value="url" :disabled="saving" maxlength="2048" placeholder="https://test.example.com" :input-props="{ 'aria-label': '部署環境網址' }" /></n-form-item>
      <div class="environment-form-actions"><n-button size="small" :disabled="saving" @click="cancel">取消</n-button><n-button size="small" attr-type="submit" :disabled="saving || !name.trim()" :loading="saving">{{ editing ? '儲存' : '新增' }}</n-button></div>
    </n-form>
    </n-modal>
  </section>
</template>
<style scoped>
.tracking-link { margin-right: 12px; color: var(--iini-text-muted); font-size: 12px; text-decoration: none; }
.tracking-link:hover { color: var(--iini-accent); text-decoration: underline; }
.environment-actions { display: flex; justify-content: flex-end; margin-bottom: 8px; }
.environment-list { list-style: none; padding: 0; margin: 0; }
.environment-name { flex: 0 0 9ch; font-family: monospace; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.environment-url { flex: 1; min-width: 0; margin-left: 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--iini-accent); }
.environment-muted { color: var(--iini-text-muted); font-size: 13px; }
.environment-row-actions { display: flex; align-items: center; gap: 4px; flex: none; }
.environment-form-actions { display: flex; justify-content: flex-end; gap: 8px; }
</style>

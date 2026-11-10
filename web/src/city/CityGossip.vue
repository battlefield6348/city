<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { NButton, NCheckbox, NInput, NModal, NPopconfirm, useMessage } from 'naive-ui';
import { api } from '@/api/client';
import { useAuthStore } from '@/stores/auth';
import { gossipPopulation } from './leisure';
interface Entry { id: number; body: string }
interface Page { items: Entry[]; total: number; next_before: number }
const emit = defineEmits<{ close: []; count: [n: number] }>();
const auth = useAuthStore(); const message = useMessage();
const entries = ref<Entry[]>([]); const total = ref(0); const next = ref(0);
const body = ref(''); const agreed = ref(false); const loading = ref(false); const saving = ref(false); const error = ref('');
let disposed = false; let timer: ReturnType<typeof setInterval>;
async function load(more = false) {
  if (loading.value) return;
  loading.value = true; error.value = '';
  try {
    const p = await api<Page>('GET', `/city/gossip${more && next.value ? `?before=${next.value}` : ''}`);
    if (disposed) return;
    entries.value = more ? [...entries.value, ...p.items] : p.items; total.value = p.total; next.value = p.next_before; emit('count', p.total);
  } catch (e) { if (!disposed) error.value = (e as Error).message; }
  finally { loading.value = false; }
}
async function post() {
  if (saving.value || !body.value.trim() || !agreed.value) return;
  saving.value = true;
  try {
    await api('POST', '/city/gossip', { body: body.value.trim(), no_names: agreed.value });
    if (disposed) return;
    body.value = ''; agreed.value = false; message.success('八卦已飄上山'); await load();
  } catch (e) { if (!disposed) message.error((e as Error).message); }
  finally { saving.value = false; }
}
async function remove(id: number) {
  if (saving.value) return;
  saving.value = true;
  try { await api('DELETE', `/city/gossip/${id}`); await load(); }
  catch (e) { if (!disposed) message.error((e as Error).message); }
  finally { saving.value = false; }
}
onMounted(() => { void load(); timer = setInterval(() => { if (!next.value && !saving.value) void load(); }, 15000); });
onBeforeUnmount(() => { disposed = true; clearInterval(timer); });
</script>
<template>
  <n-modal :show="true" preset="card" title="八卦山 · 山風吹來的消息" class="gossip-modal" style="width: 580px; max-width: calc(100vw - 24px)" @update:show="!$event && emit('close')">
    <p class="gossip-intro">只說故事，不說人名。請用「某位旅人」等匿名稱呼，也不要留下綽號、職稱或其他可辨識身分的線索。</p>
    <p class="gossip-population">{{ total }} 則八卦 · {{ gossipPopulation(total).crowd }} 位吃瓜群眾 · {{ gossipPopulation(total).ghosts }} 隻遊蕩鬼魂</p>
    <form v-if="auth.canEdit" class="gossip-form" @submit.prevent="post">
      <n-input v-model:value="body" type="textarea" maxlength="300" show-count :autosize="{ minRows: 3, maxRows: 5 }" placeholder="聽說某位旅人……" :input-props="{ 'aria-label': '匿名八卦內容' }" :disabled="saving" />
      <n-checkbox v-model:checked="agreed" :disabled="saving">我確認內容不含任何人名或可辨識身分資訊</n-checkbox>
      <p class="gossip-note">對其他成員匿名；系統保留作者資料以防濫用。已知成員姓名與帳號會被阻擋，自動檢查仍可能漏掉其他人名。</p>
      <n-button attr-type="submit" :loading="saving" :disabled="!body.trim() || !agreed || saving">匿名留八卦</n-button>
    </form>
    <div class="gossip-toolbar"><n-button size="small" :loading="loading" @click="load()">重新整理</n-button></div>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-else-if="!loading && !entries.length">山上還很安靜，第一陣八卦風會從哪裡吹來呢？</p>
    <ol class="gossip-list">
      <li v-for="entry in entries" :key="entry.id"><span class="gossip-author">山中傳聞</span><p>{{ entry.body }}</p>
        <n-popconfirm v-if="auth.isAdmin" @positive-click="remove(entry.id)"><template #trigger><n-button size="tiny" :disabled="saving">刪除違規留言</n-button></template>確定刪除這則留言？</n-popconfirm>
      </li>
    </ol>
    <n-button v-if="next" :loading="loading" @click="load(true)">更早的八卦</n-button>
  </n-modal>
</template>
<style scoped>
.gossip-intro { line-height: 1.8; margin-top: 0; }
.gossip-population { color: var(--iini-accent); }
.gossip-form { display: grid; gap: 12px; }
.gossip-note { margin: 0; font-size: 12px; color: var(--iini-text-muted); line-height: 1.6; }
.gossip-toolbar { display: flex; justify-content: flex-end; margin: 16px 0 8px; }
.gossip-list { padding: 0; margin: 0; list-style: none; max-height: 38vh; overflow-y: auto; }
.gossip-list li { padding: 14px 0; border-top: 1px solid var(--iini-border); }
.gossip-list p { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.8; margin: 5px 0; }
.gossip-author { font-size: 12px; color: var(--iini-text-muted); }
</style>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { NButton, NInput, NModal, NPopconfirm, useMessage } from 'naive-ui';
import { api } from '@/api/client';
import { useAuthStore } from '@/stores/auth';
import { gossipPopulation } from './leisure';
interface Entry { id: number; body: string }
interface Page { items: Entry[]; total: number; next_before: number }
const emit = defineEmits<{ close: []; count: [n: number]; read: [latestId: number] }>();
const auth = useAuthStore(); const message = useMessage();
const entries = ref<Entry[]>([]); const total = ref(0); const next = ref(0);
const body = ref(''); const postedId = ref<number | null>(null); const loading = ref(false); const saving = ref(false); const error = ref('');
let disposed = false; let timer: ReturnType<typeof setInterval>;
async function load(more = false) {
  if (loading.value) return;
  loading.value = true; error.value = '';
  try {
    const p = await api<Page>('GET', `/city/gossip${more && next.value ? `?before=${next.value}` : ''}`);
    if (disposed) return;
    entries.value = more ? [...entries.value, ...p.items] : p.items; total.value = p.total; next.value = p.next_before; emit('count', p.total); if (!more) emit('read', p.items[0]?.id ?? 0);
  } catch (e) { if (!disposed) error.value = (e as Error).message; }
  finally { loading.value = false; }
}
async function post() {
  if (saving.value || !body.value.trim()) return;
  saving.value = true;
  try {
    const entry = await api<Entry>('POST', '/city/gossip', { body: body.value.trim() });
    postedId.value = entry.id;
    if (disposed) return;
    body.value = ''; message.success('八卦已飄上山'); await load();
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
  <n-modal :show="true" preset="card" title="山頂傳聞板" class="gossip-modal" style="width: 620px; max-width: calc(100vw - 24px)" @update:show="!$event && emit('close')">
    <div class="gossip-surface">
    <header class="board-heading">
      <svg width="38" height="30" viewBox="0 0 38 30" fill="none" aria-hidden="true"><path d="M2 26 13 6l7 12 5-8 11 16H2Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="m9 13 4 2 3-3M22 15l3 2 3-2" stroke="currentColor" stroke-width="1.3"/></svg>
      <div><span class="board-kicker">八卦山 · 山風吹來的消息</span><p class="gossip-population">{{ total }} 張傳聞紙條 · {{ gossipPopulation(total).crowd }} 位吃瓜群眾 · {{ gossipPopulation(total).ghosts }} 隻鬼魂</p></div>
    </header>
    <div class="noticeboard">
      <div class="gossip-toolbar"><span>山中傳聞</span><n-button text size="small" :loading="loading" @click="load()">聽聽山風</n-button></div>
      <p v-if="error" role="alert" class="board-empty">{{ error }}</p>
      <p v-else-if="!loading && !entries.length" class="board-empty">山上還很安靜。<br>寫張紙條，讓第一陣傳聞隨風而來。</p>
      <p v-else-if="loading && !entries.length" class="board-empty" role="status">山風正在捎來消息……</p>
      <ol class="gossip-list" aria-label="山中傳聞">
        <li v-for="entry in entries" :key="entry.id" class="rumor-paper" :class="{ 'rumor-paper--new': postedId === entry.id }">
          <span class="paper-pin" aria-hidden="true" /><span class="gossip-author">不具名的山中傳聞</span><p>{{ entry.body }}</p>
          <n-popconfirm v-if="auth.isAdmin" @positive-click="remove(entry.id)"><template #trigger><n-button text size="tiny" :disabled="saving" class="remove-paper">取下紙條</n-button></template>確定刪除這則留言？</n-popconfirm>
        </li>
      </ol>
      <n-button v-if="next" text :loading="loading" @click="load(true)" class="older-rumors">翻看更早的紙條</n-button>
    </div>
    <form v-if="auth.canEdit" class="gossip-form" @submit.prevent="post">
      <label class="compose-heading" for="gossip-body">留張紙條給山風</label>
      <n-input v-model:value="body" type="textarea" maxlength="300" show-count :autosize="{ minRows: 2, maxRows: 4 }" placeholder="聽說某位旅人……" :input-props="{ id: 'gossip-body', 'aria-label': '匿名八卦內容' }" :disabled="saving" />
      <div class="compose-footer"><span>只說故事，不留人名。</span><n-button attr-type="submit" :loading="saving" :disabled="!body.trim() || saving" class="post-paper">讓山風捎去</n-button></div>
    </form>
    <aside class="gossip-fineprint" aria-label="留言提醒">
      <p class="gossip-disclaimer">山中傳聞，聽聽就好。<br>別急著對號入座，吃瓜也別傷人。</p>
      <details class="gossip-details"><summary>匿名與留言說明</summary><p class="gossip-note">請用「某位旅人」等匿名稱呼，不留姓名、綽號或職稱。對其他成員匿名；系統保留作者資料並阻擋已知姓名與帳號，自動檢查仍可能漏掉其他身分線索。</p></details>
    </aside>
    </div>
  </n-modal>
</template>
<style scoped>
.gossip-surface { --paper: #f8f0d9; --paper-alt: #eaf0dc; --paper-ink: #394336; --paper-muted: #73745b; --board: #6d6451; }
.board-heading { display: flex; align-items: center; gap: 12px; color: var(--iini-text-muted); margin-bottom: 16px; }
.board-kicker { font-size: 12px; letter-spacing: .08em; }
.gossip-population { margin: 5px 0 0; font-size: 12px; }
.noticeboard { background: var(--board); padding: 14px; border: 5px solid #817159; border-radius: 5px; box-shadow: inset 0 2px 8px #0003; }
.gossip-toolbar { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; color: #f2e9d4; font-size: 12px; }
.gossip-toolbar :deep(button) { color: #f2e9d4; }
.gossip-list { display: grid; gap: 14px; padding: 4px 2px 6px; margin: 0; list-style: none; max-height: 32vh; overflow-y: auto; }
.rumor-paper { position: relative; padding: 18px 18px 13px; color: var(--paper-ink); background: var(--paper); box-shadow: 0 3px 4px #0003; border-radius: 1px 1px 8px 1px; }
.rumor-paper:nth-child(3n + 2) { background: var(--paper-alt); }
.rumor-paper:nth-child(3n) { background: #efe0c8; }
.paper-pin { position: absolute; width: 7px; height: 7px; top: 7px; left: 50%; border-radius: 50%; background: #a85845; box-shadow: 0 1px 2px #0005; }
.gossip-author { color: var(--paper-muted); font-size: 11px; letter-spacing: .04em; }
.rumor-paper p { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.8; margin: 7px 0 0; font-size: 14px; }
.remove-paper { margin-top: 8px; color: var(--paper-muted); }
.board-empty { text-align: center; color: #f2e9d4; padding: 16px; line-height: 1.9; }
.older-rumors { color: #f2e9d4; margin-top: 10px; }
.gossip-form { display: grid; gap: 9px; margin-top: 20px; }
.compose-heading { color: var(--iini-text-strong); font-size: 13px; font-weight: 600; }
.compose-footer { display: flex; align-items: center; justify-content: space-between; gap: 12px; color: var(--iini-text-muted); font-size: 12px; }
.gossip-fineprint { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--iini-border); }
.gossip-disclaimer { margin: 0; color: var(--iini-text-muted); font-size: 12px; line-height: 1.8; flex: 1; }
.gossip-details { flex: 0 1 46%; font-size: 12px; color: var(--iini-text-muted); }
.gossip-details summary { cursor: pointer; text-align: right; line-height: 1.8; }
.gossip-details[open] summary { margin-bottom: 8px; }
.gossip-details summary:focus-visible { outline: 2px solid var(--iini-accent); outline-offset: 3px; }
@media (max-width: 480px) { .gossip-fineprint { flex-direction: column; gap: 8px; } .gossip-details { width: 100%; } .gossip-details summary { text-align: left; } }
.gossip-note { margin: 0; font-size: 11px; color: var(--iini-text-muted); line-height: 1.7; }
.rumor-paper--new { animation: paper-arrive .45s ease-out; }
@keyframes paper-arrive { from { opacity: 0; transform: translateY(-12px) rotate(-1deg); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .rumor-paper--new { animation: none; } }
@media (max-width: 480px) { .noticeboard { padding: 10px; } .gossip-population { line-height: 1.7; } }
</style>

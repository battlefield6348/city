<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { api } from '@/api/client';
interface Entry { id: number; body: string }
interface Page { items: Entry[]; total: number; next_before: number }
const emit = defineEmits<{ read: [id: number]; count: [total: number] }>();
const entries = ref<Entry[]>([]), selected = ref<Entry | null>(null);
const loading = ref(false), error = ref(''), next = ref(0);
let disposed = false, timer: ReturnType<typeof setInterval>;
async function load(more = false) {
  if (loading.value) return;
  loading.value = true; error.value = '';
  try {
    const page = await api<Page>('GET', `/city/gossip${more && next.value ? `?before=${next.value}` : ''}`);
    if (disposed) return;
    entries.value = more ? [...entries.value, ...page.items] : page.items;
    next.value = page.next_before;
    if (selected.value && !entries.value.some(e => e.id === selected.value!.id)) selected.value = null;
    emit('count', page.total);
    if (!more) emit('read', page.items[0]?.id ?? 0);
  } catch (e) { if (!disposed) error.value = (e as Error).message; }
  finally { loading.value = false; }
}
const titleOf = (body: string) => body.split('\n').find(line => line.trim())?.trim() ?? body;
onMounted(() => { void load(); timer = setInterval(() => { if (!next.value) void load(); }, 15000); });
onBeforeUnmount(() => { disposed = true; clearInterval(timer); });
</script>
<template>
  <div class="gossip-reader" data-testid="gossip-reader">
    <header class="bbs-title"><strong>八卦板</strong><span>Gossiping</span></header>
    <div class="bbs-bar"><span>看板文章</span><button type="button" :disabled="loading" @click="load()">{{ loading ? '讀取中' : '更新' }}</button></div>
    <p v-if="error" class="bbs-error" role="alert">{{ error }}</p>
    <template v-if="selected">
      <button type="button" class="article-back" @click="selected = null">‹ 回文章列表</button>
      <article class="bbs-article"><div class="article-meta">作者　山中旅人<br>看板　八卦板</div><h3>{{ titleOf(selected.body) }}</h3><p>{{ selected.body }}</p></article>
    </template>
    <template v-else>
      <div class="bbs-columns"><span>文章</span><span>匿名傳聞</span></div>
      <p v-if="!loading && !entries.length" class="bbs-empty">目前沒有文章</p>
      <ol class="bbs-list">
        <li v-for="entry in entries" :key="entry.id"><button type="button" @click="selected = entry"><span class="bbs-mark" aria-hidden="true">›</span><span class="bbs-row"><span class="bbs-subject">{{ titleOf(entry.body) }}</span><span class="bbs-author">山中旅人</span></span></button></li>
      </ol>
      <button v-if="next" type="button" class="bbs-more" :disabled="loading" @click="load(true)">更早的文章</button>
    </template>
    <p class="bbs-footer">想發文？到八卦山的告示牌留張紙條。</p>
  </div>
</template>
<style scoped>
.gossip-reader { background: var(--iini-card); color: var(--iini-text-strong); min-height: 300px; padding-bottom: 12px; font: 12px/1.65 ui-monospace, SFMono-Regular, Consolas, monospace; }
.bbs-title { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; padding: 8px 10px; color: var(--iini-text-strong); background: var(--iini-sunken); }
.bbs-title strong { font-size: 15px; letter-spacing: .15em; }
.bbs-title > span { color: var(--iini-text-muted); font-size: 10px; }
.bbs-bar { display: flex; justify-content: space-between; padding: 5px 10px; color: var(--iini-text-muted); background: var(--iini-sunken); }
button { font: inherit; cursor: pointer; }
.bbs-bar button, .article-back, .bbs-more { border: 0; background: none; color: var(--iini-accent); padding: 0; }
button:focus-visible { outline: 2px solid var(--iini-accent); outline-offset: -2px; }
.bbs-columns { display: flex; gap: 12px; padding: 6px 10px; color: var(--iini-text-muted); border-bottom: 1px solid var(--iini-border); font-size: 10px; }
.bbs-list { padding: 0; margin: 0; list-style: none; }
.bbs-list button { width: 100%; display: flex; gap: 8px; padding: 10px; border: 0; border-bottom: 1px solid var(--iini-border); background: none; color: inherit; text-align: left; }
.bbs-list button:hover { background: var(--iini-sunken); }
.bbs-mark { color: var(--iini-accent); }
.bbs-row { min-width: 0; }
.bbs-subject { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; color: var(--iini-text-strong); }
.bbs-author { color: var(--iini-text-muted); font-size: 10px; }
.bbs-footer { margin: 16px 10px 0; color: var(--iini-text-muted); font-size: 11px; }
.article-back, .bbs-more { margin: 10px; }
.bbs-article { padding: 0 10px; }
.article-meta { color: var(--iini-text-muted); padding: 8px 0; border-bottom: 1px solid var(--iini-border); }
.bbs-article h3 { font-size: 13px; color: var(--iini-text-strong); overflow-wrap: anywhere; }
.bbs-article p { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.9; }
.bbs-error { margin: 8px 10px; color: var(--iini-error); }
.bbs-empty { padding: 16px 10px; color: var(--iini-text-muted); }
</style>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { momentBoost, readStories, type Profile } from './social';
import { usePeachBack } from './navigation';
import { catalog, localMoment, type Post } from './localMoment';

const props = defineProps<{ account: number | null; minute: number; weather: 'rain' | 'snow' | 'clear' }>();
const store = localMoment(props.account);
const profiles: Profile[] = catalog.profiles;
const posts = ref<Post[]>([]);
const mode = ref<'feed'|'saved'>('feed');
const detail = ref<Post | null>(null);
const replies = ref<Post[]>([]);
const query = ref('');
const comment = ref('');
const author = (p: Post) => p.npcId ? profiles.find(n => n.id === p.npcId)?.name ?? p.npcId : p.name;
const visible = computed(() => {
  const term = query.value.trim().toLowerCase();
  const matches = posts.value.filter(p => !term || `${author(p)} ${p.body}`.toLowerCase().includes(term));
  if (mode.value !== 'feed') return matches;
  const score = (p: Post) => momentBoost(p.body, props.weather, props.minute);
  return matches.sort((a,b) => score(b) - score(a) || b.id - a.id);
});
const personal = computed(() => {
  if (mode.value !== 'feed' || query.value) return [];
  const chats = readStories(props.account);
  return profiles.flatMap(p => {
    const text = p.nodes[chats[p.id]?.node ?? '']?.moment;
    return text ? [{ name: p.name, text, id: p.id }] : [];
  });
});
function load() { posts.value = store.feed(props.minute, mode.value === 'saved'); }
function back() {
  if (detail.value) { detail.value = null; comment.value = ''; return true; }
  if (mode.value === 'saved') { change('feed'); return true; }
  return false;
}
usePeachBack(back);
function change(next: typeof mode.value) { detail.value = null; mode.value = next; load(); }
function marker(p: Post, kind: 'like'|'bookmark'|'hide') { store.marker(p.id, kind); load(); }
function open(p: Post) { detail.value = p; replies.value = store.comments(p.id); }
function addComment() {
  const p = detail.value;
  if (!p || !comment.value.trim()) return;
  store.comment(p.id, comment.value.trim().slice(0, 600));
  comment.value = '';
  replies.value = store.comments(p.id);
  load();
}
function remove(p: Post) {
  if (!detail.value) return;
  store.removeComment(detail.value.id, p.id);
  replies.value = store.comments(detail.value.id);
  load();
}
watch(() => Math.floor(props.minute / 60), load, { immediate: true });
</script>

<template>
  <section class="moment">
    <nav aria-label="Moment 功能">
      <button type="button" :aria-pressed="mode === 'feed'" @click="change('feed')">動態</button>
      <button type="button" :aria-pressed="mode === 'saved'" @click="change('saved')">收藏</button>
    </nav>
    <p class="time">互動與收藏保存在此瀏覽器。</p>
    <template v-if="detail">
      <button type="button" @click="detail = null">‹ 返回動態</button>
      <article><strong>{{ author(detail) }} <small v-if="detail.npcId">NPC</small></strong><p>{{ detail.body }}</p></article>
      <article v-for="c in replies" :key="c.id"><strong>{{ author(c) }} <small v-if="c.npcId">NPC</small></strong><p>{{ c.body }}</p>
        <button v-if="c.userId === account" type="button" @click="remove(c)">刪除留言</button>
      </article>
      <form @submit.prevent="addComment"><label>留言 <input v-model="comment" maxlength="600" required></label><button type="submit">送出</button></form>
    </template>
    <template v-else>
      <input v-model="query" type="search" aria-label="搜尋已載入貼文" placeholder="搜尋已載入貼文">
      <p v-if="!visible.length && !personal.length">沒有符合的貼文</p>
      <article v-for="p in personal" :key="p.id"><strong>{{ p.name }} <small>NPC・私人劇情</small></strong><p>{{ p.text }}</p></article>
      <article v-for="p in visible" :key="p.id">
        <header><span class="avatar">{{ author(p).slice(0,1) }}</span><div><strong>{{ author(p) }} <small v-if="p.npcId">NPC</small></strong><div class="time">{{ new Date(p.createdAt).toLocaleString('zh-TW', {month:'numeric', day:'numeric',hour:'2-digit',minute:'2-digit'}) }}</div></div></header>
        <p>{{ p.body }}</p>
        <footer>
          <button type="button" :aria-pressed="p.liked" @click="marker(p,'like')">{{ p.liked ? '♥' : '♡' }} {{ p.likes }}</button>
          <button type="button" @click="open(p)">留言 {{ p.replies }}</button>
          <button type="button" :aria-pressed="p.bookmarked" @click="marker(p,'bookmark')">{{ p.bookmarked ? '已收藏' : '收藏' }}</button>
        </footer>
        <details><summary>更多操作</summary>
          <button type="button" @click="marker(p,'hide')">隱藏</button>
        </details>
      </article>
    </template>
  </section>
</template>

<style scoped>
.moment{display:grid;gap:10px;color:var(--ink)}
nav,header,footer{display:flex;align-items:center;gap:7px}
nav{position:sticky;top:-10px;z-index:1;background:var(--surface);padding:4px 0}
nav button{flex:1}
button,input,textarea{color:inherit;background:var(--panel);border:1px solid var(--rule);border-radius:9px;font:inherit;padding:5px 8px}
button{cursor:pointer;min-height:30px}
button[aria-pressed="true"]{color:var(--accent);font-weight:700}
article{padding:9px 2px 11px;border-bottom:1px solid var(--rule)}
article p{white-space:pre-wrap;overflow-wrap:anywhere}
.avatar{display:grid;place-items:center;border-radius:50%;background:#dcb2b6;color:#4b2637;width:33px;height:33px;font-weight:700}
small,.time,summary{color:var(--secondary);font-size:11px}
details{margin-top:6px}textarea{display:block;width:100%;box-sizing:border-box;resize:vertical;margin:6px 0}
</style>

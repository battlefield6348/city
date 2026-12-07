<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { contacts, messageStore, messageTime, messageLines } from './messages';
import { usePeachBack } from './navigation';
const props = defineProps<{ account: number | null; minute: number; gameDay: number }>();
const store = messageStore(props.account);
const active = ref<string | null>(null);
const query = ref('');
const filter = ref<'全部'|'聊天'|'群組'>('全部');
const version = ref(0);
const chatRoot = ref<HTMLElement | null>(null);
const playing = ref<{ id: string; shown: number; draft: string; npcTyping: boolean } | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;
function stopPlayback() {
  clearTimeout(timer);
  timer = undefined;
  playing.value = null;
}
function scrollChat() { void nextTick(() => { const body = chatRoot.value?.closest('.phone-body'); if (body) body.scrollTop = body.scrollHeight; }); }
function later(action: () => void, delay: number) { clearTimeout(timer); timer = setTimeout(action, delay); }

const contact = computed(() => contacts.find(c => c.id === active.value));
const rows = computed(() => { void version.value; return contacts.filter(c => (filter.value !== '群組' || c.group) && (filter.value !== '聊天' || !c.group) && `${c.name} ${store.messages(c.id).map(m => m.text).join(' ')}`.includes(query.value.trim())); });
const messages = computed(() => { void version.value; return active.value ? store.messages(active.value) : []; });
watch(() => [props.gameDay, props.minute], () => { store.sync(props.gameDay, props.minute); if (active.value) store.read(active.value); version.value++; }, { immediate: true });
const latest = computed(() => { const rows = messages.value.filter(m => !m.historyId && messageLines(m).length > 1); return rows[rows.length - 1]; });
function visibleLines(message: typeof messages.value[number]) {
  const lines = messageLines(message);
  if (message.id !== latest.value?.id) return lines;
  return lines.slice(0, playing.value?.id === message.id ? playing.value.shown : store.progress(message.id));
}
function playLatest() {
  const message = latest.value;
  if (!message) return;
  const lines = messageLines(message);
  const shown = store.progress(message.id);
  if (shown >= lines.length) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { store.advance(message.id, lines.length); version.value++; return; }
  playing.value = { id: message.id, shown, draft: '', npcTyping: false };
  function finish() { store.advance(message!.id, lines.length); playing.value = null; version.value++; scrollChat(); }
  function sent() {
    const playback = playing.value!;
    playback.shown++; playback.draft = ''; playback.npcTyping = false;
    store.advance(message!.id, playback.shown); version.value++; scrollChat();
    if (playback.shown >= lines.length) { finish(); return; }
    later(nextLine, 650);
  }
  function nextLine() {
    const line = lines[playing.value!.shown];
    if (!line) { finish(); return; }
    if (line.speaker === 'npc') {
      playing.value!.npcTyping = true; scrollChat();
      later(sent, Math.min(2600, 750 + line.text.length * 50));
      return;
    }
    let length = 0;
    function type() {
      playing.value!.draft = line!.text.slice(0, ++length); scrollChat();
      if (length < line!.text.length) { later(type, 38); return; }
      later(sent, 400);
    }
    type();
  }
  scrollChat(); later(nextLine, 800);
}
function open(id: string) { stopPlayback(); active.value = id; store.read(id); version.value++; }
function close() { stopPlayback(); active.value = null; }

// Start after the conversation renders. Vue drops a queued watcher when the app unmounts.
watch(active, id => { if (id) playLatest(); }, { flush: 'post' });

usePeachBack(() => { if (!active.value) return false; close(); return true; });
onBeforeUnmount(stopPlayback);
</script>
<template>
  <section class="messages-app">
    <template v-if="contact">
      <header><button type="button" aria-label="返回訊息列表" @click="close">‹</button><img :src="contact.avatar" alt=""><strong>{{ contact.name }}</strong></header>
      <div ref="chatRoot" class="conversation" role="log" aria-live="polite">
        <article v-for="m in messages" :key="m.id" :data-message-id="m.id">
          <small>{{ messageTime(m.stamp, gameDay) }}</small>
          <template v-for="(line, index) in visibleLines(m)" :key="index"><small v-if="contact.group && line.name && line.speaker !== 'player'" class="speaker-name">{{ line.name }}</small><p :class="line.speaker">{{ line.text }}</p></template>
          <p v-if="playing?.id === m.id && playing.npcTyping" class="typing" aria-label="對方正在輸入"><span></span><span></span><span></span></p>
          <img v-if="m.image" class="greeting" :src="m.image" alt="遊戲時段問候圖片">
        </article>
        <p v-if="!messages.length" class="notice">還沒有訊息</p>
      </div>
      <div v-if="latest" class="composer"><input :value="playing?.draft ?? ''" aria-label="訊息輸入列" placeholder="Aa" readonly><button type="button" aria-label="自動傳送訊息" :class="{ ready: !!playing?.draft }" disabled>↑</button></div>
    </template>
    <template v-else>
      <input v-model="query" type="search" placeholder="搜尋訊息" aria-label="搜尋訊息">
      <nav><button v-for="f in (['全部','聊天','群組'] as const)" :key="f" type="button" :aria-pressed="filter===f" @click="filter=f">{{ f }}</button></nav>
      <p class="notice">時間管理大師</p>
      <button v-for="c in rows" :key="c.id" type="button" class="contact" :data-contact-id="c.id" @click="open(c.id)">
        <img :src="c.avatar" alt=""><span><strong>{{ c.name }}</strong><span class="preview">{{ store.messages(c.id).slice(-1)[0]?.text ?? (store.messages(c.id).length ? '[圖片]' : '尚無訊息') }}</span></span><b v-if="store.unread(c.id)">{{ store.unread(c.id) }}</b>
      </button>
      <p v-if="!rows.length">沒有符合的聯絡人</p>
    </template>
  </section>
</template>
<style scoped>
.messages-app{color:var(--ink);display:grid;gap:10px}button,input{font:inherit;color:inherit;border:1px solid var(--rule);border-radius:18px;background:var(--panel);padding:7px 12px;min-width:0}input{box-sizing:border-box;width:100%}button{cursor:pointer}nav,header{display:flex;align-items:center;gap:8px}nav button[aria-pressed=true]{background:#1479ee;color:white;border-color:transparent}.contact{display:flex;align-items:center;gap:10px;padding:10px 0;border:0;border-bottom:1px solid var(--rule);border-radius:0;text-align:left;background:transparent;width:100%}.contact>span{flex:1;min-width:0}.contact img,header img{width:42px;height:42px;border-radius:50%;object-fit:cover}.preview{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--secondary);font-size:12px}.contact b{background:#1479ee;color:#fff;padding:1px 6px;border-radius:20px}.notice,small,summary{font-size:11px;color:var(--secondary)}.conversation{background:var(--panel);border-radius:12px;padding:12px;display:grid;gap:16px}.conversation article{min-width:0;display:flex;flex-direction:column;gap:6px}.conversation article>small{align-self:center;margin:8px 0}.conversation p{max-width:83%;align-self:flex-start}.conversation p.player{align-self:flex-end;background:#1879e8;color:#fff}.conversation p{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--surface);padding:10px;border-radius:12px;margin:4px 0}.greeting{max-width:100%;height:auto;border-radius:13px;display:block}summary{cursor:pointer}details p{font-size:12px}
.conversation article>small.speaker-name{align-self:flex-start;margin:5px 0 -3px 4px}
.composer{position:sticky;bottom:-10px;display:flex;gap:7px;background:var(--surface);padding:8px 0;align-items:center}.composer input{flex:1;min-width:0;background:var(--surface);border-radius:20px}.composer button{border-radius:50%;width:34px;height:34px;padding:0;background:var(--panel);color:var(--secondary)}.composer button.ready{background:#1879e8;color:white}.conversation p.typing{display:flex;align-items:center;gap:4px;padding:13px 12px;min-height:12px}.typing span{width:5px;height:5px;background:var(--secondary);border-radius:50%;animation:typing-dot 1s infinite}.typing span:nth-child(2){animation-delay:.16s}.typing span:nth-child(3){animation-delay:.32s}@keyframes typing-dot{50%{opacity:.35;transform:translateY(-3px)}}
</style>

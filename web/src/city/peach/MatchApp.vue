<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { usePeachBack } from './navigation';
import { content, firstConversation, readStories, reply, storyKey, type Choice, type Profile } from './social';

const props = defineProps<{ account: number | null }>();
const profiles = ref<Profile[]>([]);
const chats = ref(readStories(props.account));
const active = ref<string | null>(null);
const result = ref<Profile | null>(null);
const hidden = ref<string[]>([]);
const mode = ref<'explore'|'chats'>('explore');
const error = ref('');
const loading = ref(false);
const candidate = computed(() => profiles.value.find(p => !hidden.value.includes(p.id) && !chats.value[p.id]));
const partner = computed(() => profiles.value.find(p => p.id === active.value));
const chat = computed(() => active.value ? chats.value[active.value] : undefined);
const node = computed(() => partner.value?.nodes[chat.value?.node ?? '']);
watch(chats, value => {
  try { localStorage.setItem(storyKey(props.account), JSON.stringify(value)); }
  catch { error.value = '此裝置無法保存進度'; }
}, { deep: true });
async function load() {
  loading.value = true;
  error.value = '';
  try { profiles.value = (await content()).profiles; }
  catch { error.value = '無法載入 NPC，請重試。'; }
  finally { loading.value = false; }
}
function decide(like: boolean) {
  const p = candidate.value;
  if (!p || result.value) return;
  if (like) {
    chats.value = { ...chats.value, [p.id]: firstConversation(p) };
    result.value = p;
  } else hidden.value = [...hidden.value, p.id];
}
function choose(choice: Choice) {
  if (!partner.value || !chat.value) return;
  chats.value = { ...chats.value, [partner.value.id]: reply(partner.value, chat.value, choice) };
}
function remove() {
  if (!active.value || !window.confirm('解除配對並清除此段聊天？')) return;
  const copy = { ...chats.value };
  delete copy[active.value];
  chats.value = copy;
  active.value = null;
}
let x: number | null = null;
function swipe(e: PointerEvent) {
  if (x !== null && Math.abs(e.clientX - x) > 48) decide(e.clientX > x);
  x = null;
}
usePeachBack(() => {
  if (active.value) { active.value = null; mode.value = 'chats'; return true; }
  if (result.value) { result.value = null; return true; }
  if (mode.value === 'chats') { mode.value = 'explore'; return true; }
  return false;
});
onMounted(load);
</script>

<template>
  <section class="match">
    <nav v-if="!partner">
      <button type="button" :aria-pressed="mode === 'explore'" @click="mode='explore'; result=null">探索</button>
      <button type="button" :aria-pressed="mode === 'chats'" @click="mode='chats'; result=null">聊天</button>
    </nav>
    <p v-if="error" role="alert">{{ error }} <button type="button" @click="load">重試</button></p>
    <p v-if="loading">載入居民資料…</p>
    <template v-else-if="partner && chat">
      <header><button type="button" aria-label="返回聊天列表" @click="active=null; mode='chats'">‹</button><strong>{{ partner.name }} <small>NPC</small></strong><button type="button" @click="remove">解除配對</button></header>
      <div class="messages" role="log"><p v-for="(line, i) in chat.log" :key="i" :class="line.speaker">{{ line.text }}</p></div>
      <div class="choices">
        <button v-for="choice in node?.choices" :key="choice.next" type="button" @click="choose(choice)">{{ choice.text }}</button>
        <p v-if="!node?.choices.length">這段故事已結束。</p>
      </div>
    </template>
    <template v-else-if="result">
      <div class="result"><h2>配對成功</h2><p>{{ result.name }}</p></div>
      <button type="button" @click="active=result.id; result=null">開始聊天</button>
      <button type="button" @click="result=null">繼續探索</button>
    </template>
    <template v-else-if="mode === 'chats'">
      <p v-if="!Object.keys(chats).length">目前沒有配對。</p>
      <button v-for="p in profiles.filter(p => chats[p.id])" :key="p.id" type="button" class="chat-row" @click="active=p.id">
        <strong>{{ p.name }} <small>NPC</small></strong><span>{{ chats[p.id]?.log.slice(-1)[0]?.text }}</span>
      </button>
    </template>
    <template v-else-if="candidate">
      <article tabindex="0" :aria-label="`${candidate.name}，左鍵略過，右鍵配對`" :style="{ '--profile': candidate.color }"
        @pointerdown="x=$event.clientX" @pointerup="swipe" @pointercancel="x=null"
        @keydown.left.prevent="decide(false)" @keydown.right.prevent="decide(true)">
        <div class="portrait"><span>{{ candidate.name.slice(0,1) }}</span></div>
        <div class="bio"><small>虛構 NPC</small><h2>{{ candidate.name }}</h2><p>{{ candidate.bio }}</p>
          <span v-for="interest in candidate.interests" :key="interest" class="tag">{{ interest }}</span>
        </div>
      </article>
      <div class="actions"><button type="button" @click="decide(false)">× 略過</button><button type="button" @click="decide(true)">♥ 配對</button></div>
    </template>
    <template v-else-if="!error">
      <p>已探索目前的 NPC。已有配對可在聊天查看。</p>
      <button v-if="hidden.length" type="button" @click="hidden=[]">重新探索略過的 NPC</button>
    </template>
  </section>
</template>

<style scoped>
.match{display:grid;gap:10px;color:var(--ink)}
button{background:var(--panel);color:inherit;border:1px solid var(--rule);border-radius:11px;padding:7px 11px;cursor:pointer;font:inherit}
nav,header,.actions{display:flex;align-items:center;justify-content:space-between;gap:8px}
nav button{flex:1}button[aria-pressed="true"]{color:var(--accent);font-weight:700}
article{border-radius:19px;overflow:hidden;background:var(--profile);color:#fff;touch-action:pan-y}
.portrait{height:150px;display:grid;place-items:center;background:radial-gradient(circle at 60% 24%,#ffffff55,transparent 64%)}
.portrait span{font-weight:700;font-size:54px;border-radius:50%;background:#ffffff2b;padding:7px 24px}
.bio{padding:10px 14px 16px;background:#0005}.bio h2,.result h2{margin:3px 0}.tag{display:inline-block;margin:2px;border-radius:20px;background:#fff2;padding:3px 8px}
.actions button{flex:1;min-height:40px}.result{text-align:center;padding:18px;background:var(--panel);border-radius:14px}
.messages{display:grid;gap:8px}.messages p{margin:0;padding:9px 11px;max-width:83%;border-radius:15px;background:var(--panel)}
.messages .player{justify-self:end;background:#965165;color:white}.messages .story{justify-self:center;color:var(--secondary);font-size:12px;background:transparent}
.choices,.chat-row{display:grid;gap:6px}.chat-row{text-align:left}.chat-row span,small{font-size:12px}
</style>

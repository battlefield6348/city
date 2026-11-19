<script setup lang="ts">
// 住家餐桌的筆記本（S171）：攤開的兩頁——左頁翻看大家的留言，右頁寫新的。右頁不用切換：點一下就打字、按住拖曳就是手寫，兩種並存、一起存。
// 彩蛋（畫面上刻意不提示）：用滑鼠「手寫」出城裡在線玩家完整的帳號，寫上去時那個人被死神帶走；打字打名字不會。
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { NModal, NPopconfirm, useMessage } from 'naive-ui';
import { api } from '@/api/client';
import { useAuthStore } from '@/stores/auth';
import { ALPHABET, letters, matchName, normalize, spread, toLetter, type Pt } from './deathNote';
import NotebookPad from './NotebookPad.vue';

interface Entry { id: number; author_id: number; author: string; body: string; drawing: string | null; created_at: string }
const props = defineProps<{ players: { id: number; username: string }[] }>(); // 城裡在線的別人（連線編號、帳號）
const emit = defineEmits<{ close: []; write: [conn: number] }>();
const auth = useAuthStore();
const message = useMessage();

const PER_PAGE = 3;
const entries = ref<Entry[]>([]);
const leaf = ref(0); // 左頁翻到第幾頁（0 是最新）
const shown = computed(() => entries.value.slice(leaf.value * PER_PAGE, (leaf.value + 1) * PER_PAGE));
const leaves = computed(() => Math.max(1, Math.ceil(entries.value.length / PER_PAGE)));
const body = ref('');
const text = ref<HTMLTextAreaElement | null>(null);
const inked = ref(false); // 右頁有沒有手寫的筆畫
const pad = ref<InstanceType<typeof NotebookPad> | null>(null);
const loading = ref(false);
const saving = ref(false);
const error = ref('');
let disposed = false;

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const list = await api<Entry[]>('GET', '/city/notebook');
    if (disposed) return;
    entries.value = list;
    leaf.value = Math.min(leaf.value, Math.max(0, Math.ceil(list.length / PER_PAGE) - 1));
  } catch (e) { if (!disposed) error.value = (e as Error).message; }
  finally { loading.value = false; }
}
async function post() {
  const drawing = pad.value?.strokes() ?? [];
  if (saving.value || (!body.value.trim() && !drawing.length)) return;
  saving.value = true;
  try {
    await api('POST', '/city/notebook', { body: body.value.trim(), drawing });
    if (disposed) return;
    const hit = drawing.length ? whoseName(drawing) : null; // 寫上去之後才看手寫的是不是誰的帳號
    body.value = '';
    pad.value?.clear();
    inked.value = false;
    leaf.value = 0;
    if (hit !== null) emit('write', hit);
    else await load();
  } catch (e) { if (!disposed) message.error((e as Error).message); }
  finally { saving.value = false; }
}
async function remove(id: number) {
  try { await api('DELETE', `/city/notebook/${id}`); await load(); }
  catch (e) { if (!disposed) message.error((e as Error).message); }
}
const when = (s: string) => new Date(s).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
// 存的筆畫畫回 SVG：viewBox 只框住有畫的範圍（長寬同比例尺，不變形）
function ink(drawing: string | null) {
  try {
    const strokes = JSON.parse(drawing ?? '[]') as number[][];
    const xs = strokes.flatMap((s) => s.filter((_, i) => i % 2 === 0));
    const ys = strokes.flatMap((s) => s.filter((_, i) => i % 2 === 1));
    if (!xs.length) return null;
    const [x0, y0, pad] = [Math.min(...xs), Math.min(...ys), 8];
    return {
      box: `${x0 - pad} ${y0 - pad} ${Math.max(...xs) - x0 + pad * 2} ${Math.max(...ys) - y0 + pad * 2}`,
      paths: strokes.map((s) => (s.length === 2 ? `M${s[0]} ${s[1]}l0.5 0` : s.reduce((d, v, i) => d + (i % 2 ? ` ${v}` : `${i ? 'L' : 'M'}${v}`), '')))
    };
  } catch { return null; }
}
const inks = computed(() => new Map(shown.value.map((e) => [e.id, ink(e.drawing)])));

// ── 彩蛋：手寫的帳號 ──
// 字形的點雲：每個字畫一次大字、取墨點分散成 CLOUD_N 點，整頁共用
const glyphCache = new Map<string, Pt[]>();
function glyphOf(ch: string) {
  let g = glyphCache.get(ch);
  if (g) return g;
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.font = '64px sans-serif';
  ctx.fillText(ch, 16, 72);
  const d = ctx.getImageData(0, 0, 96, 96).data;
  const pts: Pt[] = [];
  for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) if (d[(y * 96 + x) * 4 + 3]! > 100) pts.push([x, y]);
  g = pts.length ? normalize(spread(pts)) : [];
  glyphCache.set(ch, g);
  return g;
}
function whoseName(strokes: number[][]) {
  const ys = strokes.flatMap((s) => s.filter((_, i) => i % 2 === 1));
  const lineH = Math.max(1, Math.max(...ys) - Math.min(...ys));
  const written = letters(strokes).map((l) => toLetter(l, lineH));
  const glyphs = new Map([...ALPHABET].map((ch) => [ch, glyphOf(ch)]));
  return matchName(written, props.players, glyphs);
}
// 在紙上點一下（沒拖曳）＝要打字：焦點給文字框、游標放最後
function focusText() {
  const t = text.value;
  if (!t) return;
  t.focus({ preventScroll: true });
  t.setSelectionRange(t.value.length, t.value.length);
}

onMounted(() => void load());
onBeforeUnmount(() => { disposed = true; });
</script>

<template>
  <n-modal :show="true" @update:show="!$event && emit('close')">
    <div class="book" role="dialog" aria-label="餐桌上的筆記本">
      <button type="button" class="book-close" aria-label="闔上筆記本" @click="emit('close')">×</button>
      <!-- 左頁：大家的留言 -->
      <section class="leaf leaf--left" data-testid="city-notebook" aria-label="筆記本留言">
        <p v-if="error" role="alert" class="leaf-note">{{ error }}</p>
        <p v-else-if="!loading && !entries.length" class="leaf-note">還是空白的一頁。</p>
        <article v-for="e in shown" :key="e.id" class="note">
          <p v-if="e.body" class="note-text">{{ e.body }}</p>
          <svg v-if="inks.get(e.id)" class="note-ink" :viewBox="inks.get(e.id)!.box" preserveAspectRatio="xMinYMin meet" aria-hidden="true">
            <path v-for="(d, i) in inks.get(e.id)!.paths" :key="i" :d="d" vector-effect="non-scaling-stroke" />
          </svg>
          <footer class="note-meta">
            — {{ e.author }}　{{ when(e.created_at) }}
            <n-popconfirm v-if="auth.isAdmin || auth.user?.id === e.author_id" @positive-click="remove(e.id)">
              <template #trigger><button type="button" class="note-tear">撕掉</button></template>
              確定撕掉這則留言？
            </n-popconfirm>
          </footer>
        </article>
        <nav class="leaf-nav">
          <button type="button" :disabled="leaf === 0" @click="leaf--">‹ 較新</button>
          <span>{{ leaf + 1 }} / {{ leaves }}</span>
          <button type="button" :disabled="leaf >= leaves - 1" @click="leaf++">較舊 ›</button>
        </nav>
      </section>
      <!-- 右頁：寫新的（打字落在橫線上，手寫的筆畫疊在上面） -->
      <section class="leaf leaf--right" aria-label="寫新的留言">
        <div class="writing">
          <textarea ref="text" v-model="body" class="writing-text" maxlength="300" placeholder="留句話給來過這個家的人……" aria-label="留言" data-testid="notebook-text" />
          <NotebookPad ref="pad" @stroke="inked = true" @tap="focusText" />
        </div>
        <div class="tools">
          <button v-if="inked" type="button" @click="pad?.clear(); inked = false">擦掉</button>
          <button type="button" class="tools-post" :disabled="saving || (!body.trim() && !inked)" data-testid="notebook-post" @click="post">寫上去</button>
        </div>
      </section>
    </div>
  </n-modal>
</template>

<style scoped>
/* 筆記本是遊戲裡的實體道具：紙、墨的顏色深淺色模式都一樣（同 CityGossip 的紙條） */
.book {
  --paper: #fbf7ec;
  --rule: #c7d3e6;
  --margin: #e6a3a3;
  --ink: #1e3a8a;
  --pencil: #57534e;
  --line: 30px;
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  width: min(920px, calc(100vw - 24px));
  height: min(600px, calc(100vh - 80px));
  padding: 14px;
  border-radius: 10px;
  background: #3f2a1d; /* 封面 */
  box-shadow: 0 18px 50px rgb(0 0 0 / 0.45);
  font-family: 'Kaiti TC', 'BiauKai', 'DFKai-SB', 'STKaiti', 'Noto Serif TC', serif;
  color: var(--ink);
}
.book-close { position: absolute; top: -12px; right: -12px; width: 32px; height: 32px; border-radius: 50%; border: none; background: #1c1917; color: #fafaf9; font-size: 20px; line-height: 1; cursor: pointer; z-index: 2; }
.leaf {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: var(--line) 24px 16px 52px;
  background-color: var(--paper);
  background-image: linear-gradient(90deg, transparent 40px, var(--margin) 40px, var(--margin) 41px, transparent 41px), repeating-linear-gradient(transparent 0 calc(var(--line) - 1px), var(--rule) calc(var(--line) - 1px) var(--line));
  background-position: 0 0, 0 calc(var(--line) - 6px);
}
.leaf--left { border-radius: 6px 0 0 6px; box-shadow: inset -14px 0 18px -14px rgb(0 0 0 / 0.35); overflow-y: auto; }
.leaf--right { border-radius: 0 6px 6px 0; box-shadow: inset 14px 0 18px -14px rgb(0 0 0 / 0.35); }
.leaf-note { margin: 0; line-height: var(--line); color: var(--pencil); }
.note { margin-bottom: var(--line); }
.note-text { margin: 0; font-size: 18px; line-height: var(--line); white-space: pre-wrap; word-break: break-word; }
.note-ink { display: block; width: 100%; height: 120px; fill: none; stroke: var(--ink); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
.note-meta { font-size: 14px; line-height: var(--line); color: var(--pencil); text-align: right; }
.note-tear { margin-left: 6px; border: none; background: none; color: var(--pencil); text-decoration: underline; cursor: pointer; font: inherit; }
.leaf-nav { margin-top: auto; display: flex; justify-content: space-between; align-items: center; color: var(--pencil); font-size: 14px; }
.leaf-nav button, .tools button { border: 1px solid var(--rule); border-radius: 4px; background: rgb(255 255 255 / 0.6); color: var(--ink); padding: 3px 10px; font: inherit; font-size: 14px; cursor: pointer; }
.leaf-nav button:disabled, .tools button:disabled { opacity: 0.4; cursor: default; }
/* 右頁寫字區：打字的字剛好落在橫線上，手寫的筆畫疊在上面 */
.writing { position: relative; flex: 1; min-height: 0; }
.writing-text { position: absolute; inset: 0; width: 100%; height: 100%; resize: none; border: none; outline: none; background: transparent; padding: 0; font: inherit; font-size: 18px; line-height: var(--line); color: var(--ink); }
.writing-text::placeholder { color: #a8a29e; }
.tools { display: flex; gap: 6px; justify-content: flex-end; padding-top: 10px; }
.tools-post { background: var(--ink) !important; color: var(--paper) !important; border-color: var(--ink) !important; }
@media (max-width: 640px) {
  .book { grid-template-columns: 1fr; height: calc(100vh - 60px); }
  .leaf--left { max-height: 45%; }
}
</style>

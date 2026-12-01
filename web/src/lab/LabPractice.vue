<script setup lang="ts">
// 實驗室：看完課的練習（使用者 2026-12-01：問答＋模擬終端機）。題目與指令模擬在 practice.ts；答對的記在這台電腦（只是方便，不同步）。
import { computed, nextTick, ref, watch } from 'vue';
import { HELP, rich, runCommand, type Practice, type Quiz } from './practice';
import { readStore, writeStore } from '@/issues/safeStorage';

const props = defineProps<{ lessonId: string; practice: Practice }>();
const emit = defineEmits<{ back: [] }>();

const KEY = 'iini.lab.practice';
const solved = ref<Set<string>>(new Set());
try { solved.value = new Set(JSON.parse(readStore(KEY) ?? '[]') as string[]); } catch { /* 壞資料當沒做過 */ }
const picks = ref<Record<string, number>>({}); // 這次選了哪個（答錯可以再選）
function pick(id: string, q: Quiz, i: number) {
  picks.value = { ...picks.value, [id]: i };
  if (!q.choices[i]!.ok || solved.value.has(id)) return;
  solved.value = new Set([...solved.value, id]);
  writeStore(KEY, JSON.stringify([...solved.value]));
}
const qid = (i: number) => `${props.lessonId}:q${i}`;
const cid = (i: number) => `${props.lessonId}:c${i}`;
const quizDone = computed(() => props.practice.quiz.filter((_, i) => solved.value.has(qid(i))).length);
const casesDone = computed(() => props.practice.cases.filter((_, i) => solved.value.has(cid(i))).length);

const tab = ref<'quiz' | 'term'>('quiz');
const caseIdx = ref(0);
const cur = computed(() => props.practice.cases[caseIdx.value]!);
const lines = ref<{ t: string; cmd?: boolean }[]>([]);
const input = ref('');
const history: string[] = [];
let hIdx = 0;
const screen = ref<HTMLElement>();
const field = ref<HTMLInputElement>();
function reset() { lines.value = [{ t: '打 help 看可以用的指令' }]; input.value = ''; }
watch(caseIdx, reset, { immediate: true });
watch(() => props.lessonId, () => { caseIdx.value = 0; tab.value = 'quiz'; reset(); });
async function submit() {
  const line = input.value.trim();
  input.value = '';
  if (!line) return;
  history.push(line); hIdx = history.length;
  if (line === 'clear') { lines.value = []; return; }
  lines.value = [...lines.value, { t: `$ ${line}`, cmd: true }, ...runCommand(cur.value.sites, line).map((t) => ({ t }))];
  await nextTick();
  screen.value?.scrollTo({ top: screen.value.scrollHeight });
}
function recall(d: number) {
  if (!history.length) return;
  hIdx = Math.max(0, Math.min(history.length, hIdx + d));
  input.value = history[hIdx] ?? '';
}
</script>

<template>
  <div class="practice" data-testid="lab-practice">
    <div class="p-head">
      <div class="tabs" role="tablist">
        <button type="button" role="tab" :aria-selected="tab === 'quiz'" :class="{ on: tab === 'quiz' }" @click="tab = 'quiz'">問答 <small>{{ quizDone }}/{{ practice.quiz.length }}</small></button>
        <button type="button" role="tab" :aria-selected="tab === 'term'" :class="{ on: tab === 'term' }" @click="tab = 'term'">模擬終端機 <small>{{ casesDone }}/{{ practice.cases.length }}</small></button>
      </div>
      <button type="button" class="btn ghost" @click="emit('back')">← 回到課程</button>
    </div>

    <div v-if="tab === 'quiz'" class="quiz-list">
      <article v-for="(q, i) in practice.quiz" :key="i" class="card q" :class="{ solved: solved.has(qid(i)) }">
        <!-- eslint-disable-next-line vue/no-v-html -- rich() 先跳脫，內容是寫死的題目 -->
        <p class="q-text"><b>{{ i + 1 }}.</b> <span v-html="rich(q.q)" /></p>
        <pre v-if="q.code" class="snippet">{{ q.code.join('\n') }}</pre>
        <div class="choices">
          <button v-for="(c, j) in q.choices" :key="j" type="button" class="choice" :class="{ right: picks[qid(i)] === j && c.ok, wrong: picks[qid(i)] === j && !c.ok }" @click="pick(qid(i), q, j)">{{ c.text }}</button>
        </div>
        <!-- eslint-disable-next-line vue/no-v-html -->
        <p v-if="picks[qid(i)] !== undefined" class="why" :class="{ ok: q.choices[picks[qid(i)]!]!.ok }" aria-live="polite"><b>{{ q.choices[picks[qid(i)]!]!.ok ? '答對了' : '再想想' }}</b>：<span v-html="rich(q.choices[picks[qid(i)]!]!.why)" /></p>
      </article>
      <p v-if="quizDone === practice.quiz.length" class="all-done">問答全對了，接著到「模擬終端機」自己查查看 →</p>
    </div>

    <div v-else class="term-wrap">
      <nav class="cases" aria-label="任務">
        <button v-for="(c, i) in practice.cases" :key="i" type="button" class="case" :class="{ on: i === caseIdx }" @click="caseIdx = i">
          <span>任務 {{ i + 1 }}　{{ c.title }}</span><span v-if="solved.has(cid(i))" class="check" aria-label="完成">✓</span>
        </button>
      </nav>
      <div class="term-main">
        <!-- eslint-disable-next-line vue/no-v-html -- rich() 先跳脫，內容是寫死的任務說明 -->
        <p class="brief" v-html="rich(cur.brief)" />
        <div ref="screen" class="term" @click="field?.focus()">
          <div v-for="(l, i) in lines" :key="i" class="tl" :class="{ cmd: l.cmd }">{{ l.t || ' ' }}</div>
          <form class="prompt" @submit.prevent="submit">
            <span>$</span>
            <input ref="field" v-model="input" aria-label="輸入指令" autocomplete="off" autocapitalize="off" spellcheck="false" @keydown.up.prevent="recall(-1)" @keydown.down.prevent="recall(1)" />
          </form>
        </div>
        <article class="card q" :class="{ solved: solved.has(cid(caseIdx)) }">
          <p class="q-text"><b>查完了？</b> {{ cur.quiz.q }}</p>
          <div class="choices">
            <button v-for="(c, j) in cur.quiz.choices" :key="j" type="button" class="choice" :class="{ right: picks[cid(caseIdx)] === j && c.ok, wrong: picks[cid(caseIdx)] === j && !c.ok }" @click="pick(cid(caseIdx), cur.quiz, j)">{{ c.text }}</button>
          </div>
          <!-- eslint-disable-next-line vue/no-v-html -->
          <p v-if="picks[cid(caseIdx)] !== undefined" class="why" :class="{ ok: cur.quiz.choices[picks[cid(caseIdx)]!]!.ok }" aria-live="polite"><b>{{ cur.quiz.choices[picks[cid(caseIdx)]!]!.ok ? '答對了' : '再想想' }}</b>：<span v-html="rich(cur.quiz.choices[picks[cid(caseIdx)]!]!.why)" /></p>
          <button v-if="solved.has(cid(caseIdx)) && caseIdx < practice.cases.length - 1" type="button" class="btn primary next" @click="caseIdx++">下一個任務 →</button>
        </article>
        <details class="cheat"><summary>指令說明</summary><pre>{{ HELP.join('\n') }}</pre></details>
      </div>
    </div>
  </div>
</template>

<style scoped>
.practice { grid-column: span 2; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.p-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
.tabs { display: inline-flex; border: 1px solid var(--lab-line); border-radius: 10px; overflow: hidden; background: var(--lab-card); }
.tabs button { border: 0; background: none; padding: 8px 16px; cursor: pointer; font-weight: 600; }
.tabs button + button { border-left: 1px solid var(--lab-line); }
.tabs button.on { background: var(--lab-accent); color: #fff; }
.tabs small { font-weight: 400; opacity: 0.8; margin-left: 4px; }
button { font: inherit; color: inherit; }
button:focus-visible, input:focus-visible, summary:focus-visible { outline: 2px solid var(--lab-accent); outline-offset: 2px; }
.btn { border-radius: 8px; padding: 8px 14px; cursor: pointer; border: 1px solid var(--lab-line); background: var(--lab-card); white-space: nowrap; }
.btn.primary { background: var(--lab-accent); border-color: var(--lab-accent); color: #fff; font-weight: 600; }
.card { border: 1px solid var(--lab-line); border-radius: 14px; background: var(--lab-card); padding: 14px 16px; }
.quiz-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 12px; align-items: start; }
.q.solved { border-color: var(--lab-accent); }
.q-text { margin: 0 0 10px; line-height: 1.6; }
.q :deep(code), .brief :deep(code) { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.88em; background: var(--lab-zone); border: 1px solid var(--lab-line); border-radius: 4px; padding: 0 4px; }
.snippet { margin: 0 0 10px; background: var(--lab-code); color: #e9e2da; border-radius: 8px; padding: 8px 10px; font-size: 12.5px; white-space: pre-wrap; word-break: break-all; }
.choices { display: flex; flex-direction: column; gap: 6px; }
.choice { text-align: left; padding: 8px 12px; border: 1.4px solid var(--lab-line); border-radius: 8px; background: var(--lab-bg); cursor: pointer; line-height: 1.5; }
.choice:hover { border-color: var(--lab-ink); }
.choice.right { border-color: var(--lab-accent); background: var(--lab-accent); color: #fff; }
.choice.wrong { border-style: dashed; border-color: var(--lab-muted); color: var(--lab-muted); text-decoration: line-through; }
.why { margin: 10px 0 0; font-size: 14px; line-height: 1.6; color: var(--lab-muted); }
.why.ok b { color: var(--lab-accent); }
.all-done { grid-column: 1 / -1; margin: 0; text-align: center; color: var(--lab-accent); font-weight: 600; }
.term-wrap { display: grid; grid-template-columns: 220px minmax(0, 1fr); gap: 12px; align-items: start; }
.cases { display: flex; flex-direction: column; gap: 6px; }
.case { display: flex; justify-content: space-between; gap: 6px; text-align: left; padding: 9px 12px; border: 1px solid var(--lab-line); border-radius: 10px; background: var(--lab-card); cursor: pointer; }
.case.on { border-color: var(--lab-accent); background: var(--lab-accent-soft); font-weight: 600; }
.check { color: var(--lab-accent); font-weight: 700; }
.term-main { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.brief { margin: 0; line-height: 1.6; }
.term {
  height: clamp(240px, 40vh, 420px); overflow: auto; background: var(--lab-code); color: #e9e2da; border-radius: 12px; padding: 12px 14px;
  font: 13px/1.6 ui-monospace, SFMono-Regular, Menlo, monospace; cursor: text;
}
.tl { white-space: pre-wrap; word-break: break-all; }
.tl.cmd { color: #f0a08f; margin-top: 6px; }
.prompt { display: flex; gap: 8px; color: #f0a08f; margin-top: 6px; }
.prompt input { flex: 1; min-width: 0; border: 0; background: none; color: #fff; font: inherit; outline: none; }
.next { margin-top: 10px; }
.cheat summary { cursor: pointer; color: var(--lab-muted); font-size: 13px; }
.cheat pre { margin: 6px 0 0; font-size: 12.5px; color: var(--lab-muted); white-space: pre-wrap; }
@media (max-width: 1180px) {
  .practice { grid-column: auto; }
  .term-wrap { grid-template-columns: minmax(0, 1fr); }
  .cases { flex-direction: row; flex-wrap: wrap; }
}
</style>

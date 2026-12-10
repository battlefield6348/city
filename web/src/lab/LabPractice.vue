<script setup lang="ts">
// 實驗室：看完課的練習（使用者 2026-12-01：問答＋模擬終端機；沒有 cases 的課只有問答）。題目與指令模擬在 practice.ts；答對的記在帳號上（S239）。
import { computed, nextTick, ref, watch } from 'vue';
import PipelineScene from './PipelineScene.vue';
import { DOCKER_HELP, runDocker } from './practiceDocker';
import { HELP, checkAnswer, isAsk, rich, runCommand, shuffled, type Ask, type Practice, type Quiz } from './practice';
import { mine, reportSolved } from './progress';

const props = defineProps<{ lessonId: string; practice: Practice }>();
const emit = defineEmits<{ back: [] }>();

// 答對的題目記在帳號上（S239，progress.ts）；這裡的 id 帶課名（`課:q0`），送出時去掉
const solved = computed(() => new Set((mine.value.get(props.lessonId)?.solved ?? []).map((q) => `${props.lessonId}:${q}`)));
// 選項順序每次進練習打亂一次（同一題這次固定），picks 記的是原本的選項序號
const orders: Record<string, number[]> = {};
const order = (id: string, q: Quiz) => (orders[id] ??= shuffled(q.choices.length));
const picks = ref<Record<string, number>>({}); // 這次選了哪個（答錯可以再選）
function markSolved(id: string) {
  if (!solved.value.has(id)) reportSolved(props.lessonId, id.slice(props.lessonId.length + 1));
}
function pick(id: string, q: Quiz, i: number) {
  picks.value = { ...picks.value, [id]: i };
  if (q.choices[i]!.ok) markSolved(id);
}
// 填答題（題組裡「指向哪個 IP」這種）：typed 是輸入框的字，tried 是送出後對不對
const typed = ref<Record<string, string>>({});
const tried = ref<Record<string, boolean>>({});
function answer(id: string, a: Ask) {
  const ok = checkAnswer(a, typed.value[id] ?? '');
  tried.value = { ...tried.value, [id]: ok };
  if (ok) markSolved(id);
}
const qid = (i: number) => `${props.lessonId}:q${i}`;
const aid = (i: number, k: number) => `${props.lessonId}:c${i}:${k}`; // 終端機任務 i 的第 k 題
const caseSolved = (i: number) => props.practice.cases[i]!.asks.every((_, k) => solved.value.has(aid(i, k)));
const quizDone = computed(() => props.practice.quiz.filter((_, i) => solved.value.has(qid(i))).length);
const casesDone = computed(() => props.practice.cases.filter((_, i) => caseSolved(i)).length);

const tab = ref<'quiz' | 'term'>('quiz');
// 問答一次一題（使用者 2026-12-01），從第一題沒答對的開始
const firstOpen = () => Math.max(0, props.practice.quiz.findIndex((_, i) => !solved.value.has(qid(i))));
const qIdx = ref(firstOpen());
const curQ = computed(() => props.practice.quiz[qIdx.value]!);
const caseIdx = ref(0);
const cur = computed(() => props.practice.cases[caseIdx.value]!);
const lines = ref<{ t: string; cmd?: boolean }[]>([]);
const input = ref('');
const history: string[] = [];
let hIdx = 0;
const screen = ref<HTMLElement>();
const field = ref<HTMLInputElement>();
function reset() { lines.value = [{ t: '打 help 看可以用的指令' }]; input.value = ''; picked.value = undefined; }
// pipeline 任務（分享 06）：點哪一格就看那格的 log
const picked = ref<string>();
const pickedJob = computed(() => cur.value.pipeline?.stages.flatMap((s) => s.jobs).find((j) => j.id === picked.value));
const termLabel = computed(() => (props.practice.cases.some((c) => c.pipeline) ? '模擬 pipeline' : '模擬終端機'));
watch(caseIdx, () => { reset(); typed.value = {}; tried.value = {}; }, { immediate: true });
watch(() => props.lessonId, () => { caseIdx.value = 0; qIdx.value = firstOpen(); tab.value = 'quiz'; reset(); });
async function submit() {
  const line = input.value.trim();
  input.value = '';
  if (!line) return;
  history.push(line); hIdx = history.length;
  if (line === 'clear') { lines.value = []; return; }
  lines.value = [...lines.value, { t: `$ ${line}`, cmd: true }, ...(cur.value.boxes ? runDocker(cur.value.boxes, line) : runCommand(cur.value.sites ?? [], line)).map((t) => ({ t }))];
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
        <button v-if="practice.cases.length" type="button" role="tab" :aria-selected="tab === 'term'" :class="{ on: tab === 'term' }" @click="tab = 'term'">{{ termLabel }} <small>{{ casesDone }}/{{ practice.cases.length }}</small></button>
      </div>
      <button type="button" class="btn ghost" @click="emit('back')">← 回到課程</button>
    </div>

    <div v-if="tab === 'quiz'" class="quiz-one">
      <nav class="q-dots" aria-label="題目">
        <button v-for="(_, i) in practice.quiz" :key="i" type="button" class="q-dot" :class="{ on: i === qIdx, done: solved.has(qid(i)) }" :aria-label="`第 ${i + 1} 題${solved.has(qid(i)) ? '（答對了）' : ''}`" :aria-current="i === qIdx ? 'step' : undefined" @click="qIdx = i">{{ solved.has(qid(i)) ? '✓' : i + 1 }}</button>
      </nav>
      <article :key="qIdx" class="card q" :class="{ solved: solved.has(qid(qIdx)) }">
        <p class="q-meta">第 {{ qIdx + 1 }} 題，共 {{ practice.quiz.length }} 題</p>
        <!-- eslint-disable-next-line vue/no-v-html -- rich() 先跳脫，內容是寫死的題目 -->
        <p class="q-text" v-html="rich(curQ.q)" />
        <pre v-if="curQ.code" class="snippet">{{ curQ.code.join('\n') }}</pre>
        <div class="choices">
          <button v-for="j in order(qid(qIdx), curQ)" :key="j" type="button" class="choice" :class="{ right: picks[qid(qIdx)] === j && curQ.choices[j]!.ok, wrong: picks[qid(qIdx)] === j && !curQ.choices[j]!.ok }" @click="pick(qid(qIdx), curQ, j)">{{ curQ.choices[j]!.text }}</button>
        </div>
        <!-- eslint-disable-next-line vue/no-v-html -->
        <p v-if="picks[qid(qIdx)] !== undefined" class="why" :class="{ ok: curQ.choices[picks[qid(qIdx)]!]!.ok }" aria-live="polite"><b>{{ curQ.choices[picks[qid(qIdx)]!]!.ok ? '答對了' : '再想想' }}</b>：<span v-html="rich(curQ.choices[picks[qid(qIdx)]!]!.why)" /></p>
        <div class="q-nav">
          <button type="button" class="btn" :disabled="qIdx === 0" @click="qIdx--">← 上一題</button>
          <button v-if="qIdx < practice.quiz.length - 1" type="button" class="btn" :class="{ primary: solved.has(qid(qIdx)) }" @click="qIdx++">下一題 →</button>
          <button v-else-if="quizDone === practice.quiz.length && practice.cases.length" type="button" class="btn primary" @click="tab = 'term'">問答全對了，到{{ termLabel }}自己查查看 →</button>
        </div>
      </article>
    </div>

    <div v-else class="term-wrap">
      <nav class="cases" aria-label="任務">
        <button v-for="(c, i) in practice.cases" :key="i" type="button" class="case" :class="{ on: i === caseIdx }" @click="caseIdx = i">
          <span>任務 {{ i + 1 }}　{{ c.title }}</span><span v-if="caseSolved(i)" class="check" aria-label="完成">✓</span>
        </button>
      </nav>
      <div class="term-main">
        <!-- eslint-disable-next-line vue/no-v-html -- rich() 先跳脫，內容是寫死的任務說明 -->
        <p class="brief" v-html="rich(cur.brief)" />
        <template v-if="cur.pipeline">
          <div class="pipe-box"><PipelineScene :key="caseIdx" :scene="cur.pipeline" pickable :picked="picked" @pick="picked = $event" /></div>
          <div class="term log" aria-live="polite">
            <template v-if="pickedJob">
              <div class="tl cmd">{{ pickedJob.name }} 的 log</div>
              <div v-for="(t, i) in pickedJob.log ?? []" :key="i" class="tl" :class="{ cmd: t.startsWith('$ '), err: t.startsWith('ERROR:') }">{{ t }}</div>
              <div v-if="!pickedJob.log" class="tl info">{{ pickedJob.info }}</div>
            </template>
            <div v-else class="tl info">點上面的格子，看那一格的 log</div>
          </div>
        </template>
        <div v-else ref="screen" class="term" @click="field?.focus()">
          <div v-for="(l, i) in lines" :key="i" class="tl" :class="{ cmd: l.cmd }">{{ l.t || ' ' }}</div>
          <form class="prompt" @submit.prevent="submit">
            <span>$</span>
            <input ref="field" v-model="input" aria-label="輸入指令" autocomplete="off" autocapitalize="off" spellcheck="false" @keydown.up.prevent="recall(-1)" @keydown.down.prevent="recall(1)" />
          </form>
        </div>
        <ol class="asks">
          <li v-for="(q, k) in cur.asks" :key="`${caseIdx}:${k}`" class="card q ask" :class="{ solved: solved.has(aid(caseIdx, k)) }">
            <!-- eslint-disable-next-line vue/no-v-html -- rich() 先跳脫，內容是寫死的題目 -->
            <p class="q-text"><b>{{ k + 1 }}.</b> <span v-html="rich(q.q)" /></p>
            <template v-if="isAsk(q)">
              <form class="fill" @submit.prevent="answer(aid(caseIdx, k), q)">
                <input v-model="typed[aid(caseIdx, k)]" :aria-label="`第 ${k + 1} 題的答案`" autocomplete="off" autocapitalize="off" spellcheck="false" :placeholder="solved.has(aid(caseIdx, k)) ? `已答對：${q.answers[0]}` : cur.pipeline ? '從 log 找答案打進來' : '從終端機輸出找答案打進來'" :disabled="solved.has(aid(caseIdx, k))" />
                <button type="submit" class="btn" :disabled="solved.has(aid(caseIdx, k))">確認</button>
              </form>
              <!-- eslint-disable-next-line vue/no-v-html -->
              <p v-if="tried[aid(caseIdx, k)] !== undefined" class="why" :class="{ ok: tried[aid(caseIdx, k)] }" aria-live="polite"><b>{{ tried[aid(caseIdx, k)] ? '答對了' : '再查查看' }}</b>：<span v-html="rich(tried[aid(caseIdx, k)] ? q.why : q.hint)" /></p>
            </template>
            <template v-else>
              <div class="choices">
                <button v-for="j in order(aid(caseIdx, k), q)" :key="j" type="button" class="choice" :class="{ right: picks[aid(caseIdx, k)] === j && q.choices[j]!.ok, wrong: picks[aid(caseIdx, k)] === j && !q.choices[j]!.ok }" @click="pick(aid(caseIdx, k), q, j)">{{ q.choices[j]!.text }}</button>
              </div>
              <!-- eslint-disable-next-line vue/no-v-html -->
              <p v-if="picks[aid(caseIdx, k)] !== undefined" class="why" :class="{ ok: q.choices[picks[aid(caseIdx, k)]!]!.ok }" aria-live="polite"><b>{{ q.choices[picks[aid(caseIdx, k)]!]!.ok ? '答對了' : '再想想' }}</b>：<span v-html="rich(q.choices[picks[aid(caseIdx, k)]!]!.why)" /></p>
            </template>
          </li>
        </ol>
        <button v-if="caseSolved(caseIdx) && caseIdx < practice.cases.length - 1" type="button" class="btn primary next" @click="caseIdx++">這個任務完成了，下一個任務 →</button>
        <details v-if="!cur.pipeline" class="cheat"><summary>指令說明</summary><pre>{{ (cur.boxes ? DOCKER_HELP : HELP).join('\n') }}</pre></details>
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
.quiz-one { width: 100%; max-width: 680px; margin: 8px auto 0; display: flex; flex-direction: column; gap: 14px; }
.q-dots { display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; }
.q-dot { width: 30px; height: 30px; border-radius: 50%; border: 1.5px solid var(--lab-line); background: var(--lab-card); cursor: pointer; font-size: 13px; font-weight: 600; }
.q-dot.done { border-color: var(--lab-accent); color: var(--lab-accent); }
.q-dot.on { background: var(--lab-accent); border-color: var(--lab-accent); color: #fff; box-shadow: 0 0 0 4px var(--lab-accent-soft); }
.quiz-one .q { padding: 20px 22px; animation: q-in 0.25s ease-out; }
.q-meta { margin: 0 0 6px; font-size: 12px; letter-spacing: 0.06em; color: var(--lab-muted); font-weight: 600; }
.quiz-one .q-text { font-size: 17px; }
.q-nav { display: flex; justify-content: space-between; gap: 8px; margin-top: 16px; }
.btn:disabled { opacity: 0.45; cursor: default; }
@keyframes q-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .quiz-one .q { animation: none; } }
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
.term-wrap { display: grid; grid-template-columns: 220px minmax(0, 1fr); gap: 12px; align-items: start; }
.cases { display: flex; flex-direction: column; gap: 6px; }
.case { display: flex; justify-content: space-between; gap: 6px; text-align: left; padding: 9px 12px; border: 1px solid var(--lab-line); border-radius: 10px; background: var(--lab-card); cursor: pointer; }
.case.on { border-color: var(--lab-accent); background: var(--lab-accent-soft); font-weight: 600; }
.check { color: var(--lab-accent); font-weight: 700; }
.term-main { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.brief { margin: 0; line-height: 1.6; }
.term {
  height: clamp(200px, 30vh, 340px); overflow: auto; background: var(--lab-code); color: #e9e2da; border-radius: 12px; padding: 12px 14px;
  font: 13px/1.6 ui-monospace, SFMono-Regular, Menlo, monospace; cursor: text;
}
.tl { white-space: pre-wrap; word-break: break-all; }
.tl.cmd { color: #f0a08f; margin-top: 6px; }
.prompt { display: flex; gap: 8px; color: #f0a08f; margin-top: 6px; }
.prompt input { flex: 1; min-width: 0; border: 0; background: none; color: #fff; font: inherit; outline: none; }
.next { align-self: flex-end; }
.pipe-box { height: 250px; }
.term.log { height: clamp(160px, 26vh, 300px); cursor: default; }
.tl.err { color: #ff8f80; font-weight: 600; }
.tl.info { color: #b9b0a6; }
.asks { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.ask .q-text { margin-bottom: 8px; }
.fill { display: flex; gap: 8px; }
.fill input { flex: 1; min-width: 0; font: 14px ui-monospace, SFMono-Regular, Menlo, monospace; padding: 7px 10px; border: 1.4px solid var(--lab-line); border-radius: 8px; background: var(--lab-bg); color: var(--lab-ink); }
.fill input:disabled { border-color: var(--lab-accent); opacity: 1; }
.cheat summary { cursor: pointer; color: var(--lab-muted); font-size: 13px; }
.cheat pre { margin: 6px 0 0; font-size: 12.5px; color: var(--lab-muted); white-space: pre-wrap; }
@media (max-width: 1180px) {
  .practice { grid-column: auto; }
  .term-wrap { grid-template-columns: minmax(0, 1fr); }
  .cases { flex-direction: row; flex-wrap: wrap; }
}
</style>

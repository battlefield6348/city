<script setup lang="ts">
// 實驗室課程版面（S193）：左邊課程目錄、中間斜角動畫畫布與步驟圓點、右邊步驟卡（上一步／下一步）、程式碼（這一步反白）、數字小卡。
// 版面參考 byte-sized-algorithms；網站的 /lab（LabView 同步網址）與城市實驗室的疊層共用這一個。
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import IsoScene from './IsoScene.vue';
import CycleScene from './CycleScene.vue';
import TableScene from './TableScene.vue';
import UrlScene from './UrlScene.vue';
import TermScene from './TermScene.vue';
import PipelineScene from './PipelineScene.vue';
import AiExplorerScene from './aiExplorer/AiExplorerScene.vue';
import LabPractice from './LabPractice.vue';
import { rich } from './practice';
import { isIso } from './iso';
import { COURSE, LESSONS, STEP_KIND_LABEL, chapterOf, isReady, lessonById, nextReady } from './lessons';
import { loadMine, mine, reportDone, reportStep } from './progress';

const props = defineProps<{ lessonId: string; step: number }>();
const emit = defineEmits<{ go: [lessonId: string, step: number] }>();

const lesson = computed(() => lessonById(props.lessonId) ?? LESSONS[0]!);
const ready = computed(() => isReady(lesson.value)); // 準備中的課沒有步驟，只顯示說明卡
const index = computed(() => Math.max(0, Math.min(props.step, lesson.value.steps.length - 1)));
const step = computed(() => lesson.value.steps[index.value]); // 準備中是 undefined，模板只在 ready 時用
const chapter = computed(() => chapterOf(lesson.value.id));
const chapterNo = computed(() => String(COURSE.indexOf(chapter.value!) + 1).padStart(2, '0'));
const group = computed(() => chapter.value?.groups?.find((g) => g.lessons.includes(lesson.value)) ?? null); // 第六章：這課在哪個主題
const lessonNo = computed(() => ((group.value ?? chapter.value)?.lessons.indexOf(lesson.value) ?? 0) + 1);
const last = computed(() => index.value === lesson.value.steps.length - 1);
const nextLesson = computed(() => nextReady(lesson.value)); // 跳過準備中的課
const pad = (n: number) => String(n).padStart(2, '0');
// 看完課的練習（使用者 2026-12-01）：最後一步的下一步先進練習，換課就回到課程
const practicing = ref(false);
watch(() => props.lessonId, () => { practicing.value = false; });
// 步數多時圓點軌道可以左右捲（S246）：換步驟（含直接開某一步的網址）把目前那顆捲進可見範圍
const track = ref<HTMLElement>();
watch([() => props.lessonId, index, track], () => { // track：軌道在課程內容載入後才出現，出現時也要捲一次
  const t = track.value, d = t?.querySelector<HTMLElement>('.dot.on');
  if (!t || !d) return;
  if (d.offsetLeft < t.scrollLeft) t.scrollLeft = d.offsetLeft - 8;
  else if (d.offsetLeft + d.offsetWidth > t.scrollLeft + t.clientWidth) t.scrollLeft = d.offsetLeft + d.offsetWidth - t.clientWidth + 8;
}, { flush: 'post', immediate: true });
const hasPractice = computed(() => ready.value && !!lesson.value.practice);
const nextLabel = computed(() => (last.value && hasPractice.value ? '下一步：動手練習' : last.value ? (nextLesson.value ? `下一課：${nextLesson.value.title}` : '完成這門課') : `下一步：${lesson.value.steps[index.value + 1]!.title}`));

// 學習紀錄（S239）存在帳號上：看到第幾步、看完（最後一步）；準備中的課不記
loadMine();
const done = computed(() => new Set([...mine.value].filter(([, r]) => r.done_at).map(([id]) => id)));
watch([() => lesson.value.id, index], ([id, i]) => {
  if (!ready.value) return;
  if (last.value) reportDone(id, i);
  else reportStep(id, i);
}, { immediate: true });
const doneIn = (c: (typeof COURSE)[number]) => c.lessons.filter((l) => done.value.has(l.id)).length;
const open = ref(new Set(COURSE.map((c) => c.id)));
const toggle = (id: string) => { const s = new Set(open.value); if (s.has(id)) s.delete(id); else s.add(id); open.value = s; };
// 章底下的主題（第六章）預設收起來，只打開現在這課所在的主題
const groupKey = (c: { id: string }, g: { id: string }) => `${c.id}:${g.id}`;
watch(group, (g) => { if (g && chapter.value && !open.value.has(groupKey(chapter.value, g))) toggle(groupKey(chapter.value, g)); }, { immediate: true });

const go = (i: number) => emit('go', lesson.value.id, Math.min(Math.max(0, i), lesson.value.steps.length - 1));
function next() {
  if (ready.value && !last.value) go(index.value + 1);
  else if (hasPractice.value) practicing.value = true;
  else if (nextLesson.value) emit('go', nextLesson.value.id, 0);
}
const back = () => go(index.value - 1);

// ← → 換步驟（在輸入框裡不算）
function onKey(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  if (practicing.value || e.altKey || e.ctrlKey || e.metaKey || t?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); back(); }
}
onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));

const hl = computed(() => new Set(step.value?.hl ?? []));
</script>

<template>
  <div class="lab" :class="{ 'wide-ai': chapter?.plain }" data-testid="lab-course">
    <aside class="lab-tree" aria-label="課程目錄">
      <div class="tree-head"><span>課程</span><span class="muted">{{ LESSONS.length }} 課</span></div>
      <slot name="tree-head" />
      <div v-for="(c, ci) in COURSE" :key="c.id" class="tree-chapter">
        <button type="button" class="tree-row chapter" :aria-expanded="open.has(c.id)" @click="toggle(c.id)">
          <span class="caret" :class="{ open: open.has(c.id) }">›</span>
          <span class="grow">{{ c.plain ? '' : `${String(ci + 1).padStart(2, '0')}. ` }}{{ c.title }}</span>
          <span class="muted">{{ c.plain ? `${c.lessons.length} 課` : `${doneIn(c)}/${c.lessons.length}` }}</span>
        </button>
        <template v-if="open.has(c.id)">
          <template v-for="g in c.groups ?? [{ id: '', title: '', lessons: c.lessons }]" :key="g.id">
            <button v-if="g.id" type="button" class="tree-row group" :aria-expanded="open.has(groupKey(c, g))" @click="toggle(groupKey(c, g))">
              <span class="caret" :class="{ open: open.has(groupKey(c, g)) }">›</span>
              <span class="grow">{{ g.title }}</span>
              <span class="muted">{{ g.lessons.length }} 課</span>
            </button>
            <template v-if="!g.id || open.has(groupKey(c, g))">
              <button v-for="l in g.lessons" :key="l.id" type="button" class="tree-row lesson" :class="{ active: l.id === lesson.id, deep: !!g.id }" :aria-current="l.id === lesson.id ? 'page' : undefined" @click="emit('go', l.id, 0)">
                <span v-if="!c.plain" class="no">{{ pad(l.no) }}</span>
                <span class="grow">{{ l.title }}</span>
                <span v-if="!isReady(l)" class="soon">準備中</span>
                <span v-else-if="done.has(l.id) && !c.plain" class="check" aria-label="看完了">✓</span>
              </button>
            </template>
          </template>
        </template>
      </div>
    </aside>

    <LabPractice v-if="practicing && lesson.practice" :lesson-id="lesson.id" :practice="lesson.practice" @back="practicing = false" />
    <main v-else class="lab-main" :class="{ wide: !ready }">
      <header class="lesson-head">
        <div>
          <h1>{{ lesson.title }}</h1>
          <p class="muted"><span v-if="!chapter?.plain" class="side">{{ lesson.side }}</span><span v-if="lesson.tag" class="side tag" :class="{ team: lesson.tagTeam }">{{ lesson.tag }}</span> <template v-if="!chapter?.plain">分享 {{ pad(lesson.no) }} · </template>{{ lesson.summary }}</p>
        </div>
        <button v-if="hasPractice" type="button" class="btn practice-btn" @click="practicing = true">動手練習</button>
        <div class="badge">
          <span><b v-if="!chapter?.plain">{{ chapterNo }}</b> {{ chapter?.title }}</span>
          <small>{{ group ? `${group.title} · ` : '' }}第 {{ lessonNo }} 課，共 {{ (group ?? chapter)?.lessons.length }} 課</small>
        </div>
      </header>
      <div v-if="!ready || !step" class="stage soon-card" data-testid="lab-soon">
        <div>
          <p class="soon-big">準備中</p>
          <p>這一課的內容還在準備，之後會一步一步帶你看。</p>
          <button v-if="nextLesson" type="button" class="btn primary" @click="emit('go', nextLesson.id, 0)">先看下一個有內容的：分享 {{ pad(nextLesson.no) }} {{ nextLesson.title }} →</button>
        </div>
      </div>
      <template v-else>
      <div class="stage">
        <!-- 每一步照內容換呈現方式（斜角方塊、網址列、資料表），風格與動畫節奏一樣 -->
        <IsoScene v-if="isIso(step.scene)" :scene="step.scene" />
        <UrlScene v-else-if="step.scene.kind === 'url'" :scene="step.scene" />
        <CycleScene v-else-if="step.scene.kind === 'cycle'" :scene="step.scene" />
        <AiExplorerScene v-else-if="step.scene.kind === 'ai'" :scene="step.scene" @go="(id, s) => emit('go', id, s)" />
        <TermScene v-else-if="step.scene.kind === 'term'" :scene="step.scene" />
        <PipelineScene v-else-if="step.scene.kind === 'pipe'" :scene="step.scene" />
        <TableScene v-else :scene="step.scene" />
      </div>
      <nav class="dots" aria-label="這一課的步驟">
        <span class="dots-head"><b v-if="!chapter?.plain">這一課</b><span v-else /><span class="muted">第 {{ index + 1 }} 步，共 {{ lesson.steps.length }} 步</span></span>
        <div class="dots-row">
          <button type="button" class="dot-nav" aria-label="上一步" :disabled="index === 0" @click="back">‹</button>
          <div ref="track" class="dots-track">
            <template v-for="(s, i) in lesson.steps" :key="i">
              <span v-if="i" class="bar" :class="{ on: i <= index }" />
              <button type="button" class="dot" :class="{ on: i === index, past: i < index }" :title="s.title" :aria-label="`第 ${i + 1} 步：${s.title}`" :aria-current="i === index ? 'step' : undefined" @click="go(i)">{{ i + 1 }}</button>
            </template>
          </div>
          <button type="button" class="dot-nav" aria-label="下一步" :disabled="last && !nextLesson && !hasPractice" @click="next">›</button>
        </div>
      </nav>
      </template>
    </main>

    <section v-if="ready && step && !practicing" class="lab-side">
      <article class="card step-card" aria-live="polite">
        <div v-if="!chapter?.plain" class="step-meta"><span>STEP {{ index + 1 }} / {{ lesson.steps.length }}</span><span v-if="step.kind" class="kind" :class="step.kind">{{ STEP_KIND_LABEL[step.kind] }}</span></div>
        <h3 class="step-title">{{ step.title }}</h3>
        <!-- eslint-disable-next-line vue/no-v-html -- rich() 先跳脫，內容是寫死的課程文字 -->
        <p v-for="(t, i) in step.text" :key="i" v-html="rich(t)" />
        <div class="step-actions">
          <button type="button" class="btn ghost" :disabled="index === 0" @click="back">← 上一步</button>
          <button type="button" class="btn primary" :disabled="last && !nextLesson && !hasPractice" @click="next">{{ nextLabel }} →</button>
        </div>
      </article>
      <article v-if="lesson.code.length" class="card code-card">
        <h4>{{ lesson.codeTitle }}</h4>
        <pre><code><span v-for="(line, i) in lesson.code" :key="i" class="code-line" :class="{ hl: hl.has(i + 1), dim: hl.size && !hl.has(i + 1) }"><span class="ln">{{ i + 1 }}</span>{{ line || ' ' }}
</span></code></pre>
      </article>
      <article v-if="step.stats?.length" class="card stats-card">
        <h4>{{ lesson.statsTitle }}</h4>
        <div v-for="[k, v] in step.stats" :key="k" class="stat"><span>{{ k }}</span><b>{{ v }}</b></div>
      </article>
    </section>
  </div>
</template>

<style scoped>
.lab {
  display: grid; grid-template-columns: 280px minmax(0, 1fr) 380px; gap: 16px; padding: 16px; min-height: 100%;
  background: var(--lab-bg); color: var(--lab-ink); box-sizing: border-box;
}
.muted { color: var(--lab-muted); font-size: 12px; }
.grow { flex: 1; min-width: 0; text-align: left; }
button { font: inherit; color: inherit; }

.lab-tree { border-right: 1px solid var(--lab-line); padding-right: 12px; overflow: auto; }
.tree-head { display: flex; justify-content: space-between; align-items: baseline; font-weight: 700; padding: 4px 8px 10px; }
.tree-row { display: flex; align-items: center; gap: 8px; width: 100%; padding: 7px 8px; border: 0; background: none; border-radius: 8px; cursor: pointer; }
.tree-row:hover { background: var(--lab-zone); }
.tree-row:focus-visible, .btn:focus-visible, .dot:focus-visible, .dot-nav:focus-visible { outline: 2px solid var(--lab-accent); outline-offset: 2px; }
.chapter { font-weight: 600; }
.caret { display: inline-block; transition: transform 0.2s; color: var(--lab-muted); }
.caret.open { transform: rotate(90deg); }
.lesson { padding-left: 28px; font-size: 14px; color: var(--lab-muted); }
.group { padding-left: 20px; font-size: 14px; font-weight: 600; }
.lesson.deep { padding-left: 44px; }
.lesson.active { background: var(--lab-accent-soft); color: var(--lab-ink); font-weight: 600; }
.check { color: var(--lab-accent); font-weight: 700; }

.lab-main { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.lab-main.wide { grid-column: span 2; }
.no { color: var(--lab-muted); font-variant-numeric: tabular-nums; font-size: 12px; }
.side.tag.team { color: #0f7b7a; background: #dcf1ef; } /* 第六章原教材：團隊專案的標籤用青色 */
:root[data-theme='dark'] .side.tag.team { color: #3fb8b3; background: #163533; }
.soon { font-size: 11px; color: var(--lab-muted); border: 1px dashed var(--lab-line); border-radius: 4px; padding: 0 5px; white-space: nowrap; }
.side { display: inline-block; font-size: 11px; font-weight: 600; color: var(--lab-accent); background: var(--lab-accent-soft); border-radius: 4px; padding: 0 6px; margin-right: 4px; }
.soon-card { text-align: center; }
.soon-card p { margin: 0 0 12px; }
.soon-big { font-size: 28px; font-weight: 700; letter-spacing: 0.1em; color: var(--lab-muted); }
.soon-card .btn { flex: none; white-space: normal; }
.lesson-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
.lesson-head h1 { margin: 0; font-size: 26px; letter-spacing: -0.01em; }
.lesson-head p { margin: 4px 0 0; }
.practice-btn { margin-left: auto; flex: none; border-color: var(--lab-accent); color: var(--lab-accent); font-weight: 600; }
.badge { display: flex; flex-direction: column; align-items: flex-end; font-weight: 600; white-space: nowrap; }
.badge b { background: var(--lab-ink); color: var(--lab-bg); border-radius: 4px; padding: 0 5px; margin-right: 4px; font-size: 12px; }
.badge small { color: var(--lab-muted); letter-spacing: 0.06em; font-size: 11px; margin-top: 2px; }
.stage {
  flex: none; height: clamp(360px, calc(100vh - 330px), 640px); box-sizing: border-box; border: 1px solid var(--lab-line); border-radius: 14px; padding: 12px; /* 高度有上限、不跟著整排撐高（右欄比較長時 flex: 1 會把它撐到上千像素）：大的場景照比例縮，步驟圓點不會被擠出畫面 */
  background-color: var(--lab-card);
  display: flex; align-items: center; justify-content: center;
}
.dots { border: 1px solid var(--lab-line); border-radius: 14px; background: var(--lab-card); padding: 10px 14px; }
.dots-head { display: flex; justify-content: space-between; font-size: 12px; letter-spacing: 0.06em; margin-bottom: 8px; }
.dots-row { display: flex; align-items: center; }
.dot, .dot-nav { border-radius: 50%; border: 1.5px solid var(--lab-line); background: var(--lab-card); cursor: pointer; font-size: 13px; font-weight: 600; }
.dot-nav { flex: none; width: 30px; height: 30px; }
/* 步數多時圓點先縮到 22px，還放不下就在軌道裡左右捲；上一步／下一步固定在兩端（S246） */
.dot { flex: 0 1 30px; min-width: 22px; aspect-ratio: 1; padding: 0; }
.dots-track { position: relative; flex: 1; min-width: 0; display: flex; align-items: center; overflow-x: auto; padding: 6px; margin: -6px 0; scrollbar-width: thin; }
.dot-nav { border-radius: 8px; color: var(--lab-muted); }
.dot-nav:disabled { opacity: 0.4; cursor: default; }
.dot.past { border-color: var(--lab-accent); color: var(--lab-accent); }
.dot.on { background: var(--lab-accent); border-color: var(--lab-accent); color: #fff; box-shadow: 0 0 0 4px var(--lab-accent-soft); }
.bar { flex: 1; min-width: 4px; height: 2px; background: var(--lab-line); margin: 0 4px; transition: background 0.4s; }
.bar.on { background: var(--lab-accent); }
.dots-row > .dot-nav:first-child { margin-right: 4px; }
.dots-row > .dot-nav:last-child { margin-left: 4px; }

.lab-side { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.card { border: 1px solid var(--lab-line); border-radius: 14px; background: var(--lab-card); padding: 16px 18px; }
.card h4 { margin: 0 0 10px; font-size: 15px; }
.step-card { min-height: 280px; display: flex; flex-direction: column; }
.step-meta { display: flex; justify-content: space-between; align-items: center; font-size: 12px; letter-spacing: 0.08em; color: var(--lab-muted); font-weight: 600; }
.kind { font-size: 11px; padding: 2px 8px; border-radius: 4px; background: var(--lab-accent-soft); color: var(--lab-accent); }
.kind.tip { background: var(--lab-ink); color: var(--lab-bg); }
.step-title { margin: 8px 0 6px; font-size: 21px; }
.step-card p { margin: 0 0 8px; line-height: 1.7; font-size: 14.5px; }
.step-card :deep(code) { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.88em; background: var(--lab-zone); border: 1px solid var(--lab-line); border-radius: 4px; padding: 0 4px; }
.step-actions { margin-top: auto; padding-top: 10px; display: flex; gap: 8px; }
.btn { border-radius: 8px; padding: 9px 14px; cursor: pointer; border: 1px solid var(--lab-line); background: var(--lab-card); white-space: nowrap; }
.btn:disabled { opacity: 0.45; cursor: default; }
.btn.primary { flex: 1; background: var(--lab-accent); border-color: var(--lab-accent); color: #fff; font-weight: 600; overflow: hidden; text-overflow: ellipsis; text-align: left; }
.code-card { padding: 14px 0 0; overflow: hidden; }
.code-card h4 { padding: 0 18px; }
pre { margin: 0; background: var(--lab-code); color: #e9e2da; font-size: 12.5px; line-height: 1.75; padding: 10px 0; overflow-x: auto; }
.code-line { display: block; padding: 0 14px 0 0; white-space: pre; transition: background 0.3s, opacity 0.3s; }
.code-line.hl { background: rgba(217, 96, 74, 0.32); }
.code-line.dim { opacity: 0.45; }
.ln { display: inline-block; width: 34px; text-align: right; padding-right: 12px; color: #8a817a; user-select: none; }
.stat { display: flex; justify-content: space-between; align-items: center; padding: 6px 0; font-size: 14px; }
.stat b { background: var(--lab-zone); border: 1px solid var(--lab-line); border-radius: 6px; padding: 1px 8px; font-size: 13px; }

/* 第六章 AI技術（原教材畫布，S238）：原教材的圖是照約 1100px 寬畫的，放在中間欄（約 690px）字會被縮到 7～9px；
   這一章把步驟卡移到畫布下面（跟原教材底部說明列同一個位置），畫布用滿右邊兩欄 */
.lab.wide-ai { grid-template-columns: 280px minmax(0, 1fr); grid-template-rows: auto 1fr; align-items: start; }
.lab.wide-ai .lab-tree { grid-row: span 2; }
.lab.wide-ai .lab-side { grid-column: 2; }
.lab.wide-ai .step-card { min-height: 0; }
.lab.wide-ai .lesson-head { order: -2; } /* 步驟列放在課名下面、畫布上面（使用者 2026-12-08） */
.lab.wide-ai .dots { order: -1; }
.lab.wide-ai .stage { height: clamp(380px, calc(100vh - 400px), 720px); }

@media (max-width: 1180px) {
  .lab.wide-ai { grid-template-columns: minmax(0, 1fr); grid-template-rows: none; }
  .lab.wide-ai .lab-tree { grid-row: auto; }
  .lab.wide-ai .lab-side { grid-column: auto; }
  .lab-main.wide { grid-column: auto; }
  .lab { grid-template-columns: minmax(0, 1fr); }
  .lab-tree { border-right: 0; border-bottom: 1px solid var(--lab-line); padding: 0 0 8px; max-height: 220px; }
  .stage { height: clamp(280px, 55vh, 480px); }
}
</style>

<style>
/* 實驗室配色（米白格線底、珊瑚紅）：要跟著 <html data-theme> 切換，scoped 的 :global() 編不出這種選擇器，所以放全域 */
.lab {
  --lab-bg: #f3efe8; --lab-card: #fbf8f3; --lab-ink: #2b2522; --lab-muted: #7a706a; --lab-line: #e4ddd3;
  --lab-accent: #d9604a; --lab-accent-soft: #f6d3c9; --lab-face-top: #faf7f2; --lab-face-left: #f1ece4; --lab-face-right: #e6dfd5;
  --lab-zone: rgba(217, 96, 74, 0.05); --lab-grid: rgba(120, 100, 80, 0.1); --lab-grid-line: rgba(120, 100, 80, 0.16); --lab-code: #2a2624;
}
:root[data-theme='dark'] .lab {
  --lab-bg: #1c1918; --lab-card: #252120; --lab-ink: #efe7df; --lab-muted: #a89d95; --lab-line: #3a3431;
  --lab-accent: #e8745d; --lab-accent-soft: #5a2f27; --lab-face-top: #3a3431; --lab-face-left: #2e2927; --lab-face-right: #262120;
  --lab-zone: rgba(232, 116, 93, 0.06); --lab-grid: rgba(255, 255, 255, 0.05); --lab-grid-line: rgba(255, 255, 255, 0.07); --lab-code: #141211;
}
</style>

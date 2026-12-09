<script setup lang="ts">
// 實驗室第六章（S238，使用者 2026-12-08）：原教材「以醫療案例認識AI技術_探索式解說」的畫布照原本的方式畫——
// 換課時把那課的 html 放進來、跑它的 init（滑桿、按鈕等互動），換步驟時照原本 engine 的 applyStep：
// data-s＝第幾步才出現、data-hl＝哪幾步反白、data-only＝只在哪幾步顯示，再呼叫課自己的 _step。這段邏輯照抄原檔，不要改。
// 原教材「前往該課」的 #課-步 連結改成換到實驗室對應的課（emit go）。
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { AiScene } from '../iso';
import { L } from './source';
import { aiLessonId } from './lessons';
import './explorer.css';

const props = defineProps<{ scene: AiScene }>();
const emit = defineEmits<{ go: [lessonId: string, step: number] }>();
const el = ref<HTMLElement | null>(null);
const box = ref<HTMLElement | null>(null);
type Stage = HTMLElement & { _step?: ((i: number) => void) | null; _i?: number };
let shown = -1;

function applyStep(st: Stage, i: number) {
  st._i = i;
  st.querySelectorAll<HTMLElement>('[data-s]').forEach((e) => e.classList.toggle('hide', i < +e.dataset.s!));
  st.querySelectorAll<HTMLElement>('[data-hl]').forEach((e) => e.classList.toggle('hl', e.dataset.hl!.split(',').map(Number).includes(i)));
  st.querySelectorAll<HTMLElement>('[data-only]').forEach((e) => e.classList.toggle('gone', !e.dataset.only!.split(',').map(Number).includes(i)));
  if (st._step) st._step(i);
}

function render() {
  const st = el.value as Stage | null;
  if (!st) return;
  const l = L[props.scene.lesson]!;
  if (shown !== props.scene.lesson) {
    shown = props.scene.lesson;
    st._step = null;
    st.dataset.lesson = String(props.scene.lesson); // 給 explorer.css 個別調某一課的字
    st.innerHTML = l.html;
    st._i = 0;
    if (l.init) l.init(st);
    st.scrollTop = 0;
  }
  applyStep(st, props.scene.step);
  fit();
}

// 原教材的畫布會跟著內容往下長，實驗室的畫布高度固定：內容比框高就整張等比例縮小（transform，滑桿與按鈕照樣能點），不改內容。
// 不用 zoom：原教材的圖是百分比寬度，zoom 後版面寬度跟著放大，圖又長回來，高度縮不下去
let ro: ResizeObserver | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const scale = ref(1);
const fitH = ref<number | null>(null);
function fit(again = true) {
  const st = el.value, b = box.value;
  if (!st || !b) return;
  const room = b.clientHeight - 28; // 扣掉上下 padding
  const need = st.offsetHeight; // transform 不影響版面高度，量到的是原本的高
  scale.value = need > room && need > 0 ? Math.max(0.45, room / need) : 1;
  fitH.value = scale.value < 1 ? need * scale.value : null;
  if (!again) return;
  clearTimeout(timer);
  timer = setTimeout(() => fit(false), 500); // data-s 的過場跑完再量一次（只補量一次，不會一直重排）
}
onMounted(() => {
  render();
  if (typeof ResizeObserver === 'function' && box.value) { ro = new ResizeObserver(() => fit(false)); ro.observe(box.value); }
});
onBeforeUnmount(() => { ro?.disconnect(); clearTimeout(timer); });
watch(() => [props.scene.lesson, props.scene.step], render);

function onClick(e: MouseEvent) {
  const a = (e.target as HTMLElement).closest?.('a[href^="#"]');
  const m = a?.getAttribute('href')?.match(/^#(\d+)-(\d+)/);
  if (!m) return;
  e.preventDefault();
  emit('go', aiLessonId(+m[1]!), +m[2]!);
}
</script>

<template>
  <div ref="box" class="ai-scene">
    <div class="ai-fit" :style="fitH ? { height: `${fitH}px` } : undefined">
      <div ref="el" class="ai-x" :style="scale < 1 ? { transform: `scale(${scale})` } : undefined" @click="onClick" />
    </div>
  </div>
</template>

<style scoped>
/* 原教材的畫布是一頁往下長；實驗室的畫布有固定高度，內容短就置中、長就在框裡捲 */
.ai-scene { width: 100%; height: 100%; overflow: auto; display: flex; flex-direction: column; padding: 14px; box-sizing: border-box; }
.ai-fit { margin: auto 0; width: 100%; flex: none; }
.ai-x { width: 100%; max-width: 1100px; margin: 0 auto; transform-origin: top center; } /* 原教材照約 1100px 寬設計；再寬圖會跟著變高、整張反而被縮小 */
</style>

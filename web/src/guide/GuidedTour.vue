<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { newPracticeSession } from './practiceSession';
import GuidePracticePanel from './GuidePracticePanel.vue';
import type { TourStep } from './tours';
import { activeTour } from './tourState';
import { readProgress, saveProgress } from './useGuidePrefs';
const props = withDefaults(defineProps<{ scope: string; userId?: number; ready: boolean; steps: TourStep[]; autoStart?: boolean; storagePrefix?: string }>(), { autoStart: false, storagePrefix: 'iini.guide-tour.v1' });
const router = useRouter();
const route = useRoute();
const active = ref(false);
const practiceSession = reactive(newPracticeSession());
const index = ref(0);
const loading = ref(false);
const box = ref({ top: 0, left: 0, width: 0, height: 0 });
const hasTarget = ref(false);
const card = ref<HTMLElement>();
const size = ref({ width: window.innerWidth, height: window.innerHeight });
const cardHeight = ref(220);
let previousFocus: HTMLElement | null = null;
let sequence = 0;
let observer: ResizeObserver | null = null;
let targetTimer: ReturnType<typeof setInterval> | undefined;
let initiatedRoute = false;
const step = computed(() => props.steps[index.value]);
const key = () => `${props.storagePrefix}.${props.scope}.${props.userId ?? 'anonymous'}`;
const cardStyle = computed(() => {
  if (size.value.width <= 600) return { left: '12px', right: '12px', bottom: '12px' };
  const below = box.value.top + box.value.height + 12;
  const top = below + cardHeight.value <= size.value.height - 12 ? below : Math.max(12, box.value.top - cardHeight.value - 12);
  return { top: `${Math.min(top, Math.max(12, size.value.height - cardHeight.value - 12))}px`, left: `${Math.max(12, Math.min(box.value.left, size.value.width - 384))}px` };
});
function targetElement() {
  if (!step.value?.target) return null;
  return [...document.querySelectorAll<HTMLElement>(step.value.target)].find(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden') ?? null;
}
function locate() {
  size.value = { width: window.innerWidth, height: window.innerHeight };
  const el = targetElement(); hasTarget.value = !!el;
  if (el) { const r = el.getBoundingClientRect(); box.value = { top: r.top - 4, left: r.left - 4, width: r.width + 8, height: r.height + 8 }; }
  else box.value = { top: Math.max(12, size.value.height / 3), left: Math.max(12, size.value.width / 2 - 186), width: 0, height: 0 };
}
async function showStep() {
  const request = ++sequence;
  loading.value = true;
  try {
    if (step.value?.route && route.fullPath !== router.resolve(step.value.route).fullPath) {
      initiatedRoute = true;
      try { await router.push(step.value.route); } finally { initiatedRoute = false; }
    }
    await nextTick();
    // Bounded wait for page mounting; missing targets never block the tour.
    for (let n = 0; n < 10 && !targetElement(); n++) {
      await new Promise(resolve => setTimeout(resolve, 50));
      if (!active.value || request !== sequence) return;
    }
    if (!active.value || request !== sequence) return;
    targetElement()?.scrollIntoView({ block: 'center', behavior: 'instant' });
    locate();
    saveProgress(key(), 'in_progress', index.value);
  } catch { hasTarget.value = false; }
  finally {
    if (active.value && request === sequence) { loading.value = false; await nextTick(); card.value?.focus(); }
  }
}
function start(resume = false) {
  if (!props.steps.length || !props.userId) return;
  const saved = resume ? readProgress(key()) : null;
  Object.assign(practiceSession, newPracticeSession());
  previousFocus = document.activeElement as HTMLElement;
  index.value = Math.min(saved?.status === 'in_progress' ? saved.step : 0, props.steps.length - 1);
  activeTour.value = props.scope;
  active.value = true;
  void showStep();
}
function close(status?: 'completed' | 'skipped') {
  if (status) saveProgress(key(), status, index.value);
  sequence++; active.value = false; loading.value = false;
  if (activeTour.value === props.scope) activeTour.value = null;
  if (previousFocus?.isConnected) previousFocus.focus();
}
function next() { if (index.value === props.steps.length - 1) close('completed'); else { index.value++; void showStep(); } }
function previous() { if (index.value > 0) { index.value--; void showStep(); } }
function keyboard(e: KeyboardEvent) {
  if (!active.value) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close('skipped'); }
  if (e.key === 'Tab') {
    const elements = [...(card.value?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]') ?? [])].filter(el => el.tabIndex >= 0 && el.getClientRects().length > 0);
    if (!elements?.length) return;
    const first = elements[0]!, last = elements[elements.length - 1]!;
    if (e.shiftKey && (document.activeElement === first || document.activeElement === card.value)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || document.activeElement === card.value)) { e.preventDefault(); first.focus(); }
  }
}
function removeListeners() { window.removeEventListener('resize', locate); window.removeEventListener('scroll', locate, true); window.removeEventListener('keydown', keyboard, true); observer?.disconnect(); observer = null; clearInterval(targetTimer); targetTimer = undefined; }
watch(active, async v => {
  if (!v) { removeListeners(); return; }
  targetTimer = setInterval(locate, 300);
  window.addEventListener('resize', locate); window.addEventListener('scroll', locate, true); window.addEventListener('keydown', keyboard, true);
  await nextTick();
  if (active.value && card.value) { observer = new ResizeObserver(() => { cardHeight.value = card.value?.getBoundingClientRect().height ?? 220; }); observer.observe(card.value); }
});
watch(() => [props.ready, props.userId] as const, ([ready, id]) => {
  const saved = readProgress(key());
  if (props.autoStart && ready && id != null && !active.value && !activeTour.value && !saved) start();
}, { immediate: true, flush: 'post' });
watch(activeTour, scope => { if (active.value && scope !== props.scope) close(); });
watch(() => props.userId, () => { if (active.value) close(); });
watch(() => route.path, () => { if (active.value && !initiatedRoute) close(); });
onBeforeUnmount(() => { sequence++; removeListeners(); if (activeTour.value === props.scope) activeTour.value = null; });
defineExpose({ start });
</script>
<template>
  <Teleport to="body">
    <div v-if="active" class="tour-layer">
      <div class="tour-shade" :class="{ 'has-target': hasTarget && !loading }" />
      <div v-if="hasTarget && !loading" class="tour-focus" :style="{ top: `${box.top}px`, left: `${box.left}px`, width: `${box.width}px`, height: `${box.height}px` }" />
      <div ref="card" class="tour-card" :style="cardStyle" role="dialog" aria-modal="true" :aria-labelledby="`tour-title-${scope}`" tabindex="-1" :aria-busy="loading" :aria-describedby="`tour-description-${scope}`">
        <span class="tour-count">{{ index + 1 }} / {{ steps.length }}</span>
        <strong :id="`tour-title-${scope}`">{{ step?.title }}</strong>
        <p :id="`tour-description-${scope}`">{{ step?.text }}</p>
        <p v-if="!hasTarget && !loading" class="tour-count">這個位置目前沒有顯示，仍可繼續閱讀教學。</p>
        <guide-practice-panel v-if="step?.practice && !loading" :key="step.id" :kind="step.practice" :session="practiceSession" />
        <div class="tour-actions"><button type="button" @click="close('skipped')">結束教學</button><button v-if="index" type="button" :disabled="loading" @click="previous">上一步</button><button type="button" class="tour-next" :disabled="loading" @click="next">{{ index === steps.length - 1 ? '知道了' : '下一步' }}</button></div>
      </div>
    </div>
  </Teleport>
</template>
<style scoped>
.tour-layer { position: fixed; inset: 0; z-index: 10000; }
.tour-shade { position: absolute; inset: 0; background: rgb(0 0 0 / 45%); }
.tour-shade.has-target { background: transparent; }
.tour-focus { position: fixed; border-radius: 6px; border: 2px solid var(--iini-accent); box-shadow: 0 0 0 9999px rgb(0 0 0 / 45%); pointer-events: none; }
.tour-card { position: fixed; width: 372px; max-width: calc(100vw - 24px); max-height: calc(100dvh - 24px); overflow-y: auto; box-sizing: border-box; border-radius: 12px; padding: 18px; background: var(--iini-card); color: var(--iini-text-strong); box-shadow: 0 8px 32px #0004; outline: none; }
.tour-count { display: block; font-size: 12px; color: var(--iini-text-muted); margin-bottom: 6px; }
.tour-card > p { font-size: 14px; line-height: 1.7; margin: 8px 0 16px; }
.tour-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
.tour-actions button { cursor: pointer; border: 1px solid var(--iini-border); border-radius: 6px; background: transparent; color: inherit; padding: 5px 9px; font: inherit; font-size: 13px; }
.tour-actions button:focus-visible { outline: 2px solid var(--iini-accent); outline-offset: 2px; }
.tour-actions .tour-next { background: var(--iini-accent); color: var(--iini-page); }
@media (max-width: 600px) { .tour-card { width: auto; max-height: 70dvh; } }
</style>

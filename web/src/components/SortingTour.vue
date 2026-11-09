<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { readStore, writeStore } from '@/issues/safeStorage';
const props = defineProps<{ scope: string; userId?: number; ready: boolean; steps: { target: string; title: string; text: string }[] }>();
const active = ref(false);
const index = ref(0);
const box = ref({ top: 0, left: 0, width: 0, height: 0 });
const hasTarget = ref(false);
const step = computed(() => props.steps[index.value]);
const key = () => `iini.sorting-tour.v1.${props.scope}.${props.userId ?? 'anonymous'}`;
const cardStyle = computed(() => ({ top: `${Math.max(12, Math.min(box.value.top + box.value.height + 12, window.innerHeight - 220))}px`, left: `${Math.max(12, Math.min(box.value.left, window.innerWidth - 332))}px` }));
const root = ref<HTMLElement>();
let previousFocus: HTMLElement | null = null;
function locate() {
  const el = document.querySelector<HTMLElement>(step.value?.target ?? '');
  hasTarget.value = !!el;
  if (el) { const r = el.getBoundingClientRect(); box.value = { top: r.top - 4, left: r.left - 4, width: r.width + 8, height: r.height + 8 }; }
  else box.value = { top: Math.max(20, window.innerHeight / 3 - 40), left: Math.max(12, window.innerWidth / 2 - 160), width: 0, height: 0 };
}
async function showStep() {
  await nextTick();
  if (!active.value) return;
  document.querySelector(step.value?.target ?? '')?.scrollIntoView({ block: 'center', behavior: 'instant' });
  locate();
  root.value?.focus();
}
function start() {
  previousFocus = document.activeElement as HTMLElement;
  index.value = 0; active.value = true;
  void showStep();
}
function finish() { active.value = false; writeStore(key(), '1'); previousFocus?.focus(); }
function next() { if (index.value === props.steps.length - 1) finish(); else { index.value++; void showStep(); } }
function keyboard(e: KeyboardEvent) {
  if (!active.value) return;
  if (e.key === 'Escape') { e.preventDefault(); finish(); }
  if (e.key === 'Tab') {
    const buttons = root.value?.querySelectorAll<HTMLButtonElement>('button');
    if (!buttons?.length) return;
    const first = buttons[0]!, last = buttons[buttons.length - 1]!;
    if (e.shiftKey && (document.activeElement === first || document.activeElement === root.value)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || document.activeElement === root.value)) { e.preventDefault(); first.focus(); }
  }
}
watch(() => [props.ready, props.userId] as const, ([ready, id]) => { if (ready && id != null && !active.value && !readStore(key())) start(); }, { immediate: true, flush: 'post' });
watch(active, (v) => {
  if (v) { window.addEventListener('resize', locate); window.addEventListener('scroll', locate, true); window.addEventListener('keydown', keyboard); }
  else removeListeners();
}, { immediate: true });
function removeListeners() { window.removeEventListener('resize', locate); window.removeEventListener('scroll', locate, true); window.removeEventListener('keydown', keyboard); }
onBeforeUnmount(removeListeners);
defineExpose({ start });
</script>
<template>
  <Teleport to="body">
    <div v-if="active" class="tour-layer">
      <div class="tour-shade" :class="{ 'has-target': hasTarget }" />
      <div v-if="hasTarget" class="tour-focus" :style="{ top: `${box.top}px`, left: `${box.left}px`, width: `${box.width}px`, height: `${box.height}px` }" />
      <div ref="root" class="tour-card" :style="cardStyle" role="dialog" aria-modal="true" aria-labelledby="sorting-tour-title" tabindex="-1">
        <span class="tour-count">{{ index + 1 }} / {{ steps.length }}</span>
        <strong id="sorting-tour-title">{{ step?.title }}</strong>
        <p>{{ step?.text }}</p>
        <div class="tour-actions"><button @click="finish">跳過教學</button><button v-if="index" @click="index--; showStep()">上一步</button><button class="tour-next" @click="next">{{ index === steps.length - 1 ? '知道了' : '下一步' }}</button></div>
      </div>
    </div>
  </Teleport>
</template>
<style scoped>
.tour-layer { position: fixed; inset: 0; z-index: 10000; }
.tour-shade { position: absolute; inset: 0; background: rgb(0 0 0 / 45%); }
.tour-shade.has-target { background: transparent; }
.tour-focus { position: fixed; border-radius: 6px; border: 2px solid var(--iini-accent); box-shadow: 0 0 0 9999px rgb(0 0 0 / 45%); background: transparent; pointer-events: none; }
.tour-card { position: fixed; width: min(320px, calc(100vw - 24px)); box-sizing: border-box; border-radius: 12px; padding: 18px; background: var(--iini-card); color: var(--iini-text-strong); box-shadow: 0 8px 32px #0004; outline: none; }
.tour-count { display: block; font-size: 12px; color: var(--iini-text-muted); margin-bottom: 6px; }
.tour-card p { font-size: 14px; line-height: 1.6; margin: 8px 0 16px; }
.tour-actions { display: flex; gap: 8px; justify-content: flex-end; }
.tour-actions button { cursor: pointer; border: 1px solid var(--iini-border); border-radius: 6px; background: transparent; color: inherit; padding: 5px 9px; font: inherit; font-size: 13px; }
.tour-actions .tour-next { background: var(--iini-accent); color: white; }
</style>

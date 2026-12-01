<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue';
import { OFFBOARDING_SCROLL } from './offboardingScroll';

const emit = defineEmits<{ close: [] }>();

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.preventDefault();
    emit('close');
  }
}

onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<template>
  <div class="scroll-backdrop" data-testid="offboarding-scroll-modal" @click.self="emit('close')">
    <div class="scroll-paper">
      <div class="scroll-header">
        <div>
          <div class="scroll-sub">{{ OFFBOARDING_SCROLL.subtitle }}</div>
          <h2 class="scroll-title">📜 {{ OFFBOARDING_SCROLL.title }}</h2>
          <div class="scroll-quote">「{{ OFFBOARDING_SCROLL.quote }}」—— {{ OFFBOARDING_SCROLL.author }}</div>
        </div>
        <button class="scroll-close" type="button" aria-label="關閉卷軸" @click="emit('close')">✕</button>
      </div>

      <div class="scroll-body">
        <div
          v-for="q in OFFBOARDING_SCROLL.quests"
          :key="q.badge"
          class="quest-card"
          :class="{ final: q.highlight }"
        >
          <div class="quest-head">
            <span class="quest-badge">{{ q.badge }}</span>
            <strong class="quest-name">{{ q.title }}</strong>
          </div>
          <ul class="quest-steps">
            <li v-for="(step, idx) in q.steps" :key="idx">{{ step }}</li>
          </ul>
        </div>

        <div class="pitfall-box">
          <div class="pitfall-title">⚠️ {{ OFFBOARDING_SCROLL.pitfallTitle }}</div>
          <div class="pitfall-text">{{ OFFBOARDING_SCROLL.pitfall }}</div>
        </div>
      </div>

      <div class="scroll-footer">
        <button class="scroll-ok" type="button" @click="emit('close')">收起卷軸（Esc）</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.scroll-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(15, 10, 6, 0.72);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.scroll-paper {
  width: min(640px, 100%);
  max-height: 86vh;
  display: flex;
  flex-direction: column;
  background: linear-gradient(180deg, #f6e7c4 0%, #ebd6a7 100%);
  border: 3px solid #7a5223;
  border-radius: 12px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.55), inset 0 0 0 2px rgba(255, 246, 224, 0.65);
  color: #3a2212;
  overflow: hidden;
}

.scroll-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  padding: 16px 20px 12px;
  border-bottom: 2px dashed #b99352;
  background: rgba(255, 248, 230, 0.45);
}

.scroll-sub {
  font-size: 12px;
  color: #7c5628;
  letter-spacing: 0.06em;
}

.scroll-title {
  margin: 4px 0 4px;
  font-size: 20px;
  font-weight: 800;
  color: #3a2212;
}

.scroll-quote {
  font-size: 13px;
  color: #6b4423;
  font-style: italic;
}

.scroll-close {
  border: 1px solid #9c7238;
  background: #f3e0b5;
  color: #4a2d16;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 15px;
  font-weight: 700;
  flex-shrink: 0;
}
.scroll-close:hover {
  background: #e6c989;
}

.scroll-body {
  padding: 14px 20px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.quest-card {
  background: rgba(255, 250, 238, 0.78);
  border: 1.5px solid #c6a56b;
  border-radius: 8px;
  padding: 10px 14px;
}

.quest-card.final {
  background: #f5e2b0;
  border-color: #b87a1e;
}

.quest-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.quest-badge {
  background: #5e3d1e;
  color: #fff4d6;
  font-size: 12px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 5px;
  white-space: nowrap;
}

.quest-card.final .quest-badge {
  background: #8f4f12;
}

.quest-name {
  font-size: 15px;
  color: #3a2212;
}

.quest-steps {
  margin: 0 0 0 18px;
  padding: 0;
  font-size: 13.5px;
  line-height: 1.65;
  color: #4a2d1b;
}

.pitfall-box {
  background: #fde8e4;
  border: 2px solid #c94a38;
  border-radius: 8px;
  padding: 10px 14px;
  color: #7a1f14;
}

.pitfall-title {
  font-weight: 800;
  font-size: 14px;
  margin-bottom: 3px;
}

.pitfall-text {
  font-size: 13.5px;
  line-height: 1.55;
}

.scroll-footer {
  padding: 10px 20px 14px;
  border-top: 1px solid rgba(156, 114, 56, 0.35);
  display: flex;
  justify-content: flex-end;
  background: rgba(255, 248, 230, 0.35);
}

.scroll-ok {
  border: 2px solid #7a5223;
  background: #8f5b24;
  color: #fff8e7;
  padding: 6px 16px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
.scroll-ok:hover {
  background: #734719;
}
</style>

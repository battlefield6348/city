<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';

import { CHAT_MAX } from './peers';

export interface ChatLine {
  id: number;
  name: string;
  text: string;
  at: number; // performance.now()
}

// bottom：離底多遠（右下角有時速表〔S54〕、操作提示〔2026-11-17〕時往上讓開），沒給是 12px
const props = defineProps<{ lines: ChatLine[]; open: boolean; bottom?: number }>();
const emit = defineEmits<{ send: [text: string]; close: [] }>();

const SHOW_MS = 10000; // 沒在打字時一則顯示多久

const draft = ref('');
const input = ref<HTMLInputElement | null>(null);
const list = ref<HTMLElement | null>(null);
// 每秒重算一次哪些已經過期
const now = ref(performance.now());
const tick = setInterval(() => (now.value = performance.now()), 1000);
onBeforeUnmount(() => clearInterval(tick));

watch(
  () => props.open,
  async (open) => {
    if (!open) return;
    draft.value = '';
    await nextTick();
    input.value?.focus();
  }
);
watch(
  () => [props.lines.length, props.open],
  async () => {
    now.value = performance.now();
    await nextTick();
    list.value?.scrollTo({ top: list.value.scrollHeight });
  }
);

function onKey(e: KeyboardEvent) {
  if (e.isComposing) return; // 注音選字的 Enter 不送
  if (e.key === 'Enter') {
    const text = draft.value.trim();
    if (text) emit('send', text);
    emit('close');
  } else if (e.key === 'Escape') emit('close');
}
</script>

<template>
  <div class="chat" :class="{ 'chat--open': open }" :style="bottom === undefined ? undefined : { bottom: `${bottom}px` }" data-testid="city-chat">
    <div ref="list" class="chat-lines" role="log" aria-live="polite" aria-label="聊天">
      <div v-for="l in lines" v-show="open || now - l.at < SHOW_MS" :key="l.id" class="chat-line">
        <span class="chat-name">{{ l.name }}</span>：{{ l.text }}
      </div>
    </div>
    <input
      v-if="open"
      ref="input"
      v-model="draft"
      class="chat-input"
      :maxlength="CHAT_MAX"
      placeholder="說點什麼… Enter 送出 · Esc 取消"
      aria-label="聊天訊息"
      data-testid="city-chat-input"
      @keydown="onKey"
      @blur="emit('close')"
    />
  </div>
</template>

<style scoped>
/* 右下角；沒在打字時不擋點擊 */
.chat {
  position: absolute;
  z-index: 2;
  right: 12px;
  bottom: 12px;
  width: min(340px, calc(100% - 24px));
  font-size: 13px;
  pointer-events: none;
}
.chat--open {
  pointer-events: auto;
}
.chat-lines {
  max-height: 180px;
  overflow-y: auto;
}
.chat-line {
  margin-top: 4px;
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--iini-overlay);
  color: var(--iini-text-strong);
  overflow-wrap: anywhere;
}
.chat-name {
  font-weight: 600;
}
.chat-input {
  box-sizing: border-box;
  width: 100%;
  margin-top: 6px;
  padding: 6px 8px;
  border: 1px solid var(--iini-border);
  border-radius: 6px;
  background: var(--iini-card);
  color: var(--iini-text-strong);
  font: inherit;
}
</style>

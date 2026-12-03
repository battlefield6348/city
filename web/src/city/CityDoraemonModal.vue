<template>
  <div class="dora-backdrop" @click.self="emit('close')" @keydown.esc="emit('close')">
    <div class="dora-card" role="dialog" aria-modal="true" aria-label="跟哆啦O夢聊聊">
      <button class="dora-close" type="button" title="關閉 (Esc)" @click="emit('close')">✕</button>

      <div class="dora-header">
        <div class="dora-bell">🔔</div>
        <div>
          <h2 class="dora-title">哆啦O夢</h2>
          <p class="dora-sub">住在二樓沙發旁、看似萬能其實不太想幫忙的藍色機器貓</p>
        </div>
      </div>

      <div class="dora-prompt">
        「說吧，今天又遇到什麼麻煩事了？有什麼問題儘管問我看看…」
      </div>

      <form class="dora-form" @submit.prevent="onSubmit">
        <input
          ref="inputRef"
          v-model="text"
          type="text"
          maxlength="120"
          class="dora-input"
          placeholder="輸入你想問哆啦O夢的事情或煩惱..."
        />
        <div class="dora-actions">
          <button type="button" class="dora-btn-cancel" @click="emit('close')">算了</button>
          <button type="submit" class="dora-btn-send" :disabled="!text.trim()">告訴哆啦O夢</button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue';

const emit = defineEmits<{
  close: [];
  submit: [text: string];
}>();

const text = ref('');
const inputRef = ref<HTMLInputElement | null>(null);

onMounted(() => {
  void nextTick(() => inputRef.value?.focus());
});

function onSubmit() {
  const val = text.value.trim();
  if (!val) return;
  emit('submit', val);
}
</script>

<style scoped>
.dora-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(10, 18, 32, 0.62);
  backdrop-filter: blur(6px);
  padding: 20px;
}

.dora-card {
  position: relative;
  width: min(500px, 94vw);
  border-radius: 22px;
  border: 2px solid #38bdf8;
  background: linear-gradient(160deg, #f0f9ff 0%, #ffffff 55%, #e0f2fe 100%);
  box-shadow: 0 24px 64px rgba(2, 132, 199, 0.35), 0 0 0 4px rgba(56, 189, 248, 0.16);
  padding: 28px 28px 24px;
  color: #0f172a;
  font-family: 'Microsoft JhengHei', 'PingFang TC', sans-serif;
}

.dora-close {
  position: absolute;
  top: 14px;
  right: 14px;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid #bae6fd;
  background: #ffffff;
  color: #475569;
  font-size: 15px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
}

.dora-close:hover {
  background: #0284c7;
  color: #ffffff;
  border-color: #0284c7;
}

.dora-header {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 18px;
}

.dora-bell {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: linear-gradient(145deg, #fde047, #f59e0b);
  border: 3px solid #dc2626;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26px;
  box-shadow: 0 6px 16px rgba(245, 158, 11, 0.35);
  flex-shrink: 0;
}

.dora-title {
  margin: 0;
  font-size: 22px;
  font-weight: 800;
  color: #0369a1;
  letter-spacing: 0.04em;
}

.dora-sub {
  margin: 3px 0 0;
  font-size: 12.5px;
  color: #475569;
}

.dora-prompt {
  margin-bottom: 18px;
  padding: 13px 16px;
  border-radius: 14px;
  background: #ffffff;
  border: 1.5px solid #bae6fd;
  color: #1e293b;
  font-size: 14.5px;
  line-height: 1.55;
  box-shadow: inset 0 1px 3px rgba(14, 116, 144, 0.06);
}

.dora-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.dora-input {
  width: 100%;
  box-sizing: border-box;
  padding: 13px 15px;
  border-radius: 12px;
  border: 2px solid #7dd3fc;
  background: #ffffff;
  color: #0f172a;
  font-size: 15px;
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.dora-input:focus {
  border-color: #0284c7;
  box-shadow: 0 0 0 3px rgba(2, 132, 199, 0.18);
}

.dora-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.dora-btn-cancel {
  padding: 9px 18px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #475569;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.dora-btn-cancel:hover {
  background: #f1f5f9;
}

.dora-btn-send {
  padding: 9px 22px;
  border-radius: 10px;
  border: none;
  background: linear-gradient(135deg, #0284c7, #0369a1);
  color: #ffffff;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 6px 14px rgba(2, 132, 199, 0.3);
}

.dora-btn-send:hover:not(:disabled) {
  filter: brightness(1.08);
}

.dora-btn-send:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>

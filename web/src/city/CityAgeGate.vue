<script setup lang="ts">
// 夜店 OFFICE 門口的 18+ 年齡確認（S195，職場反差彩蛋）：仿早期網站的年齡確認頁——深色遮罩、中央方框、紅圈 18+、白字標題、方形按鈕。
// 不收生日、證件；只是遊戲裡的確認。關掉（Esc、點遮罩）＝這次不進去，不存任何結果。
import { onBeforeUnmount, onMounted, ref } from 'vue';

const emit = defineEmits<{ answer: [value: 'adult' | 'minor' | null] }>();
const yes = ref<HTMLButtonElement | null>(null);
let done = false;
function answer(v: 'adult' | 'minor' | null) {
  if (done) return; // 連點只算第一下
  done = true;
  emit('answer', v);
}
function onKey(e: KeyboardEvent) {
  if (e.code !== 'Escape') return;
  e.preventDefault();
  e.stopImmediatePropagation();
  answer(null);
}
onMounted(() => {
  window.addEventListener('keydown', onKey, true);
  document.exitPointerLock?.();
  yes.value?.focus();
});
onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true));
</script>

<template>
  <div class="age-gate" data-testid="age-gate" @click.self="answer(null)">
    <div class="age-box" role="dialog" aria-modal="true" aria-labelledby="age-gate-title">
      <button type="button" class="age-close" aria-label="關閉，這次不進去" @click="answer(null)">×</button>
      <div class="age-mark" aria-hidden="true">18+</div>
      <h3 id="age-gate-title">年齡確認</h3>
      <p>本場所僅限年滿十八歲之人士進入。</p>
      <p class="age-q">請問您是否已年滿 18 歲？</p>
      <div class="age-actions">
        <button ref="yes" type="button" class="age-yes" data-testid="age-yes" @click="answer('adult')">是，我已滿 18 歲</button>
        <button type="button" class="age-no" data-testid="age-no" @click="answer('minor')">否，我未滿 18 歲</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 刻意復古：方角、實色、粗框，不用圓角、漸層、玻璃；HUD 固定深底白字，不跟主題 */
.age-gate {
  position: absolute;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.82);
  padding: 16px;
}
.age-box {
  position: relative;
  width: min(440px, 100%);
  background: #111;
  border: 3px solid #b00000;
  outline: 1px solid #444;
  outline-offset: 3px;
  color: #ddd;
  text-align: center;
  padding: 28px 24px 24px;
  font-family: Verdana, 'Microsoft JhengHei', sans-serif;
}
.age-close {
  position: absolute;
  top: 4px;
  right: 8px;
  background: none;
  border: 0;
  color: #888;
  font-size: 22px;
  cursor: pointer;
}
.age-mark {
  width: 84px;
  height: 84px;
  margin: 0 auto 14px;
  border: 7px solid #d10000;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font: bold 28px Arial, sans-serif;
  color: #fff;
  background: #000;
}
h3 {
  margin: 0 0 10px;
  color: #fff;
  font-size: 24px;
  letter-spacing: 2px;
}
p {
  margin: 4px 0;
  font-size: 14px;
}
.age-q {
  margin-top: 12px;
  color: #fff;
  font-weight: bold;
}
.age-actions {
  display: flex;
  gap: 12px;
  margin-top: 20px;
  flex-wrap: wrap;
}
.age-actions button {
  flex: 1 1 150px;
  padding: 10px 8px;
  border: 2px outset #999;
  border-radius: 0;
  font: bold 14px Verdana, 'Microsoft JhengHei', sans-serif;
  cursor: pointer;
}
.age-actions button:active {
  border-style: inset;
}
.age-yes {
  background: #c40000;
  color: #fff;
}
.age-no {
  background: #d4d0c8;
  color: #000;
}
.age-actions button:focus-visible,
.age-close:focus-visible {
  outline: 2px dashed #ffd400;
  outline-offset: 2px;
}
</style>

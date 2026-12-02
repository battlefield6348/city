<script setup lang="ts">
// S223：住家一樓電競桌上的計算機。按 E 打開，算離職換工作的投資報酬率；只在這台電腦算，不存後端、不同步。
// HUD 固定深底白字（不跟網站深淺色），Esc 或「收起來」關閉；開著時 CityView 暫停城市。
import { computed, onMounted, reactive, ref } from 'vue';
import { quitQuip, quitRoi, type QuitInput } from './quitCalc';

const emit = defineEmits<{ close: [] }>();

// 2026-12-01 使用者：現在月薪預設 32000、新工作 100000
const form = reactive<QuitInput>({ curSalary: 32000, newSalary: 100000, curBonus: 1, newBonus: 2, gapMonths: 1, cost: 8000, commuteMinutes: 20 });
const FIELDS: { key: keyof QuitInput; label: string; unit: string; step: number; hint?: string }[] = [
  { key: 'curSalary', label: '現在月薪', unit: '元', step: 1000 },
  { key: 'newSalary', label: '新工作月薪', unit: '元', step: 1000 },
  { key: 'curBonus', label: '現在年終', unit: '個月', step: 0.5 },
  { key: 'newBonus', label: '新工作年終', unit: '個月', step: 0.5 },
  { key: 'gapMonths', label: '空窗期', unit: '個月', step: 0.5, hint: '這段時間收入 0' },
  { key: 'cost', label: '轉職成本', unit: '元', step: 1000, hint: '面試交通、補習進修等一次性費用' },
  { key: 'commuteMinutes', label: '每天通勤多', unit: '分鐘', step: 5, hint: '變短填負的，照新工作時薪換算' }
];

const result = computed(() => quitRoi(form));
const quip = computed(() => quitQuip(result.value));
const first = ref<HTMLInputElement[]>([]);

onMounted(() => first.value[0]?.focus());

const money = (n: number) => `${n < 0 ? '−' : ''}${Math.round(Math.abs(n)).toLocaleString('zh-TW')} 元`;
const pct = (r: number | null) => (r === null ? '無本生意' : `${r >= 0 ? '' : '−'}${Math.abs(r * 100).toFixed(1)}%`);
const payback = computed(() => {
  const m = result.value.paybackMonths;
  if (m === null) return '回不了本';
  if (m === 0) return '馬上回本';
  return `第 ${m.toFixed(1)} 個月`;
});

function onInput(key: keyof QuitInput, e: Event) {
  const v = (e.target as HTMLInputElement).valueAsNumber;
  form[key] = Number.isFinite(v) ? v : 0;
}
</script>

<template>
  <section class="quit-calc" role="dialog" aria-label="離職投資報酬率計算機" data-testid="city-quit-calc" @keydown.esc.stop="emit('close')">
    <header>
      <h3>🧮 離職投資報酬率</h3>
      <button type="button" class="close" @click="emit('close')">收起來（Esc）</button>
    </header>
    <div class="fields">
      <label v-for="f in FIELDS" :key="f.key" :title="f.hint">
        <span class="label">{{ f.label }}</span>
        <input
          ref="first"
          type="number"
          :step="f.step"
          :value="form[f.key]"
          :data-testid="`quit-${f.key}`"
          @input="onInput(f.key, $event)"
        />
        <span class="unit">{{ f.unit }}</span>
      </label>
    </div>
    <dl class="result" data-testid="quit-result">
      <div><dt>一年淨收益</dt><dd :class="{ neg: result.net1y < 0 }">{{ money(result.net1y) }}</dd></div>
      <div><dt>三年淨收益</dt><dd :class="{ neg: result.net3y < 0 }">{{ money(result.net3y) }}</dd></div>
      <div><dt>投入（成本＋空窗少領）</dt><dd>{{ money(result.invest) }}</dd></div>
      <div><dt>一年報酬率</dt><dd :class="{ neg: (result.roi1y ?? 0) < 0 }">{{ pct(result.roi1y) }}</dd></div>
      <div><dt>三年報酬率</dt><dd :class="{ neg: (result.roi3y ?? 0) < 0 }">{{ pct(result.roi3y) }}</dd></div>
      <div><dt>回本</dt><dd :class="{ neg: result.paybackMonths === null }">{{ payback }}</dd></div>
    </dl>
    <p class="note">年終攤進每月；通勤時間照新工作時薪換算；不算稅、勞健保。</p>
    <p class="quip" data-testid="quit-quip">{{ quip }}</p>
  </section>
</template>

<style scoped>
.quit-calc {
  position: absolute;
  top: 72px;
  right: 16px;
  z-index: 30;
  width: min(340px, calc(100% - 32px));
  max-height: calc(100% - 96px);
  overflow-y: auto;
  padding: 14px 16px;
  border-radius: 12px;
  background: rgba(15, 18, 26, 0.92);
  color: #f8fafc;
  font-size: 13px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.45);
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
h3 {
  margin: 0;
  font-size: 15px;
}
.close {
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 6px;
  background: transparent;
  color: #f8fafc;
  padding: 2px 8px;
  cursor: pointer;
}
.close:focus-visible,
input:focus-visible {
  outline: 2px solid #fbbf24;
  outline-offset: 1px;
}
.fields {
  display: grid;
  gap: 6px;
}
label {
  display: grid;
  grid-template-columns: 96px 1fr 36px;
  align-items: center;
  gap: 6px;
}
input {
  min-width: 0;
  padding: 4px 6px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.08);
  color: #f8fafc;
  font: inherit;
}
.unit {
  color: #cbd5e1;
}
.result {
  margin: 12px 0 6px;
  display: grid;
  gap: 4px;
}
.result div {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}
dt {
  color: #cbd5e1;
}
dd {
  margin: 0;
  font-weight: 600;
  color: #86efac;
}
dd.neg {
  color: #fca5a5;
}
.note {
  margin: 4px 0;
  color: #94a3b8;
  font-size: 12px;
}
.quip {
  margin: 8px 0 0;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(251, 191, 36, 0.15);
  color: #fde68a;
  font-weight: 600;
  text-align: center;
}
</style>

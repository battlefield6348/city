<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { LOADING_TIPS, tipOrder } from '@/city/loadingTips';
const LAST_KEY = 'iini.city.tip'; // 上次載入第一則是哪一則（這台電腦），下次不從同一則開始
function readLast(): number | null {
  try {
    const n = Number(localStorage.getItem(LAST_KEY));
    return localStorage.getItem(LAST_KEY) !== null && Number.isInteger(n) ? n : null;
  } catch {
    return null;
  }
}
const order = tipOrder(LOADING_TIPS.length, readLast()); // 每次載入洗牌：只隨機起點的話之後永遠同一個順序，看起來像固定的
try {
  localStorage.setItem(LAST_KEY, String(order[0]));
} catch {
  // 不能存（隱私模式）只是下次可能同一則開頭
}
const index = ref(0);
const tip = computed(() => LOADING_TIPS[order[index.value]!]!);
let timer: ReturnType<typeof setInterval> | undefined;
function advance() { index.value = (index.value + 1) % order.length; }
function restart() { clearInterval(timer); timer = setInterval(advance, 5000); }
function next() { advance(); restart(); }
onMounted(restart);
onBeforeUnmount(() => clearInterval(timer));
</script>
<template>
  <div class="loading-tip" data-testid="city-loading-tip">
    <div class="heading"><span>城市小提示</span><button type="button" @click="next">下一則 <span aria-hidden="true">→</span></button></div>
    <div class="title">{{ tip.title }}</div><p>{{ tip.text }}</p>
  </div>
</template>
<style scoped>
.loading-tip { box-sizing: border-box; width: min(360px, calc(100vw - 40px)); min-height: 136px; margin-top: 20px; padding: 14px 16px; text-align: left; border: 1px solid var(--iini-border); border-radius: 10px; background: var(--iini-card); color: var(--iini-text-strong); }
.heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; font-size: 11px; color: var(--iini-text-muted); }
button { padding: 4px 6px; border: 0; border-radius: 4px; background: transparent; color: inherit; font: inherit; cursor: pointer; }
button:hover { color: var(--iini-text-strong); background: var(--iini-sunken); }
button:focus-visible { outline: 2px solid #528b73; outline-offset: 2px; }
.title { margin-top: 8px; font-size: 14px; font-weight: 600; }
p { margin: 6px 0 0; font-size: 13px; line-height: 1.65; }
</style>

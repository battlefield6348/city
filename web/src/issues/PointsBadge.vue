<script setup lang="ts">
import { computed } from 'vue';

// 點數的統一外觀（S62 試做）：灰色小膠囊，只有數字；沒估點是淡色虛線的「－」；不適用（大型工作）什麼都不畫。
// 單位只放在欄位標題與加總（「N 點」），每列不重複。
// 寬度固定成三位數，1、13、120 的膠囊一樣大，各列對齊；寬度是 App.vue 的 --iini-col-points（目前 36px，點數最多 999.9 放得下），不要在這裡寫死。
const props = withDefaults(defineProps<{ points: number | null | undefined; applicable?: boolean }>(), { applicable: true });
const unset = computed(() => props.points == null);
const label = computed(() => (unset.value ? '未估點' : `${props.points} 點`));
</script>

<template>
  <span v-if="applicable" class="points-badge" :class="{ unset }" :title="label" :aria-label="label" role="img">{{ unset ? '－' : points }}</span>
</template>

<style scoped>
.points-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  flex: none;
  width: var(--iini-col-points);
  height: 20px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 10px;
  background: var(--iini-sunken);
  color: var(--iini-text-strong);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
.points-badge.unset {
  border-color: var(--iini-border);
  border-style: dashed;
  background: transparent;
  color: var(--iini-text-muted);
}
</style>

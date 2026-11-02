<script setup lang="ts">
// 聖地面板上方的補血狀態（S38-6，各聖地共用）：可以補時說怎麼補，冷卻中顯示剩下的時間
import { BLESS_COOLDOWN, formatLeft } from './blessing';

defineProps<{ left: number; how: string }>();
</script>

<template>
  <div class="bless" :class="{ 'bless--wait': left > 0 }" data-testid="city-bless">
    <template v-if="left > 0">補血冷卻中，還要 {{ formatLeft(left) }}</template>
    <template v-else>{{ how }}可以補滿血（每座 {{ BLESS_COOLDOWN / 60 }} 分鐘一次）</template>
  </div>
</template>

<style scoped>
.bless {
  margin-bottom: 8px;
  padding: 4px 8px;
  border-radius: 6px;
  font-size: 12px;
  background: rgba(60, 170, 90, 0.14);
  color: var(--iini-text-strong);
}
.bless--wait {
  background: var(--iini-sunken);
  color: var(--iini-text-muted);
}
</style>

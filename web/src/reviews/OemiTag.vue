<script setup lang="ts">
// OEMI 等級標籤（S148）：「M 符合期望」這種寫法全站一致；沒評顯示「未評」。
import { NTag } from 'naive-ui';
import type { OemiGrade } from '@/api/reviews';
import { OEMI_META } from './review';

defineProps<{ grade: OemiGrade }>();
</script>

<template>
  <n-tag v-if="grade" size="small" :type="OEMI_META[grade].tag" :bordered="false">{{ grade }} {{ OEMI_META[grade].label }}</n-tag>
  <span v-else class="oemi-none">未評</span>
</template>

<style scoped>
.oemi-none { color: var(--iini-text-muted); font-size: 12px; }
</style>

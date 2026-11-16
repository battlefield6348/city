<script setup lang="ts">
// 面談後確認（模板第 5 部分，S149）：三個勾選由管理員勾；成員面談完成後唯讀看。
import { NCheckbox } from 'naive-ui';
import type { Confirm } from '@/api/reviews';
import { CONFIRM_ITEMS } from './review';

const props = defineProps<{ confirm: Confirm; readonly?: boolean }>();
const emit = defineEmits<{ 'update:confirm': [Confirm] }>();
</script>

<template>
  <div class="confirm-checks" data-testid="review-confirm">
    <n-checkbox
      v-for="item in CONFIRM_ITEMS"
      :key="item.key"
      :checked="confirm[item.key]"
      :disabled="readonly"
      @update:checked="(v: boolean) => emit('update:confirm', { ...props.confirm, [item.key]: v })"
    >{{ item.label }}</n-checkbox>
  </div>
</template>

<style scoped>
.confirm-checks { display: flex; flex-direction: column; gap: 6px; font-size: 13px; }
</style>

<script setup lang="ts">
// 自評的基本資訊（S150 從 SelfForm 拆出）：姓名、職稱／團隊、評核期間；管理員頁唯讀。
import { NInput } from 'naive-ui';
import type { ReviewSelf } from '@/api/reviews';

const props = defineProps<{ self: ReviewSelf; name: string; readonly?: boolean }>();
const emit = defineEmits<{ 'update:self': [ReviewSelf] }>();
</script>

<template>
  <section class="rv-section">
    <h3>基本資訊</h3>
    <div class="rv-grid">
      <label>成員姓名<n-input :value="name" readonly /></label>
      <label>職稱／團隊<n-input :value="self.title" :readonly="readonly" placeholder="例如：後端工程師／平台組" @update:value="(v: string) => emit('update:self', { ...props.self, title: v })" /></label>
      <label>評核期間<n-input :value="self.period" :readonly="readonly" @update:value="(v: string) => emit('update:self', { ...props.self, period: v })" /></label>
    </div>
  </section>
</template>

<style scoped src="./reviewForm.css"></style>

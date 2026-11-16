<script setup lang="ts">
// 成員自評的基本資訊與模板第 1 部分（S149 從 ReviewView 抽出）：成員頁可編輯，管理員頁唯讀。
// OEMI 自評不在這裡，用 RatingTable。
import { NInput } from 'naive-ui';
import type { ReviewSelf } from '@/api/reviews';

const props = defineProps<{ self: ReviewSelf; name: string; readonly?: boolean }>();
const emit = defineEmits<{ 'update:self': [ReviewSelf] }>();

type TextKey = Exclude<keyof ReviewSelf, 'ratings'>;
function set(key: TextKey, value: string) {
  emit('update:self', { ...props.self, [key]: value });
}

const textFields: { key: 'achievements' | 'difficulties'; label: string }[] = [
  { key: 'achievements', label: '這段期間最有成就感的 2～3 件事（盡量附上成果或數據）' },
  { key: 'difficulties', label: '遇到的困難或卡關的地方，需要什麼支援' }
];
</script>

<template>
  <section class="rv-section">
    <h3>基本資訊</h3>
    <div class="rv-grid">
      <label>成員姓名<n-input :value="name" readonly /></label>
      <label>職稱／團隊<n-input :value="self.title" :readonly="readonly" placeholder="例如：後端工程師／平台組" @update:value="(v: string) => set('title', v)" /></label>
      <label>評核期間<n-input :value="self.period" :readonly="readonly" @update:value="(v: string) => set('period', v)" /></label>
    </div>
  </section>

  <section class="rv-section">
    <h3>1. 成員事前準備</h3>
    <p class="rv-hint">條列即可，約 15～20 分鐘。</p>
    <label v-for="f in textFields" :key="f.key" class="rv-field">
      {{ f.label }}
      <n-input :value="self[f.key]" type="textarea" :autosize="{ minRows: 3 }" :readonly="readonly" @update:value="(v: string) => set(f.key, v)" />
    </label>
    <div class="rv-field">自評：哪裡做得好、哪裡可以更好</div>
    <div class="rv-two">
      <label>做得好的地方<n-input :value="self.did_well" type="textarea" :autosize="{ minRows: 3 }" :readonly="readonly" @update:value="(v: string) => set('did_well', v)" /></label>
      <label>可以更好的地方<n-input :value="self.could_improve" type="textarea" :autosize="{ minRows: 3 }" :readonly="readonly" @update:value="(v: string) => set('could_improve', v)" /></label>
    </div>
    <label class="rv-field">
      接下來想發展的方向（技能、任務、職涯想法）
      <n-input :value="self.direction" type="textarea" :autosize="{ minRows: 3 }" :readonly="readonly" @update:value="(v: string) => set('direction', v)" />
    </label>
  </section>
</template>

<style scoped src="./reviewForm.css"></style>

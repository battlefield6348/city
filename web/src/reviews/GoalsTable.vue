<script setup lang="ts">
// 下一階段目標與支援（模板第 4 部分，S149）：管理員評核中可編輯，成員面談完成後唯讀看。
import { NButton, NInput } from 'naive-ui';
import type { Goal, Goals } from '@/api/reviews';

const props = defineProps<{ goals: Goals; readonly?: boolean }>();
const emit = defineEmits<{ 'update:goals': [Goals] }>();

const cols: { key: keyof Goal; label: string }[] = [
  { key: 'goal', label: '目標' },
  { key: 'measure', label: '怎麼算達成' },
  { key: 'due', label: '期限' },
  { key: 'support', label: '需要的支援' }
];

function setItem(i: number, key: keyof Goal, value: string) {
  emit('update:goals', { ...props.goals, items: props.goals.items.map((g, j) => (j === i ? { ...g, [key]: value } : g)) });
}
function addRow() {
  emit('update:goals', { ...props.goals, items: [...props.goals.items, { goal: '', measure: '', due: '', support: '' }] });
}
function removeRow(i: number) {
  emit('update:goals', { ...props.goals, items: props.goals.items.filter((_, j) => j !== i) });
}
</script>

<template>
  <p class="rv-hint">訂 2～3 個具體、可衡量的目標。</p>
  <table class="rv-table" data-testid="review-goals">
    <thead><tr><th v-for="c in cols" :key="c.key">{{ c.label }}</th><th v-if="!readonly" /></tr></thead>
    <tbody>
      <tr v-if="!goals.items.length"><td :colspan="cols.length + (readonly ? 0 : 1)" class="rv-hint">沒有目標</td></tr>
      <tr v-for="(g, i) in goals.items" :key="i">
        <td v-for="c in cols" :key="c.key">
          <span v-if="readonly" class="rv-pre">{{ g[c.key] || '—' }}</span>
          <n-input v-else size="small" type="textarea" :autosize="{ minRows: 1, maxRows: 4 }" :value="g[c.key]" @update:value="(v: string) => setItem(i, c.key, v)" />
        </td>
        <td v-if="!readonly"><n-button size="tiny" quaternary @click="removeRow(i)">刪除</n-button></td>
      </tr>
    </tbody>
  </table>
  <n-button v-if="!readonly" size="small" @click="addRow">新增目標</n-button>
  <label class="rv-field goals-follow">
    下次追蹤時間
    <span v-if="readonly" class="rv-pre">{{ goals.follow_up || '—' }}</span>
    <n-input v-else :value="goals.follow_up" placeholder="例如：2027/03 第一週" @update:value="(v: string) => emit('update:goals', { ...goals, follow_up: v })" />
  </label>
</template>

<style scoped src="./reviewForm.css"></style>
<style scoped>
.goals-follow { margin-top: 12px; max-width: 360px; }
</style>

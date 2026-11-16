<script setup lang="ts">
// 不評分的條列（S150）：每點一行，可按 ＋ 加一點、刪除；唯讀時顯示成項目符號清單。
import { NButton, NInput } from 'naive-ui';

const props = defineProps<{ items: string[]; readonly?: boolean; testid?: string }>();
const emit = defineEmits<{ 'update:items': [string[]] }>();

function set(i: number, v: string) {
  emit('update:items', props.items.map((x, j) => (j === i ? v : x)));
}
</script>

<template>
  <ul v-if="readonly" class="bl-read" :data-testid="testid">
    <li v-for="(x, i) in items.filter(s => s.trim())" :key="i">{{ x }}</li>
    <li v-if="!items.some(s => s.trim())" class="bl-empty">—</li>
  </ul>
  <div v-else class="bl-edit" :data-testid="testid">
    <div v-for="(x, i) in items" :key="i" class="bl-row">
      <span class="bl-dot">•</span>
      <n-input size="small" :value="x" placeholder="一點一行" @update:value="(v: string) => set(i, v)" />
      <n-button size="tiny" quaternary :disabled="items.length <= 1" @click="emit('update:items', items.filter((_, j) => j !== i))">刪除</n-button>
    </div>
    <n-button size="small" dashed class="bl-add" @click="emit('update:items', [...items, ''])">＋ 新增一點</n-button>
  </div>
</template>

<style scoped>
.bl-read { margin: 0; padding-left: 20px; font-size: 13px; line-height: 1.8; color: var(--iini-text-strong); }
.bl-empty { list-style: none; color: var(--iini-text-muted); }
.bl-edit { display: flex; flex-direction: column; gap: 6px; }
.bl-row { display: flex; align-items: center; gap: 6px; }
.bl-dot { color: var(--iini-text-muted); }
.bl-add { align-self: flex-start; }
</style>

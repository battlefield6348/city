<script setup lang="ts">
// OEMI 各項目評分表（S148）：自評與依據一欄；S149 起可再帶主管評分一欄。
// editable 指哪一邊能改（'self'／'manager'），其他欄唯讀；改動用 update:self／update:manager 回傳整份。
import { NInput, NSelect } from 'naive-ui';
import type { OemiGrade, Rating, RatingKey, Ratings } from '@/api/reviews';
import OemiTag from './OemiTag.vue';
import { OEMI_GRADES, OEMI_META, RATING_ITEMS } from './review';

const props = defineProps<{ self: Ratings; manager?: Ratings | null; editable?: 'self' | 'manager' | null }>();
const emit = defineEmits<{ 'update:self': [Ratings]; 'update:manager': [Ratings] }>();

const options = [{ label: '未評', value: '' }, ...OEMI_GRADES.map(g => ({ label: `${g} ${OEMI_META[g].label}`, value: g }))];

type Side = 'self' | 'manager';

// manager 那一欄只在有 manager 時才畫，所以這裡不會拿到 null
function cell(side: Side, key: RatingKey): Rating {
  return (side === 'self' ? props.self : props.manager!)[key];
}

function update(side: Side, key: RatingKey, field: 'grade' | 'evidence', value: string) {
  const base = side === 'self' ? props.self : props.manager;
  if (!base) return;
  const next = { ...base, [key]: { ...base[key], [field]: value } } as Ratings;
  if (side === 'self') emit('update:self', next);
  else emit('update:manager', next);
}
</script>

<template>
  <div class="rating-table" :class="{ 'with-manager': !!manager }">
    <div class="rating-head">項目</div>
    <div class="rating-head">自評與依據</div>
    <div v-if="manager" class="rating-head">主管評分與依據</div>
    <template v-for="item in RATING_ITEMS" :key="item.key">
      <div class="rating-item" :class="{ overall: item.key === 'overall' }">{{ item.label }}</div>
      <div v-for="side in (manager ? ['self', 'manager'] as const : ['self'] as const)" :key="side" class="rating-cell" :data-testid="`rating-${side}-${item.key}`">
        <template v-if="editable === side">
          <n-select
            size="small"
            class="rating-grade"
            :options="options"
            :value="cell(side, item.key).grade"
            @update:value="(v: OemiGrade) => update(side, item.key, 'grade', v)"
          />
          <n-input
            size="small"
            type="textarea"
            :autosize="{ minRows: 1, maxRows: 6 }"
            placeholder="依據（具體事例）"
            :value="cell(side, item.key).evidence"
            @update:value="(v: string) => update(side, item.key, 'evidence', v)"
          />
        </template>
        <template v-else>
          <oemi-tag :grade="cell(side, item.key).grade" />
          <div class="rating-evidence">{{ cell(side, item.key).evidence || '—' }}</div>
        </template>
      </div>
    </template>
  </div>
</template>

<style scoped>
.rating-table { display: grid; grid-template-columns: minmax(140px, 180px) 1fr; border-top: 1px solid var(--iini-border); border-left: 1px solid var(--iini-border); font-size: 13px; }
.rating-table.with-manager { grid-template-columns: minmax(140px, 180px) 1fr 1fr; }
.rating-table > div { border-right: 1px solid var(--iini-border); border-bottom: 1px solid var(--iini-border); padding: 6px 8px; }
.rating-head { background: var(--iini-sunken); font-weight: 600; }
.rating-item.overall { font-weight: 600; }
.rating-cell { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; }
.rating-cell > :deep(.n-input) { align-self: stretch; }
.rating-grade { max-width: 160px; }
.rating-evidence { white-space: pre-wrap; color: var(--iini-text-strong); }
</style>

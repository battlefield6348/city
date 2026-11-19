<script setup lang="ts">
// 整體評分（S160，從 ScoreSheet 的核心職能拉出來）：使用者要讓這次面談的整體評分獨立一區、一眼看得出來。
// 自評整體一欄；給了 manager 多主管整體評分與主管意見；給了 comment（主管準備的整體評價 prep.overall）就在下面顯示，
// 面談完成後成員也看得到。editable 指哪一邊能改，改動用 update:self／update:manager／update:comment 回傳。
import { NInput, NSelect } from 'naive-ui';
import type { OemiGrade, Rating, Ratings, ReviewSelf } from '@/api/reviews';
import OemiTag from './OemiTag.vue';
import { OEMI_GRADES, OEMI_META } from './review';

const props = defineProps<{
  self: ReviewSelf;
  manager?: Ratings | null;
  comment?: string | null;
  editable?: 'self' | 'manager' | null;
}>();
const emit = defineEmits<{
  'update:self': [ReviewSelf];
  'update:manager': [Ratings];
  'update:comment': [string];
}>();

const options = [{ label: '未評', value: '' }, ...OEMI_GRADES.map(g => ({ label: `${g} ${OEMI_META[g].label}`, value: g }))];

function setSelf(grade: OemiGrade) {
  emit('update:self', { ...props.self, ratings: { ...props.self.ratings, overall: { ...props.self.ratings.overall, grade } } });
}
function setManager(patch: Partial<Rating>) {
  const m = props.manager!;
  emit('update:manager', { ...m, overall: { ...m.overall, ...patch } });
}
</script>

<template>
  <div class="overall" data-testid="score-overall">
    <div class="ov-grades">
      <div class="ov-cell">
        <span class="ov-label">自評</span>
        <n-select v-if="editable === 'self'" size="small" class="ov-select" :options="options" :value="self.ratings.overall.grade" @update:value="setSelf" />
        <oemi-tag v-else :grade="self.ratings.overall.grade" />
      </div>
      <div v-if="manager" class="ov-cell">
        <span class="ov-label">主管評分</span>
        <n-select v-if="editable === 'manager'" size="small" class="ov-select" :options="options" :value="manager.overall.grade" @update:value="(v: OemiGrade) => setManager({ grade: v })" />
        <oemi-tag v-else :grade="manager.overall.grade" />
      </div>
    </div>
    <label v-if="manager" class="ov-field">
      <span class="ov-label">主管意見</span>
      <n-input v-if="editable === 'manager'" type="textarea" :autosize="{ minRows: 2, maxRows: 6 }" placeholder="整體評分的理由" :value="manager.overall.evidence" @update:value="(v: string) => setManager({ evidence: v })" />
      <span v-else class="ov-text">{{ manager.overall.evidence || '—' }}</span>
    </label>
    <label v-if="comment !== undefined && comment !== null" class="ov-field" data-testid="score-overall-comment">
      <span class="ov-label">整體評價</span>
      <n-input v-if="editable === 'manager'" type="textarea" :autosize="{ minRows: 2, maxRows: 8 }" :value="comment" @update:value="(v: string) => emit('update:comment', v)" />
      <span v-else class="ov-text">{{ comment || '—' }}</span>
    </label>
  </div>
</template>

<style scoped>
.overall { border: 1px solid var(--iini-border); border-radius: 6px; padding: 12px 16px; display: flex; flex-direction: column; gap: 12px; font-size: 13px; }
.ov-grades { display: flex; flex-wrap: wrap; gap: 24px; }
.ov-cell { display: flex; align-items: center; gap: 8px; }
.ov-label { font-weight: 600; color: var(--iini-text-strong); }
.ov-select { width: 150px; }
.ov-field { display: flex; flex-direction: column; gap: 4px; }
.ov-text { white-space: pre-wrap; color: var(--iini-text-strong); }
</style>

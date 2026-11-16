<script setup lang="ts">
// OEMI 考核表（S150，取代 RatingTable）：使用者要像考核表一樣一列一項。
//   一、工作績效：成員自己列考核內容（寫做了什麼、成果或數據），每列後面自評；成員編輯時可按 ＋ 新增、可刪除
//   二、核心職能：固定三項；最後一列整體評分
// 給了 manager 就多「主管評核」「主管意見」兩欄（主管意見就是 Rating.evidence）；
// editable 指哪一邊能改（'self'／'manager'），改動用 update:self／update:manager 回傳整份。
import { computed } from 'vue';
import { NButton, NInput, NSelect } from 'naive-ui';
import type { OemiGrade, Rating, RatingKey, Ratings, ReviewSelf, WorkItem } from '@/api/reviews';
import OemiTag from './OemiTag.vue';
import { CORE_ITEMS, OEMI_GRADES, OEMI_META } from './review';

const props = defineProps<{ self: ReviewSelf; manager?: Ratings | null; editable?: 'self' | 'manager' | null }>();
const emit = defineEmits<{ 'update:self': [ReviewSelf]; 'update:manager': [Ratings] }>();

const options = [{ label: '未評', value: '' }, ...OEMI_GRADES.map(g => ({ label: `${g} ${OEMI_META[g].label}`, value: g }))];
const fixedRows: { key: RatingKey; label: string }[] = [...CORE_ITEMS, { key: 'overall', label: '整體評分' }];
// 段落標題列橫跨整張表：自評三欄＋主管兩欄或成員編輯時的刪除欄
const sectionSpan = computed(() => {
  if (props.manager) return 5;
  return props.editable === 'self' ? 4 : 3;
});

function setItem(i: number, patch: Partial<WorkItem>) {
  emit('update:self', { ...props.self, items: props.self.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) });
}
function addItem() {
  emit('update:self', { ...props.self, items: [...props.self.items, { content: '', grade: '' }] });
}
function removeItem(i: number) {
  emit('update:self', { ...props.self, items: props.self.items.filter((_, j) => j !== i) });
}
function setSelfFixed(key: RatingKey, grade: OemiGrade) {
  emit('update:self', { ...props.self, ratings: { ...props.self.ratings, [key]: { ...props.self.ratings[key], grade } } });
}
// 主管那邊：逐項（照工作績效的順序）或固定項
function managerCell(key: RatingKey | number): Rating {
  const m = props.manager!;
  return typeof key === 'number' ? (m.items?.[key] ?? { grade: '', evidence: '' }) : m[key];
}
function setManager(key: RatingKey | number, patch: Partial<Rating>) {
  const m = props.manager!;
  if (typeof key === 'number') {
    const items = props.self.items.map((_, i) => ({ grade: '' as OemiGrade, evidence: '', ...(m.items?.[i] ?? {}) }));
    items[key] = { ...items[key]!, ...patch };
    emit('update:manager', { ...m, items });
  } else {
    emit('update:manager', { ...m, [key]: { ...m[key], ...patch } });
  }
}
</script>

<template>
  <table class="score-sheet" :class="{ 'with-manager': !!manager }">
    <thead>
      <tr>
        <th class="ss-no">#</th>
        <th>考核內容</th>
        <th class="ss-grade">自評</th>
        <template v-if="manager"><th class="ss-grade">主管評核</th><th class="ss-comment">主管意見</th></template>
        <th v-if="editable === 'self'" class="ss-op" />
      </tr>
    </thead>
    <tbody>
      <tr class="ss-section"><td :colspan="sectionSpan">一、工作績效 <span class="ss-hint">（每項寫做了什麼、成果或數據）</span></td></tr>
      <tr v-if="!self.items.length" class="ss-empty"><td :colspan="sectionSpan">沒有列工作績效</td></tr>
      <tr v-for="(it, i) in self.items" :key="`i${i}`" :data-testid="`score-item-${i}`">
        <td class="ss-no">{{ i + 1 }}</td>
        <td>
          <n-input v-if="editable === 'self'" size="small" type="textarea" :autosize="{ minRows: 1, maxRows: 5 }" placeholder="例如：部署追蹤上線，提前一週" :value="it.content" @update:value="(v: string) => setItem(i, { content: v })" />
          <span v-else class="ss-text">{{ it.content || '—' }}</span>
        </td>
        <td>
          <n-select v-if="editable === 'self'" size="small" :options="options" :value="it.grade" @update:value="(v: OemiGrade) => setItem(i, { grade: v })" />
          <oemi-tag v-else :grade="it.grade" />
        </td>
        <template v-if="manager">
          <td>
            <n-select v-if="editable === 'manager'" size="small" :options="options" :value="managerCell(i).grade" @update:value="(v: OemiGrade) => setManager(i, { grade: v })" />
            <oemi-tag v-else :grade="managerCell(i).grade" />
          </td>
          <td>
            <n-input v-if="editable === 'manager'" size="small" type="textarea" :autosize="{ minRows: 1, maxRows: 5 }" placeholder="主管意見" :value="managerCell(i).evidence" @update:value="(v: string) => setManager(i, { evidence: v })" />
            <span v-else class="ss-text">{{ managerCell(i).evidence || '—' }}</span>
          </td>
        </template>
        <td v-if="editable === 'self'" class="ss-op"><n-button size="tiny" quaternary :disabled="self.items.length <= 1" @click="removeItem(i)">刪除</n-button></td>
      </tr>
      <tr v-if="editable === 'self'" class="ss-add-row">
        <td :colspan="4"><n-button size="small" dashed data-testid="score-add-item" @click="addItem">＋ 新增項目</n-button></td>
      </tr>
      <tr class="ss-section"><td :colspan="sectionSpan">二、核心職能</td></tr>
      <tr v-for="row in fixedRows" :key="row.key" :class="{ 'ss-overall': row.key === 'overall' }" :data-testid="`score-${row.key}`">
        <td class="ss-no" />
        <td>{{ row.label }}</td>
        <td>
          <n-select v-if="editable === 'self'" size="small" :options="options" :value="self.ratings[row.key].grade" @update:value="(v: OemiGrade) => setSelfFixed(row.key, v)" />
          <oemi-tag v-else :grade="self.ratings[row.key].grade" />
        </td>
        <template v-if="manager">
          <td>
            <n-select v-if="editable === 'manager'" size="small" :options="options" :value="managerCell(row.key).grade" @update:value="(v: OemiGrade) => setManager(row.key, { grade: v })" />
            <oemi-tag v-else :grade="managerCell(row.key).grade" />
          </td>
          <td>
            <n-input v-if="editable === 'manager'" size="small" type="textarea" :autosize="{ minRows: 1, maxRows: 5 }" placeholder="主管意見" :value="managerCell(row.key).evidence" @update:value="(v: string) => setManager(row.key, { evidence: v })" />
            <span v-else class="ss-text">{{ managerCell(row.key).evidence || '—' }}</span>
          </td>
        </template>
        <td v-if="editable === 'self'" class="ss-op" />
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
.score-sheet { width: 100%; border-collapse: collapse; font-size: 13px; }
.score-sheet th, .score-sheet td { border: 1px solid var(--iini-border); padding: 6px 8px; text-align: left; vertical-align: middle; }
.score-sheet th { background: var(--iini-sunken); font-weight: 600; }
.ss-no { width: 36px; text-align: center !important; color: var(--iini-text-muted); }
.ss-grade { width: 150px; }
.ss-comment { width: 28%; }
.ss-op { width: 56px; }
.ss-section td { background: var(--iini-sunken); font-weight: 600; color: var(--iini-text-strong); }
.ss-hint { font-weight: normal; font-size: 12px; color: var(--iini-text-muted); }
.ss-overall td { font-weight: 600; }
.ss-text { white-space: pre-wrap; color: var(--iini-text-strong); }
.ss-add-row td { border-style: dashed; }
.ss-empty td { color: var(--iini-text-muted); }
</style>

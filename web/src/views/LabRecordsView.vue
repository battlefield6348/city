<script setup lang="ts">
// 實驗室學習紀錄（S239）：每門課看到第幾步、看完沒、練習答對幾題。自己只看得到自己的；管理員多一張全員總表，點一個人看他的明細。
import { computed, onMounted, ref } from 'vue';
import { NButton, NSelect, NSpin } from 'naive-ui';
import PageHeading from '@/components/PageHeading.vue';
import FilterBar from '@/components/FilterBar.vue';
import WorkTable, { type WorkColumn } from '@/components/WorkTable.vue';
import { getAllLabProgress, getMyLabProgress, type LabLessonRecord, type LabMemberRecord } from '@/api/lab';
import { COURSE, LESSONS } from '@/lab/lessons';
import { summarize } from '@/lab/progress';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const loading = ref(true);
const error = ref('');
const members = ref<LabMemberRecord[]>([]); // 管理員：全部的人
const myRecords = ref<LabLessonRecord[]>([]);
const picked = ref<number | null>(null); // 管理員看誰的明細；null＝自己

async function load() {
  loading.value = true;
  error.value = '';
  try {
    if (auth.isAdmin) members.value = await getAllLabProgress();
    else myRecords.value = await getMyLabProgress();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const pickedMember = computed(() => members.value.find((m) => m.id === (picked.value ?? auth.user?.id)) ?? null);
const records = computed(() => (auth.isAdmin ? pickedMember.value?.lessons ?? [] : myRecords.value));
const detail = computed(() => summarize(records.value, LESSONS));
const chapterTitle = (id: string) => COURSE.find((c) => c.lessons.some((l) => l.id === id))?.title ?? '';

const fmt = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('zh-TW', { dateStyle: 'short', timeStyle: 'short', hour12: false }) : '—');
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

const overview = computed(() => members.value.map((m) => ({ key: String(m.id), member: m, s: summarize(m.lessons, LESSONS) })));
const overviewColumns: WorkColumn[] = [
  { key: 'name', title: '成員', width: 'minmax(120px, 1fr)' },
  { key: 'done', title: '看完的課', width: 'minmax(160px, 1.2fr)' },
  { key: 'practice', title: '練習答對', width: 'minmax(160px, 1.2fr)' },
  { key: 'last', title: '最後一次有進度', width: '150px' },
];
const detailRows = computed(() => detail.value.rows.map((r) => ({ ...r, key: r.lesson.id })));
const detailColumns: WorkColumn[] = [
  { key: 'lesson', title: '課程', width: 'minmax(220px, 1.6fr)' },
  { key: 'seen', title: '看到第幾步', width: 'minmax(150px, 1fr)' },
  { key: 'done', title: '看完', width: '130px' },
  { key: 'practice', title: '練習答對', width: 'minmax(130px, 0.8fr)' },
  { key: 'last', title: '最後一次有進度', width: '150px' },
];
const memberOptions = computed(() => members.value.map((m) => ({ label: m.name, value: m.id })));
const whose = computed(() => (!auth.isAdmin || !pickedMember.value || pickedMember.value.id === auth.user?.id ? '我' : pickedMember.value.name));
</script>

<template>
  <div class="lab-records">
    <page-heading title="學習紀錄">
      實驗室每門課看到第幾步、看完了沒、練習答對幾題。{{ auth.isAdmin ? '管理員看得到每個人的紀錄。' : '只有你自己和管理員看得到。' }}
      <template #actions><router-link :to="{ name: 'lab' }">回實驗室</router-link></template>
    </page-heading>

    <p v-if="error" role="alert">{{ error }} <n-button size="small" @click="load">重試</n-button></p>
    <n-spin v-else :show="loading">
      <template v-if="auth.isAdmin">
        <h3 class="records-title">全員總表</h3>
        <work-table :columns="overviewColumns" :rows="overview" :min-width="640" empty="沒有成員" data-testid="lab-records-overview">
          <template #cell="{ column, row }">
            <button v-if="column.key === 'name'" type="button" class="records-name" :class="{ on: row.member.id === pickedMember?.id }" @click="picked = row.member.id">{{ row.member.name }}</button>
            <span v-else-if="column.key === 'done'" class="records-bar-cell">
              <span class="records-bar" role="meter" :aria-label="`${row.member.name} 看完的課`" :aria-valuenow="row.s.done" aria-valuemin="0" :aria-valuemax="row.s.lessons"><span :style="{ width: `${pct(row.s.done, row.s.lessons)}%` }" /></span>
              {{ row.s.done }} / {{ row.s.lessons }} 課
            </span>
            <span v-else-if="column.key === 'practice'" class="records-bar-cell">
              <span class="records-bar practice" role="meter" :aria-label="`${row.member.name} 練習答對`" :aria-valuenow="row.s.solved" aria-valuemin="0" :aria-valuemax="row.s.practice"><span :style="{ width: `${pct(row.s.solved, row.s.practice)}%` }" /></span>
              {{ row.s.solved }} / {{ row.s.practice }} 題
            </span>
            <span v-else-if="column.key === 'last'" class="records-muted">{{ fmt(row.s.last) }}</span>
          </template>
        </work-table>
        <filter-bar class="records-filter">
          <template #fields>
            <n-select v-model:value="picked" :options="memberOptions" filterable placeholder="看誰的明細" class="filter-select" aria-label="看誰的明細" data-testid="lab-records-member" />
          </template>
        </filter-bar>
      </template>

      <h3 class="records-title">{{ whose === '我' ? '我的紀錄' : `${whose} 的紀錄` }}</h3>
      <p class="records-total" data-testid="lab-records-total">看完 {{ detail.done }} / {{ detail.lessons }} 課 · 練習答對 {{ detail.solved }} / {{ detail.practice }} 題 · 最後一次有進度 {{ fmt(detail.last) }}</p>
      <work-table :columns="detailColumns" :rows="detailRows" :min-width="760" data-testid="lab-records-detail">
        <template #cell="{ column, row }">
          <span v-if="column.key === 'lesson'"><span class="records-muted">{{ chapterTitle(row.lesson.id) }} · </span>{{ row.lesson.title }}</span>
          <span v-else-if="column.key === 'seen'" class="records-bar-cell">
            <span class="records-bar" role="meter" :aria-label="`${row.lesson.title} 看到第幾步`" :aria-valuenow="row.seen" aria-valuemin="0" :aria-valuemax="row.steps"><span :style="{ width: `${pct(row.seen, row.steps)}%` }" /></span>
            {{ row.seen }} / {{ row.steps }}
          </span>
          <span v-else-if="column.key === 'done'" :class="{ 'records-muted': !row.record?.done_at }">{{ row.record?.done_at ? `✓ ${fmt(row.record.done_at)}` : '還沒' }}</span>
          <span v-else-if="column.key === 'practice'" :class="{ 'records-muted': !row.practice }">{{ row.practice ? `${row.solved} / ${row.practice} 題` : '沒有練習' }}</span>
          <span v-else-if="column.key === 'last'" class="records-muted">{{ fmt(row.record?.last_seen_at) }}</span>
        </template>
      </work-table>
      <p class="records-muted records-note">看到最後一步算看完。「最後一次有進度」是往後看到新的一步、看完或答對新題目的時間，回頭複習不會更新。2026-12-08 以前存在瀏覽器裡的紀錄，第一次打開實驗室時會併進帳號，看完時間記成併入那天。</p>
    </n-spin>
  </div>
</template>

<style scoped>
.lab-records { display: flex; flex-direction: column; }
.records-title { margin: 16px 0 8px; font-size: 16px; }
.records-filter { margin-top: 16px; }
.records-total { margin: 0 0 8px; }
.records-muted { color: var(--iini-text-muted); font-size: 13px; }
.records-note { margin-top: 12px; }
.records-name { padding: 0; border: 0; background: none; color: var(--iini-accent); cursor: pointer; font: inherit; text-align: left; }
.records-name.on { font-weight: 600; text-decoration: underline; }
.records-bar-cell { display: inline-flex; align-items: center; gap: 8px; width: 100%; font-size: 13px; white-space: nowrap; }
.records-bar { flex: 1; min-width: 60px; height: 8px; overflow: hidden; border-radius: 4px; background: var(--iini-sunken); }
.records-bar > span { display: block; height: 100%; border-radius: 4px; background: var(--iini-accent); }
.records-bar.practice > span { background: var(--iini-type-feature, var(--iini-accent)); }
</style>

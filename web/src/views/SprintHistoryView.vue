<script setup lang="ts">
// S220 Sprint 紀錄：選月份，列出當月進行過的 Sprint 裡的工單、按專案分組，填每月工時表時對照（系統沒記工時與完成日期）。
// 外觀照統計頁：PageHeading、FilterBar、可收合的區塊標題、WorkTable。
import { computed, onMounted, reactive } from 'vue';
import { NButton, NDatePicker, NSpin, NSwitch, NTag } from 'naive-ui';
import PageHeading from '@/components/PageHeading.vue';
import FilterBar from '@/components/FilterBar.vue';
import ViewOptions from '@/components/ViewOptions.vue';
import WorkTable, { type WorkColumn } from '@/components/WorkTable.vue';
import StatusTag from '@/issues/StatusTag.vue';
import PointsBadge from '@/issues/PointsBadge.vue';
import PersonLabel from '@/issues/PersonLabel.vue';
import type { Sprint } from '@/api/sprints';
import { crossesMonth, sprintRange } from '@/sprints/history';
import { useSprintHistory } from '@/sprints/useSprintHistory';

const { month, monthSprints, onlyMine, canEdit, shown, groups, totalPoints, loading, error, load } = useSprintHistory();
onMounted(load);

const collapsed = reactive(new Set<string>());
function toggle(key: string) { if (collapsed.has(key)) collapsed.delete(key); else collapsed.add(key); }

const columns = computed<WorkColumn[]>(() => [
  { key: 'summary', title: '工單', width: 'minmax(240px, 1fr)' },
  { key: 'sprint', title: 'Sprint', width: '160px' },
  { key: 'status', title: '狀態', width: 'var(--iini-col-status)' },
  ...(onlyMine.value ? [] : [{ key: 'assignee', title: '負責人', width: 'var(--iini-col-assignee)' }]),
  { key: 'points', title: '點數', width: 'var(--iini-col-points)', align: 'center' as const }
]);
const rangeLabel = (s: Sprint) => sprintRange(s)?.join(' ～ ') ?? '';
</script>

<template>
  <div class="history-page">
    <page-heading title="Sprint 紀錄">
      選月份查那個月進行過的 Sprint 做了哪些工單，填每月工時表時對照。系統沒有記工時，時數請照點數估（團隊慣例 1 點約 1 小時）。
    </page-heading>

    <filter-bar>
      <template #fields>
        <n-date-picker v-model:formatted-value="month" type="month" value-format="yyyy-MM" :clearable="false" class="filter-select" aria-label="選擇月份" data-testid="history-month" />
      </template>
      <template #view>
        <view-options>
          <label class="view-option"><n-switch v-model:value="onlyMine" size="small" :disabled="!canEdit" data-testid="history-mine" /> 只看我的</label>
        </view-options>
      </template>
    </filter-bar>

    <p v-if="error" role="alert">{{ error }} <n-button size="small" @click="load">重試</n-button></p>
    <template v-else>
      <div class="history-sprints" data-testid="history-sprints">
        <span v-if="!loading && !monthSprints.length" class="history-muted">這個月沒有進行過的 Sprint</span>
        <span v-for="s in monthSprints" :key="s.id" class="history-sprint">
          <strong>{{ s.name }}</strong> <span class="history-muted">{{ rangeLabel(s) }}</span>
          <n-tag v-if="crossesMonth(s, month)" size="small" type="warning" title="這個 Sprint 跨到別的月份，工時要自己拆">跨月</n-tag>
        </span>
      </div>
      <p class="history-muted history-note">
        算法：有拆 Sub-task 的工單算 Sub-task 的負責人與點數。Sprint 結束時沒做完（含 In Review）的工單會移到下一個 Sprint 或 Backlog，只會出現在最後所在的那個 Sprint；移回 Backlog 後沒再排進 Sprint 就做完的查不到。
      </p>
      <n-spin :show="loading">
        <p class="history-total">共 {{ shown.length }} 張 · {{ totalPoints }} 點 · {{ groups.length }} 個專案</p>
        <template v-for="g in groups" :key="g.key">
          <div class="history-group-heading">
            <button type="button" :aria-expanded="!collapsed.has(g.key)" @click="toggle(g.key)"><span aria-hidden="true">{{ collapsed.has(g.key) ? '▸' : '▾' }}</span> {{ g.summary }}</button>
            <span class="history-muted">{{ g.rows.length }} 張 · {{ g.points }} 點</span>
          </div>
          <work-table v-show="!collapsed.has(g.key)" :columns="columns" :rows="g.rows" :min-width="720">
            <template #cell="{ column, row }">
              <router-link v-if="column.key === 'summary'" :to="{ name: 'issue', params: { key: row.key } }" class="history-issue">
                <span class="history-key">{{ row.key }}</span> {{ row.summary }}<span v-if="row.type === 'subtask'" class="history-muted">（{{ row.parent_key }} 的 Sub-task）</span>
              </router-link>
              <span v-else-if="column.key === 'sprint'" class="history-muted">{{ row.sprintName }}</span>
              <status-tag v-else-if="column.key === 'status'" :status="row.status" />
              <person-label v-else-if="column.key === 'assignee'" :person-id="row.assignee_id" />
              <points-badge v-else-if="column.key === 'points'" :points="row.story_points" />
            </template>
          </work-table>
        </template>
        <p v-if="!loading && monthSprints.length && !groups.length" class="history-muted">{{ onlyMine ? '這個月的 Sprint 裡沒有你負責的工單，可以關掉「只看我的」看全部。' : '這個月的 Sprint 裡沒有工單。' }}</p>
      </n-spin>
    </template>
  </div>
</template>

<style scoped>
.history-page { display: flex; flex-direction: column; }
.history-page > .filter-bar { margin-top: 12px; }
.history-muted { color: var(--iini-text-muted); font-size: 13px; }
.history-sprints { display: flex; flex-wrap: wrap; gap: 8px 20px; margin-top: 12px; }
.history-sprint { display: inline-flex; align-items: center; gap: 6px; }
.history-note { margin: 8px 0 0; }
.history-total { margin: 12px 0 0; font-weight: 600; color: var(--iini-text-strong); }
/* 區塊標題照統計頁、部署追蹤的分區 */
.history-group-heading { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 16px; padding: 8px 0; border-bottom: 1px solid var(--iini-border); margin-bottom: 8px; }
.history-group-heading button { display: flex; align-items: center; gap: 8px; border: 0; padding: 4px; background: transparent; color: var(--iini-text-strong); font: inherit; font-weight: 600; cursor: pointer; text-align: left; }
.history-issue { color: var(--iini-text-strong); text-decoration: none; }
.history-issue:hover { color: var(--iini-accent); }
.history-key { font-family: monospace; font-size: 12px; color: var(--iini-text-key); }
</style>

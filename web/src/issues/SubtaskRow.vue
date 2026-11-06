<script setup lang="ts">
import type { IssueSummary } from '@/api/issues';
import PersonLabel from './PersonLabel.vue';
import PointsBadge from './PointsBadge.vue';
import StatusTag from './StatusTag.vue';

// 子任務的一列（S79，Backlog 與看板展開子任務時用）。row：接在 Backlog 的 Story 列下面，欄位跟上面的列用同一組欄寬（狀態、點數、負責人）上下對齊；
// card：看板卡片裡窄版的兩行（單號與標題、狀態與負責人與點數）。點一下開那張子任務的詳情。
// row 版的最右邊（Sprint 那欄，子任務用不到）留了 `tail` slot，Backlog 在最後一列放純文字「符合 1／11」，不用多佔一整行。
// row 版的狀態、點數、負責人三欄是 slot（S100）：預設唯讀，Backlog 依負責人分區塊時塞可編輯的選單進來，外觀與欄位仍由這裡統一；
// 塞進來的選單平常藏起下拉箭頭、內容貼齊唯讀時的位置，滑過或聚焦整列才露出箭頭。
withDefaults(defineProps<{ issue: IssueSummary; variant: 'row' | 'card'; dimDone?: boolean }>(), { dimDone: true });
const emit = defineEmits<{ open: [key: string] }>();
</script>

<template>
  <div v-if="variant === 'row'" class="sub-row" :class="{ 'subtask--done': dimDone && issue.status === 'done' }" :data-key="issue.key" data-testid="subtask-row" @click.stop="emit('open', issue.key)">
    <span class="arrow" aria-hidden="true">↳</span>
    <span class="key">{{ issue.key }}</span>
    <span class="summary" :title="issue.summary">{{ issue.summary }}</span>
    <span class="slot-priority" />
    <span class="col-status"><slot name="status"><status-tag :status="issue.status" /></slot></span>
    <span class="col-points"><slot name="points"><points-badge :points="issue.story_points" /></slot></span>
    <span class="col-assignee"><slot name="assignee"><person-label :person-id="issue.assignee_id" /></slot></span>
    <span class="slot-sprint"><slot name="tail" /></span>
  </div>
  <div v-else class="sub-card" :class="{ 'subtask--done': dimDone && issue.status === 'done' }" :data-key="issue.key" data-testid="subtask-row" @click.stop="emit('open', issue.key)">
    <div class="line1"><span class="key">{{ issue.key }}</span><span class="summary" :title="issue.summary">{{ issue.summary }}</span></div>
    <div class="line2">
      <status-tag :status="issue.status" size="tiny" />
      <person-label :person-id="issue.assignee_id" class="who" />
      <points-badge :points="issue.story_points" />
    </div>
  </div>
</template>

<style scoped>
.sub-row { display: flex; align-items: center; gap: 8px; min-height: 32px; padding: 2px 8px 2px 34px; border-bottom: 1px solid var(--iini-border); background: color-mix(in srgb, var(--iini-sunken) 60%, transparent); cursor: pointer; font-size: 13px; }
.sub-row:hover, .sub-card:hover { background: var(--iini-sunken); }
/* 與 Backlog 父工單一致：已完成退到背景，查看時恢復清晰。 */
.subtask--done { opacity: 0.6; }
.subtask--done:hover, .subtask--done:focus-within { opacity: 1; }
.arrow { color: var(--iini-text-muted); }
.sub-row:not(:hover):not(:focus-within) :deep(.chevron) { visibility: hidden; }
.col-status :deep(.issue-menu-trigger), .col-assignee :deep(.issue-menu-trigger) { margin-left: -5px; }
.key { font-family: monospace; font-size: 12px; color: var(--iini-text-key); flex: none; }
/* 單號位數不同（IINI-8、IINI-10、IINI-100），固定寬度標題的左邊才會對齊；68px 容得下四位數的單號 */
.sub-row .key { width: 68px; }
.sub-row .summary { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--iini-text-strong); }
.slot-priority { width: var(--iini-col-priority); flex: 0 0 var(--iini-col-priority); }
.col-status { display: flex; width: var(--iini-col-status); flex: 0 0 var(--iini-col-status); }
.col-points { display: flex; justify-content: flex-end; width: var(--iini-col-points); flex: 0 0 var(--iini-col-points); }
/* 上面那列的負責人選單（IssueAssigneeSelect）固定 140px，這裡也 140，狀態、點數才會跟上面的列對齊（原本用 --iini-col-assignee 的 90px，右邊每欄差了 50px） */
.col-assignee { width: var(--iini-col-assignee-editor); flex: 0 0 var(--iini-col-assignee-editor); min-width: 0; }
.slot-sprint { width: 150px; flex: 0 0 150px; font-size: 12px; white-space: nowrap; }
.sub-card { display: flex; flex-direction: column; gap: 3px; padding: 5px 6px; border-radius: 4px; background: color-mix(in srgb, var(--iini-sunken) 60%, transparent); cursor: pointer; font-size: 12px; }
.sub-card .line1, .sub-card .line2 { display: flex; align-items: center; gap: 6px; min-width: 0; }
.sub-card .summary { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--iini-text-strong); }
.sub-card .who { flex: 1; min-width: 0; font-size: 12px; color: var(--iini-text-muted); }
</style>

import { h } from 'vue';
import type { SelectOption } from 'naive-ui';
import type { IssuePriority, IssueStatus } from '@/api/issues';
import PriorityTag from './PriorityTag.vue';
import StatusTag from './StatusTag.vue';

// 選單選項裡的色塊：狀態、優先度都交給共用標籤元件（issueMeta 是顏色與名稱的來源）
export function renderStatusOption(option: SelectOption) {
  return h(StatusTag, { status: option.value as IssueStatus });
}

export function renderPriorityOption(option: SelectOption) {
  return h(PriorityTag, { priority: option.value as IssuePriority });
}

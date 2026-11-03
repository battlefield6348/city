import { h } from 'vue';
import { NTag, type SelectOption } from 'naive-ui';
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  STATUS_TAG,
  type IssuePriority,
  type IssueStatus
} from '@/api/issues';

const priorityTag: Record<IssuePriority, 'error' | 'warning' | 'info' | 'default'> = {
  highest: 'error',
  high: 'warning',
  medium: 'info',
  low: 'default',
  lowest: 'default'
};

export function renderStatusOption(option: SelectOption) {
  const status = option.value as IssueStatus;
  return h(NTag, { size: 'small', type: STATUS_TAG[status], bordered: false }, () => STATUS_LABELS[status]);
}

export function renderPriorityOption(option: SelectOption) {
  const priority = option.value as IssuePriority;
  return h(NTag, { size: 'small', type: priorityTag[priority], bordered: false }, () => PRIORITY_LABELS[priority]);
}

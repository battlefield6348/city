import { describe, expect, it } from 'vitest';
import { PRIORITY_LABELS, PRIORITY_META, STATUS_LABELS, STATUS_META, priorityMeta, statusMeta } from './issueMeta';

describe('issueMeta', () => {
  it('狀態的順序是選單順序，不能被動到', () => {
    expect(Object.keys(STATUS_META)).toEqual(['todo', 'idea', 'in_progress', 'in_review', 'done']);
  });
  it('優先度的順序是高到低（Backlog 排序靠它）', () => {
    expect(Object.keys(PRIORITY_META)).toEqual(['highest', 'high', 'medium', 'low', 'lowest']);
  });
  it('顯示名稱與原本一致', () => {
    expect(STATUS_LABELS).toEqual({ todo: 'To Do', idea: 'Idea', in_progress: 'In Progress', in_review: 'In Review', done: 'Done' });
    expect(PRIORITY_LABELS).toEqual({ highest: 'Highest', high: 'High', medium: 'Medium', low: 'Low', lowest: 'Lowest' });
  });
  it('色票與原本一致', () => {
    expect(Object.values(STATUS_META).map((m) => m.tone)).toEqual(['default', 'default', 'info', 'warning', 'success']);
    expect(Object.values(PRIORITY_META).map((m) => m.tone)).toEqual(['error', 'warning', 'info', 'default', 'default']);
  });
  it('查不到的值退回預設樣式、名稱顯示原值，不會丟例外', () => {
    expect(statusMeta('blocked')).toEqual({ label: 'blocked', tone: 'default' });
    expect(statusMeta('')).toEqual({ label: '', tone: 'default' });
    expect(priorityMeta('urgent')).toEqual({ label: 'urgent', tone: 'default' });
    expect(statusMeta('done')).toBe(STATUS_META.done);
    expect(priorityMeta('highest')).toBe(PRIORITY_META.highest);
  });
});

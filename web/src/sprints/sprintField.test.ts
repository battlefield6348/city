import { describe, expect, it } from 'vitest';
import type { Sprint, SprintState } from '@/api/sprints';
import { sprintFieldOptions, sprintFieldValue, sprintLabel } from './sprintField';

const sprint = (id: number, name: string, state: SprintState): Sprint => ({
  id, name, goal: '', state, start_date: null, end_date: null, completed_at: null, created_at: '', updated_at: ''
});
const sprints = [sprint(3, '已結束', 'closed'), sprint(2, '下一個', 'future'), sprint(1, '目前', 'active')];

describe('sprintFieldOptions', () => {
  it('Backlog 在最前面，進行中排在未開始前面，已結束的不能選', () => {
    expect(sprintFieldOptions(sprints)).toEqual([
      { label: 'Backlog', value: 'backlog' },
      { label: '目前（進行中）', value: 1 },
      { label: '下一個（未開始）', value: 2 }
    ]);
  });
  it('沒有 Sprint 時只有 Backlog', () => {
    expect(sprintFieldOptions([])).toEqual([{ label: 'Backlog', value: 'backlog' }]);
  });
});

describe('sprintFieldValue', () => {
  it('在進行中或未開始的 Sprint 裡就是那個 Sprint', () => {
    expect(sprintFieldValue(1, sprints)).toBe(1);
    expect(sprintFieldValue(2, sprints)).toBe(2);
  });
  it('沒排 Sprint、或停在已結束的 Sprint（跟 Backlog 頁一致）、或 Sprint 不存在，都是 Backlog', () => {
    expect(sprintFieldValue(null, sprints)).toBe('backlog');
    expect(sprintFieldValue(3, sprints)).toBe('backlog');
    expect(sprintFieldValue(99, sprints)).toBe('backlog');
  });
});

describe('sprintLabel', () => {
  it('跟下拉選項的標籤一致：Sprint 是「名稱（狀態）」，沒排或停在已結束的是 Backlog', () => {
    expect(sprintLabel(1, sprints)).toBe('目前（進行中）');
    expect(sprintLabel(2, sprints)).toBe('下一個（未開始）');
    expect(sprintLabel(null, sprints)).toBe('Backlog');
    expect(sprintLabel(3, sprints)).toBe('Backlog');
    expect(sprintLabel(1, [])).toBe('Backlog');
  });
});


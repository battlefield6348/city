import { describe, expect, it } from 'vitest';

import { matchesFilter, needsConfirm, type BacklogFilter } from './filter';

const issue = { type: 'story', status: 'in_progress', assignee_id: 7, labels: ['待確認', 'P0'] } as const;
const none: BacklogFilter = { types: [], statuses: [], assignee: [], labels: [] };

describe('matchesFilter', () => {
  it('沒選任何條件時全部符合', () => {
    expect(matchesFilter(issue, none, 1)).toBe(true);
  });

  it('類型、狀態是多選：在選的裡面才符合', () => {
    expect(matchesFilter(issue, { ...none, types: ['bug', 'story'] }, 1)).toBe(true);
    expect(matchesFilter(issue, { ...none, types: ['bug'] }, 1)).toBe(false);
    expect(matchesFilter(issue, { ...none, statuses: ['in_progress'] }, 1)).toBe(true);
    expect(matchesFilter(issue, { ...none, statuses: ['todo', 'done'] }, 1)).toBe(false);
  });

  it('負責人：多人、我的、未指派可混選，同欄位 OR', () => {
    expect(matchesFilter(issue, { ...none, assignee: [7] }, 1)).toBe(true);
    expect(matchesFilter(issue, { ...none, assignee: [8] }, 1)).toBe(false);
    expect(matchesFilter(issue, { ...none, assignee: ['me'] }, 7)).toBe(true);
    expect(matchesFilter(issue, { ...none, assignee: ['me'] }, 1)).toBe(false);
    expect(matchesFilter(issue, { ...none, assignee: ['none'] }, 1)).toBe(false);
    expect(matchesFilter({ ...issue, assignee_id: null }, { ...none, assignee: ['none'] }, 1)).toBe(true);
    expect(matchesFilter(issue, { ...none, assignee: [8, 7] }, 1)).toBe(true);
    expect(matchesFilter(issue, { ...none, assignee: [8, 'none'] }, 1)).toBe(false);
    expect(matchesFilter({ ...issue, assignee_id: null }, { ...none, assignee: [7, 'none'] }, 1)).toBe(true);
    expect(matchesFilter(issue, { ...none, assignee: ['me', 8] }, 7)).toBe(true);
    expect(matchesFilter(issue, { ...none, assignee: [7, 'none'], statuses: ['todo'] }, 1)).toBe(false);
    // 沒登入資料（me 是 null）時「我的」不會對到未指派的單
    expect(matchesFilter({ ...issue, assignee_id: null }, { ...none, assignee: ['me'] }, null)).toBe(false);
  });

  it('多個條件要同時符合', () => {
    expect(matchesFilter(issue, { ...none, types: ['story'], statuses: ['in_progress'], assignee: [7] }, 1)).toBe(true);
    expect(matchesFilter(issue, { ...none, types: ['story'], statuses: ['todo'], assignee: [7] }, 1)).toBe(false);
  });

  it('標籤是多選：單有任一個選中的標籤就符合', () => {
    expect(matchesFilter(issue, { ...none, labels: ['待確認'] }, 1)).toBe(true);
    expect(matchesFilter(issue, { ...none, labels: ['P1', 'P0'] }, 1)).toBe(true);
    expect(matchesFilter(issue, { ...none, labels: ['P1'] }, 1)).toBe(false);
    expect(matchesFilter({ ...issue, labels: [] }, { ...none, labels: ['待確認'] }, 1)).toBe(false);
  });
});

describe('needsConfirm', () => {
  it('有「待確認」標籤才算', () => {
    expect(needsConfirm(['P0', '待確認'])).toBe(true);
    expect(needsConfirm(['P0'])).toBe(false);
    expect(needsConfirm([])).toBe(false);
  });
});

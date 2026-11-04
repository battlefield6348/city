import { describe, expect, it } from 'vitest';

import { matchesFilter, needsConfirm, parseBacklogFilter, pruneAssignee, type BacklogFilter } from './filter';

const issue = { key: 'IINI-12', summary: '會員登入頁', type: 'story', status: 'in_progress', assignee_id: 7, labels: ['待確認', 'P0'] } as const;
const none: BacklogFilter = { q: '', epics: [], types: [], statuses: [], assignee: [], labels: [] };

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

describe('關鍵字搜尋', () => {
  it('比對標題或單號，不分大小寫，前後空白忽略', () => {
    expect(matchesFilter(issue, { ...none, q: '登入' }, 1)).toBe(true);
    expect(matchesFilter(issue, { ...none, q: 'iini-12' }, 1)).toBe(true);
    expect(matchesFilter(issue, { ...none, q: '  IINI-1 ' }, 1)).toBe(true);
    expect(matchesFilter(issue, { ...none, q: '註冊' }, 1)).toBe(false);
    expect(matchesFilter(issue, { ...none, q: '   ' }, 1)).toBe(true);
  });
  it('跟其他條件一起是 AND', () => {
    expect(matchesFilter(issue, { ...none, q: '登入', types: ['bug'] }, 1)).toBe(false);
    expect(matchesFilter(issue, { ...none, q: '登入', types: ['story'] }, 1)).toBe(true);
  });
});

describe('parseBacklogFilter', () => {
  it('壞掉的資料給預設值', () => {
    for (const bad of [null, 'x', 3, [], undefined]) expect(parseBacklogFilter(bad)).toEqual(none);
  });
  it('丟掉型別不對與已不存在的選項', () => {
    const f = parseBacklogFilter({
      q: '登入', epics: ['IINI-58', 'none', 'x', 3], types: ['bug', 'epic', 3], statuses: ['todo', 'nope'], assignee: [7, 'me', 'none', -1, 1.5, 'x'], labels: ['a', '', 5]
    });
    expect(f).toEqual({ q: '登入', epics: ['IINI-58', 'none'], types: ['bug'], statuses: ['todo'], assignee: [7, 'me', 'none'], labels: ['a'] });
  });
  it('欄位不是陣列時當作沒選', () => {
    expect(parseBacklogFilter({ types: 'bug', labels: { a: 1 } })).toEqual(none);
  });
});

describe('pruneAssignee', () => {
  const valid = new Set([7, 8]);
  it('沒有編輯權限的人丟掉「我的」，不然按鈕被藏起來會卡在空畫面', () => {
    expect(pruneAssignee(['me', 7, 'none'], false, valid)).toEqual([7, 'none']);
    expect(pruneAssignee(['me', 7], true, valid)).toEqual(['me', 7]);
  });
  it('不在成員清單裡的帳號丟掉，未指派保留', () => {
    expect(pruneAssignee([7, 99, 'none'], true, valid)).toEqual([7, 'none']);
  });
});

describe('專案（大型工作）篩選', () => {
  const story = { ...issue, epic_key: 'IINI-58' };
  it('沒選＝不限；選了是其中任一', () => {
    expect(matchesFilter(story, none, 1)).toBe(true);
    expect(matchesFilter(story, { ...none, epics: ['IINI-20', 'IINI-58'] }, 1)).toBe(true);
    expect(matchesFilter(story, { ...none, epics: ['IINI-20'] }, 1)).toBe(false);
  });
  it('未分類只命中沒有大型工作的單', () => {
    expect(matchesFilter(issue, { ...none, epics: ['none'] }, 1)).toBe(true);
    expect(matchesFilter(story, { ...none, epics: ['none'] }, 1)).toBe(false);
  });
  it('跟其他條件一起是 AND', () => {
    expect(matchesFilter(story, { ...none, epics: ['IINI-58'], types: ['bug'] }, 1)).toBe(false);
    expect(matchesFilter(story, { ...none, epics: ['IINI-58'], types: ['story'] }, 1)).toBe(true);
  });
});


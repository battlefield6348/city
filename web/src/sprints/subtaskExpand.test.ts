import { describe, expect, it } from 'vitest';
import { expansionMode, groupByParent, visibleChildren } from './subtaskExpand';

describe('expansionMode', () => {
  const story = { children_total: 3 };
  const base = { expandAll: false, autoMatch: false };
  it('沒有 Sub-task 永遠是收起', () => {
    expect(expansionMode({ children_total: 0 }, { ...base, expandAll: true, autoMatch: true })).toBe('closed');
    expect(expansionMode({}, { ...base, override: 'all' })).toBe('closed');
  });
  it('預設收起；靠 Sub-task 才命中的自動展開成 matches；打開「展開 Sub-task」是 all', () => {
    expect(expansionMode(story, base)).toBe('closed');
    expect(expansionMode(story, { ...base, autoMatch: true })).toBe('matches');
    expect(expansionMode(story, { ...base, expandAll: true })).toBe('all');
    expect(expansionMode(story, { expandAll: true, autoMatch: true })).toBe('all');
  });
  it('手動點的結果贏過自動規則（包含手動收起自動展開的）', () => {
    expect(expansionMode(story, { ...base, autoMatch: true, override: 'closed' })).toBe('closed');
    expect(expansionMode(story, { ...base, expandAll: true, override: 'closed' })).toBe('closed');
    expect(expansionMode(story, { ...base, override: 'all' })).toBe('all');
    expect(expansionMode(story, { ...base, autoMatch: true, override: 'all' })).toBe('all');
  });
});

describe('visibleChildren', () => {
  const kids = [{ key: 'a', assignee_id: 8 }, { key: 'b', assignee_id: 9 }, { key: 'c', assignee_id: null }, { key: 'd', assignee_id: 8 }];
  it('all 與 closed 列全部（原順序）', () => {
    expect(visibleChildren(kids, 'all', [8], 1).map((k) => k.key)).toEqual(['a', 'b', 'c', 'd']);
    expect(visibleChildren(kids, 'closed', [8], 1)).toHaveLength(4);
  });
  it('matches 只留負責人符合篩選的', () => {
    expect(visibleChildren(kids, 'matches', [8], 1).map((k) => k.key)).toEqual(['a', 'd']);
    expect(visibleChildren(kids, 'matches', [8, 9], 1).map((k) => k.key)).toEqual(['a', 'b', 'd']);
    expect(visibleChildren(kids, 'matches', ['me'], 9).map((k) => k.key)).toEqual(['b']);
  });
  it('matches 時「未指派」不算：沒指派的 Sub-task 不會因為篩未指派而列出', () => {
    expect(visibleChildren(kids, 'matches', ['none'], 1)).toEqual([]);
    expect(visibleChildren(kids, 'matches', ['none', 9], 1).map((k) => k.key)).toEqual(['b']);
  });
});

describe('groupByParent', () => {
  const c = (key: string, parent_key: string | null) => ({ key, parent_key });
  it('依 parent_key 分回各張，要求的每個單號都有一筆，Sub-task 依單號舊到新', () => {
    const list = [c('IINI-12', 'IINI-2'), c('IINI-9', 'IINI-1'), c('IINI-10', 'IINI-2'), c('IINI-3', 'IINI-2')];
    const g = groupByParent(list, ['IINI-1', 'IINI-2', 'IINI-5']);
    expect(g.get('IINI-1')!.map((x) => x.key)).toEqual(['IINI-9']);
    expect(g.get('IINI-2')!.map((x) => x.key)).toEqual(['IINI-3', 'IINI-10', 'IINI-12']);
    expect(g.get('IINI-5')).toEqual([]);
  });
  it('不在要求裡的父層與沒有父層的略過；parent_key 大小寫不影響', () => {
    const g = groupByParent([c('IINI-9', 'iini-1'), c('IINI-8', 'IINI-99'), c('IINI-7', null)], ['IINI-1']);
    expect(g.get('IINI-1')!.map((x) => x.key)).toEqual(['IINI-9']);
    expect(g.size).toBe(1);
  });
});


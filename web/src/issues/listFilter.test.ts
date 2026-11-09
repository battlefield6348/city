import { describe, expect, it } from 'vitest';
import { emptyListFilters, parseListFilters } from './listFilter';

describe('parseListFilters', () => {
  it('壞掉的資料給預設值', () => {
    for (const bad of [null, undefined, 'x', 3, []]) expect(parseListFilters(bad, { isAdmin: true })).toEqual(emptyListFilters());
  });
  it('丟掉型別不對與已不存在的選項', () => {
    const f = parseListFilters(
      { q: '登入', epics: ['IINI-58', 'none', 'zzz'], status: ['todo', 'nope', 3], type: ['bug', 'zzz'], assignee: [7, 'none', -1, 1.5, 'me'], label: '待確認', includeDone: true },
      { isAdmin: false }
    );
    expect(f).toEqual({ q: '登入', epics: ['IINI-58', 'none'], status: ['todo'], type: ['bug'], assignee: [7, 'none', 'me'], labels: ['待確認'], includeDone: true, deleted: false });
  });
  it('標籤多選：去重、丟掉非字串與空字串；新格式優先於舊的 label', () => {
    expect(parseListFilters({ labels: ['a', 'a', 3, '', 'b'] }, { isAdmin: false }).labels).toEqual(['a', 'b']);
    expect(parseListFilters({ labels: ['x'], label: 'y' }, { isAdmin: false }).labels).toEqual(['x']);
    expect(parseListFilters({ label: '' }, { isAdmin: false }).labels).toEqual([]);
  });
  it('只看已刪除只有 admin 還原', () => {
    expect(parseListFilters({ deleted: true }, { isAdmin: true }).deleted).toBe(true);
    expect(parseListFilters({ deleted: true }, { isAdmin: false }).deleted).toBe(false);
  });
  it('包含已完成必須剛好是 true 才算', () => {
    expect(parseListFilters({ includeDone: 'true' }, { isAdmin: false }).includeDone).toBe(false);
    expect(parseListFilters({ includeDone: 1 }, { isAdmin: false }).includeDone).toBe(false);
  });
});

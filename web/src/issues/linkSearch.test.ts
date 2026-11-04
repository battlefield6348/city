import { describe, expect, it } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import { LINK_SEARCH_LIMIT, hiddenCandidates, linkCandidates } from './linkSearch';

const issue = (n: number) => ({ key: `IINI-${n}`, summary: `單 ${n}` }) as IssueSummary;
const list = [5, 4, 3, 2, 1].map(issue);

describe('linkCandidates', () => {
  it('排除這張單自己（不分大小寫）', () => {
    expect(linkCandidates(list, { selfKey: 'iini-4', linkedKeys: new Set() }).map((c) => c.issue.key)).toEqual(['IINI-5', 'IINI-3', 'IINI-2', 'IINI-1']);
  });

  it('已經用同一種關聯連著的留在清單、但停用', () => {
    const r = linkCandidates(list, { selfKey: 'IINI-9', linkedKeys: new Set(['IINI-3']) });
    expect(r).toHaveLength(5);
    expect(r.filter((c) => c.disabled).map((c) => c.issue.key)).toEqual(['IINI-3']);
  });

  it('保留傳入的順序，最多取 limit 筆（預設 20）', () => {
    const many = Array.from({ length: 50 }, (_, i) => issue(50 - i));
    const r = linkCandidates(many, { selfKey: 'IINI-999', linkedKeys: new Set() });
    expect(r).toHaveLength(LINK_SEARCH_LIMIT);
    expect(r[0]!.issue.key).toBe('IINI-50');
    expect(linkCandidates(many, { selfKey: 'IINI-999', linkedKeys: new Set(), limit: 3 })).toHaveLength(3);
  });

  it('自己排除後才算筆數（不會因為排除自己少一筆）', () => {
    const many = Array.from({ length: 30 }, (_, i) => issue(30 - i));
    expect(linkCandidates(many, { selfKey: 'IINI-30', linkedKeys: new Set() })).toHaveLength(LINK_SEARCH_LIMIT);
  });
});

describe('hiddenCandidates', () => {
  const many = Array.from({ length: 30 }, (_, i) => issue(30 - i));
  it('超過上限的筆數（自己不算）', () => {
    expect(hiddenCandidates(many, { selfKey: 'IINI-999' })).toBe(10);
    expect(hiddenCandidates(many, { selfKey: 'IINI-30' })).toBe(9);
  });
  it('沒超過就是 0', () => {
    expect(hiddenCandidates(list, { selfKey: 'IINI-1' })).toBe(0);
  });
});

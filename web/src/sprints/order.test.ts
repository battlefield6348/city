import { describe, expect, it } from 'vitest';
import type { IssuePriority, IssueStatus } from '@/api/issues';
import { byDoneLast, byPriority } from './order';

const row = (n: number, priority: IssuePriority, status: IssueStatus = 'todo') => ({ key: `IINI-${n}`, priority, status });
const keys = (rows: { key: string }[]) => rows.map((r) => r.key);

describe('byPriority', () => {
  it('優先度高的在前，同優先度依單號舊到新', () => {
    const rows = [row(9, 'low'), row(3, 'high'), row(2, 'high'), row(5, 'highest')];
    expect(keys([...rows].sort(byPriority))).toEqual(['IINI-5', 'IINI-2', 'IINI-3', 'IINI-9']);
  });
});

describe('byDoneLast', () => {
  it('已完成的沉到最下面，未完成與已完成各自照優先度、單號排', () => {
    const rows = [row(1, 'highest', 'done'), row(2, 'low'), row(3, 'high', 'done'), row(4, 'high'), row(5, 'medium', 'in_progress')];
    expect(keys([...rows].sort(byDoneLast))).toEqual(['IINI-4', 'IINI-5', 'IINI-2', 'IINI-1', 'IINI-3']);
  });
  it('沒有已完成的單時跟 byPriority 一樣', () => {
    const rows = [row(7, 'medium'), row(2, 'high'), row(4, 'medium')];
    expect(keys([...rows].sort(byDoneLast))).toEqual(keys([...rows].sort(byPriority)));
  });
});

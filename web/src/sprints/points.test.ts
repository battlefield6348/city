import { describe, expect, it } from 'vitest';

import { childPointsCheck, sumPoints } from './points';

const issue = (status: 'todo' | 'done', story_points: number | null) => ({ status, story_points });

describe('sumPoints', () => {
  it('算出總點數與已完成點數，沒填點數的單不計入', () => {
    expect(sumPoints([issue('todo', 3), issue('done', 5), issue('done', null), issue('todo', null)])).toEqual({
      total: 8,
      done: 5
    });
  });

  it('小數相加沒有浮點誤差', () => {
    expect(sumPoints([issue('done', 0.1), issue('done', 0.2), issue('todo', 0.5)])).toEqual({ total: 0.8, done: 0.3 });
  });

  it('沒有單時都是 0', () => {
    expect(sumPoints([])).toEqual({ total: 0, done: 0 });
  });
});

describe('childPointsCheck', () => {
  const child = (story_points: number | null) => ({ status: 'todo' as const, story_points });

  it('Sub-task 都沒填點數時不比對', () => {
    expect(childPointsCheck(10, [child(null), child(null)])).toBeNull();
    expect(childPointsCheck(10, [])).toBeNull();
  });

  it('合計等於 Story 點數時一致，未完成的 Sub-task 也算', () => {
    expect(childPointsCheck(10, [child(5), child(5), child(null)])).toEqual({ total: 10, matches: true });
  });

  it('合計不等於 Story 點數時不一致', () => {
    expect(childPointsCheck(10, [child(5), child(3)])).toEqual({ total: 8, matches: false });
  });

  it('Story 沒估點數、Sub-task 有填時算不一致', () => {
    expect(childPointsCheck(null, [child(2)])).toEqual({ total: 2, matches: false });
  });

  it('小數合計沒有浮點誤差', () => {
    expect(childPointsCheck(0.3, [child(0.1), child(0.2)])).toEqual({ total: 0.3, matches: true });
  });
});

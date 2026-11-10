import { describe, expect, it } from 'vitest';
import { memberRows, percent, sortMembers } from './memberStats';
import type { StatsMember } from '@/api/stats';

const base: StatsMember = { id: 1, name: 'a', role: 'member', active: true, sprints: 0, done_count: 0, done_points: 0, done_unestimated: 0, open_count: 0, open_points: 0, reported: 0 };

describe('成員統計', () => {
  it('平均除以參與 Sprint 數，參與多寡不同的人同一個基準', () => {
    const [senior, junior, none] = memberRows([
      { ...base, id: 1, name: '資深', sprints: 10, done_points: 100, done_count: 20 },
      { ...base, id: 2, name: '較少', sprints: 2, done_points: 24, done_count: 5 },
      { ...base, id: 3, name: '沒參與', sprints: 0 }
    ]);
    expect(senior!.avgPoints).toBe(10);
    expect(junior!.avgPoints).toBe(12);
    expect(junior!.avgCount).toBe(2.5);
    expect(senior!.fewSprints).toBe(false);
    expect(junior!.fewSprints).toBe(true);
    expect(none!.avgPoints).toBeNull();
  });
  it('依名字排；數字欄由大到小時沒參與的排最後', () => {
    const rows = memberRows([
      { ...base, id: 1, name: '陳冠宇', sprints: 0 },
      { ...base, id: 2, name: '林雅婷', sprints: 2, done_points: 10 },
      { ...base, id: 3, name: 'Alex', sprints: 4, done_points: 40 }
    ]);
    expect(sortMembers(rows, 'avgPoints', true).map(r => r.name)).toEqual(['Alex', '林雅婷', '陳冠宇']);
    expect(sortMembers(rows, 'avgPoints', false).map(r => r.name)).toEqual(['林雅婷', 'Alex', '陳冠宇']);
    const byName = sortMembers(rows, 'name', false).map(r => r.name);
    // 英文開頭在前，中文照筆畫：林（8 劃）在陳前面
    expect(byName[0]).toBe('Alex');
    expect(byName.indexOf('林雅婷')).toBeLessThan(byName.indexOf('陳冠宇'));
    expect(sortMembers(rows, 'name', true).map(r => r.name)).toEqual([...byName].reverse());
  });
  it('完成比例', () => {
    expect(percent(1, 3)).toBe(33);
    expect(percent(0, 0)).toBe(0);
  });
});

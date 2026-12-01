import { describe, expect, it } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import type { Sprint } from '@/api/sprints';
import { crossesMonth, groupByProject, sprintRange, sprintsInMonth, type HistoryRow } from './history';

const sprint = (id: number, state: Sprint['state'], start: string | null, end: string | null, completed: string | null = null) =>
  ({ id, name: `S${id}`, goal: '', state, start_date: start, end_date: end, completed_at: completed, created_at: '', updated_at: '' }) as Sprint;
const today = new Date(2026, 11, 1);

describe('Sprint 紀錄', () => {
  it('照計畫結束日，晚按結束不往後延；沒有計畫結束日才用實際結束日；沒開始的不算', () => {
    expect(sprintRange(sprint(1, 'closed', '2026-03-02', '2026-03-13', '2026-03-17T10:00:00+08:00'), today)).toEqual(['2026-03-02', '2026-03-13']);
    expect(sprintRange(sprint(6, 'closed', '2026-03-02', null, '2026-03-17T10:00:00+08:00'), today)).toEqual(['2026-03-02', '2026-03-17']);
    expect(sprintRange(sprint(2, 'future', '2026-03-02', '2026-03-13'), today)).toBeNull();
    expect(sprintRange(sprint(3, 'active', '2026-11-24', null), today)).toEqual(['2026-11-24', '2026-12-01']);
    expect(sprintRange(sprint(4, 'active', '2026-11-03', '2026-11-17'), today)).toEqual(['2026-11-03', '2026-11-17']); // 過期還沒結束也照計畫
    expect(sprintRange(sprint(5, 'active', '2026-11-24', '2026-12-08'), today)).toEqual(['2026-11-24', '2026-12-08']);
  });

  it('列出跟月份重疊的 Sprint，跨月的標出來', () => {
    const all = [
      sprint(3, 'closed', '2026-03-30', '2026-04-10', '2026-04-14T18:00:00+08:00'),
      sprint(1, 'closed', '2026-02-16', '2026-02-27', '2026-03-05T18:00:00+08:00'), // 晚按結束，不算進 3 月
      sprint(2, 'closed', '2026-03-02', '2026-03-13', '2026-03-13T18:00:00+08:00'),
      sprint(4, 'future', null, null)
    ];
    const march = sprintsInMonth(all, '2026-03', today);
    expect(march.map(s => s.id)).toEqual([2, 3]);
    expect(crossesMonth(march[0]!, '2026-03', today)).toBe(false);
    expect(crossesMonth(march[1]!, '2026-03', today)).toBe(true);
  });

  it('按專案分組加總點數，沒有專案排最後', () => {
    const row = (key: string, epic: string | undefined, pts: number | null) => ({ key, epic_key: epic, story_points: pts, sprintName: 'S1' }) as HistoryRow;
    const groups = groupByProject([row('IINI-3', undefined, 1), row('IINI-1', 'IINI-10', 2.5), row('IINI-2', 'IINI-10', null), row('IINI-4', 'IINI-11', 3)],
      [{ key: 'IINI-10', summary: 'B 專案' }, { key: 'IINI-11', summary: 'A 專案' }] as IssueSummary[]);
    expect(groups.map(g => [g.summary, g.rows.length, g.points])).toEqual([['A 專案', 1, 3], ['B 專案', 2, 2.5], ['沒有專案', 1, 1]]);
  });
});

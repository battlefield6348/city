import { describe, expect, it } from 'vitest';

import type { IssueStatus, IssueSummary } from '@/api/issues';

import { drawOmikuji, OMIKUJI, omikujiPick, weekStart } from './shrine';

function issue(key: string, status: IssueStatus, assignee: number | null, o: Partial<IssueSummary> = {}): IssueSummary {
  return { key, type: 'story', status, priority: 'medium', summary: key, parent_key: null, assignee_id: assignee, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null, ...o };
}

describe('神社', () => {
  it('抽籤的編號在範圍內', () => {
    expect(drawOmikuji(() => 0)).toBe(0);
    expect(drawOmikuji(() => 0.9999)).toBe(OMIKUJI.length - 1);
  });

  it('御神籤只指自己負責、還沒結的單；大吉先挑驗收中的', () => {
    const list = [issue('A', 'in_review', 1), issue('B', 'in_progress', 1), issue('C', 'done', 1), issue('D', 'in_review', 2)];
    expect(omikujiPick(list, 1, '大吉', () => 0)?.issue.key).toBe('A');
    expect(omikujiPick(list, 3, '大吉')).toBeNull();
    expect(omikujiPick([issue('C', 'done', 1)], 1, '凶')).toBeNull();
  });

  it('一週從週一 0 點起算', () => {
    const wed = new Date(2026, 10, 4, 15); // 週三
    expect(new Date(weekStart(wed))).toEqual(new Date(2026, 10, 2));
    const sun = new Date(2026, 10, 8, 23); // 週日算同一週
    expect(new Date(weekStart(sun))).toEqual(new Date(2026, 10, 2));
  });
});

import { describe, expect, it } from 'vitest';

import type { IssueStatus, IssueSummary } from '@/api/issues';

import { FEATHER, TOMB_DAYS, tombIssues, weighHeart } from './pyramid';

const DAY = 86400000;
const NOW = Date.parse('2026-11-02T00:00:00Z');
const ago = (d: number) => new Date(NOW - d * DAY).toISOString();
function issue(key: string, status: IssueStatus, assignee: number | null, o: Partial<IssueSummary> = {}): IssueSummary {
  return { key, type: 'story', status, priority: 'medium', summary: key, parent_key: null, assignee_id: assignee, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: ago(100), updated_at: ago(0), deleted_at: null, ...o };
}

describe('金字塔', () => {
  it('墓室：還沒結、很久沒動的，最久的在前；可以只看自己的', () => {
    const list = [
      issue('OLD', 'todo', 1, { updated_at: ago(TOMB_DAYS + 20) }),
      issue('OLDER', 'in_progress', 2, { updated_at: ago(TOMB_DAYS + 50) }),
      issue('NEW', 'todo', 1, { updated_at: ago(TOMB_DAYS - 1) }),
      issue('DONE', 'done', 1, { updated_at: ago(TOMB_DAYS + 90) })
    ];
    expect(tombIssues(list, null, NOW).map((i) => i.key)).toEqual(['OLDER', 'OLD']);
    expect(tombIssues(list, 1, NOW).map((i) => i.key)).toEqual(['OLD']);
  });

  it('秤心：剛動過、有負責人的很輕；拖很久、過期、沒負責人的比羽毛重', () => {
    expect(weighHeart(issue('A', 'in_progress', 1), NOW).verdict).toBe('light');
    const heavy = weighHeart(issue('B', 'todo', null, { updated_at: ago(60), due_date: '2026-10-01' }), NOW);
    expect(heavy.weight).toBeGreaterThan(FEATHER);
    expect(heavy.verdict).toBe('heavy');
    expect(heavy.reasons).toContain('沒有負責人');
  });
});

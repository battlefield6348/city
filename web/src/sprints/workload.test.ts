import { describe, expect, it } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import { workloadByAssignee } from './workload';
describe('workloadByAssignee', () => {
 it('keeps zero points estimated, groups unassigned work and rounds decimals', () => {
  const issues = [
   { assignee_id: 1, story_points: 0 },
   { assignee_id: 1, story_points: 0.1 },
   { assignee_id: 1, story_points: 0.2 },
   { assignee_id: null, story_points: null }
  ] as IssueSummary[];
  expect(workloadByAssignee(issues)).toEqual([
   { assignee: 1, count: 3, points: 0.3, unestimated: 0 },
   { assignee: null, count: 1, points: 0, unestimated: 1 }
  ]);
 });
});

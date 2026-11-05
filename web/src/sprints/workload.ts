import type { IssueSummary } from '@/api/issues';

// 與看板相同範圍，只計 Sprint 工單本身，避免父子點數重複加總。
export function workloadByAssignee(issues: IssueSummary[]) {
  const rows = new Map<number | null, { assignee: number | null; count: number; points: number; unestimated: number }>();
  for (const issue of issues) {
    const row = rows.get(issue.assignee_id) ?? { assignee: issue.assignee_id, count: 0, points: 0, unestimated: 0 };
    row.count++;
    if (issue.story_points == null) row.unestimated++;
    else row.points += issue.story_points;
    rows.set(issue.assignee_id, row);
  }
  return [...rows.values()].map(row => ({ ...row, points: Math.round(row.points * 10) / 10 }));
}

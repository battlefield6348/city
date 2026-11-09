import { describe, expect, it } from 'vitest';

import type { IssuePriority, IssueStatus, IssueSummary, IssueType } from '@/api/issues';
import { nestSubtasks } from './nestSubtasks';

function issue(key: string, type: IssueType, opts: { parent?: string; priority?: IssuePriority; status?: IssueStatus } = {}): IssueSummary {
  return {
    key,
    type,
    status: opts.status ?? 'todo',
    priority: opts.priority ?? 'medium',
    summary: key,
    parent_key: opts.parent ?? null,
    assignee_id: null,
    reporter_id: null,
    labels: [],
    due_date: null,
    sprint_id: null,
    story_points: null,
    created_at: '2026-10-01T00:00:00Z',
    updated_at: '2026-10-01T00:00:00Z',
    deleted_at: null
  };
}

const shape = (rows: ReturnType<typeof nestSubtasks>) => rows.map((r) => (r.children ? [r.key, r.children.map((c) => c.key)] : r.key));

describe('nestSubtasks', () => {
  it('Sub-task 掛在父單底下（單號舊到新），上層照 Backlog：優先度高到低、單號舊到新、已完成最後', () => {
    const rows = nestSubtasks([
      issue('IINI-1043', 'subtask', { parent: 'IINI-991' }),
      issue('IINI-1042', 'subtask', { parent: 'IINI-991' }),
      issue('IINI-998', 'story', { priority: 'low' }),
      issue('IINI-995', 'story', { status: 'done', priority: 'high' }),
      issue('IINI-994', 'story', { priority: 'high' }),
      issue('IINI-991', 'story')
    ]);
    expect(shape(rows)).toEqual(['IINI-994', ['IINI-991', ['IINI-1042', 'IINI-1043']], 'IINI-998', 'IINI-995']);
  });

  it('父單不在清單裡的 Sub-task 留在上層，排在父單號的位置', () => {
    const rows = nestSubtasks([issue('IINI-50', 'story'), issue('IINI-31', 'subtask', { parent: 'IINI-20' }), issue('IINI-10', 'story')]);
    expect(shape(rows)).toEqual(['IINI-10', 'IINI-31', 'IINI-50']);
  });

  it('指定的單（區塊的 Epic）固定在第一列', () => {
    const rows = nestSubtasks([issue('IINI-3', 'story', { priority: 'highest' }), issue('IINI-22', 'epic')], 'IINI-22');
    expect(shape(rows)).toEqual(['IINI-22', 'IINI-3']);
  });
});

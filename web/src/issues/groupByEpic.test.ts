import { describe, expect, it } from 'vitest';

import type { IssueSummary, IssueType } from '@/api/issues';
import { groupByEpic } from './groupByEpic';

function issue(key: string, type: IssueType, epicKey?: string, summary = key): IssueSummary {
  return {
    key,
    type,
    status: 'todo',
    priority: 'medium',
    summary,
    parent_key: null,
    assignee_id: null,
    reporter_id: null,
    labels: [],
    due_date: null,
    sprint_id: null,
    story_points: null,
    epic_key: epicKey,
    created_at: '2026-10-01T00:00:00Z',
    updated_at: '2026-10-01T00:00:00Z',
    deleted_at: null
  };
}

const epics = [issue('IINI-1', 'epic', undefined, '數據中台'), issue('IINI-2', 'epic', undefined, '員工健康'), issue('IINI-3', 'epic', undefined, '空的')];

describe('groupByEpic', () => {
  it('依所屬 Epic 分組，單數多的在前，一樣多依單號；未分類永遠最後', () => {
    const items = [
      issue('IINI-10', 'story', 'IINI-1'),
      issue('IINI-11', 'story', 'IINI-2'),
      issue('IINI-12', 'task', 'IINI-2'),
      issue('IINI-13', 'task'),
      issue('IINI-14', 'task'),
      issue('IINI-15', 'task'),
      issue('IINI-16', 'subtask', 'IINI-1')
    ];
    const groups = groupByEpic(items, epics);
    // 未分類有 3 張最多，仍排最後；沒有單的大型工作（IINI-3）不出現
    expect(groups.map((g) => [g.key, g.name, g.items.length])).toEqual([
      ['IINI-1', '數據中台', 2],
      ['IINI-2', '員工健康', 2],
      [null, '未分類', 3]
    ]);
    expect(groups[0]!.items.map((i) => i.key)).toEqual(['IINI-10', 'IINI-16']);
  });

  it('Epic 本身歸在自己的區塊、排第一列；找不到名稱的 Epic 用單號', () => {
    const groups = groupByEpic(
      [issue('IINI-21', 'story', 'IINI-1'), issue('IINI-1', 'epic'), issue('IINI-20', 'story', 'IINI-9'), issue('IINI-22', 'task', 'IINI-1')],
      epics
    );
    expect(groups.map((g) => [g.key, g.name])).toEqual([
      ['IINI-1', '數據中台'],
      ['IINI-9', 'IINI-9']
    ]);
    // 大型工作本身排在區塊第一列，其他照原順序
    expect(groups[0]!.items.map((i) => i.key)).toEqual(['IINI-1', 'IINI-21', 'IINI-22']);
  });
});

import { describe, expect, it } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import { teamIssues } from './teamCity';

const i = (key: string, type: IssueSummary['type'], assignee_id: number | null, parent_key: string | null = null) =>
  ({ key, type, assignee_id, parent_key }) as IssueSummary;

describe('teamIssues', () => {
  const issues = [
    i('E1', 'epic', null),
    i('E2', 'epic', 1),
    i('S1', 'story', 1, 'E1'), // AI 隊
    i('S1-a', 'subtask', 2, 'S1'), // 子任務負責人在預設城市，照樣跟著父單
    i('S2', 'story', 2, 'E1'), // 沒團隊
    i('S3', 'task', null), // 沒負責人
    i('S4', 'bug', 9) // 帳號不在清單
  ];
  const teamOf = new Map<number, number | null>([[1, 10], [2, null]]);
  const keys = (t: number | null) => teamIssues(issues, teamOf, t).map((x) => x.key);

  it('團隊城市只有該隊負責的單、子任務跟父單、有建築的 Epic', () => {
    expect(keys(10)).toEqual(['E1', 'S1', 'S1-a']);
  });
  it('預設城市收沒團隊、沒負責人、找不到帳號的單；沒建築的 Epic 不蓋', () => {
    expect(keys(null)).toEqual(['E1', 'S2', 'S3', 'S4']);
  });
});

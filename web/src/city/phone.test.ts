import { describe, expect, it } from 'vitest';

import type { IssueStatus, IssueSummary } from '@/api/issues';
import type { Building } from './layout';
import { myTasks } from './phone';

const ME = 7;

function issue(key: string, status: IssueStatus, assignee: number | null, o: Partial<IssueSummary> = {}): IssueSummary {
  return {
    key,
    type: 'story',
    status,
    priority: 'medium',
    summary: `${key} 的標題`,
    parent_key: 'IINI-1',
    assignee_id: assignee,
    reporter_id: null,
    labels: [],
    due_date: null,
    sprint_id: null,
    story_points: 3,
    created_at: '2026-10-01T00:00:00Z',
    updated_at: '2026-10-01T00:00:00Z',
    deleted_at: null,
    ...o
  };
}

// 建築只用到單號與位置；其他欄位照 layoutCity 會給的樣子填
function building(key: string, x: number, z: number, districtKey: string | null = 'IINI-1'): Building {
  return { key, summary: '', type: 'story', status: 'todo', stage: 'lot', districtKey, x, z, floors: 1, builtFloors: 0, size: 1, assignee: null };
}

const epic = issue('IINI-1', 'in_progress', null, { type: 'epic', summary: '會員系統', parent_key: null, story_points: null });

describe('myTasks', () => {
  it('只列指派給我、還沒 Done、城市裡有建築的單', () => {
    const issues = [
      epic,
      issue('IINI-2', 'todo', ME),
      issue('IINI-3', 'done', ME),
      issue('IINI-4', 'todo', 99),
      issue('IINI-5', 'todo', null),
      issue('IINI-6', 'in_progress', ME, { type: 'subtask', parent_key: 'IINI-2' })
    ];
    const buildings = [building('IINI-2', 0, 0), building('IINI-3', 1, 0), building('IINI-4', 2, 0), building('IINI-5', 3, 0)];
    expect(myTasks(issues, ME, { x: 0, z: 0 }, buildings).map((t) => t.key)).toEqual(['IINI-2']);
    expect(myTasks(issues, null, { x: 0, z: 0 }, buildings)).toEqual([]);
  });

  it('依狀態（進行中 → 驗收中 → 待辦 → Idea）排，同狀態由近到遠', () => {
    const issues = [
      epic,
      issue('IINI-2', 'idea', ME),
      issue('IINI-3', 'todo', ME),
      issue('IINI-4', 'in_review', ME),
      issue('IINI-5', 'in_progress', ME),
      issue('IINI-6', 'in_progress', ME),
      issue('IINI-7', 'todo', ME)
    ];
    const buildings = [
      building('IINI-2', 1, 0),
      building('IINI-3', 9, 0),
      building('IINI-4', 50, 0),
      building('IINI-5', 0, 20),
      building('IINI-6', 0, -4),
      building('IINI-7', 2, 2)
    ];
    expect(myTasks(issues, ME, { x: 0, z: 0 }, buildings).map((t) => t.key)).toEqual(['IINI-6', 'IINI-5', 'IINI-4', 'IINI-7', 'IINI-3', 'IINI-2']);
  });

  it('距離是到建築中心的水平距離換成公尺（1 單位 3.75 公尺），四捨五入到 10 公尺', () => {
    const issues = [epic, issue('IINI-2', 'todo', ME), issue('IINI-3', 'todo', ME)];
    const buildings = [building('IINI-2', 3, 4), building('IINI-3', 0, 0.5)];
    const tasks = myTasks(issues, ME, { x: 0, z: 0 }, buildings);
    // 5 單位 = 18.75 公尺 → 20；0.5 單位 = 1.875 公尺 → 0
    expect(tasks.map((t) => [t.key, t.meters])).toEqual([
      ['IINI-3', 0],
      ['IINI-2', 20]
    ]);
  });

  it('帶出標題、狀態、點數與街區名稱（沒有父層是「未分類」）', () => {
    const issues = [epic, issue('IINI-2', 'todo', ME, { story_points: null }), issue('IINI-3', 'todo', ME, { parent_key: null })];
    const buildings = [building('IINI-2', 1, 0), building('IINI-3', 2, 0, null)];
    expect(myTasks(issues, ME, { x: 0, z: 0 }, buildings)).toEqual([
      { key: 'IINI-2', summary: 'IINI-2 的標題', status: 'todo', points: null, district: '會員系統', meters: 0 },
      { key: 'IINI-3', summary: 'IINI-3 的標題', status: 'todo', points: 3, district: '未分類', meters: 10 }
    ]);
  });

  it('沒有位置（還沒走進城市）時沒有距離，只依狀態排，同狀態照單號', () => {
    const issues = [epic, issue('IINI-10', 'todo', ME), issue('IINI-9', 'in_review', ME), issue('IINI-3', 'todo', ME)];
    const buildings = [building('IINI-10', 1, 0), building('IINI-9', 50, 0), building('IINI-3', 30, 0)];
    const tasks = myTasks(issues, ME, null, buildings);
    expect(tasks.map((t) => t.key)).toEqual(['IINI-9', 'IINI-3', 'IINI-10']);
    expect(tasks.every((t) => t.meters === null)).toBe(true);
  });
});

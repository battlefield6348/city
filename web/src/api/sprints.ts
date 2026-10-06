export type SprintState = 'future' | 'active' | 'closed';

// 對應後端 sprint.Sprint
export interface Sprint {
  id: number;
  name: string;
  goal: string;
  state: SprintState;
  start_date: string | null;
  end_date: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

// 看板欄位順序照 Jira 看板 34：IDEA → To Do → In Progress → IN REVIEW → Done
export const BOARD_COLUMNS = ['idea', 'todo', 'in_progress', 'in_review', 'done'] as const;

// 能排進 Sprint 的類型（跟後端 checkSprint 一致）
export const SPRINT_TYPES = ['story', 'task', 'bug', 'feature'] as const;

// 下拉選項的 value 不能是 null，用這個字串代表 Backlog，送後端前轉回 null
export const BACKLOG = 'backlog' as const;
export const toSprintId = (v: number | typeof BACKLOG) => (v === BACKLOG ? null : v);

// 剩幾天（含今天）；沒有結束日回 null
export function daysLeft(s: Sprint): number | null {
  if (!s.end_date) return null;
  const end = new Date(`${s.end_date}T23:59:59`);
  return Math.ceil((end.getTime() - Date.now()) / 86_400_000);
}

// 看板標題用：「剩 N 天」，過了結束日顯示「已到期」
export function daysLeftLabel(s: Sprint): string | null {
  const n = daysLeft(s);
  if (n === null) return null;
  return n > 0 ? `剩 ${n} 天` : '已到期';
}

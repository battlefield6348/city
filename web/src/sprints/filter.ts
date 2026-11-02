import type { IssueStatus, IssueType } from '@/api/issues';

// 開單時標註「需求還沒確認」用的標籤（iini-story 的格式），Backlog 會特別標出來
export const NEEDS_CONFIRM = '待確認';

export function needsConfirm(labels: string[]): boolean {
  return labels.includes(NEEDS_CONFIRM);
}

// Backlog 的篩選：類型、狀態、標籤多選（沒選＝不限；標籤是有任一個就符合），負責人單選（我的／未指派／某人，null＝不限）
export interface BacklogFilter {
  types: IssueType[];
  statuses: IssueStatus[];
  assignee: number | 'me' | 'none' | null;
  labels: string[];
}

/** 單符不符合篩選；me 是登入者的 id。 */
export function matchesFilter(
  i: { type: IssueType; status: IssueStatus; assignee_id: number | null; labels: readonly string[] },
  f: BacklogFilter,
  me: number | null
): boolean {
  if (f.types.length && !f.types.includes(i.type)) return false;
  if (f.statuses.length && !f.statuses.includes(i.status)) return false;
  if (f.labels.length && !f.labels.some((l) => i.labels.includes(l))) return false;
  if (f.assignee === null) return true;
  if (f.assignee === 'none') return i.assignee_id === null;
  // 「我的」沒有登入資料時不對到任何單（不然 null === null 會把未指派的算進來）
  if (f.assignee === 'me') return me !== null && i.assignee_id === me;
  return i.assignee_id === f.assignee;
}

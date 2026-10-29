import type { IssueStatus, IssueType } from '@/api/issues';

// Backlog 的篩選：類型、狀態多選（沒選＝不限），負責人單選（我的／未指派／某人，null＝不限）
export interface BacklogFilter {
  types: IssueType[];
  statuses: IssueStatus[];
  assignee: number | 'me' | 'none' | null;
}

/** 單符不符合篩選；me 是登入者的 id。 */
export function matchesFilter(
  i: { type: IssueType; status: IssueStatus; assignee_id: number | null },
  f: BacklogFilter,
  me: number | null
): boolean {
  if (f.types.length && !f.types.includes(i.type)) return false;
  if (f.statuses.length && !f.statuses.includes(i.status)) return false;
  if (f.assignee === null) return true;
  if (f.assignee === 'none') return i.assignee_id === null;
  // 「我的」沒有登入資料時不對到任何單（不然 null === null 會把未指派的算進來）
  if (f.assignee === 'me') return me !== null && i.assignee_id === me;
  return i.assignee_id === f.assignee;
}

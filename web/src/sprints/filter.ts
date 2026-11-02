import type { IssueStatus, IssueType } from '@/api/issues';

// 開單時標註「需求還沒確認」用的標籤（iini-story 的格式），Backlog 會特別標出來
export const NEEDS_CONFIRM = '待確認';

export function needsConfirm(labels: string[]): boolean {
  return labels.includes(NEEDS_CONFIRM);
}

// Backlog 的篩選：類型、狀態、標籤多選（沒選＝不限；標籤是有任一個就符合），負責人多選（我的／未指派／某人，空陣列＝不限，同欄位 OR）
export type AssigneeFilter = (number | 'me' | 'none')[];

/** 同欄位 OR；空選取表示所有負責人。 */
export function matchesAssignee(id: number | null, selected: AssigneeFilter, me: number | null): boolean {
  return !selected.length || selected.some((value) =>
    value === 'none' ? id === null : value === 'me' ? me !== null && id === me : id === value
  );
}

export interface BacklogFilter {
  types: IssueType[];
  statuses: IssueStatus[];
  assignee: AssigneeFilter;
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
  return matchesAssignee(i.assignee_id, f.assignee, me);
}

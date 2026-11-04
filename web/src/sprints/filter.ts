import { STATUS_LABELS, type IssueStatus, type IssueType } from '@/api/issues';
import { SPRINT_TYPES } from '@/api/sprints';
import { matchesEpic, parseEpicList } from '@/issues/epicFilter';

// 開單時標註「需求還沒確認」用的標籤（iini-story 的格式），Backlog 會特別標出來
export const NEEDS_CONFIRM = '待確認';

// 每個標籤最多幾個字（跟後端 issue.NormalizeLabels、label.maxNameLen 一致）
export const MAX_LABEL_LEN = 50;

export function needsConfirm(labels: string[]): boolean {
  return labels.includes(NEEDS_CONFIRM);
}

// Backlog 的篩選：關鍵字（標題或單號，不分大小寫）、類型、狀態、標籤多選（沒選＝不限；標籤是有任一個就符合），負責人多選（我的／未指派／某人，空陣列＝不限，同欄位 OR）
export type AssigneeFilter = (number | 'me' | 'none')[];

/** 同欄位 OR；空選取表示所有負責人。 */
export function matchesAssignee(id: number | null, selected: AssigneeFilter, me: number | null): boolean {
  return !selected.length || selected.some((value) =>
    value === 'none' ? id === null : value === 'me' ? me !== null && id === me : id === value
  );
}

type WithChildren = { assignee_id: number | null; child_assignee_ids?: readonly number[] };

/** 負責人篩選（Backlog、看板用，S78）：單本身的負責人符合，或任一子任務的負責人符合都算——
 * 團隊習慣先建 Story、再由各自的負責人建子任務，Story 的負責人不是自己時才不會整張消失。「未指派」只看單本身。 */
export function matchesAssigneeDeep(i: WithChildren, selected: AssigneeFilter, me: number | null): boolean {
  if (matchesAssignee(i.assignee_id, selected, me)) return true;
  const named = selected.filter((v) => v !== 'none');
  return named.length > 0 && !!i.child_assignee_ids?.some((id) => matchesAssignee(id, named, me));
}

/** 單本身的負責人不符合、是靠子任務才符合的：列上要標「含我的子任務」。 */
export const matchedByChildren = (i: WithChildren, selected: AssigneeFilter, me: number | null): boolean =>
  selected.length > 0 && !matchesAssignee(i.assignee_id, selected, me) && matchesAssigneeDeep(i, selected, me);

/** 標記的文字：只選「我的」是「含我的子任務」，其他（指定某人）是「含符合的子任務」。 */
export const childMatchLabel = (selected: AssigneeFilter): string =>
  selected.includes('me') && selected.every((v) => v === 'me' || v === 'none') ? '含我的子任務' : '含符合的子任務';

export interface BacklogFilter {
  q: string;
  // 專案（大型工作）：單號或「none」（未分類），多選是其中任一，空陣列＝不限（S76）
  epics: string[];
  types: IssueType[];
  statuses: IssueStatus[];
  assignee: AssigneeFilter;
  labels: string[];
}

/** 單符不符合篩選；me 是登入者的 id。 */
export function matchesFilter(
  i: { key?: string; summary?: string; epic_key?: string | null; child_assignee_ids?: readonly number[]; type: IssueType; status: IssueStatus; assignee_id: number | null; labels: readonly string[] },
  f: BacklogFilter,
  me: number | null
): boolean {
  const q = f.q.trim().toLowerCase();
  if (q && !`${i.key ?? ''} ${i.summary ?? ''}`.toLowerCase().includes(q)) return false;
  if (!matchesEpic({ key: i.key ?? '', type: i.type, epic_key: i.epic_key }, f.epics)) return false;
  if (f.types.length && !f.types.includes(i.type)) return false;
  if (f.statuses.length && !f.statuses.includes(i.status)) return false;
  if (f.labels.length && !f.labels.some((l) => i.labels.includes(l))) return false;
  return matchesAssigneeDeep(i, f.assignee, me);
}

/** 還原篩選後的負責人要再過濾一次：沒有編輯權限的人不能選「我的」（按鈕被藏起來，會卡在空畫面），
 * 成員清單裡已經沒有的帳號也丟掉。 */
export function pruneAssignee(selected: AssigneeFilter, canEdit: boolean, validIds: ReadonlySet<number>): AssigneeFilter {
  return selected.filter((v) => (v === 'me' ? canEdit : typeof v !== 'number' || validIds.has(v)));
}

export const emptyBacklogFilter = (): BacklogFilter => ({ q: '', epics: [], types: [], statuses: [], assignee: [], labels: [] });

/** 還原存在 localStorage 的篩選：欄位型別不對、選項已不存在的就丟掉，壞掉的資料不能讓頁面出錯。 */
export function parseBacklogFilter(raw: unknown): BacklogFilter {
  const out = emptyBacklogFilter();
  if (!raw || typeof raw !== 'object') return out;
  const s = raw as Record<string, unknown>;
  const list = (v: unknown) => (Array.isArray(v) ? v : []);
  if (typeof s.q === 'string') out.q = s.q.slice(0, 100);
  out.epics = parseEpicList(s.epics);
  out.types = list(s.types).filter((v): v is IssueType => (SPRINT_TYPES as readonly unknown[]).includes(v));
  out.statuses = list(s.statuses).filter((v): v is IssueStatus => typeof v === 'string' && Object.prototype.hasOwnProperty.call(STATUS_LABELS, v));
  out.assignee = list(s.assignee).filter((v): v is number | 'me' | 'none' => v === 'me' || v === 'none' || (typeof v === 'number' && Number.isSafeInteger(v) && v > 0));
  out.labels = list(s.labels).filter((v): v is string => typeof v === 'string' && v.length > 0 && [...v].length <= MAX_LABEL_LEN);
  return out;
}


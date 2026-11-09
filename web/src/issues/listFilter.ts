import { STATUS_LABELS, TYPE_LABELS, type IssueStatus, type IssueType } from '@/api/issues';
import { parseEpicList } from './epicFilter';

// 單清單的篩選條件（S70 從 IssueListView 抽出來，才測得到還原邏輯）。
export interface ListFilters {
  q: string;
  // 專案（大型工作）：單號或「none」（未分類），多選是其中任一，空陣列＝不限（S76）
  epics: string[];
  status: IssueStatus[];
  type: IssueType[];
  assignee: (number | 'me' | 'none')[];
  // 標籤多選，其中任一（舊版存的是單一字串 `label`，還原時轉成一個元素的陣列）
  labels: string[];
  // 包含已完成的工單；預設不含，條件之一，跟其他篩選一起生效（S68）
  includeDone: boolean;
  // 只看已刪除（admin）：模式切換，收在「⋯」選單裡
  deleted: boolean;
}

export const emptyListFilters = (): ListFilters => ({ q: '', epics: [], status: [], type: [], assignee: [], labels: [], includeDone: false, deleted: false });

const has = (obj: object, k: string) => Object.prototype.hasOwnProperty.call(obj, k);

/** 還原存起來的篩選：型別不對、選項已不存在的丟掉；「只看已刪除」只有 admin 還原。 */
export function parseListFilters(raw: unknown, opts: { isAdmin: boolean }): ListFilters {
  const out = emptyListFilters();
  if (!raw || typeof raw !== 'object') return out;
  const s = raw as Record<string, unknown>;
  const list = (v: unknown) => (Array.isArray(v) ? v : []);
  if (typeof s.q === 'string') out.q = s.q;
  out.epics = parseEpicList(s.epics);
  out.status = list(s.status).filter((v): v is IssueStatus => typeof v === 'string' && has(STATUS_LABELS, v));
  out.type = list(s.type).filter((v): v is IssueType => typeof v === 'string' && has(TYPE_LABELS, v));
  out.assignee = list(s.assignee).filter((v): v is number | 'me' | 'none' => v === 'none' || v === 'me' || (typeof v === 'number' && Number.isSafeInteger(v) && v > 0));
  out.labels = Array.isArray(s.labels) ? [...new Set(s.labels.filter((v): v is string => typeof v === 'string' && v !== ''))] : typeof s.label === 'string' && s.label ? [s.label] : [];
  out.includeDone = s.includeDone === true;
  out.deleted = opts.isAdmin && s.deleted === true;
  return out;
}

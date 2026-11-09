import { PRIORITY_LABELS, type IssuePriority, type IssueSummary } from '@/api/issues';

// Backlog 區塊內的排序：優先度高到低（PRIORITY_LABELS 的 key 順序）、同優先度依單號舊到新（2026-10-30 使用者決定）；
// 進行中、未開始的 Sprint 區塊裡，已完成的工單沉到最下面（2026-11-04 試做：未完成的連在一起，已完成的還在、退到後面）。
const PRIORITY_ORDER = Object.keys(PRIORITY_LABELS) as IssuePriority[];
type Row = Pick<IssueSummary, 'key' | 'priority' | 'status'>;

export const byPriority = (a: Row, b: Row) =>
  PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority) || Number(a.key.slice(5)) - Number(b.key.slice(5));

export const byDoneLast = (a: Row, b: Row) => Number(a.status === 'done') - Number(b.status === 'done') || byPriority(a, b);

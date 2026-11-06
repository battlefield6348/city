import type { IssueSummary } from '@/api/issues';
import { byDoneLast } from '@/sprints/order';

// 單清單的列（S101，使用者要跟 Backlog 一樣）：子任務縮排掛在父單底下，`children` 給 IssueListRows 共用子任務列使用。
// 上層照 Backlog 的排序（未完成在前、優先度高到低、單號舊到新，`byDoneLast`），子任務依單號舊到新（跟詳情、Backlog 展開一致）。
// 父單被篩掉（或被「包含已完成」藏起來）的子任務不縮排，排在父單原本該在的位置（照父單號比），同一父層的依單號。
// 傳進來的第一列若是大型工作本身（分區塊時 groupByEpic 放在第一列）仍留在最前面。
export type IssueRow = IssueSummary & { children?: IssueRow[] };

const numberOf = (key: string) => Number(key.slice(key.indexOf('-') + 1));

export function nestSubtasks(items: IssueSummary[], pinnedKey: string | null = null): IssueRow[] {
  const shown = new Set(items.map((i) => i.key));
  const kids = new Map<string, IssueSummary[]>();
  const top: IssueSummary[] = [];
  for (const i of items) {
    if (i.type === 'subtask' && i.parent_key && shown.has(i.parent_key)) {
      if (!kids.has(i.parent_key)) kids.set(i.parent_key, []);
      kids.get(i.parent_key)!.push(i);
    } else top.push(i);
  }
  const parentOf = new Map(items.map((i) => [i.key, i]));
  // 孤兒子任務照父單排；父單不在清單裡時沒有優先度可比，就用自己的優先度、狀態，單號換成父單號
  const sortKey = (i: IssueSummary) =>
    i.type === 'subtask' && i.parent_key && !parentOf.has(i.parent_key) ? { ...i, key: i.parent_key } : i;
  const rows = [...top].sort((a, b) => {
    if (a.key === b.key) return 0;
    if (a.key === pinnedKey) return -1;
    if (b.key === pinnedKey) return 1;
    return byDoneLast(sortKey(a), sortKey(b)) || numberOf(a.key) - numberOf(b.key);
  });
  return rows.map((i) => {
    const list = kids.get(i.key);
    if (!list) return i;
    return { ...i, children: [...list].sort((a, b) => numberOf(a.key) - numberOf(b.key)) };
  });
}

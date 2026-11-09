import { matchesAssignee, type AssigneeFilter } from './filter';

// Backlog 與看板的「展開子任務」（S79）的規則，純函式，兩個頁面共用（狀態與資料載入在 issues/useSubtasks.ts）。
//   closed  收起
//   matches 負責人篩選是「靠子任務才命中」的工單，自動展開，只列符合的子任務
//   all     列出全部子任務（使用者按了展開、或打開「展開子任務」）
export type ExpandMode = 'closed' | 'matches' | 'all';
/** 使用者手動點的結果；沒有就照自動規則。手動收起要贏過自動展開。 */
export type ExpandOverride = 'closed' | 'all';

export function expansionMode(
  i: { children_total?: number },
  o: { override?: ExpandOverride; expandAll: boolean; autoMatch: boolean }
): ExpandMode {
  if (!i.children_total) return 'closed';
  if (o.override) return o.override;
  if (o.expandAll) return 'all';
  return o.autoMatch ? 'matches' : 'closed';
}

/** 要顯示的子任務：`matches` 只留負責人符合篩選的（「未指派」不算，跟負責人篩選含子任務的規則一致），其他列全部。 */
export function visibleChildren<T extends { assignee_id: number | null }>(
  all: readonly T[],
  mode: ExpandMode,
  selected: AssigneeFilter,
  me: number | null
): T[] {
  if (mode !== 'matches') return [...all];
  const named = selected.filter((v) => v !== 'none');
  // 只剩「未指派」時 named 是空陣列，而 matchesAssignee 把空陣列當成「全部」，所以要先擋掉
  if (!named.length) return [];
  return all.filter((c) => matchesAssignee(c.assignee_id, named, me));
}

// 單號的數字部分（IINI-12 → 12），子任務依單號舊到新排序用；assigneeWork 也用
export const numberOf = (key: string) => Number(key.slice(key.lastIndexOf('-') + 1));

/** 一次取回多張 Story 的子任務後，依 `parent_key` 分回各張：要求的每個單號都有一筆（沒有子任務就是空陣列），子任務依單號舊到新。 */
export function groupByParent<T extends { key: string; parent_key: string | null }>(list: readonly T[], parents: readonly string[]): Map<string, T[]> {
  const out = new Map<string, T[]>(parents.map((p) => [p, []]));
  for (const c of list) {
    const bucket = c.parent_key ? out.get(c.parent_key.toUpperCase()) : undefined;
    if (bucket) bucket.push(c);
  }
  for (const bucket of out.values()) bucket.sort((a, b) => numberOf(a.key) - numberOf(b.key));
  return out;
}


import type { IssueSummary } from '@/api/issues';

// 關聯搜尋（S82）：詳情的「新增關聯」用搜尋選單挑對象，不用自己打單號。純函式放這裡才測得到。

/** 一次最多列這麼多筆：清單 API 沒有分頁，搜尋條件寬鬆時（例如留空）可能回幾百筆，選單只需要前面的 */
export const LINK_SEARCH_LIMIT = 20;

export interface LinkCandidate {
  issue: IssueSummary;
  /** 已經用同一種關聯連著，不能再選（選了後端也會擋） */
  disabled: boolean;
}

/**
 * 搜尋結果轉成選項：排除這張工單自己（不能關聯自己）；已經用同一種關聯連著的留在清單但停用，使用者才知道「找到了、只是已經連了」，
 * 而不是以為搜不到；依單號新到舊（清單 API 本來的順序）取前 `limit` 筆。
 */
export function linkCandidates(
  list: readonly IssueSummary[],
  o: { selfKey: string; linkedKeys: ReadonlySet<string>; limit?: number }
): LinkCandidate[] {
  const self = o.selfKey.toUpperCase();
  return list
    .filter((i) => i.key.toUpperCase() !== self)
    .slice(0, o.limit ?? LINK_SEARCH_LIMIT)
    .map((issue) => ({ issue, disabled: o.linkedKeys.has(issue.key) }));
}

/** 超過 `limit` 筆沒列出來的有幾筆（自己不算）；選單用它提示「還有更多，請輸入更精確的關鍵字」，不然使用者不知道自己漏看了結果 */
export function hiddenCandidates(list: readonly IssueSummary[], o: { selfKey: string; limit?: number }): number {
  const self = o.selfKey.toUpperCase();
  const total = list.filter((i) => i.key.toUpperCase() !== self).length;
  return Math.max(0, total - (o.limit ?? LINK_SEARCH_LIMIT));
}

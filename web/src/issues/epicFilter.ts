import type { IssueType } from '@/api/issues';

// 「專案」篩選（S76）：這個系統沒有獨立的專案欄位，團隊說的專案就是大型工作（例如「會員中心改版」）。
// 每張工單所屬的大型工作：大型工作本身是自己；Story 層級是父層；子任務是祖父層（清單回應的 `epic_key`）；都沒有的是「未分類」。
export const NO_EPIC = 'none';

export interface EpicRef {
  key: string;
  summary: string;
}

/** 這張工單所屬的大型工作單號，沒有就是 NO_EPIC。 */
export const epicOf = (i: { key: string; type: IssueType; epic_key?: string | null }): string => (i.type === 'epic' ? i.key : i.epic_key ?? NO_EPIC);

/** 篩選：空陣列＝不限；多選是「其中任一」。 */
export const matchesEpic = (i: { key: string; type: IssueType; epic_key?: string | null }, selected: readonly string[]): boolean =>
  !selected.length || selected.includes(epicOf(i));

/** 下拉選項：未分類排最前面，其餘依名稱排，標籤是「單號 名稱」（跟 Backlog 列上的父層一致）。 */
export const epicOptions = (epics: readonly EpicRef[]) => [
  { label: '未分類', value: NO_EPIC },
  ...[...epics].sort((a, b) => a.summary.localeCompare(b.summary)).map((e) => ({ label: `${e.key} ${e.summary}`, value: e.key }))
];

/** 還原存起來的篩選：只留單號格式或「未分類」；選項是否還存在由 `pruneEpics` 處理。 */
export const parseEpicList = (raw: unknown): string[] =>
  (Array.isArray(raw) ? raw : []).filter((v): v is string => typeof v === 'string' && (v === NO_EPIC || /^[A-Za-z][A-Za-z0-9]*-\d+$/.test(v)));

/** 載入大型工作清單後，把已經不存在的（被刪除、被改成別的類型）從選取裡丟掉，不然下拉會顯示成原始單號、清單莫名全空。 */
export const pruneEpics = (selected: readonly string[], epics: readonly EpicRef[]): string[] => {
  const keys = new Set(epics.map((e) => e.key));
  return selected.filter((v) => v === NO_EPIC || keys.has(v));
};


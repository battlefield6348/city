import type { IssueStatus, IssueSummary } from '@/api/issues';

// 看板泳道與單清單分區塊共用：依所屬大型工作（清單 API 的 epic_key）分組。
// 順序跟城市街區一樣是單數多的在前、一樣多依單號；「未分類」（沒有大型工作）永遠最後（使用者決定）。
// 區塊裡大型工作本身排第一列。

export interface EpicGroup<T> {
  // 大型工作的單號；null 是未分類
  key: string | null;
  name: string;
  status: IssueStatus | null;
  items: T[];
}

const keyNumber = (key: string) => Number(key.slice(key.indexOf('-') + 1));

export function groupByEpic<T extends Pick<IssueSummary, 'key' | 'type' | 'epic_key'>>(
  items: T[],
  epics: Pick<IssueSummary, 'key' | 'summary' | 'status'>[]
): EpicGroup<T>[] {
  const info = new Map(epics.map((e) => [e.key, e]));
  const groups = new Map<string | null, T[]>();
  for (const i of items) {
    // 大型工作本身歸在自己的區塊
    const k = i.type === 'epic' ? i.key : (i.epic_key ?? null);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(i);
  }
  return [...groups.entries()]
    .map(([key, list]) => {
      const epic = key === null ? undefined : info.get(key);
      return {
        key,
        name: key === null ? '未分類' : (epic?.summary ?? key),
        status: epic?.status ?? null,
        // 大型工作本身排第一，其他維持傳進來的順序（使用者決定）
        items: [...list.filter((i) => i.key === key), ...list.filter((i) => i.key !== key)]
      };
    })
    .sort((a, b) => {
      if (a.key === null) return 1;
      if (b.key === null) return -1;
      if (a.items.length !== b.items.length) return b.items.length - a.items.length;
      return keyNumber(a.key) - keyNumber(b.key);
    });
}

import { reactive, watch } from 'vue';

// 篩選條件依帳號記在 localStorage（單清單、Backlog 共用，S70）：key 是 `iini.<scope>.filters.<帳號 id>`，沒登入用 anonymous，
// 重新整理後恢復。`parse` 負責把存的值消毒成合法的篩選——壞掉的資料、選項已經不存在的都要丟掉，不能讓頁面出錯。
// localStorage 讀寫失敗（無痕視窗、被封鎖）只是重新整理後回到預設。回傳的是響應式物件，改它就會自動存。
export function useFilterPrefs<T extends object>(scope: string, userId: () => number | undefined, parse: (raw: unknown) => T): T {
  const key = () => `iini.${scope}.filters.${userId() ?? 'anonymous'}`;
  let saved: unknown = null;
  try {
    saved = JSON.parse(localStorage.getItem(key()) ?? 'null');
  } catch {
    // 讀不到或舊資料毀損：用預設
  }
  const filters = reactive(parse(saved)) as T;
  watch(
    filters,
    () => {
      try {
        localStorage.setItem(key(), JSON.stringify(filters));
      } catch {
        // 存不了不影響篩選
      }
    },
    { deep: true }
  );
  return filters;
}

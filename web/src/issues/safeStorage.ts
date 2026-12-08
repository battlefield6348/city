// localStorage 的安全讀寫：失敗（無痕視窗、被封鎖）只是讀不到、存不了，不能讓頁面掛掉。
// useGroupPrefs（分區塊與收合）與 useFilterPrefs（篩選條件）共用。
export const readStore = (k: string): string | null => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};

export const writeStore = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    // 存不了只是重新整理後回到預設
  }
};

export const removeStore = (k: string) => {
  try {
    localStorage.removeItem(k);
  } catch {
    // 刪不掉只是下次還讀得到
  }
};

import { ref, watch } from 'vue';

// 看板與單清單共用的「依大型工作分區塊」偏好：開關與收合記在這個瀏覽器的 localStorage
// （`<prefix>.groupByEpic`、`<prefix>.collapsed`）。存的值壞了就當沒存，不能讓頁面掛掉。

const readStore = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const writeStore = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    // 存不了只是重新整理後回到預設
  }
};

function readCollapsed(k: string): string[] {
  try {
    const v: unknown = JSON.parse(readStore(k) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

// 未分類的區塊 key 是 null，存成這個字串
export const groupId = (key: string | null) => key ?? '__none';

export function useGroupPrefs(prefix: string) {
  const groupKey = `${prefix}.groupByEpic`;
  const collapsedKey = `${prefix}.collapsed`;
  const grouped = ref(readStore(groupKey) !== '0');
  watch(grouped, (v) => writeStore(groupKey, v ? '1' : '0'));
  const collapsed = ref(new Set(readCollapsed(collapsedKey)));
  function toggle(id: string) {
    const next = new Set(collapsed.value);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    collapsed.value = next;
    writeStore(collapsedKey, JSON.stringify([...next]));
  }
  return { grouped, collapsed, toggle };
}

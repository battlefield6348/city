import { ref } from 'vue';
import { defineStore } from 'pinia';

import { api } from '@/api/client';
import type { Sprint } from '@/api/sprints';
import { onDataChange } from '@/realtime';

// Sprint 清單（/api/sprints，S77）：給詳情的 Sprint 欄位與新增單的下拉用；同一個頁面生命週期只載一次，
// 別人改了（realtime 的 sprints）或自己建立、開始、結束、改名（呼叫 `notifyLocalChange('sprints')`）就重抓。
// 後端回傳順序是進行中 → 未開始（舊到新）→ 已結束。Backlog、看板、城市頁各自跟著單一起載入 Sprint，沒有用這個 store。
export const useSprintsStore = defineStore('sprints', () => {
  const list = ref<Sprint[]>([]);
  let loading: Promise<void> | null = null;

  function ensure() {
    loading ??= api<Sprint[]>('GET', '/sprints').then(
      (l) => {
        list.value = l;
      },
      (e) => {
        loading = null;
        throw e;
      }
    );
    return loading;
  }
  function refresh() {
    loading = null;
    return ensure().catch(() => {});
  }
  onDataChange(refresh, ['sprints']);

  return { list, ensure, refresh };
});

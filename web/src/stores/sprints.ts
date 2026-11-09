import { ref } from 'vue';
import { defineStore } from 'pinia';

import { api } from '@/api/client';
import type { Sprint } from '@/api/sprints';
import { onDataChange } from '@/realtime';

// Sprint 清單（/api/sprints，S77）：給詳情的 Sprint 欄位與新增單的下拉用；同一個頁面生命週期只載一次，
// 別人改了（realtime 的 sprints）或自己建立、開始、結束、改名（呼叫 `refresh()`）就重抓。
// 後端回傳順序是進行中 → 未開始（舊到新）→ 已結束。Backlog、看板、城市頁各自跟著單一起載入 Sprint，沒有用這個 store。
export const useSprintsStore = defineStore('sprints', () => {
  const list = ref<Sprint[]>([]);
  // 成功載入過才是 true：沒載入成功時 list 是空的，詳情的 Sprint 欄位會把所有工單誤顯示成 Backlog，所以要等它
  const loaded = ref(false);
  let loading: Promise<void> | null = null;
  // 只採用最後一次請求的結果（重抓時舊的回應晚到不能蓋掉新的）
  let seq = 0;

  function ensure() {
    if (!loading) {
      const mine = ++seq;
      loading = api<Sprint[]>('GET', '/sprints').then(
        (l) => {
          if (mine !== seq) return;
          list.value = l;
          loaded.value = true;
        },
        (e) => {
          if (mine === seq) loading = null;
          throw e;
        }
      );
    }
    return loading;
  }
  function refresh() {
    loading = null;
    return ensure().catch(() => {});
  }
  onDataChange(refresh, ['sprints']);

  return { list, loaded, ensure, refresh };
});

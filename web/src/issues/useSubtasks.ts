import { reactive, ref, watch, watchEffect } from 'vue';

import { api } from '@/api/client';
import type { IssueSummary } from '@/api/issues';
import { type AssigneeFilter } from '@/sprints/filter';
import { expansionMode, groupByParent, visibleChildren, type ExpandMode, type ExpandOverride } from '@/sprints/subtaskExpand';

// Backlog 與看板的「展開子任務」（S79）：這兩頁只載入 Story 層級的工單，子任務等到展開才用 `GET /issues?parent=<單號,單號…>` 向後端取
// （同一輪要展開的全部放在一個請求，打開「展開子任務」不會變成幾十個請求），並暫存；頁面重新載入資料時要 `clear()`，展開中的會自動重新載入。展開規則在 sprints/subtaskExpand.ts。
//   autoMatch：這張工單是不是「靠子任務才命中」負責人篩選（命中的自動展開，只列符合的子任務）
//   selected／me：目前的負責人篩選與登入者，`matches` 模式用來挑出符合的子任務
//   includeSubtasks：「子任務負責人也算」開關；它與負責人篩選一變，手動展開／收起的結果就作廢（不然舊的手動結果會一直贏過新篩選的自動展開）
export function useSubtasks(opts: { autoMatch: (i: IssueSummary) => boolean; selected: () => AssigneeFilter; me: () => number | null; includeSubtasks: () => boolean }) {
  const cache = reactive(new Map<string, IssueSummary[]>());
  const loading = reactive(new Set<string>());
  const failed = reactive(new Set<string>());
  // 頁面重新載入資料後，暫存裡的內容先留著（畫面不閃回「載入中」），標成過期，等新資料回來再換掉
  const stale = reactive(new Set<string>());
  // 每次 clear() 加一：clear() 之前送出的請求，回應回來時不採用（那是重新載入前的舊資料）
  let generation = 0;
  const overrides = reactive(new Map<string, ExpandOverride>());
  const expandAll = ref(false);
  // 打開或關掉「展開子任務」就是整頁重來：先前一張一張手動點的結果不留
  watch(expandAll, () => overrides.clear());
  watch(() => [opts.selected().join(','), opts.me(), opts.includeSubtasks()], () => overrides.clear());

  const modeOf = (i: IssueSummary): ExpandMode => expansionMode(i, { override: overrides.get(i.key), expandAll: expandAll.value, autoMatch: opts.autoMatch(i) });
  // 點展開鈕一路輪下去，不會卡在某一格：只列符合的 → 全部 → 收起 → 回到只列符合（沒有自動展開的工單：收起 ⇄ 全部）
  const toggle = (i: IssueSummary) => {
    const mode = modeOf(i);
    if (mode === 'all') overrides.set(i.key, 'closed');
    else if (mode === 'closed' && overrides.has(i.key) && opts.autoMatch(i) && !expandAll.value) overrides.delete(i.key);
    else overrides.set(i.key, 'all');
  };
  const visible = (i: IssueSummary) => visibleChildren(cache.get(i.key) ?? [], modeOf(i), opts.selected(), opts.me());

  // 一次要求最多這麼多張（後端上限 300）
  const BATCH = 200;
  async function ensureMany(keys: readonly string[]) {
    const need = [...new Set(keys)].filter((k) => (!cache.has(k) || stale.has(k)) && !loading.has(k) && !failed.has(k));
    for (let n = 0; n < need.length; n += BATCH) {
      const chunk = need.slice(n, n + BATCH);
      const gen = generation;
      chunk.forEach((k) => loading.add(k));
      try {
        const list = await api<IssueSummary[]>('GET', `/issues?parent=${chunk.join(',')}`);
        if (gen === generation) {
          for (const [k, kids] of groupByParent(list, chunk)) {
            cache.set(k, kids);
            stale.delete(k);
          }
        }
      } catch {
        if (gen === generation) chunk.forEach((k) => failed.add(k));
      } finally {
        // 舊的請求被丟掉時，loading 一清，`track` 會重新要一次新的
        chunk.forEach((k) => loading.delete(k));
      }
    }
  }
  const ensure = (key: string) => ensureMany([key]);
  const retry = (key: string) => {
    failed.delete(key);
  };
  /** 頁面重新載入資料後呼叫：暫存標成過期（畫面先沿用舊的、不閃），展開中的工單由 `track` 自動重新載入；清空前送出的請求回來不採用。 */
  const clear = () => {
    generation++;
    failed.clear();
    for (const k of cache.keys()) stale.add(k);
  };
  /** 追蹤目前畫面上的工單：展開（或自動展開）的就把它們的子任務一次載入。 */
  function track(rows: () => readonly IssueSummary[]) {
    watchEffect(() => {
      const keys = rows().filter((i) => modeOf(i) !== 'closed').map((i) => i.key);
      if (keys.length) void ensureMany(keys);
    });
  }

  return { cache, loading, failed, expandAll, modeOf, toggle, visible, ensure, ensureMany, retry, clear, track };
}

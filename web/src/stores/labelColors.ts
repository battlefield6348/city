import { ref } from 'vue';
import { defineStore } from 'pinia';

import { api } from '@/api/client';
import { onDataChange } from '@/realtime';
import { resolveLabelColor } from '@/issues/issueLabelColors';

// 標籤顏色（S59，/api/labels/colors）：同名標籤全站同色；沒設過的由 `resolveLabelColor` 預設灰色。
// 同一個頁面生命週期只載一次，別人改了（realtime 的 labels）再重抓。
export const useLabelColorsStore = defineStore('labelColors', () => {
  const colors = ref<Record<string, string>>({});
  let loading: Promise<void> | null = null;

  function ensure() {
    loading ??= api<Record<string, string>>('GET', '/labels/colors').then(
      (m) => {
        colors.value = m ?? {};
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
  onDataChange(refresh, ['labels']);

  // color 為 null＝清掉、回到預設灰色；伺服器回成功才更新畫面
  async function set(name: string, color: string | null) {
    await api('PUT', '/labels/colors', { name, color });
    const next = { ...colors.value };
    if (color === null) delete next[name];
    else next[name] = color;
    colors.value = next;
  }

  // 標籤改名（S60）：後端一次改掉所有工單上的標籤，顏色那列跟著走；失敗（409 同名、404…）丟出後端訊息
  async function rename(from: string, to: string) {
    const res = await api<{ updated: number }>('POST', '/labels/rename', { from, to });
    // 後端的做法：新名稱殘留的顏色清掉，舊名稱的顏色（有設才有）搬給新名稱；本地照做，不用再打一次 GET
    const next = { ...colors.value };
    const moved = next[from];
    delete next[from];
    delete next[to];
    if (moved) next[to] = moved;
    colors.value = next;
    return res.updated;
  }

  const colorOf = (label: string) => resolveLabelColor(label, colors.value);
  return { colors, ensure, refresh, set, rename, colorOf };
});

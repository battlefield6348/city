import { onScopeDispose, reactive, ref } from 'vue';
import { fetchBacklog } from './backlogApi';

interface BacklogReloadOptions {
  ensurePeople(): Promise<void>;
  prunePeopleFilter(): void;
  apply(data: Awaited<ReturnType<typeof fetchBacklog>>): void;
  onError(message: string): void;
}

export function useBacklogReload(options: BacklogReloadOptions) {
  const loading = ref(false);
  const renderSeq = ref(0);
  const editingRow = ref<string | null>(null);
  const savingRows = reactive(new Set<string>());
  let revision = 0;
  let disposed = false;
  let pending = false;
  const busy = () => editingRow.value !== null || savingRows.size > 0;
  const isDisposed = () => disposed;

  async function load(quiet = false) {
    if (disposed) return;
    if (busy()) { pending = true; return; }
    const id = ++revision;
    if (!quiet) loading.value = true;
    try {
      await options.ensurePeople();
      if (id !== revision) return;
      options.prunePeopleFilter();
      const data = await fetchBacklog();
      if (id !== revision) return;
      if (busy()) { pending = true; return; }
      options.apply(data);
      // 背景重抓保留正在輸入的 Sprint 名稱與目標。
      if (!quiet) renderSeq.value++;
    } catch (error) {
      if (id === revision) options.onError((error as Error).message);
    } finally {
      if (id === revision) loading.value = false;
    }
  }

  function flush() {
    if (disposed || !pending || busy()) return;
    pending = false;
    void load(true);
  }

  function rowEditing(key: string, open: boolean) {
    editingRow.value = open ? key : editingRow.value === key ? null : editingRow.value;
    queueMicrotask(flush);
  }

  function beginSave(keys: Iterable<string>) {
    for (const key of keys) savingRows.add(key);
    editingRow.value = null;
    revision++;
    loading.value = false;
  }

  function endSave(keys: Iterable<string>) {
    for (const key of keys) savingRows.delete(key);
    pending = true;
    flush();
  }

  onScopeDispose(() => { disposed = true; revision++; });
  return { loading, renderSeq, savingRows, rowEditing, beginSave, endSave, isDisposed, load };
}

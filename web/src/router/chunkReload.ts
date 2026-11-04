// 頁面開很久、期間重新部署過：舊版頁面要的程式檔（檔名帶 hash）已經不在伺服器上，動態載入失敗，
// vue-router 把這次導覽整個取消，使用者看到的就是「點了導覽沒反應」。
// 這種錯誤直接整頁重新載入到使用者要去的網址，就拿到新版。

// Chrome／Edge、Firefox、Safari 各自的訊息；CSS 預載失敗是 Vite 自己丟的
const CHUNK_ERROR = /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS/i;

export function isChunkLoadError(error: unknown): boolean {
  const text = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  return CHUNK_ERROR.test(text);
}

/** 兩次自動重新載入至少隔這麼久（毫秒）：伺服器真的壞了（不是新版造成）時才不會無限重新載入。 */
export const RELOAD_GAP_MS = 10_000;

/** 上一次自動重新載入是什麼時候（沒有或壞掉的值是 null）。 */
export function shouldReload(now: number, last: number | null): boolean {
  return last === null || !Number.isFinite(last) || now - last >= RELOAD_GAP_MS || now < last;
}

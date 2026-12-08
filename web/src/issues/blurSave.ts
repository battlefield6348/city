// 編輯區失去焦點就存（S241）：焦點移到同一個編輯區裡（儲存、取消按鈕、說明）不算；
// 整個視窗失焦（切到別的程式、分頁）也不算，回來還在編輯。
export function leftEditor(e: FocusEvent, windowFocused = document.hasFocus()): boolean {
  const box = e.currentTarget as HTMLElement | null;
  const next = e.relatedTarget as Node | null;
  return windowFocused && !(box && next && box.contains(next));
}

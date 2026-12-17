import { nextTick } from 'vue';

// 編輯區失去焦點就存（S241）：焦點移到同一個編輯區裡（儲存、取消按鈕、說明）不算；
// 整個視窗失焦（切到別的程式、分頁）也不算，回來還在編輯。
// 編輯區裡點文字框以外的地方（儲存、取消、提示收合、說明文字）不讓文字框失焦：
// 不然點不能聚焦的元素時 relatedTarget 是 null、會被當成離開；Safari 點按鈕也不會把焦點給按鈕。click 照常觸發。
export function keepFocus(e: MouseEvent) {
  if (!(e.target as Element | null)?.closest('textarea')) e.preventDefault();
}

export function leftEditor(e: FocusEvent, windowFocused = document.hasFocus()): boolean {
  const box = e.currentTarget as HTMLElement | null;
  const next = e.relatedTarget as Node | null;
  return windowFocused && !(box && next && box.contains(next));
}

// 「預覽」切換（像 Jira 的寫／預覽）：進預覽前焦點先移到這顆按鈕（在編輯區裡），藏起文字框才不會被當成離開而自動存；
// 預覽中點到別處，按鈕失焦照樣自動存。回到編輯時把焦點還給文字框。編輯區要有 data-editor
export async function togglePreview(e: MouseEvent, previewing: boolean, set: (v: boolean) => void) {
  const btn = e.currentTarget as HTMLElement;
  if (!previewing) {
    btn.focus();
    set(true);
    return;
  }
  set(false);
  await nextTick();
  btn.closest('[data-editor]')?.querySelector('textarea')?.focus();
}

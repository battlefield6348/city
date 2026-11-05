// 從電腦拖檔案進網頁、放在不收檔案的地方時，瀏覽器預設會在目前分頁打開那個檔案——整個網站被換掉，
// 還沒存的描述、留言都會不見（S87 加了拖曳上傳後誤拖變多，2026-11-05 使用者同意全站擋掉）。
//
// 收檔案的地方（描述、留言輸入框、附件區）自己在 dragover／drop 呼叫 preventDefault；這裡掛在 window 的冒泡階段，
// 排在它們後面：事件已經被處理過（defaultPrevented）就不管，沒人收的才擋下，並把 dropEffect 設成 none（游標顯示禁止）。
// 只認從電腦拖進來的檔案（dataTransfer 有 'Files'），看板拖卡片、Backlog 拖列不受影響。
const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');

function guard(e: DragEvent) {
  if (e.defaultPrevented || !hasFiles(e)) return;
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'none';
}

export function installFileDropGuard() {
  window.addEventListener('dragover', guard);
  window.addEventListener('drop', guard);
}

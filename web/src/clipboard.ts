// 複製文字到剪貼簿，回傳有沒有真的複製到。
// 優先用 Clipboard API；內網 HTTP（非 localhost、非 https）沒有它，瀏覽器也可能拒絕寫入，所以退回舊式複製。
// 舊式複製要注意兩件事（實測踩過，toast 說成功但貼上是空的）：暫存文字框要先 focus 才選得到文字；
// 而且不能只信 `execCommand` 的回傳值，所以另外聽 copy 事件、直接把文字塞給事件，確認事件真的發生才算成功。
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* 瀏覽器拒絕寫入，改用舊式複製 */
  }
  return legacyCopy(text);
}

function legacyCopy(text: string): boolean {
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const input = document.createElement('textarea');
  input.value = text;
  input.setAttribute('readonly', '');
  input.style.position = 'fixed';
  input.style.opacity = '0';
  // 放在原本焦點元素的旁邊、不放 body：在 naive-ui 的彈窗或抽屜裡，焦點被限制在彈窗內，放到外面的文字框 focus 不到、選不到文字
  (previous?.parentElement ?? document.body).appendChild(input);
  let handled = false;
  const onCopy = (e: ClipboardEvent) => {
    e.clipboardData?.setData('text/plain', text);
    e.preventDefault();
    handled = true;
  };
  document.addEventListener('copy', onCopy);
  try {
    input.focus();
    input.select();
    input.setSelectionRange(0, text.length);
    return document.execCommand('copy') && handled;
  } catch {
    return false;
  } finally {
    document.removeEventListener('copy', onCopy);
    input.remove();
    previous?.focus({ preventScroll: true }); // 焦點還給原本的按鈕，鍵盤使用者不會掉到頁面最上面；不捲動，免得長頁面（API 說明）跳走
  }
}

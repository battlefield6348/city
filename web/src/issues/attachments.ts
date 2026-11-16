import { apiBlob } from '@/api/client';

// 附件的共用小工具（S87）：附件區、描述、留言都用。附件要帶 token 才下載得到，所以一律走 apiBlob，不能直接 <a href>／<img src>。

export interface Attachment {
  id: number;
  uploader_id: number | null;
  filename: string;
  content_type: string;
  size: number;
  created_at: string;
  url: string;
  /** 可以在頁面上顯示的圖片（png、jpeg、gif、webp，後端判斷） */
  previewable: boolean;
}

/** 跟後端 attachment.MaxSize 一致；先在前端擋，省得傳完 20MB 才被拒 */
export const MAX_SIZE = 20 << 20;

/** 後端回的 url 帶 /api 前綴（`/api/attachments/12`），api 函式會自己補上 */
export const attachmentPath = (id: number | string) => `/attachments/${id}`;

/** 檔名放進 Markdown 的 [] 裡：拿掉中括號，不然語法會斷掉 */
const cleanName = (name: string) => name.replace(/[[\]]/g, '');

/** PDF 用檔名判斷（Markdown 連結只有檔名；附件區有 content_type 時優先用它） */
export const isPdf = (name: string, contentType?: string) => contentType === 'application/pdf' || /\.pdf$/i.test(name);

/**
 * 插進描述、留言的 Markdown：圖片直接顯示（`![檔名](/api/attachments/1)`），其他檔案是連結（`[📎 檔名](…)`）。
 * 兩種網址都會被 markdown.ts 改成不帶 token 也不會 401 的寫法，點了由 `handleAttachmentClick` 處理。
 */
export function attachmentMarkdown(a: Pick<Attachment, 'filename' | 'url' | 'previewable'>): string {
  return a.previewable ? `![${cleanName(a.filename)}](${a.url})` : `[📎 ${cleanName(a.filename)}](${a.url})`;
}

/** 用 blob 下載，瀏覽器才不會因為沒帶 token 拿到 401 */
export function downloadAttachment(id: number | string, filename: string) {
  return downloadFrom(attachmentPath(id), filename);
}

/** 同 downloadAttachment，但吃下載路徑（不帶 /api）；績效附件（S151）的路徑不是 /attachments/:id */
export async function downloadFrom(path: string, filename: string) {
  const url = URL.createObjectURL(await apiBlob(path));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * PDF 在新分頁直接看（用瀏覽器內建的 PDF 檢視器）：先同步開空白分頁（等下載完才開會被擋彈出視窗），
 * 抓成 blob 後把分頁導到 blob 網址。blob 的類型強制成 application/pdf，就算檔案其實是 HTML 也只會被當 PDF 開、不會執行。
 * 分頁被擋（`window.open` 回 null）就退回下載。
 */
export function openPdf(id: number | string, filename: string) {
  return openPdfFrom(attachmentPath(id), filename);
}

/** 同 openPdf，但吃下載路徑（不帶 /api，S151 績效附件用） */
export async function openPdfFrom(path: string, filename: string) {
  const tab = window.open('', '_blank');
  if (!tab) return downloadFrom(path, filename);
  tab.opener = null;
  try {
    const blob = await apiBlob(path);
    // 只照連結文字判斷是不是 PDF（任何人都能手寫 [x.pdf](/api/attachments/7)）：實際不是 PDF 就關掉分頁改下載
    if (blob.type !== 'application/pdf') {
      tab.close();
      return downloadFrom(path, filename);
    }
    const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
    tab.location.href = url;
    // 分頁載入完才能釋放；PDF 檢視器讀完就不需要了，留一分鐘
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (e) {
    tab.close();
    throw e;
  }
}

/** 不能預覽的檔案就下載，PDF 開新分頁 */
export function openFile(id: number | string, filename: string, contentType?: string) {
  return isPdf(filename, contentType) ? openPdf(id, filename) : downloadAttachment(id, filename);
}

/**
 * 描述、留言（`renderMarkdown` 的結果）裡的點擊：附件圖片 → 放大檢視（`preview`），附件連結 → PDF 開分頁、其他下載。
 * 處理了回 true（呼叫端就不要再做別的事，例如描述的「點了進編輯」）。
 */
export function handleAttachmentClick(e: MouseEvent, preview: (id: number) => void, onError: (err: Error) => void): boolean {
  const target = e.target as HTMLElement;
  const img = target.closest<HTMLImageElement>('img[data-attachment]');
  if (img) {
    e.preventDefault();
    preview(Number(img.dataset.attachment));
    return true;
  }
  const link = target.closest<HTMLAnchorElement>('a[data-attachment-link]');
  if (link) {
    e.preventDefault();
    const name = (link.textContent ?? '').replace(/^📎\s*/, '').trim() || 'attachment';
    openFile(link.dataset.attachmentLink!, name).catch(onError);
    return true;
  }
  return false;
}

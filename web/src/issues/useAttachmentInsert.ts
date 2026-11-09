import { ref, type Ref } from 'vue';

import { apiUpload } from '@/api/client';
import { MAX_SIZE, attachmentMarkdown, type Attachment } from './attachments';

/**
 * 在描述、留言的輸入框貼上或拖進檔案（S87，像 Jira）：游標處先放「上傳中」佔位 → 上傳成這張工單的附件 →
 * 換成 Markdown（圖片直接顯示、其他檔案是 📎 連結），失敗就拿掉佔位並提示。`uploading` 大於 0 時呼叫端要停用儲存／送出，
 * 不然會把佔位文字存進去。取消編輯時已上傳的附件留著（在附件區刪）。
 *
 * 貼上：剪貼簿有純文字（text/plain）就照一般貼上——從 Excel、Word 複製的儲存格同時帶文字與一張圖片，
 * 使用者要的是文字；只有截圖、複製圖片、從檔案總管複製檔案（沒有純文字）才當成附件。
 */
/** 上傳中的佔位文字；工作指南的貼圖示範（guide/GuideOperationDemo.vue）也用它，格式改了示範跟著變 */
export function uploadingHolder(seq: number, filename: string) {
  return `[上傳中 ${seq}：${filename.replace(/[[\]]/g, '')}…]`;
}

export function useAttachmentInsert(opts: { issueKey: () => string; onUploaded: (a: Attachment) => void; onError: (msg: string) => void }) {
  const uploading = ref(0);
  let seq = 0;

  async function insert(draft: Ref<string>, ta: HTMLTextAreaElement | null, files: File[]) {
    const key = opts.issueKey();
    const holders = files.map((f) => uploadingHolder(++seq, f.name));
    const text = draft.value;
    const start = ta?.selectionStart ?? text.length;
    const end = ta?.selectionEnd ?? text.length;
    // 前面有字又不是換行就先換行（像 Jira，附件自己一行，不會黏在別的文字或附件後面）
    const before = text.slice(0, start);
    draft.value = before + (before && !before.endsWith('\n') ? '\n' : '') + holders.join('\n') + text.slice(end);
    uploading.value++;
    try {
      for (const [i, f] of files.entries()) {
        let md = '';
        if (f.size > MAX_SIZE) {
          opts.onError(`${f.name} 超過 20MB，無法上傳`);
        } else {
          try {
            const a = await apiUpload<Attachment>(`/issues/${key}/attachments`, f);
            md = attachmentMarkdown(a);
            opts.onUploaded(a);
          } catch (err) {
            opts.onError(`${f.name}：${(err as Error).message}`);
          }
        }
        // 用函式取代：字串的話檔名裡的 $' $& $$ 會被當成取代樣式，把草稿弄壞（審查抓到）
        draft.value = draft.value.replace(holders[i]!, () => md);
      }
    } finally {
      uploading.value--;
    }
  }

  const textareaOf = (e: Event) => (e.target as HTMLElement | null)?.closest('textarea') ?? null;

  /** 接到某個輸入框：script 裡 `const draftInput = attach.on(draft)`，模板 `<n-input v-model:value="draft" v-on="draftInput" />`（模板裡 ref 會被自動解開，所以要在 script 先綁好） */
  function on(draft: Ref<string>) {
    return {
      paste: (e: ClipboardEvent) => {
        const dt = e.clipboardData;
        const files = [...(dt?.files ?? [])];
        if (!files.length || dt?.types.includes('text/plain')) return;
        e.preventDefault();
        void insert(draft, textareaOf(e), files);
      },
      // 拖的是檔案才接（不然瀏覽器會直接打開檔案、離開網站）
      dragover: (e: DragEvent) => {
        if (!e.dataTransfer?.types.includes('Files')) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      },
      drop: (e: DragEvent) => {
        const files = [...(e.dataTransfer?.files ?? [])];
        if (!files.length) return;
        e.preventDefault();
        void insert(draft, textareaOf(e), files);
      }
    };
  }

  return { uploading, on };
}

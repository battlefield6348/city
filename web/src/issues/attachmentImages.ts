import { onBeforeUnmount, watch, type Ref } from 'vue';

import { apiBlob } from '@/api/client';

/**
 * 描述裡的附件圖片（`markdown.ts` 把 `/api/attachments/<id>` 的圖片改成沒有 src、只帶 `data-attachment`）：
 * 附件要帶 token 才下載得到，所以這裡 fetch 成 blob 再塞 object URL。同一張圖只抓一次，卸載時釋放。
 * `html` 變了（v-html 重畫、img 是新的）或 root 重新掛上（編輯完回到檢視）都要再補一次。
 */
export function useAttachmentImages(root: Ref<HTMLElement | null>, html: () => string) {
  const urls = new Map<string, Promise<string>>();
  watch(
    [root, html],
    ([el]) => {
      el?.querySelectorAll<HTMLImageElement>('img[data-attachment]').forEach((img) => {
        const id = img.dataset.attachment!;
        let url = urls.get(id);
        if (!url) {
          url = apiBlob(`/attachments/${id}?inline=1`).then((b) => URL.createObjectURL(b));
          urls.set(id, url);
          url.catch(() => urls.delete(id)); // 失敗不快取，下次重畫再試
        }
        url.then(
          (u) => { img.src = u; },
          () => { img.alt = `${img.alt}（圖片載入失敗，可能已被刪除）`; }
        );
      });
    },
    { flush: 'post', immediate: true }
  );
  onBeforeUnmount(() => urls.forEach((u) => u.then(URL.revokeObjectURL, () => {})));
}

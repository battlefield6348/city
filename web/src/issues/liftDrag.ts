import { startDragAutoScroll } from './dragAutoScroll';

// 拖拉時讓「單本身」跟著游標走（原生拖拉的拖曳圖是半透明殘影，改不了不透明）：
// 原生拖曳圖換成透明 1px，另外複製一份元素跟著游標，原位留空，放開才落到新位置
const BLANK = new Image();
BLANK.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

/** dragstart 時呼叫；hide 是拖曳中要留空的元素（批次拖曳時是所有勾選的列），count > 1 時右上角顯示張數 */
export function liftDrag(e: DragEvent, el: HTMLElement, hide: HTMLElement[] = [el], count = 1) {
  const dt = e.dataTransfer;
  if (!dt) return;
  dt.effectAllowed = 'move';
  dt.setDragImage(BLANK, 0, 0);

  const rect = el.getBoundingClientRect();
  const dx = e.clientX - rect.left;
  const dy = e.clientY - rect.top;
  const ghost = el.cloneNode(true) as HTMLElement;
  Object.assign(ghost.style, {
    position: 'fixed',
    left: '0',
    top: '0',
    width: `${rect.width}px`,
    margin: '0',
    pointerEvents: 'none',
    zIndex: '3000',
    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.3)',
    visibility: 'visible'
  });
  if (count > 1) {
    const badge = document.createElement('span');
    badge.textContent = `${count} 張`;
    Object.assign(badge.style, {
      position: 'absolute',
      top: '-10px',
      left: '-10px',
      padding: '2px 8px',
      borderRadius: '10px',
      background: 'var(--iini-accent)',
      color: '#fff',
      fontSize: '12px',
      fontWeight: 'bold'
    });
    ghost.appendChild(badge);
  }
  const place = (x: number, y: number) => {
    ghost.style.transform = `translate(${x - dx}px, ${y - dy}px)`;
  };
  place(e.clientX, e.clientY);
  document.body.appendChild(ghost);

  // drag 事件在 Firefox 拿不到座標，改聽 document 的 dragover
  const follow = (ev: DragEvent) => place(ev.clientX, ev.clientY);
  document.addEventListener('dragover', follow);
  // dragstart 當下就藏起原位，部分瀏覽器會直接取消拖曳，延到下一輪
  setTimeout(() => hide.forEach((h) => (h.style.visibility = 'hidden')));

  const stopAutoScroll = startDragAutoScroll();
  let done = false;
  const end = () => {
    if (done) return;
    done = true;
    stopAutoScroll();
    el.removeEventListener('dragend', end);
    window.removeEventListener('blur', end);
    document.removeEventListener('dragover', follow);
    document.removeEventListener('drop', end, true);
    ghost.remove();
    hide.forEach((h) => (h.style.visibility = ''));
  };
  // 放下後畫面會把原元素移走，移走的元素收不到 dragend，所以 drop 也收尾
  el.addEventListener('dragend', end, { once: true });
  document.addEventListener('drop', end, true);
  window.addEventListener('blur', end);
}

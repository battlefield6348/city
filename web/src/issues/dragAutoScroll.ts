/** 回傳靠近容器上下緣時的捲動速度（px/s）；中間區域不捲動。 */
export function edgeScrollSpeed(y: number, top: number, bottom: number) {
  if (y < top || y > bottom || bottom <= top) return 0;
  const zone = Math.min(80, (bottom - top) / 4);
  if (y < top + zone) return -720 * (1 - (y - top) / zone);
  if (y > bottom - zone) return 720 * (1 - (bottom - y) / zone);
  return 0;
}

export function startDragAutoScroll() {
  let pointer: { x: number; y: number } | null = null;
  let lastEvent = 0;
  let previous = performance.now();
  let frame = 0;
  const follow = (event: DragEvent) => {
    pointer = { x: event.clientX, y: event.clientY };
    lastEvent = performance.now();
  };
  const tick = (now: number) => {
    const elapsed = Math.min(now - previous, 40) / 1000;
    previous = now;
    if (pointer && now - lastEvent < 500) {
      const root = document.scrollingElement as HTMLElement | null;
      const containers: HTMLElement[] = [];
      for (let node = document.elementFromPoint(pointer.x, pointer.y); node; node = node.parentElement) {
        if (node instanceof HTMLElement && node !== root && /auto|scroll/.test(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight) containers.push(node);
      }
      if (root) containers.push(root);
      for (const container of containers) {
        const rect = container.getBoundingClientRect();
        const top = container === root ? 0 : Math.max(0, rect.top);
        const bottom = container === root ? innerHeight : Math.min(innerHeight, rect.bottom);
        const speed = edgeScrollSpeed(pointer.y, top, bottom);
        if (!speed) continue;
        const before = container.scrollTop;
        container.scrollBy({ top: speed * elapsed, behavior: 'instant' });
        if (container.scrollTop !== before) break;
      }
    }
    frame = requestAnimationFrame(tick);
  };
  document.addEventListener('dragover', follow);
  frame = requestAnimationFrame(tick);
  return () => { cancelAnimationFrame(frame); document.removeEventListener('dragover', follow); };
}

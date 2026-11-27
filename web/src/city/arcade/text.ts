/** 街機畫面上的文字（帶陰影）。 */
export function drawText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', shadow = '#05070d') {
  ctx.font = `bold ${size}px system-ui, "Microsoft JhengHei", sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = shadow; ctx.fillText(text, x + Math.max(1, size / 14), y + Math.max(1, size / 14));
  ctx.fillStyle = color; ctx.fillText(text, x, y);
}

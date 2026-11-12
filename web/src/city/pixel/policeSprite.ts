import { carSprite, SHEET } from './grid';

/** 固定黑白車身，兩格只切換車頂的紅藍警燈。 */
export function policeSheet(sheet: HTMLCanvasElement | HTMLImageElement) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const g = canvas.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const tile = carSprite(3);
  for (let frame = 0; frame < 2; frame++) {
    const x = frame * 16;
    g.drawImage(sheet, (tile % SHEET.cols) * 16, Math.floor(tile / SHEET.cols) * 16, 16, 32, x, 0, 16, 32);
    const pixels = g.getImageData(x, 0, 16, 32);
    for (let i = 0; i < pixels.data.length; i += 4) {
      if (!pixels.data[i + 3]) continue;
      const light = Math.max(pixels.data[i]!, pixels.data[i + 1]!, pixels.data[i + 2]!);
      const v = light > 100 ? 232 : 38;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v;
    }
    g.putImageData(pixels, x, 0);
    g.fillStyle = '#202c3d';
    g.fillRect(x + 4, 10, 8, 12);
    g.fillRect(x + 2, 11, 3, 12);
    g.fillRect(x + 11, 11, 3, 12);
    g.fillStyle = '#91b7c8';
    g.fillRect(x + 4, 9, 8, 3);
    g.fillRect(x + 4, 22, 8, 3);
    g.fillStyle = frame ? '#802d39' : '#ff3d4b';
    g.fillRect(x + 3, 14, 5, 3);
    g.fillStyle = frame ? '#4195ff' : '#243f85';
    g.fillRect(x + 8, 14, 5, 3);
  }
  return canvas;
}

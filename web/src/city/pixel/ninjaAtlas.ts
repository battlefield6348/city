import { loadNinjaImage, NINJA_SHEETS, NINJA_NATURE, ninjaRegionCanvas } from '@/pixelArt/ninjaAdventure';
import { ROOFS, SHEET, TILE } from './grid';

const LEGACY = import.meta.env.BASE_URL + 'sprites/kenney-rpg-urban/tilemap_packed.png';
let atlas: Promise<HTMLCanvasElement | HTMLImageElement> | null = null;

/** 保留城市格號與狀態分區，用公會素材替換地表／屋頂；載入失敗仍有完整舊圖，不會把世界藏空。 */
export function loadCityAtlas() {
  return atlas ??= Promise.all([loadNinjaImage(LEGACY), loadNinjaImage(NINJA_SHEETS.floor), loadNinjaImage(NINJA_SHEETS.house), loadNinjaImage(NINJA_SHEETS.nature), loadNinjaImage(NINJA_SHEETS.ifloor)])
    .then(([legacy, floor, house, nature, stone]) => {
      if (!legacy) { atlas = null; throw new Error('城市像素圖集載入失敗'); }
      if (!floor || !house || !nature || !stone) { atlas = null; return legacy; }
      const canvas = document.createElement('canvas'); canvas.width = legacy.width; canvas.height = legacy.height;
      const g = canvas.getContext('2d')!; g.imageSmoothingEnabled = false; g.drawImage(legacy, 0, 0);
      const at = (n: number) => [(n % SHEET.cols) * 16, Math.floor(n / SHEET.cols) * 16] as const;
      const tile = (n: number, image: CanvasImageSource, x: number, y: number) => {
        const [dx, dy] = at(n); g.clearRect(dx, dy, 16, 16); g.drawImage(image, x * 16, y * 16, 16, 16, dx, dy, 16, 16);
      };
      // 同公會門外的草地／泥地、室內石板；不再出現青色點狀的城市草地。
      tile(TILE.grass, floor, 0, 12);
      tile(110, floor, 1, 1);
      tile(117, floor, 1, 12);
      // 屋頂仍依工單階段分五組，以公會屋瓦的色塊與描邊規則繪製。
      const colors = { gray: '#8c9685', beige: '#c4b58a', blue: '#718f9a', red: '#b56b51', orange: '#cf8b50' };
      for (const [kind, rows] of Object.entries(ROOFS)) rows.forEach((row, y) => row.forEach((n, x) => {
        const [dx, dy] = at(n);
        g.fillStyle = colors[kind as keyof typeof colors]; g.fillRect(dx, dy, 16, 16);
        // 原素材的瓦片細節乘入階段色，不直接把整座小屋拉成高樓。
        g.globalAlpha = 0.24; g.drawImage(house, 16, 0, 16, 16, dx, dy, 16, 16); g.globalAlpha = 1;
        g.fillStyle = '#514c43';
        if (x === 0) g.fillRect(dx, dy, 1, 16); if (x === 2) g.fillRect(dx + 15, dy, 1, 16);
        if (y === 0) g.fillRect(dx, dy, 16, 1); if (y === 2) g.fillRect(dx, dy + 15, 16, 1);
        g.fillStyle = '#f0d5a0'; if (y === 0) g.fillRect(dx + (x === 0 ? 1 : 0), dy + 1, x === 2 ? 15 : 16, 1);
      }));
      tile(TILE.pavement, stone, 1, 13);
      // 市區街樹與城外使用同一樹種；保留原烘焙器的 16×32 格界，避免截到隔壁素材。
      const tree = ninjaRegionCanvas(nature, NINJA_NATURE.round), [x, y] = at(TILE.tree);
      g.clearRect(x, y, 16, 32); g.drawImage(tree, x, y, 16, 32);
      return canvas;
    });
}

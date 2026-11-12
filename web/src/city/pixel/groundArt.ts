// 2D 城外地面用程式畫的圖樣（郊外地面第 2 輪，2026-11-12）：Kenney 圖集沒有合適的沙地、水面、各聖地的地磚，這裡一格一格算顏色。
// 每種圖樣都是一張可以無縫重複的小圖（邊長是 16 的整數倍、世界格線的整數倍），paintGround 用 pattern 鋪；
// 顏色只看「圖裡第幾個像素」，同一點永遠同一個顏色（重烤、相鄰兩塊都接得起來）。
// artPixel 是純計算（有測試），artCanvas 才碰 DOM。

export type RGB = readonly [number, number, number];
/** 聖地平台的地磚：媽祖廟紅磚、山寺石板、教堂淺色方石、金字塔砂岩（神社沿用 world.ts 原本的石板） */
export type Paving = 'mazu' | 'sansa' | 'church' | 'pyramid';
export type Art = 'sand' | 'water' | `pave-${Paving}`;

/** 每種圖樣一張多大（像素，1 世界單位 16px）：沙丘紋要大一點才不會一眼看出重複 */
export const ART_SIZE: Record<Art, number> = { sand: 64, water: 32, 'pave-mazu': 32, 'pave-sansa': 32, 'pave-church': 32, 'pave-pyramid': 32 };

export const hex = (s: string): RGB => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
/** 整數座標的雜湊（0～1）：同一點永遠同一個值 */
export function hash(x: number, y: number, seed = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const mod = (v: number, n: number) => ((v % n) + n) % n;
export const shadeRGB = (c: RGB, k: number): RGB => [0, 1, 2].map((i) => Math.max(0, Math.min(255, Math.round(c[i]! * k)))) as unknown as RGB;

const SAND = { base: hex('#e4c88e'), ripple: hex('#cfae72'), crest: hex('#f0dba8'), dark: hex('#c8a566'), light: hex('#f6e6bd') };
const WATER = { base: hex('#3d8fc6'), deep: hex('#3279b0'), glint: hex('#a9dcf4') };
export const POND_RIM = '#cdbf9f'; // 水池的石頭池岸
export const PLATFORM_RIM = 'rgba(40,30,20,0.35)'; // 平台外緣壓暗一圈（看得出是一塊鋪面）

// 地磚：一塊磚多大、每排錯開多少、磚的幾種顏色、灰縫顏色
interface Bond { w: number; h: number; offsets: number[]; colors: RGB[]; mortar: RGB; top?: number }
const BONDS: Record<Paving, Bond> = {
  mazu: { w: 8, h: 4, offsets: [0, 4], colors: ['#b4513d', '#a8483a', '#c05e47', '#ad4c3c'].map(hex), mortar: hex('#7f3a2d'), top: 1.08 },
  sansa: { w: 16, h: 8, offsets: [0, 6, 11, 3], colors: ['#a4a297', '#9a988c', '#aeaca1', '#96958a'].map(hex), mortar: hex('#6e6c63'), top: 1.06 },
  church: { w: 8, h: 8, offsets: [0, 0], colors: ['#e7e1d1', '#dcd5c3', '#e2dccb'].map(hex), mortar: hex('#b8b09c') },
  pyramid: { w: 16, h: 8, offsets: [0, 8], colors: ['#d9b878', '#d0ad6b', '#dec084', '#d4b273'].map(hex), mortar: hex('#a98a52'), top: 1.07 }
};

function bond(b: Bond, x: number, y: number): RGB {
  const row = Math.floor(y / b.h);
  const off = b.offsets[mod(row, b.offsets.length)]!;
  const bx = mod(x + off, b.w);
  const by = mod(y, b.h);
  if (bx === 0 || by === 0) return b.mortar;
  const brick = Math.floor((x + off) / b.w);
  // 圖重複的週期內每塊磚各挑一個顏色（取 mod 讓圖的左右兩邊接得起來）
  const pick = hash(mod(brick, 64 / b.w), mod(row, 64 / b.h), 7);
  let c = b.colors[Math.floor(pick * b.colors.length)]!;
  if (b.top && by === 1) c = shadeRGB(c, b.top); // 磚的上緣亮一條（光從北邊來）
  const n = hash(x, y, 3);
  return n < 0.08 ? shadeRGB(c, 0.93) : n > 0.95 ? shadeRGB(c, 1.05) : c;
}

/** 圖樣第 (x, y) 個像素的顏色（x、y 在 0～ART_SIZE 之間） */
export function artPixel(art: Art, x: number, y: number): RGB {
  const size = ART_SIZE[art];
  if (art === 'sand') {
    // 沙丘紋：斷斷續續、彎彎的橫向細紋（不是直條），紋的下面一排亮一點；其餘撒顆粒
    const tau = (2 * Math.PI) / size;
    const wave = y + 3 * Math.sin(tau * x) + 1.5 * Math.sin(2 * tau * x + 1.3);
    const band = mod(Math.round(wave), 21);
    const gap = Math.sin(tau * x + Math.floor(wave / 21) * 2.1) > -0.2; // 紋斷斷續續
    if (gap && band === 0) return SAND.ripple;
    if (gap && band === 1) return SAND.crest;
    const n = hash(x, y, 11);
    if (n < 0.07) return SAND.dark;
    if (n > 0.95) return SAND.light;
    return SAND.base;
  }
  if (art === 'water') {
    const tau = (2 * Math.PI) / size;
    const v = Math.sin(tau * x) + Math.sin(tau * (y + x / 2) * 2);
    if (mod(y, 8) === 3 && mod(x + Math.floor(y / 8) * 11, 16) < 4) return WATER.glint; // 波光：短短的亮橫線
    return v > 1 ? WATER.deep : WATER.base;
  }
  return bond(BONDS[art.slice(5) as Paving], x, y);
}

const canvases = new Map<Art, HTMLCanvasElement>();
/** 圖樣的小圖（同一種只畫一次） */
export function artCanvas(art: Art): HTMLCanvasElement {
  let c = canvases.get(art);
  if (c) return c;
  const size = ART_SIZE[art];
  c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const [r, gg, b] = artPixel(art, x, y);
      const i = (y * size + x) * 4;
      img.data[i] = r;
      img.data[i + 1] = gg;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  canvases.set(art, c);
  return c;
}

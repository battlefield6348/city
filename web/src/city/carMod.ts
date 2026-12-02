/**
 * 我的車改裝（S201，使用者：車身烤漆、底盤霓虹燈；只有自己看得到、存在這台電腦）。
 * 改裝綁在「我的車」：手機選的那款、按 C 叫出來的那台都照這份畫；在車庫改裝區開什麼車都能預覽，存下來那台就變成我的車。
 */

export interface CarMod {
  paint: string | null; // 車身顏色（#rrggbb），null 是原廠
  neon: string | null; // 底盤霓虹燈顏色，null 是關
}

export const STOCK_MOD: CarMod = { paint: null, neon: null };

export const PAINTS: { name: string; hex: string }[] = [
  { name: '珍珠白', hex: '#f4f4f0' },
  { name: '消光黑', hex: '#1d1f22' },
  { name: '鐵灰', hex: '#6b7280' },
  { name: '法拉利紅', hex: '#c8102e' },
  { name: '橘', hex: '#f26a1b' },
  { name: '檸檬黃', hex: '#f6c915' },
  { name: '萊姆綠', hex: '#5fc22b' },
  { name: '英國綠', hex: '#16503a' },
  { name: '天空藍', hex: '#3aa0e8' },
  { name: '寶藍', hex: '#1f3fae' },
  { name: '紫', hex: '#7b3fbf' },
  { name: '櫻花粉', hex: '#f08cb5' }
];

export const NEONS: { name: string; hex: string }[] = [
  { name: '電光藍', hex: '#2ec5ff' },
  { name: '霓虹粉', hex: '#ff3fb4' },
  { name: '螢光綠', hex: '#3dff6e' },
  { name: '紫', hex: '#a34bff' },
  { name: '紅', hex: '#ff2a2a' },
  { name: '白', hex: '#f5f7ff' }
];

const KEY = 'iini.city.carMod';
const HEX = /^#[0-9a-f]{6}$/i;

/** 讀進來的不可信（舊版、手改過）：欄位壞掉就當原廠 */
export function parseCarMod(raw: unknown): CarMod {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const color = (v: unknown) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : null);
  return { paint: color(o.paint), neon: color(o.neon) };
}

export function loadCarMod(): CarMod {
  try {
    const s = localStorage.getItem(KEY);
    return s ? parseCarMod(JSON.parse(s)) : { ...STOCK_MOD };
  } catch {
    return { ...STOCK_MOD };
  }
}

export function saveCarMod(mod: CarMod) {
  try {
    localStorage.setItem(KEY, JSON.stringify(mod));
  } catch {
    /* 私密視窗等存不了：這次照樣套用，只是重新整理後沒了 */
  }
}

export const sameMod = (a: CarMod, b: CarMod) => a.paint === b.paint && a.neon === b.neon;

/**
 * 哪幾塊零件是車身（烤漆只換這些，玻璃、輪胎、燈不動）：面積最大、不是太暗的那塊（玻璃、輪胎、灰色底盤都很暗），
 * 加上顏色跟它很接近的（跑車車身分亮橘、暗橘兩塊）。有貼圖的模型（超跑、貨車、機車）車身就是最大那塊，整塊乘上顏色。
 */
export function bodyParts(parts: { rgb: [number, number, number]; area: number; textured: boolean }[]): number[] {
  const lum = ([r, g, b]: [number, number, number]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  let best = -1;
  parts.forEach((p, i) => {
    if (!p.textured && lum(p.rgb) < 0.12) return;
    if (best < 0 || p.area > parts[best]!.area) best = i;
  });
  if (best < 0) return [];
  const ref = parts[best]!;
  const near = (p: (typeof parts)[number]) => !p.textured && !ref.textured && Math.hypot(p.rgb[0] - ref.rgb[0], p.rgb[1] - ref.rgb[1], p.rgb[2] - ref.rgb[2]) < 0.15;
  return parts.map((p, i) => (i === best || near(p) ? i : -1)).filter((i) => i >= 0);
}

/**
 * 烤漆的 instance 顏色：材質顏色會再乘上 instance 顏色，要畫成 paint 就給 paint ÷ 原色（各通道，原色太暗時夾住）。
 * 有貼圖的（超跑、貨車、機車）乘上 TEXTURE_BOOST：貼圖本身偏暗，直接乘 paint 紅色會變成暗紅。
 */
export const TEXTURE_BOOST = 1.8;
export function paintFactor(paint: [number, number, number], base: [number, number, number], textured: boolean): [number, number, number] {
  if (textured) return paint.map((c) => Math.min(8, c * TEXTURE_BOOST)) as [number, number, number];
  // 原色某個通道很暗時倍率要很大（藍色車身的紅色只有 0.02，噴黃色要乘 40 多倍），夾太小會變色（2026-12-01：藍色 GT 噴黃變萊姆綠）
  return paint.map((c, i) => Math.min(80, c / Math.max(0.01, base[i]!))) as [number, number, number];
}

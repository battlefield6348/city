import type { Finish, Livery, Wrap } from './carFinish';
export type { Finish, Livery, Wrap };

/**
 * 我的車改裝（S201，使用者：車身烤漆、底盤霓虹燈；S224 加輪框、懸吊、車燈、隔熱紙、霓虹效果，每款車各一份；只有自己看得到、存在這台電腦）。
 * 改裝綁在「我的車」：手機選的那款、按 C 叫出來的那台都照這份畫；在車庫改裝區開什麼車都能預覽，存下來那台就變成我的車。
 */

export type NeonFx = 'steady' | 'breath' | 'chase';
export type RimStyle = 'stock' | 'default' | 'dark' | 'racing' | 'truck'; // 輪框造型：原廠，或換 Kenney Car Kit 的輪子
export type BikeBox = null | 'top' | 'pink' | 'green' | 'side' | 'crate'; // 機車配件（S226 後續）：後箱、外送箱兩色、側箱、菜籃
export type Spoiler = null | 'a' | 'b'; // 尾翼：Kenney Car Kit 的 debris-spoiler-a／b

export interface CarMod {
  paint: string | null; // 車身顏色（#rrggbb），null 是原廠
  neon: string | null; // 底盤霓虹燈顏色，null 是關
  neonFx: NeonFx; // 霓虹燈效果（S224）：恆亮、呼吸、跑馬（換色）
  rim: string | null; // 輪框顏色（S224），null 是原廠
  wheel: number; // 輪框尺寸倍率（S224）
  height: number; // 車身高度（世界單位，負的是趴低，S224）
  camber: number; // 外傾角（弧度，輪子上緣往內，S224）
  light: string | null; // 大燈顏色（S224），null 是原廠
  tint: number; // 隔熱紙深淺 0～1（S224）
  rimStyle: RimStyle; // 輪框造型（S224）
  spoiler: Spoiler; // 尾翼（S224）
  finish: Finish; // 漆面質感（S226）：原廠、亮面、金屬、珍珠、緞面、消光
  livery: Livery; // 拉花（S226）：無、上下雙色、雙條紋、側邊飾條、車頭異色
  paint2: string | null; // 拉花的第二色（S226），null 是沒選（拉花不畫）
  wrap: Wrap; // 貼膜（S226）：蓋過烤漆與漆面
  box: BikeBox; // 機車配件（S226 後續）
  seat: string | null; // 機車座墊顏色（S226），null 是原廠；機車的車架顏色共用 `rim`
}

/**
 * 一款車能改哪些（S226 後續，2026-12-02 使用者：很多機車、車款不適用改車選項）：場景照模型零件分類算（`CityScene.modSupport`），
 * 面板照它決定顯示哪些類別、哪些鎖起來寫原因。`bike` 是兩輪（座墊、車架分區）；其他是汽車模型裡找不找得到那種零件。
 */
export interface ModSupport {
  bike: boolean;
  wheels: boolean; // 輪子是獨立零件（輪框造型、尺寸、懸吊、外傾角才改得到）
  rim: boolean; // 有輪框零件（輪框顏色）
  glass: boolean; // 有車窗（隔熱紙）
  light: boolean; // 有大燈零件（大燈顏色；機車另外畫光暈，一定可以）
  spoiler: boolean; // 找得到車尾上緣（尾翼）
}

export const STOCK_MOD: CarMod = { paint: null, neon: null, neonFx: 'steady', rim: null, wheel: 1, height: 0, camber: 0, light: null, tint: 0, rimStyle: 'stock', spoiler: null, finish: 'stock', livery: 'none', paint2: null, wrap: 'none', box: null, seat: null };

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

export const FINISHES: { name: string; value: Finish }[] = [
  { name: '原廠', value: 'stock' },
  { name: '亮面', value: 'gloss' },
  { name: '金屬漆', value: 'metallic' },
  { name: '珍珠漆', value: 'pearl' },
  { name: '緞面', value: 'satin' },
  { name: '消光', value: 'matte' }
];

export const LIVERIES: { name: string; value: Livery }[] = [
  { name: '無', value: 'none' },
  { name: '上下雙色', value: 'twotone' },
  { name: '雙條紋', value: 'stripes' },
  { name: '側邊飾條', value: 'side' },
  { name: '車頭異色', value: 'hood' }
];
export const WRAPS: { name: string; value: Wrap }[] = [
  { name: '無', value: 'none' },
  { name: '電鍍鏡面', value: 'chrome' },
  { name: '變色龍', value: 'chameleon' },
  { name: '碳纖維', value: 'carbon' },
  { name: '迷彩', value: 'camo' }
];

export const NEONS: { name: string; hex: string }[] = [
  { name: '電光藍', hex: '#2ec5ff' },
  { name: '霓虹粉', hex: '#ff3fb4' },
  { name: '螢光綠', hex: '#3dff6e' },
  { name: '紫', hex: '#a34bff' },
  { name: '紅', hex: '#ff2a2a' },
  { name: '白', hex: '#f5f7ff' }
];

// S224 改裝展示畫面的選項（賽車遊戲常見、用現有模型做得到的外觀改裝）
export const NEON_FX: { name: string; value: NeonFx }[] = [
  { name: '恆亮', value: 'steady' },
  { name: '呼吸', value: 'breath' },
  { name: '跑馬', value: 'chase' }
];
export const RIM_STYLES: { name: string; value: RimStyle }[] = [
  { name: '原廠', value: 'stock' },
  { name: '經典', value: 'default' },
  { name: '暗黑', value: 'dark' },
  { name: '賽車', value: 'racing' },
  { name: '越野', value: 'truck' }
];
export const SPOILERS: { name: string; value: Spoiler }[] = [
  { name: '無', value: null },
  { name: '小鴨尾', value: 'a' },
  { name: 'GT 大尾翼', value: 'b' }
];
export const RIMS: { name: string; hex: string }[] = [
  { name: '亮銀', hex: '#d9dde2' },
  { name: '消光黑', hex: '#202225' },
  { name: '香檳金', hex: '#c9a45c' },
  { name: '槍灰', hex: '#4b5059' },
  { name: '紅', hex: '#c8102e' },
  { name: '電光藍', hex: '#2e8bff' }
];
export const BOXES: { name: string; value: BikeBox }[] = [
  { name: '無', value: null },
  { name: '後箱', value: 'top' },
  { name: '外送箱（粉）', value: 'pink' },
  { name: '外送箱（綠）', value: 'green' },
  { name: '側箱', value: 'side' },
  { name: '菜籃', value: 'crate' }
];
export const SEATS: { name: string; hex: string }[] = [
  { name: '黑皮', hex: '#1d1d1f' },
  { name: '咖啡', hex: '#5a3a26' },
  { name: '酒紅', hex: '#6e1423' },
  { name: '奶茶', hex: '#c9a982' },
  { name: '白', hex: '#e8e6e1' },
  { name: '格紋紅', hex: '#b3202a' }
];
export const WHEEL_SIZES: { name: string; value: number }[] = [
  { name: '小', value: 0.9 },
  { name: '原廠', value: 1 },
  { name: '大', value: 1.12 },
  { name: '特大', value: 1.24 }
];
export const HEIGHTS: { name: string; value: number }[] = [
  { name: '趴地', value: -0.035 },
  { name: '降低', value: -0.018 },
  { name: '原廠', value: 0 },
  { name: '墊高', value: 0.03 }
];
export const CAMBERS: { name: string; value: number }[] = [
  { name: '原廠', value: 0 },
  { name: '小八字', value: 0.08 },
  { name: '大八字', value: 0.17 }
];
export const LIGHTS: { name: string; hex: string | null }[] = [
  { name: '原廠', hex: null },
  { name: '白光', hex: '#ffffff' },
  { name: '黃光', hex: '#ffcf5a' },
  { name: '冰藍', hex: '#8fd8ff' }
];
export const TINTS: { name: string; value: number }[] = [
  { name: '無', value: 0 },
  { name: '淺色', value: 0.4 },
  { name: '深色', value: 0.75 },
  { name: '全黑', value: 0.95 }
];

const KEY = 'iini.city.carMod'; // S201 只有一份（綁我的車）
const KEY_ALL = 'iini.city.carMods'; // S224 起每款車各一份：{ 車款名稱: CarMod }
const HEX = /^#[0-9a-f]{6}$/i;

/** 讀進來的不可信（舊版、手改過）：欄位壞掉就當原廠；數值只收選項裡有的 */
export function parseCarMod(raw: unknown): CarMod {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const color = (v: unknown) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : null);
  const pick = <T>(v: unknown, list: { value: T }[], d: T): T => (list.some((x) => x.value === v) ? (v as T) : d);
  return {
    paint: color(o.paint),
    neon: color(o.neon),
    neonFx: pick(o.neonFx, NEON_FX, STOCK_MOD.neonFx),
    rim: color(o.rim),
    wheel: pick(o.wheel, WHEEL_SIZES, STOCK_MOD.wheel),
    height: pick(o.height, HEIGHTS, STOCK_MOD.height),
    camber: pick(o.camber, CAMBERS, STOCK_MOD.camber),
    light: color(o.light),
    tint: pick(o.tint, TINTS, STOCK_MOD.tint),
    rimStyle: pick(o.rimStyle, RIM_STYLES, STOCK_MOD.rimStyle),
    spoiler: pick(o.spoiler, SPOILERS, STOCK_MOD.spoiler),
    finish: pick(o.finish, FINISHES, STOCK_MOD.finish),
    livery: pick(o.livery, LIVERIES, STOCK_MOD.livery),
    paint2: color(o.paint2),
    wrap: pick(o.wrap, WRAPS, STOCK_MOD.wrap),
    box: pick(o.box, BOXES, STOCK_MOD.box),
    seat: color(o.seat)
  };
}

/** 每款車的改裝（S224）；舊版只有一份的，算在當時手機選的那款（沒選過是轎車）。 */
export function loadCarMods(): Record<string, CarMod> {
  const out: Record<string, CarMod> = {};
  try {
    const all = localStorage.getItem(KEY_ALL);
    if (all) {
      const o = JSON.parse(all) as Record<string, unknown>;
      if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) out[k] = parseCarMod(v);
      return out;
    }
    const old = localStorage.getItem(KEY);
    if (old) out[localStorage.getItem('iini.city.vehicle') || 'sedan'] = parseCarMod(JSON.parse(old));
  } catch {
    /* 存不了或壞掉：全部原廠 */
  }
  return out;
}

export function saveCarMods(mods: Record<string, CarMod>) {
  try {
    localStorage.setItem(KEY_ALL, JSON.stringify(mods));
  } catch {
    /* 私密視窗等存不了：這次照樣套用，只是重新整理後沒了 */
  }
}

export const sameMod = (a: CarMod, b: CarMod) => (Object.keys(STOCK_MOD) as (keyof CarMod)[]).every((k) => a[k] === b[k]);
export const isStock = (m: CarMod) => sameMod(m, STOCK_MOD);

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

import { TOUCH } from './cityInput';
// AI 城夜間光影設定（S228，純資料，不碰 Three.js）：所有美術數值集中在這裡，場景、著色器、後製、開發面板都讀同一份。
// 方向（使用者 2026-12-03）：保留固定黑夜、雨、青綠霧與霧中巨塔，照 2077 夜城做冷暖對比（深青綠環境＋暖琥珀人工光＋局部洋紅招牌），
// 不改成藍紫濾鏡；發光不等於照明，要讓牆、地、車、人真的被附近的光照到。開發面板（`?lighting=debug`）調好的值存在 localStorage，可匯出成這份的格式。

export type Quality = 'low' | 'standard' | 'high';
export const QUALITIES: Quality[] = ['low', 'standard', 'high'];
export const QUALITY_LABELS: Record<Quality, string> = { low: '低', standard: '標準', high: '高' };

/** 代表性街區（S228，使用者：先做一個街區、驗收後再套整城）：市政廣場、西側工單建築群東緣、東門轉乘站一帶；世界座標，場景照佈局算 */
export interface Region { minX: number; minZ: number; maxX: number; maxZ: number }

export interface FutureLook {
  // 曝光與色調對應（後製最後一道，只走 AI 城泛光那條路）
  exposure: number;
  toneMapping: 'aces' | 'agx' | 'neutral';
  // 色彩分級（tone mapping 之後、顯示空間）：暗部偏青綠、中間調偏暖、亮部壓縮
  grade: boolean;
  shadowTint: string; // 暗部往這個色推
  shadowAmount: number;
  midTint: string; // 中間調往這個色推
  midAmount: number;
  highlightTint: string;
  highlightAmount: number;
  contrast: number; // 1 不變
  saturation: number; // 1 不變
  lift: number; // 黑位抬起（避免純黑）
  // 泛光：只讓發光材質（乘了 glowGain）超過門檻
  bloom: boolean;
  bloomStrength: number;
  bloomRadius: number;
  bloomThreshold: number;
  glowGain: number; // 不受光的發光材質（MeshBasic）亮度倍率，建置時烤進著色器；讓招牌、燈具比受光的牆亮到能分開泛光
  // 天空與環境光（夜間固定值）
  skyColor: string;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  moonColor: string;
  moonIntensity: number;
  // 霧：距離＋高度，遠處低對比青綠，亮窗透得過霧
  fog: boolean;
  fogColor: string;
  fogNear: number; // 走路時從這裡開始起霧
  fogFar: number; // 這裡大約九成
  fogHeight: number; // 霧最濃的高度以下
  fogFalloff: number; // 往上多高霧剩一半
  fogHighFloor: number; // 高處的霧變淡成幾成（距離乘這個；遠景塔頂比地面清楚，但夠遠還是會融進霧）
  fogGlowKeep: number; // 很亮的像素（窗、招牌）在霧裡保留多少
  // 局部人工光（著色器模擬的虛擬光源，不是一盞盞 three 光源）
  localLights: boolean;
  localIntensity: number;
  localRange: number; // 半徑倍率
  // 雨夜地面
  wet: boolean;
  wetness: number; // 雨量之外再乘
  reflection: number; // 地面倒影（局部光的鏡面反射）強度
  reflectionSharp: number; // 倒影銳利度倍率（小＝模糊、大＝集中的亮點）
  reflectionSpread: number; // 倒影外圍柔光的比例 0～1（光往外擴散，不是只有一顆亮點）
  reflectionPeak: number; // 倒影最亮的上限（0 不限）
  stripGain: number; // 建築燈條亮度倍率（執行時調，只給走路用；俯瞰固定 1）
  reflectionCool: number; // 地面倒影色往藍紫偏的比例（0～1，亮度不變；只給走路用）
  lampReflect: number; // 路燈在濕地倒影裡的強度倍率（照在地上的光不變）
  puddleCover: number; // 積水面積 0～1
  wetEven: number; // 1＝整片地面一樣濕（不分一塊塊水坑），0＝照雜訊一塊塊
  // 全息樹：樹冠、投影頭與地面環的亮度倍率；外框線條強度倍率（1 是同事原本的樣子）
  holoTreeGlow: number;
  holoTreeLines: number;
  // 建築窗光、點綴燈條、系列大樓燈條的亮度倍率（2026-12-03 使用者：建築物的光可以減弱一點）
  buildingGlow: number;
  // 未完工建築的藍圖樓層（半透明面與藍圖線）亮度倍率（2026-12-03 使用者：未完成的建築藍圖光線削弱）
  blueprintGlow: number;
  // 遠景天際線窗光、燈條亮度倍率（使用者：背景不能比街區刺眼）
  skylineGlow: number;
}

export const FUTURE_LOOK: FutureLook = {
  exposure: 1.15,
  toneMapping: 'aces',
  grade: true,
  shadowTint: '#1d4a4f',
  shadowAmount: 0.35,
  midTint: '#ffb45e',
  midAmount: 0.08,
  highlightTint: '#ffe2b8',
  highlightAmount: 0.12,
  contrast: 1.08,
  saturation: 1.05,
  lift: 0.018,
  bloom: true,
  bloomStrength: 0.4, // 2026-12-03 使用者：光害太嚴重，所有發光降亮（原本 0.55，以下同日改的都註明原值）
  bloomRadius: 0.5,
  bloomThreshold: 0.95,
  glowGain: 1.4, // 原本 1.9：招牌、燈條、全息、霓虹等不受光的發光材質一起降
  skyColor: '#0c1b25',
  hemiSky: '#3d6b70',
  hemiGround: '#5a4430',
  hemiIntensity: 1.05,
  moonColor: '#9fc6d0',
  moonIntensity: 0.35,
  fog: true,
  fogColor: '#25464d',
  fogNear: 14,
  fogFar: 150,
  fogHeight: 2,
  fogFalloff: 22,
  fogHighFloor: 0.45,
  fogGlowKeep: 0.55,
  localLights: true,
  localIntensity: 1,
  localRange: 1,
  wet: true,
  wetness: 1,
  reflection: 1,
  reflectionSharp: 1,
  reflectionSpread: 0,
  reflectionPeak: 0,
  lampReflect: 1,
  reflectionCool: 0,
  stripGain: 1,
  puddleCover: 0.45,
  wetEven: 0,
  holoTreeGlow: 0.75, // 原本 1
  holoTreeLines: 1,
  buildingGlow: 0.62, // 2026-12-03 光害再降（原本 0.78）； 2026-12-03 使用者：0.55（增益 1.6）太暗、1（增益 2.2）太亮，取折衷
  blueprintGlow: 0.35, // 原本 0.5
  skylineGlow: 0.38 // 原本 0.5
};

// 建場景時的設定（CityScene 的 setCityTheme 設）：建築、天際線模組建材質時讀倍率；一般城市與 `?look=off` 是 null，倍率 1（不變）
let active: FutureLook | null = null;
export function setActiveLook(look: FutureLook | null) {
  active = look;
}
export function lookScale(key: 'buildingGlow' | 'blueprintGlow' | 'skylineGlow') {
  return active ? active[key] : 1;
}

/**
 * 走進城市（走路模式）專用的覆寫（2026-12-03 使用者：俯視圖先保持這樣，接下來的調整都是針對走進城市後才呈現的）。
 * FUTURE_LOOK 是俯瞰也在用的那組、固定不動；之後調畫面只改這裡。注意：發光增益、建築光、藍圖光、霧的高度這幾項是建材質時烤進著色器的，
 * 兩種模式共用同一個值，寫在這裡不會生效（要分開得先改成 uniform）。
 */
export const WALK_LOOK: Partial<FutureLook> = {
  // 2026-12-03 使用者：地面反光最強的點太強，然後沒有發散的光
  reflectionSharp: 0.5,
  reflectionSpread: 0.25, // 0.6 會把近處的光抹成整片淡紫，收窄（2026-12-03）
  reflectionPeak: 0.5,
  // 2026-12-03 使用者：走進城市地面濕度全部統一，不用一塊一塊
  wetEven: 1,
  // 2026-12-03 使用者：全息樹光線削弱，要能感受到全息樹原本的線條感
  holoTreeGlow: 0.3, // 2026-12-03 光害再降（原本 0.4）
  holoTreeLines: 1.8,
  // 2026-12-03 使用者：地面反光要包含建築物的藍紫光、全息樹的白光，減弱路燈的地面反光
  lampReflect: 0.3,
  // 2026-12-03 使用者：走路模式 建築物本身個光條可以增強一點
  // 2026-12-03 使用者：1.35「增強太多了」
  stripGain: 0.95, // 2026-12-03 光害再降（原本 1.15）
  // 2026-12-03 使用者：藍紫色比例再多一點（地面倒影與燈條都要；不是改強度、不動俯瞰）
  // 2026-12-03 使用者：「70% 藍紫」
  reflectionCool: 0.7,
  // 2026-12-03 使用者截圖：太亮、光害，眼睛不舒服——近看窗與招牌整片過曝、泛光糊成一團（原本 1.15／0.55／0.95）
  exposure: 0.95,
  bloomStrength: 0.2, // 2026-12-03 光害再降（原本 0.3）
  bloomThreshold: 1.15
};

/** 畫質分級：低畫質關掉泛光、局部光、地面倒影；高畫質局部光數量加倍 */
export const QUALITY_LIGHTS: Record<Quality, number> = { low: 0, standard: 12, high: 24 };

export function qualityLook(q: Quality): Partial<FutureLook> {
  if (q === 'low') return { bloom: false, localLights: false, reflection: 0 };
  return {};
}

const QUALITY_KEY = 'iini.city.quality';
const LOOK_KEY = 'iini.city.look';

export function parseQuality(v: unknown): Quality {
  return QUALITIES.includes(v as Quality) ? (v as Quality) : 'standard';
}

export function loadQuality(): Quality {
  try {
    return parseQuality(localStorage.getItem(QUALITY_KEY) ?? (TOUCH ? 'low' : null)); // 手機沒選過先用低畫質
  } catch {
    return 'standard';
  }
}

/** `manual`：使用者自己選的，之後不再自動降（不然改回來下次進城又被降） */
export function saveQuality(q: Quality, manual = false) {
  try {
    localStorage.setItem(QUALITY_KEY, q);
    if (manual) localStorage.setItem(QUALITY_MANUAL_KEY, '1');
  } catch {
    /* 無痕模式存不了就算了 */
  }
}

const QUALITY_MANUAL_KEY = 'iini.city.qualityManual';
export function qualityManual(): boolean {
  try {
    return localStorage.getItem(QUALITY_MANUAL_KEY) === '1';
  } catch {
    return false;
  }
}

/** 畫布像素倍率上限（2026-12-04：Windows 150% 縮放的 1.5 倍比 1 倍慢約 2.5 倍）；低畫質固定 1 倍 */
export const QUALITY_PIXEL: Record<Quality, number> = { low: 1, standard: 2, high: 2 };

/** 自動降畫質：走路時連續 `SLOW_SECONDS` 秒（每秒一個 FPS 樣本）低於 `SLOW_FPS` 就降一級；已經是低畫質回 null */
export const SLOW_FPS = 20;
export const SLOW_SECONDS = 10;
export function slowStep(slow: number, fps: number, counting: boolean): number {
  return counting && fps < SLOW_FPS ? slow + 1 : 0;
}
export function lowerQuality(q: Quality): Quality | null {
  const i = QUALITIES.indexOf(q);
  return i > 0 ? QUALITIES[i - 1]! : null;
}

/** 開發面板存的覆寫：只收這份設定認得、型別一樣的欄位 */
export function parseLook(raw: unknown): Partial<FutureLook> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    const base = (FUTURE_LOOK as unknown as Record<string, unknown>)[k];
    if (base === undefined || typeof v !== typeof base) continue;
    if (typeof v === 'number' && !Number.isFinite(v)) continue;
    if (k === 'toneMapping' && !['aces', 'agx', 'neutral'].includes(v as string)) continue;
    if (typeof v === 'string' && k !== 'toneMapping' && !/^#[0-9a-f]{6}$/i.test(v)) continue;
    out[k] = v;
  }
  return out as Partial<FutureLook>;
}

export function loadLookOverrides(): Partial<FutureLook> {
  try {
    return parseLook(JSON.parse(localStorage.getItem(LOOK_KEY) ?? 'null'));
  } catch {
    return {};
  }
}

export function saveLookOverrides(look: Partial<FutureLook>) {
  try {
    localStorage.setItem(LOOK_KEY, JSON.stringify(look));
  } catch {
    /* 同上 */
  }
}

export function clearLookOverrides() {
  try {
    localStorage.removeItem(LOOK_KEY);
  } catch {
    /* 同上 */
  }
}

/** 跟預設不同的欄位（匯出用：貼回 FUTURE_LOOK 就是確認過的值） */
export function lookDiff(look: FutureLook): Partial<FutureLook> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(look)) if ((FUTURE_LOOK as unknown as Record<string, unknown>)[k] !== v) out[k] = v;
  return out as Partial<FutureLook>;
}

// 分區色彩（規格第 10 節）：局部光源照所在區域挑色，不是整城一種濾鏡
export type Zone = 'downtown' | 'commercial' | 'residential' | 'industrial';
export const ZONE_LIGHTS: Record<Zone, { lamp: string; shop: string[]; tech: string }> = {
  downtown: { lamp: '#ffd89c', shop: ['#68d6cd', '#e9f4ff'], tech: '#68d6cd' }, // 深青綠環境、暖金窗光、冷白與科技青
  commercial: { lamp: '#ffd89c', shop: ['#68d6cd', '#ff9a4a', '#e85c83'], tech: '#68d6cd' }, // 青綠、暖橘、洋紅招牌
  residential: { lamp: '#ffc98a', shop: ['#ffb45e', '#ffd89c'], tech: '#ffd89c' }, // 暖白、琥珀，霓虹少
  industrial: { lamp: '#ffb347', shop: ['#ffb347', '#d9a441'], tech: '#5fae7d' } // 工業黃橘、墨綠
};

/** 照離市中心多遠分區：市政廣場一帶是市中心、往外商圈、再外住宅，城市外面是工業郊區 */
export function zoneAt(x: number, z: number, center: { x: number; z: number }, half: number, inCity: boolean): Zone {
  if (!inCity) return 'industrial';
  const d = Math.hypot(x - center.x, z - center.z) / Math.max(1, half);
  return d < 0.45 ? 'downtown' : d < 0.8 ? 'commercial' : 'residential';
}

export function inRegion(r: Region | null, x: number, z: number, pad = 0) {
  return !!r && x >= r.minX - pad && x <= r.maxX + pad && z >= r.minZ - pad && z <= r.maxZ + pad;
}

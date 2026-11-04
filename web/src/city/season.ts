// 四季（S85，純函式，不碰 Three.js）。季節照真實日期，可以手動覆寫（網址 `?season=winter`、HUD 的季節鈕）；
// 只有遊玩模式（走進城市）的城市有季節，俯瞰維持原樣（同遊戲時間）。
import { mixHex, type Daylight } from './atmosphere';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type SeasonWeights = Record<Season, number>;

export const SEASONS: readonly Season[] = ['spring', 'summer', 'autumn', 'winter'];
export const SEASON_LABELS: Record<Season, string> = { spring: '春', summer: '夏', autumn: '秋', winter: '冬' };
export const SEASON_ICONS: Record<Season, string> = { spring: '🌸', summer: '☀️', autumn: '🍂', winter: '❄️' };

/** 只有這一季（權重 1）。 */
export function onlySeason(s: Season): SeasonWeights {
  return { spring: 0, summer: 0, autumn: 0, winter: 0, [s]: 1 };
}

/** 權重最大的那一季（相同取前面的）。 */
export function dominantSeason(w: SeasonWeights): Season {
  return SEASONS.reduce((best, s) => (w[s] > w[best] ? s : best), SEASONS[0]!);
}

/** `?season=` 的值：英文名或春夏秋冬，其他回 null。 */
export function parseSeason(text: string): Season | null {
  const t = text.trim().toLowerCase();
  for (const s of SEASONS) if (t === s || t === SEASON_LABELS[s]) return s;
  return null;
}

// 氣象季節的起點（月份，0 起算）：春 3/1、夏 6/1、秋 9/1、冬 12/1（台灣）
const STARTS: [Season, number][] = [['spring', 2], ['summer', 5], ['autumn', 8], ['winter', 11]];
/** 兩季交界前後各 10 天互相漸變，不會某一天突然整個換掉。 */
export const BLEND_DAYS = 10;

const DAY_MS = 86_400_000;

/** 某個日期距離該年某月 1 日幾天（本地時間，帶小數；閏年照實際日期算，不用固定的天數）。 */
function daysSinceMonthStart(date: Date, month: number, year = date.getFullYear()): number {
  return (date.getTime() - new Date(year, month, 1).getTime()) / DAY_MS;
}

/** 某個日期的季節權重（總和 1）：平常只有一季，交界前後 `BLEND_DAYS` 天內兩季漸變。 */
export function seasonWeights(date: Date): SeasonWeights {
  const year = date.getFullYear();
  const yearDays = (new Date(year + 1, 0, 1).getTime() - new Date(year, 0, 1).getTime()) / DAY_MS;
  // 平常屬於哪一季：最後一個已經開始的季節（一月二月還在去年 12/1 開始的冬天）
  let current: Season = 'winter';
  for (const [s, month] of STARTS) if (date.getTime() >= new Date(year, month, 1).getTime()) current = s;
  for (let i = 0; i < STARTS.length; i++) {
    const [season, month] = STARTS[i]!;
    const prev = STARTS[(i + STARTS.length - 1) % STARTS.length]![0];
    // 離交界的有號距離（天）；跨年的冬天交界（12/1）也要看前一年與下一年
    let x = daysSinceMonthStart(date, month);
    if (x > yearDays / 2) x -= yearDays;
    if (x < -yearDays / 2) x += yearDays;
    if (Math.abs(x) >= BLEND_DAYS) continue;
    const next = 0.5 + x / (2 * BLEND_DAYS); // 後一季的權重，交界當天各一半
    return { ...onlySeason(prev), [prev]: 1 - next, [season]: next };
  }
  return onlySeason(current);
}

export type ColorKind = 'grass' | 'leaf' | 'conifer' | 'ground';

const AUTUMN_LEAVES = ['#e8741a', '#c93a22', '#e9b21e'];

/** 一種顏色在某一季的樣子。leaf＝闊葉樹葉（秋天依 variant 變橘紅黃）、conifer＝針葉樹與竹子（秋天不變）。 */
function inSeason(hex: string, kind: ColorKind, season: Season, variant: number): string {
  switch (kind) {
    case 'grass':
      return season === 'spring' ? mixHex(hex, '#a6d06a', 0.35)
        : season === 'summer' ? mixHex(hex, '#4f9a3a', 0.25)
        : season === 'autumn' ? mixHex(hex, '#b59a4a', 0.55)
        : mixHex(hex, '#eef2f5', 0.8);
    case 'leaf':
      return season === 'spring' ? mixHex(hex, '#8fd06a', 0.25)
        : season === 'summer' ? hex
        : season === 'autumn' ? mixHex(hex, AUTUMN_LEAVES[Math.abs(variant) % AUTUMN_LEAVES.length]!, 0.92)
        : mixHex(hex, '#f4f7f9', 0.72);
    case 'conifer':
      return season === 'winter' ? mixHex(hex, '#f4f7f9', 0.62) : hex;
    case 'ground':
      return season === 'winter' ? mixHex(hex, '#f0f3f5', 0.45) : hex;
  }
}

/** 權重混合後的顏色（每一季各算一個顏色再依權重平均）。 */
export function seasonColor(hex: string, kind: ColorKind, w: SeasonWeights, variant = 0): string {
  let acc = '';
  let total = 0;
  for (const s of SEASONS) {
    if (w[s] <= 0) continue;
    const c = inSeason(hex, kind, s, variant);
    acc = acc ? mixHex(acc, c, w[s] / (total + w[s])) : c;
    total += w[s];
  }
  return acc || hex;
}

const DAYLIGHT: Record<Season, Daylight> = {
  spring: { sunrise: 360, sunset: 1095, peak: 58 },
  summer: { sunrise: 315, sunset: 1140, peak: 75 },
  autumn: { sunrise: 375, sunset: 1065, peak: 50 },
  winter: { sunrise: 405, sunset: 1035, peak: 40 }
};
const SKY: Record<Season, { sky: string; light: number }> = {
  spring: { sky: '#DCEFF2', light: 1 },
  summer: { sky: '#cbe8f6', light: 1.08 },
  autumn: { sky: '#e7e1d1', light: 0.95 },
  winter: { sky: '#d7dde4', light: 0.85 }
};

export interface SeasonEnv {
  daylight: Daylight;
  /** 白天的天空色與光線倍率 */
  daySky: string;
  lightScale: number;
}

/** 某個季節權重下的日照長短、太陽高度、天空色與光線強弱（冬天日短、太陽低、天灰灰的）。 */
export function seasonEnv(w: SeasonWeights): SeasonEnv {
  const pick = (f: (s: Season) => number) => SEASONS.reduce((sum, s) => sum + f(s) * w[s], 0) / (SEASONS.reduce((sum, s) => sum + w[s], 0) || 1);
  let daySky = '';
  let total = 0;
  for (const s of SEASONS) {
    if (w[s] <= 0) continue;
    daySky = daySky ? mixHex(daySky, SKY[s].sky, w[s] / (total + w[s])) : SKY[s].sky;
    total += w[s];
  }
  return {
    daylight: { sunrise: pick((s) => DAYLIGHT[s].sunrise), sunset: pick((s) => DAYLIGHT[s].sunset), peak: pick((s) => DAYLIGHT[s].peak) },
    daySky: daySky || SKY.spring.sky,
    lightScale: pick((s) => SKY[s].light)
  };
}

export interface Weather {
  /** 下雨強度 0～1 */
  rain: number;
  /** 下雪強度 0～1 */
  snow: number;
  /** 落葉強度 0～1 */
  leaves: number;
}

export const NO_WEATHER: Weather = { rain: 0, snow: 0, leaves: 0 };

// 同一個 (天, 時段, 用途) 永遠得到同一個 0～1 的數：天氣由遊戲日期決定，所有人看到一樣的天氣、不用同步
function noise(day: number, block: number, salt: number): number {
  let h = (Math.imul(day + 1, 0x9e3779b1) ^ Math.imul(block + 7, 0x85ebca6b) ^ Math.imul(salt + 13, 0xc2b2ae35)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

const BLOCK_MINUTES = 360; // 一天分四個時段，每個時段的天氣各自決定
const smoothstep = (t: number) => t * t * (3 - 2 * t);

/** 時段之間平順過渡的 0～1 數值（時段中間是自己的值，往下一個時段慢慢靠過去）。 */
function blockNoise(day: number, minute: number, salt: number): number {
  const b = Math.floor(minute / BLOCK_MINUTES);
  const f = (minute % BLOCK_MINUTES) / BLOCK_MINUTES;
  const next = (b + 1) % 4;
  const nextDay = b + 1 >= 4 ? day + 1 : day;
  return noise(day, b, salt) + (noise(nextDay, next, salt) - noise(day, b, salt)) * smoothstep(f);
}

/**
 * 天氣（遊玩模式）：春天常下雨、夏天晴、秋天落葉偶爾毛毛雨、冬天一直下雪（強弱會變）。
 * `day` 是遊戲日期的編號（現實時鐘算出來的），`minute` 是這一天的第幾分鐘；兩個都一樣就是同樣的天氣。
 */
export function weatherAt(w: SeasonWeights, day: number, minute: number): Weather {
  const shower = (t: number) => Math.min(1, Math.max(0, (t - 0.55) / 0.3)); // 0.55 以下不下雨
  return {
    rain: Math.min(1, w.spring * 0.9 * shower(blockNoise(day, minute, 1)) + w.autumn * 0.4 * shower(blockNoise(day, minute, 2) * 0.8)),
    snow: w.winter * (0.35 + 0.65 * blockNoise(day, minute, 3)),
    leaves: w.autumn * (0.45 + 0.4 * blockNoise(day, minute, 4))
  };
}

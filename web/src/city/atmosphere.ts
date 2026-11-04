// 遊戲時間與天色（S84，純函式，不碰 Three.js）。
// 現實 1 秒＝遊戲 1 分鐘，一天 24 分鐘；時間由現實時鐘推算（不用同步，大家的時鐘一樣就看到同一個時間）。
// 只有遊玩模式（走進城市）的城市照這個走；俯瞰維持白天／夜晚兩態（跟深淺色），見 CityScene.setTimeDriven。

export const MINUTES_PER_DAY = 1440;

/** 現實時間（毫秒）→ 遊戲裡這一天的第幾分鐘（0 ≤ m < 1440，有小數）。 */
export function gameMinute(nowMs: number): number {
  const m = (nowMs / 1000) % MINUTES_PER_DAY;
  return m < 0 ? m + MINUTES_PER_DAY : m;
}

/** 'HH:MM'（HUD 顯示）。 */
export function clockText(minute: number): string {
  const m = Math.floor(((minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** 'HH:MM' → 分鐘；格式不對回 null（網址的 ?time= 用）。 */
export function parseClock(text: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  return h < 24 && mi < 60 ? h * 60 + mi : null;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// 日出 5:30～7:00、日落 17:30～19:00（遊戲時間）
const DAWN: [number, number] = [330, 420];
const DUSK: [number, number] = [1050, 1140];

/** 夜色：0 白天、1 深夜，日出日落各 90 分鐘（現實 1.5 分鐘）漸變。 */
export function nightAt(minute: number): number {
  const m = ((minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  if (m < DAWN[0]) return 1;
  if (m < DAWN[1]) return 1 - smooth(DAWN[0], DAWN[1], m);
  if (m < DUSK[0]) return 0;
  if (m < DUSK[1]) return smooth(DUSK[0], DUSK[1], m);
  return 1;
}

const hex = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
/** 兩個 #rrggbb 之間插值，回 #rrggbb。 */
export function mixHex(a: string, b: string, t: number): string {
  const x = hex(a);
  const y = hex(b);
  return `#${[0, 1, 2].map((i) => Math.round(lerp(x[i]!, y[i]!, t)).toString(16).padStart(2, '0')).join('')}`;
}

export interface Atmosphere {
  /** 0 白天 … 1 深夜 */
  night: number;
  sky: string;
  hemi: { sky: string; ground: string; intensity: number };
  /** 太陽（夜晚是月光）：顏色、強度、位置（離原點 SUN_DISTANCE，影子由它投） */
  sun: { color: string; intensity: number; x: number; y: number; z: number };
}

// 白天的值跟 CityScene 的 DAY 調色盤一樣；夜晚是「白天顏色的建築」在月光下的樣子——遊戲時間模式不重建城市，
// 建築的底色一律照白天烤，夜晚全靠光線變暗（俯瞰的 NIGHT 調色盤是連底色一起換暗，光線可以比較亮，這裡要更暗才一樣暗）
const DAY_SKY = '#DCEFF2';
const NIGHT_SKY = '#0D1524';
const TWILIGHT_SKY = '#f0a070';
const TWILIGHT_SUN = '#ffb27a';

/** 太陽離原點多遠（同 CityScene 原本的 (−60, 110, 40) 的長度，影子鏡頭照這個距離設）。 */
export const SUN_DISTANCE = 133;
/** 太陽最低的仰角（度）：再低影子會拉到鏡頭範圍外、整片糊掉。 */
export const MIN_ELEVATION = 22;

function dirAt(azDeg: number, elDeg: number): { x: number; y: number; z: number } {
  const az = (azDeg * Math.PI) / 180;
  const el = (elDeg * Math.PI) / 180;
  return { x: Math.cos(el) * Math.sin(az), y: Math.sin(el), z: Math.cos(el) * Math.cos(az) };
}

function sunPosition(minute: number, night: number): { x: number; y: number; z: number } {
  const m = ((minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  // 太陽：6:00 日出（東，方位 −80°）→ 18:00 日落（西，+80°），仰角 22°～70°；超出這段就停在地平線那頭
  const t = Math.min(1, Math.max(0, (m - 360) / 720));
  const sun = dirAt(-80 + 160 * t, MIN_ELEVATION + 48 * Math.sin(Math.PI * t));
  // 月亮：從太陽落下的地方（+80°）接著走，經過北邊（180°）一路走到太陽升起的地方（−80° ＝ 280°），仰角 22°～45°；
  // 日落、日出時月亮與太陽幾乎在同一個位置，所以兩者之間混合時光源不會橫掃過天空（影子不會甩動）
  const u = m >= 1080 ? (m - 1080) / 720 : m < 360 ? (m + 360) / 720 : m < 720 ? 1 : 0;
  const moon = dirAt(80 + 200 * u, MIN_ELEVATION + 23 * Math.sin(Math.PI * u));
  const k = smooth(0.2, 0.9, night);
  const v = { x: lerp(sun.x, moon.x, k), y: lerp(sun.y, moon.y, k), z: lerp(sun.z, moon.z, k) };
  const len = Math.hypot(v.x, v.y, v.z);
  return { x: (v.x / len) * SUN_DISTANCE, y: (v.y / len) * SUN_DISTANCE, z: (v.z / len) * SUN_DISTANCE };
}

/** 某一分鐘的天色與光線。 */
export function atmosphereAt(minute: number): Atmosphere {
  const night = nightAt(minute);
  // 黃昏、黎明（夜色在 0 與 1 之間）天空與陽光偏橘，最橘在夜色 0.5
  const twilight = 4 * night * (1 - night);
  const sky = mixHex(mixHex(DAY_SKY, NIGHT_SKY, night), TWILIGHT_SKY, twilight * 0.45);
  return {
    night,
    sky,
    hemi: {
      sky: mixHex('#ffffff', '#8aa4d0', night),
      ground: mixHex('#9aa3ad', '#141a28', night),
      intensity: lerp(1.1, 0.42, night)
    },
    sun: {
      color: mixHex(mixHex('#fff6e5', '#b4c8f0', night), TWILIGHT_SUN, twilight * 0.6),
      intensity: lerp(1.6, 0.35, night),
      ...sunPosition(minute, night)
    }
  };
}

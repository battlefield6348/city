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

/** 一天的日照：日出、日落（遊戲分鐘）與正午太陽最高的仰角（度）；四季不同（S85，見 season.ts）。 */
export interface Daylight {
  sunrise: number;
  sunset: number;
  peak: number;
}
/** 沒有季節時：6:00 日出、18:00 日落、仰角 70°。 */
export const DEFAULT_DAYLIGHT: Daylight = { sunrise: 360, sunset: 1080, peak: 70 };

/** 夜色：0 白天、1 深夜；天亮與天黑各 90 遊戲分鐘（現實 1.5 分鐘）漸變，漸變從日出日落前 30 分鐘開始。 */
export function nightAt(minute: number, d: Daylight = DEFAULT_DAYLIGHT): number {
  const m = ((minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const dawn = [d.sunrise - 30, d.sunrise + 60] as const;
  const dusk = [d.sunset - 30, d.sunset + 60] as const;
  if (m < dawn[0]) return 1;
  if (m < dawn[1]) return 1 - smooth(dawn[0], dawn[1], m);
  if (m < dusk[0]) return 0;
  if (m < dusk[1]) return smooth(dusk[0], dusk[1], m);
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
  /** 看得到的太陽、月亮的方向（真的仰角，見 `skyBodiesAt`） */
  bodies: { sun: SkyDir; moon: SkyDir };
}

// 白天的值跟 CityScene 的 DAY 調色盤一樣；夜晚是「白天顏色的建築」在月光下的樣子——遊戲時間模式不重建城市，
// 建築的底色一律照白天烤；夜空維持深色，用冷色環境補光保留車輛、角色與背光面的輪廓。
const DAY_SKY = '#DCEFF2';
const NIGHT_SKY = '#0D1524';
const TWILIGHT_SKY = '#f0a070';
const TWILIGHT_SUN = '#ffb27a';

/** 太陽離原點多遠（同 CityScene 原本的 (−60, 110, 40) 的長度，影子鏡頭照這個距離設）。 */
export const SUN_DISTANCE = 133;
/** 太陽最低的仰角（度）：再低影子會拉到鏡頭範圍外、整片糊掉。 */
export const MIN_ELEVATION = 22;

/** 單位方向（`x`、`z` 是方位：方位 0° 朝 +z、90° 朝 +x；`y` 往上）。 */
export interface SkyDir {
  x: number;
  y: number;
  z: number;
}

function dirAt(azDeg: number, elDeg: number): SkyDir {
  const az = (azDeg * Math.PI) / 180;
  const el = (elDeg * Math.PI) / 180;
  return { x: Math.cos(el) * Math.sin(az), y: Math.sin(el), z: Math.cos(el) * Math.cos(az) };
}

/** 沒轉時日落的方位（度）：日出 −80°、日落 +80°（日落在 +x 那邊）。 */
export const SUNSET_AZIMUTH = 80;
/** 看得到的月亮最高的仰角（度）。 */
const MOON_PEAK = 48;

/** 要讓日落落在 `toward`（水平方向，不必是單位向量）那邊，整條軌跡要轉幾度；沒給回 0（原本的方向）。 */
export function sunYaw(toward?: { x: number; z: number } | null): number {
  if (!toward || (toward.x === 0 && toward.z === 0)) return 0;
  return (Math.atan2(toward.x, toward.z) * 180) / Math.PI - SUNSET_AZIMUTH;
}

// 一天裡太陽、月亮走到哪：t 白天 0（日出）～1（日落）、u 夜裡 0（日落）～1（日出）；
// 超出那一段照樣往外數（t 夜裡 <0 或 >1；u 上午 >1、下午 <0），離地平線多遠由 arc 換成仰角
function phases(minute: number, d: Daylight) {
  const m = ((minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const dayLen = d.sunset - d.sunrise;
  const nightLen = MINUTES_PER_DAY - dayLen;
  const t = (m - d.sunrise) / dayLen;
  const u = m >= d.sunset ? (m - d.sunset) / nightLen : m < d.sunrise ? (m + MINUTES_PER_DAY - d.sunset) / nightLen : t < 0.5 ? 1 + (m - d.sunrise) / nightLen : (m - d.sunset) / nightLen;
  return { t, u };
}
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
// 0～1 是地平線上的弧（0 與 1 在地平線、0.5 最高）；超出往地平線下走，最低 −1
const arc = (p: number) => (p >= 0 && p <= 1 ? Math.sin(Math.PI * p) : -Math.sin(Math.PI * Math.min(0.5, p < 0 ? -p : p - 1)));
// 太陽方位：日出（−80°）→ 日落（+80°）；月亮從太陽落下的地方（+80°）接著走，經過背面（180°）到太陽升起的地方（−80° ＝ 280°）。
// 日落、日出時月亮與太陽在同一個方位，所以兩者之間混合時光源不會橫掃過天空（影子不會甩動）
const sunAz = (t: number, yaw: number) => -SUNSET_AZIMUTH + 2 * SUNSET_AZIMUTH * t + yaw;
const moonAz = (u: number, yaw: number) => SUNSET_AZIMUTH + (360 - 2 * SUNSET_AZIMUTH) * u + yaw;

/**
 * 看得到的太陽、月亮（S138）：跟光源同一條方位，仰角是真的（日出日落在地平線上、夜裡太陽在地平線下），
 * 給 `SkyBodies` 畫天體、海面算太陽反光用；投影子的光源另外有 `MIN_ELEVATION` 下限（`atmosphereAt().sun`）。
 */
export function skyBodiesAt(minute: number, d: Daylight = DEFAULT_DAYLIGHT, yaw = 0): { sun: SkyDir; moon: SkyDir } {
  const { t, u } = phases(minute, d);
  // 方位在地平線下也照同一條路多走一點，反光、天體在日出日落那一刻不會跳
  const near = (p: number) => Math.min(1.2, Math.max(-0.2, p));
  return {
    sun: dirAt(sunAz(near(t), yaw), d.peak * arc(t)),
    moon: dirAt(moonAz(near(u), yaw), MOON_PEAK * arc(u))
  };
}

function sunPosition(minute: number, night: number, d: Daylight, yaw: number): SkyDir {
  const p = phases(minute, d);
  // 太陽：仰角 22°～`peak`；超出白天就停在地平線那頭。月亮：仰角 22°～45°；白天停在升起／落下的地方（上午日出那頭、下午日落那頭）
  const t = clamp01(p.t);
  const u = clamp01(p.u);
  const sun = dirAt(sunAz(t, yaw), MIN_ELEVATION + (d.peak - MIN_ELEVATION) * Math.sin(Math.PI * t));
  const moon = dirAt(moonAz(u, yaw), MIN_ELEVATION + 23 * Math.sin(Math.PI * u));
  const k = smooth(0.2, 0.9, night);
  const v = { x: lerp(sun.x, moon.x, k), y: lerp(sun.y, moon.y, k), z: lerp(sun.z, moon.z, k) };
  const len = Math.hypot(v.x, v.y, v.z);
  return { x: (v.x / len) * SUN_DISTANCE, y: (v.y / len) * SUN_DISTANCE, z: (v.z / len) * SUN_DISTANCE };
}

/** 季節與天氣對天色的影響（S85）；都不給就是原本沒有季節的樣子。 */
export interface AtmosphereEnv {
  daylight?: Daylight;
  /** 白天的天空色、光線倍率（冬天灰灰暗暗的、夏天亮藍） */
  daySky?: string;
  lightScale?: number;
  /** 陰天、下雨下雪：0 晴～1 烏雲密佈，天空偏灰、陽光變弱 */
  overcast?: number;
  /** 日落落在哪個水平方向（S138：海那一邊，`suburbs.beach.out`）；太陽、月亮整條軌跡跟著轉。不給就是原本的（日落在 +x） */
  sunsetToward?: { x: number; z: number } | null;
}

/** 某一分鐘的天色與光線。 */
export function atmosphereAt(minute: number, env: AtmosphereEnv = {}): Atmosphere {
  const daylight = env.daylight ?? DEFAULT_DAYLIGHT;
  const scale = env.lightScale ?? 1;
  const overcast = Math.min(1, Math.max(0, env.overcast ?? 0));
  const night = nightAt(minute, daylight);
  const yaw = sunYaw(env.sunsetToward);
  // 黃昏、黎明（夜色在 0 與 1 之間）天空與陽光偏橘，最橘在夜色 0.5
  const twilight = 4 * night * (1 - night);
  let sky = mixHex(mixHex(env.daySky ?? DAY_SKY, NIGHT_SKY, night), TWILIGHT_SKY, twilight * 0.45);
  // 陰天：天空往灰靠（夜裡本來就暗，影響小一點）
  sky = mixHex(sky, '#98a3af', 0.55 * overcast * (1 - 0.7 * night));
  return {
    night,
    sky,
    hemi: {
      sky: mixHex('#ffffff', '#b0c2df', night),
      ground: mixHex('#9aa3ad', '#52617a', night),
      intensity: lerp(1.1 * scale * (1 - 0.15 * overcast), 0.85, night)
    },
    sun: {
      color: mixHex(mixHex('#fff6e5', '#b4c8f0', night), TWILIGHT_SUN, twilight * 0.6),
      intensity: lerp(1.6 * scale * (1 - 0.45 * overcast), 0.65, night),
      ...sunPosition(minute, night, daylight, yaw)
    },
    bodies: skyBodiesAt(minute, daylight, yaw)
  };
}

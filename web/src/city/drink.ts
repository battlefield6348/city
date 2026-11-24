// 夜店吧檯喝酒（S185，2026-11-24 使用者：跟 Bartender 點酒，喝幾杯畫面微晃、走路不穩，喝太多斷片倒地、送回住家床上）。純函式。
// 醉的程度 level ≈ 喝了幾杯，每 SOBER_SECONDS 退一杯；照它決定畫面晃多大、走路偏多少、到 BLACKOUT_AT 斷片。

export const SOBER_SECONDS = 90; // 退一杯要多久（真實時間）
export const SWAY_FROM = 3; // 第 3 杯起畫面微晃
export const STAGGER_FROM = 4; // 第 4 杯起走路不穩
export const BLACKOUT_AT = 7; // 第 7 杯斷片
export const BLACKOUT_SECONDS = 3; // 倒地到送回家床上

export const DRINKS = ['🍺 啤酒', '🍸 馬丁尼', '🍹 長島冰茶', '🥃 威士忌', '🍷 紅酒', '🍾 香檳', '🧉 Tequila Shot'] as const;

export interface Drunk {
  level: number; // at 那一刻的杯數
  at: number; // 秒
}
export const SOBER: Drunk = { level: 0, at: 0 };

/** 現在醉到幾杯（會退）。 */
export const drunkAt = (d: Drunk, now: number) => Math.max(0, d.level - Math.max(0, now - d.at) / SOBER_SECONDS);

/** 再喝一杯。 */
export const addDrink = (d: Drunk, now: number): Drunk => ({ level: drunkAt(d, now) + 1, at: now });

const ramp = (level: number, from: number) => Math.min(1, Math.max(0, (level - from + 1) / (BLACKOUT_AT - from)));

/** 畫面晃多大（0～1）：SWAY_FROM 杯起，越接近斷片越大。 */
export const swayOf = (level: number) => (level < SWAY_FROM - 0.5 ? 0 : ramp(level, SWAY_FROM)); // 杯數照四捨五入比（同 blackedOut）

/** 畫面怎麼晃：鏡頭繞視線轉的角度（弧度）與上下點頭，k 是 swayOf。 */
export function swayAngles(k: number, t: number): { roll: number; pitch: number } {
  return { roll: k * (0.07 * Math.sin(t * 0.9) + 0.025 * Math.sin(t * 2.3)), pitch: k * 0.035 * Math.sin(t * 0.7 + 1) };
}

/** 走路不穩：有在走時往旁邊忽左忽右偏、偶爾往前衝一下（照方向鍵的 [前後, 左右] 改），沒在走不動。 */
export function stagger(input: [number, number], level: number, t: number): [number, number] {
  const [fw, st] = input;
  if ((!fw && !st) || level < STAGGER_FROM - 0.5) return input;
  const k = ramp(level, STAGGER_FROM);
  return [fw * (1 + 0.35 * k * Math.sin(t * 2.6)), st + k * (0.8 * Math.sin(t * 1.4) + 0.35 * Math.sin(t * 3.7))];
}

// 照四捨五入的杯數算：每杯之間退了一點點（幾毫秒），第 7 杯算出來是 6.99，直接比會永遠差一點
export const blackedOut = (level: number) => level >= BLACKOUT_AT - 0.5;

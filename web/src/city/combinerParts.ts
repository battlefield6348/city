// 三軸合神的零件（S207 第 2 段，純資料與時間軸）：每塊零件同時記「載具時」（載具自己的座標）與「機器人時」（機器人的座標）的位置、角度、大小，
// 合體時照自己的時間窗在兩者之間內插。載具與機器人共用這一份，所以第 1 段的三台載具也是照「載具時」畫的。
// 座標：+z 朝前、y 朝上、原點在底部中央。大小 0 是那個形態沒有這塊（收起來／長出來）。機器人約 10.6 高（40 公尺）。
import type { Role } from './combiner';

export type Shape = 'box' | 'cone';
export type Vec3 = [number, number, number];
export interface Form { p: Vec3; r?: Vec3; s: Vec3 } // 位置、尤拉角（XYZ）、大小（box 是長寬高，cone 是 [半徑, 高, 半徑]）
export interface PartSpec {
  role: Role;
  name: string;
  shape: Shape;
  color: string;
  glow?: 'always' | 'eyes'; // 一直發光（座艙、核心）／合體最後才亮（眼睛）
  v: Form; // 載具時
  r: Form; // 機器人時
  at: [number, number]; // 合體開始後第幾秒到第幾秒變形（COMBINE 時間軸）
}

const WHITE = '#eef1f5', NAVY = '#1d2f6b', GOLD = '#e0b43a', CORE = '#46d8ff', DARK = '#2a2f38', FLAME = '#ff8a3a', RED = '#ff3030';
const Z: Vec3 = [0, 0, 0];
const UP = -Math.PI / 2; // 繞 x 轉 −90 度：本來沿 +z 的長邊直立起來

export const COMBINE = 15; // 合體動畫秒數
export const RISE = 3; // 三台先升到定位、變大
export const GROW = 2.5; // 載具變大幾倍（機器人比載具大很多）
export const LEGS_AT: [number, number] = [3, 6.5];
export const ARMS_AT: [number, number] = [6, 9.5];
export const HEAD_AT: [number, number] = [9, 12];
export const EYES_AT: [number, number] = [12, 13]; // 眼睛亮起
export const SHOCK_AT = 12.5; // 落地衝擊波
export const TITLE_AT = 13; // 大字「合體完成」

const hide = (p: Vec3): Form => ({ p, s: Z });

export const PARTS: PartSpec[] = [
  // ── 腳：鑽頭戰車 → 腰與雙腿。履帶翻起來變成腿、車身變成腰、鑽頭收起、長出膝蓋與腳掌
  { role: 'legs', name: 'pelvis', shape: 'box', color: WHITE, v: { p: [0, 0.9, 0], s: [2.0, 0.9, 3.8] }, r: { p: [0, 5.0, 0], s: [2.6, 1.2, 1.6] }, at: LEGS_AT },
  { role: 'legs', name: 'legL', shape: 'box', color: NAVY, v: { p: [-1.15, 0.4, 0], s: [0.5, 0.8, 4.0] }, r: { p: [-0.85, 2.4, 0], r: [UP, 0, 0], s: [1.0, 1.3, 4.4] }, at: LEGS_AT },
  { role: 'legs', name: 'legR', shape: 'box', color: NAVY, v: { p: [1.15, 0.4, 0], s: [0.5, 0.8, 4.0] }, r: { p: [0.85, 2.4, 0], r: [UP, 0, 0], s: [1.0, 1.3, 4.4] }, at: LEGS_AT },
  { role: 'legs', name: 'drill', shape: 'cone', color: GOLD, v: { p: [0, 0.9, 2.8], r: [Math.PI / 2, 0, 0], s: [0.8, 1.8, 0.8] }, r: hide([0, 5.0, 0.5]), at: LEGS_AT },
  { role: 'legs', name: 'kneeL', shape: 'box', color: GOLD, v: hide([-1.15, 0.4, 0]), r: { p: [-0.85, 2.6, 0.75], s: [0.9, 0.8, 0.5] }, at: LEGS_AT },
  { role: 'legs', name: 'kneeR', shape: 'box', color: GOLD, v: hide([1.15, 0.4, 0]), r: { p: [0.85, 2.6, 0.75], s: [0.9, 0.8, 0.5] }, at: LEGS_AT },
  { role: 'legs', name: 'footL', shape: 'box', color: WHITE, v: hide([-1.15, 0.2, 1.5]), r: { p: [-0.85, 0.3, 0.35], s: [1.3, 0.6, 2.0] }, at: LEGS_AT },
  { role: 'legs', name: 'footR', shape: 'box', color: WHITE, v: hide([1.15, 0.2, 1.5]), r: { p: [0.85, 0.3, 0.35], s: [1.3, 0.6, 2.0] }, at: LEGS_AT },

  // ── 手：裝甲車從中間分成兩半轉到兩側變手臂，裝甲變腹部，金色肩甲扣上肩膀，輪子收起、長出拳頭
  { role: 'arms', name: 'armL', shape: 'box', color: NAVY, v: { p: [-0.55, 0.8, 0], s: [1.1, 1.0, 4.4] }, r: { p: [-2.15, 6.2, 0], r: [UP, 0, 0], s: [1.1, 1.1, 3.6] }, at: ARMS_AT },
  { role: 'arms', name: 'armR', shape: 'box', color: NAVY, v: { p: [0.55, 0.8, 0], s: [1.1, 1.0, 4.4] }, r: { p: [2.15, 6.2, 0], r: [UP, 0, 0], s: [1.1, 1.1, 3.6] }, at: ARMS_AT },
  { role: 'arms', name: 'abdomen', shape: 'box', color: WHITE, v: { p: [0, 1.6, -0.6], s: [2.0, 0.6, 2.2] }, r: { p: [0, 6.3, 0], s: [2.4, 1.6, 1.5] }, at: ARMS_AT },
  { role: 'arms', name: 'shoulderL', shape: 'box', color: GOLD, v: { p: [-0.8, 2.0, -0.6], s: [0.7, 0.5, 0.9] }, r: { p: [-2.15, 8.3, 0], s: [1.6, 1.0, 1.7] }, at: ARMS_AT },
  { role: 'arms', name: 'shoulderR', shape: 'box', color: GOLD, v: { p: [0.8, 2.0, -0.6], s: [0.7, 0.5, 0.9] }, r: { p: [2.15, 8.3, 0], s: [1.6, 1.0, 1.7] }, at: ARMS_AT },
  { role: 'arms', name: 'fistL', shape: 'box', color: WHITE, v: hide([-0.55, 0.8, 2.0]), r: { p: [-2.15, 4.0, 0.1], s: [1.1, 1.0, 1.1] }, at: ARMS_AT },
  { role: 'arms', name: 'fistR', shape: 'box', color: WHITE, v: hide([0.55, 0.8, 2.0]), r: { p: [2.15, 4.0, 0.1], s: [1.1, 1.0, 1.1] }, at: ARMS_AT },
  { role: 'arms', name: 'beacon', shape: 'box', color: RED, glow: 'always', v: { p: [0, 2.0, 1.2], s: [0.4, 0.2, 0.2] }, r: hide([0, 6.3, 0.8]), at: ARMS_AT },
  ...([-1.5, 0, 1.5] as const).flatMap((z, i) => ([-1.15, 1.15] as const).map((x, j): PartSpec => ({ role: 'arms', name: `wheel${i}${j}`, shape: 'box', color: DARK, v: { p: [x, 0.35, z], s: [0.3, 0.7, 0.7] }, r: hide([x * 1.6, 6.2, 0]), at: ARMS_AT }))),

  // ── 頭胸：噴射機機身嵌進胸口、機翼往後摺成背翼、座艙變胸口核心、機頭翻起變頭盔角，長出臉與眼睛
  { role: 'head', name: 'chest', shape: 'box', color: WHITE, v: { p: [0, 0.6, 0], s: [0.9, 0.7, 4.2] }, r: { p: [0, 8.0, 0], s: [3.0, 2.0, 1.8] }, at: HEAD_AT },
  { role: 'head', name: 'wing', shape: 'box', color: NAVY, v: { p: [0, 0.55, -0.4], s: [4.2, 0.12, 1.6] }, r: { p: [0, 8.8, -1.3], r: [0.35, 0, 0], s: [5.6, 0.2, 1.8] }, at: HEAD_AT },
  { role: 'head', name: 'core', shape: 'box', color: CORE, glow: 'always', v: { p: [0, 1.05, 1.3], s: [0.5, 0.35, 0.9] }, r: { p: [0, 8.0, 0.95], s: [0.9, 0.9, 0.15] }, at: HEAD_AT },
  { role: 'head', name: 'crest', shape: 'box', color: GOLD, v: { p: [0, 0.65, 2.5], s: [0.6, 0.5, 0.9] }, r: { p: [0, 10.35, 0.35], s: [1.7, 0.25, 0.35] }, at: HEAD_AT },
  { role: 'head', name: 'fin', shape: 'box', color: NAVY, v: { p: [0, 1.3, -1.7], s: [0.12, 1.1, 0.9] }, r: { p: [0, 9.3, -1.2], s: [0.25, 1.8, 1.0] }, at: HEAD_AT },
  { role: 'head', name: 'flame', shape: 'box', color: FLAME, glow: 'always', v: { p: [0, 0.6, -2.2], s: [0.5, 0.5, 0.4] }, r: hide([0, 8.0, -1.0]), at: HEAD_AT },
  { role: 'head', name: 'face', shape: 'box', color: WHITE, v: hide([0, 0.6, 1.5]), r: { p: [0, 9.6, 0.1], s: [1.15, 1.1, 1.0] }, at: HEAD_AT },
  { role: 'head', name: 'eyes', shape: 'box', color: CORE, glow: 'eyes', v: hide([0, 0.6, 1.5]), r: { p: [0, 9.75, 0.62], s: [0.8, 0.16, 0.05] }, at: HEAD_AT }
];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => { const c = clamp01(v); return c * c * (3 - 2 * c); };
const empty = (s: Vec3) => s[0] === 0 && s[1] === 0 && s[2] === 0;

/** 合體開始後 tc 秒，這塊零件變形到哪（0 載具時、1 機器人時）。收起來的零件在時間窗前段縮掉、長出來的在後段長出來。 */
export function partBlend(part: PartSpec, tc: number): number {
  const [a, b] = part.at;
  const k = (tc - a) / (b - a);
  if (empty(part.r.s)) return smooth(k / 0.5); // 收起來：前一半縮完
  if (empty(part.v.s)) return smooth((k - 0.4) / 0.6); // 長出來：後六成才長
  return smooth(k);
}

/** 眼睛亮多少（0～1）。 */
export const eyesGlow = (tc: number) => smooth((tc - EYES_AT[0]) / (EYES_AT[1] - EYES_AT[0]));

/** 合體時三台先升到哪（機器人座標，載具原點）、朝哪（相對機器人朝向）：腳在原地、手在背後上方、頭胸在正上方。 */
export const FORMATION: Record<Role, { p: Vec3; heading: number }> = {
  legs: { p: [0, 0, 0], heading: 0 },
  arms: { p: [0, 6.5, -5], heading: 0 },
  head: { p: [0, 13, 1.5], heading: 0 }
};

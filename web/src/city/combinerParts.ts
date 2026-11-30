// 三軸合神的零件（S207 第 2 段，純資料與時間軸）：每塊零件同時記「載具時」（載具自己的座標）與「機器人時」（機器人的座標）的位置、角度、大小，
// 合體時照自己的時間窗在兩者之間內插。載具與機器人共用這一份，所以第 1 段的三台載具也是照「載具時」畫的。
// 座標：+z 朝前、y 朝上、原點在底部中央。大小 0 是那個形態沒有這塊（收起來／長出來）。機器人約 10.6 高（40 公尺）。
import type { Role } from './combiner';

export type Shape = 'box' | 'cone' | 'cyl' | 'wedge'; // wedge：上面從後往前斜下去的楔形（擋風玻璃、斜裝甲、V 角）
export type Vec3 = [number, number, number];
export interface Form { p: Vec3; r?: Vec3; s: Vec3 } // 位置、尤拉角（XYZ）、大小（box、wedge 是長寬高，cone、cyl 是 [半徑, 高, 半徑]）
/** 手腳的哪一段：手臂分上臂（繞肩膀轉）與前臂（先繞手肘再繞肩膀），腿整條繞髖關節。side：−1 左、1 右。 */
export interface Limb { kind: 'arm' | 'leg'; side: 1 | -1; seg: 'upper' | 'lower' }
export interface PartSpec {
  role: Role;
  name: string;
  shape: Shape;
  color: string;
  glow?: 'always' | 'eyes'; // 一直發光（座艙、核心）／合體最後才亮（眼睛）
  metal?: boolean; // 金屬質感（機器人裝甲、金色飾條）
  limb?: Limb; // 擺姿勢時跟著哪段手腳轉（機器人形態才有作用）
  v: Form; // 載具時
  r: Form; // 機器人時
  at: [number, number]; // 合體開始後第幾秒到第幾秒變形（COMBINE 時間軸）
}

const WHITE = '#eef1f5', NAVY = '#1d2f6b', GOLD = '#e0b43a', CORE = '#46d8ff', DARK = '#2a2f38', FLAME = '#ff8a3a', RED = '#ff3030', GLASS = '#18324f', SILVER = '#b9c2cf';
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
/** 合體完成的招牌姿勢（使用者給的參考圖：雙腳張開、上臂往外抬、手肘彎起握拳舉在肩前、翅膀展開）：眼睛亮時擺好。 */
export const POSE_AT: [number, number] = [12.4, 13.6];
export const POSE = { shoulderZ: 1.3, shoulderX: -0.35, elbowZ: 2.0, elbowX: -0.45, hipZ: 0.2 };
export const PIVOT = { shoulder: [2.15, 8.25, 0] as Vec3, elbow: [2.15, 6.35, 0] as Vec3, hip: [0.85, 4.7, 0] as Vec3 }; // 右邊的，左邊 x 反過來

const hide = (p: Vec3): Form => ({ p, s: Z });

const MORPH: PartSpec[] = [
  // ── 腳：鑽頭戰車 → 腰與雙腿。履帶翻起來變成腿、車身變成腰、鑽頭收起、長出膝蓋與腳掌
  { role: 'legs', name: 'pelvis', shape: 'box', color: WHITE, v: { p: [0, 0.9, 0], s: [2.0, 0.9, 3.8] }, r: { p: [0, 5.0, 0], s: [2.6, 1.2, 1.6] }, at: LEGS_AT },
  { role: 'legs', name: 'legL', limb: { kind: 'leg', side: -1, seg: 'upper' }, shape: 'box', color: NAVY, v: { p: [-1.15, 0.4, 0], s: [0.5, 0.8, 4.0] }, r: { p: [-0.85, 2.4, 0], r: [UP, 0, 0], s: [1.0, 1.3, 4.4] }, at: LEGS_AT },
  { role: 'legs', name: 'legR', limb: { kind: 'leg', side: 1, seg: 'upper' }, shape: 'box', color: NAVY, v: { p: [1.15, 0.4, 0], s: [0.5, 0.8, 4.0] }, r: { p: [0.85, 2.4, 0], r: [UP, 0, 0], s: [1.0, 1.3, 4.4] }, at: LEGS_AT },
  { role: 'legs', name: 'drill', limb: { kind: 'arm', side: -1, seg: 'lower' }, shape: 'cone', color: GOLD, v: { p: [0, 0.9, 2.8], r: [Math.PI / 2, 0, 0], s: [0.8, 1.8, 0.8] }, r: { p: [-2.15, 4.4, 1.2], r: [Math.PI / 2, 0, 0], s: [0.62, 1.9, 0.62] }, at: LEGS_AT }, // 鑽頭戰車的鑽頭變成左手的鑽頭（使用者：三台的元素都要在機器人身上）
  { role: 'legs', name: 'kneeL', limb: { kind: 'leg', side: -1, seg: 'upper' }, shape: 'box', color: GOLD, v: hide([-1.15, 0.4, 0]), r: { p: [-0.85, 2.6, 0.75], s: [0.9, 0.8, 0.5] }, at: LEGS_AT },
  { role: 'legs', name: 'kneeR', limb: { kind: 'leg', side: 1, seg: 'upper' }, shape: 'box', color: GOLD, v: hide([1.15, 0.4, 0]), r: { p: [0.85, 2.6, 0.75], s: [0.9, 0.8, 0.5] }, at: LEGS_AT },
  { role: 'legs', name: 'footL', limb: { kind: 'leg', side: -1, seg: 'upper' }, shape: 'box', color: WHITE, v: hide([-1.15, 0.2, 1.5]), r: { p: [-0.85, 0.3, 0.35], s: [1.3, 0.6, 2.0] }, at: LEGS_AT },
  { role: 'legs', name: 'footR', limb: { kind: 'leg', side: 1, seg: 'upper' }, shape: 'box', color: WHITE, v: hide([1.15, 0.2, 1.5]), r: { p: [0.85, 0.3, 0.35], s: [1.3, 0.6, 2.0] }, at: LEGS_AT },

  // ── 手：裝甲車從中間分成兩半轉到兩側變手臂，裝甲變腹部，金色肩甲扣上肩膀，輪子收起、長出拳頭
  { role: 'arms', name: 'armL', limb: { kind: 'arm', side: -1, seg: 'upper' }, shape: 'box', color: NAVY, v: { p: [-0.55, 0.8, 0], s: [1.1, 1.0, 4.4] }, r: { p: [-2.15, 7.3, 0], r: [UP, 0, 0], s: [1.0, 1.0, 1.9] }, at: ARMS_AT },
  { role: 'arms', name: 'armR', limb: { kind: 'arm', side: 1, seg: 'upper' }, shape: 'box', color: NAVY, v: { p: [0.55, 0.8, 0], s: [1.1, 1.0, 4.4] }, r: { p: [2.15, 7.3, 0], r: [UP, 0, 0], s: [1.0, 1.0, 1.9] }, at: ARMS_AT },
  { role: 'arms', name: 'abdomen', shape: 'box', color: WHITE, v: { p: [0, 1.6, -0.6], s: [2.0, 0.6, 2.2] }, r: { p: [0, 6.45, 0], s: [1.9, 1.3, 1.25] }, at: ARMS_AT },
  { role: 'arms', name: 'shoulderL', shape: 'box', color: GOLD, v: { p: [-0.8, 2.0, -0.6], s: [0.7, 0.5, 0.9] }, r: { p: [-2.15, 8.3, 0], s: [1.6, 1.0, 1.7] }, at: ARMS_AT },
  { role: 'arms', name: 'shoulderR', shape: 'box', color: GOLD, v: { p: [0.8, 2.0, -0.6], s: [0.7, 0.5, 0.9] }, r: { p: [2.15, 8.3, 0], s: [1.6, 1.0, 1.7] }, at: ARMS_AT },
  { role: 'arms', name: 'fistL', limb: { kind: 'arm', side: -1, seg: 'lower' }, shape: 'box', color: WHITE, v: hide([-0.55, 0.8, 2.0]), r: { p: [-2.15, 4.0, 0.1], s: [1.1, 1.0, 1.1] }, at: ARMS_AT },
  { role: 'arms', name: 'fistR', limb: { kind: 'arm', side: 1, seg: 'lower' }, shape: 'box', color: WHITE, v: hide([0.55, 0.8, 2.0]), r: { p: [2.15, 4.0, 0.1], s: [1.1, 1.0, 1.1] }, at: ARMS_AT },
  { role: 'arms', name: 'beacon', shape: 'box', color: RED, glow: 'always', v: { p: [0, 2.0, 1.2], s: [0.4, 0.2, 0.2] }, r: hide([0, 6.3, 0.8]), at: ARMS_AT },

  // ── 頭胸：噴射機機身嵌進胸口、機翼往後摺成背翼、座艙變胸口核心、機頭翻起變頭盔角，長出臉與眼睛
  { role: 'head', name: 'chest', shape: 'box', color: WHITE, v: { p: [0, 0.6, 0], s: [0.9, 0.7, 4.2] }, r: { p: [0, 8.0, 0], s: [3.0, 2.0, 1.8] }, at: HEAD_AT },
  // 噴射機主翼左右兩片變成背後往上展開的大翅膀（θ 讓翼的 +x 往外上方：右 0.9、左 π − 0.9）
  ...([-1, 1] as const).map((sd): PartSpec => ({ role: 'head', name: sd < 0 ? 'wingL' : 'wingR', shape: 'box', color: NAVY, v: { p: [sd * 1.05, 0.55, -0.4], s: [2.1, 0.12, 1.6] }, r: { p: [sd * 2.75, 11.1, -1.6], r: [0, 0, sd > 0 ? 0.9 : Math.PI - 0.9], s: [4.0, 0.22, 1.7] }, at: HEAD_AT })),
  { role: 'head', name: 'crest', shape: 'box', color: GOLD, v: hide([0, 0.65, 2.5]), r: { p: [0, 10.55, 0.4], s: [0.5, 0.35, 0.3] }, at: HEAD_AT },
  { role: 'head', name: 'fin', shape: 'box', color: NAVY, v: { p: [0, 1.3, -1.7], s: [0.12, 1.1, 0.9] }, r: { p: [0, 9.3, -1.2], s: [0.25, 1.8, 1.0] }, at: HEAD_AT },
  { role: 'head', name: 'flame', shape: 'box', color: FLAME, glow: 'always', v: { p: [0, 0.6, -2.2], s: [0.5, 0.5, 0.4] }, r: hide([0, 8.0, -1.0]), at: HEAD_AT },
  { role: 'head', name: 'face', shape: 'box', color: WHITE, v: hide([0, 0.6, 1.5]), r: { p: [0, 9.75, 0.1], s: [1.3, 1.25, 1.1] }, at: HEAD_AT },
  { role: 'head', name: 'eyes', shape: 'box', color: CORE, glow: 'eyes', v: hide([0, 0.6, 1.5]), r: { p: [0, 9.92, 0.67], s: [0.95, 0.17, 0.06] }, at: HEAD_AT }
];


// 細節零件：只屬於某一個形態，變形時在部位中心收起來／長出來（不用兩個形態都寫）
const ANCHOR_V: Record<Role, Vec3> = { legs: [0, 0.9, 0], arms: [0, 1.0, 0], head: [0, 0.6, 0] };
const ANCHOR_R: Record<Role, Vec3> = { legs: [0, 3.0, 0], arms: [0, 6.5, 0], head: [0, 9.0, 0] };
const WINDOW: Record<Role, [number, number]> = { legs: LEGS_AT, arms: ARMS_AT, head: HEAD_AT };
type Look = { shape?: Shape; color: string; glow?: 'always' | 'eyes'; metal?: boolean; limb?: Limb };
const arm = (side: 1 | -1, seg: 'upper' | 'lower'): Limb => ({ kind: 'arm', side, seg });
const leg = (side: 1 | -1): Limb => ({ kind: 'leg', side, seg: 'upper' });
const vOnly = (role: Role, name: string, look: Look, v: Form): PartSpec => ({ role, name, shape: look.shape ?? 'box', color: look.color, glow: look.glow, metal: look.metal, v, r: hide(ANCHOR_R[role]), at: WINDOW[role] });
const rOnly = (role: Role, name: string, look: Look, r: Form, at: [number, number] = WINDOW[role]): PartSpec => ({ role, name, shape: look.shape ?? 'box', color: look.color, glow: look.glow, metal: look.metal ?? true, limb: look.limb, v: hide(ANCHOR_V[role]), r, at });
/** 載具上的零件換到機器人身上（同一塊變形過去）。 */
const morph = (role: Role, name: string, look: Look, v: Form, r: Form): PartSpec => ({ role, name, shape: look.shape ?? 'box', color: look.color, glow: look.glow, metal: look.metal, limb: look.limb, v, r, at: WINDOW[role] });
/** 左右一對（x 鏡射、繞 y、z 的角度反過來）。 */
const pair = (make: (side: 1 | -1, n: string) => PartSpec, name: string) => [make(-1, `${name}L`), make(1, `${name}R`)];
const m = (side: number, v: Vec3): Vec3 => [v[0] * side, v[1], v[2]];
const mr = (side: number, r: Vec3): Vec3 => [r[0], r[1] * side, r[2] * side];
const SPIN_X: Vec3 = [Math.PI / 2, 0, 0]; // 圓柱躺平、軸沿 z（噴嘴、砲管、鑽頭）
const SPIN_Z: Vec3 = [0, 0, Math.PI / 2]; // 圓柱軸沿 x（輪子、手肘）

export const DETAILS: PartSpec[] = [
  // ── 鑽頭戰車的細節：路輪、座艙、排氣管、金色飾條、鑽頭螺紋
  ...[-1.4, -0.5, 0.4, 1.3].flatMap((z, i) => pair((sd, n) => vOnly('legs', n, { shape: 'cyl', color: DARK }, { p: [sd * 1.15, 0.4, z], r: SPIN_Z, s: [0.33, 0.56, 0.33] }), `roadWheel${i}`)),
  vOnly('legs', 'cockpit', { shape: 'wedge', color: GLASS, glow: 'always' }, { p: [0, 1.55, 0.9], s: [1.2, 0.45, 0.9] }),
  ...pair((sd, n) => vOnly('legs', n, { shape: 'cyl', color: DARK }, { p: [sd * 0.6, 1.6, -1.6], s: [0.14, 0.7, 0.14] }), 'exhaust'),
  ...pair((sd, n) => vOnly('legs', n, { color: GOLD }, { p: [sd * 1.01, 1.05, 0], s: [0.04, 0.16, 3.4] }), 'stripe'),
  ...[0.35, 0.8].map((d, i) => morph('legs', `drillRing${i}`, { shape: 'cyl', color: SILVER, limb: arm(-1, 'lower') }, { p: [0, 0.9, 2.15 + d], r: SPIN_X, s: [0.72 - d * 0.45, 0.12, 0.72 - d * 0.45] }, { p: [-2.15, 4.4, 0.55 + d * 0.9], r: SPIN_X, s: [0.56 - d * 0.32, 0.12, 0.56 - d * 0.32] })),
  // ── 機器人下半身：大腿、膝、小腿裝甲、腳尖、腳跟噴嘴、腰、側裙甲、胯下 V
  rOnly('legs', 'waist', { color: GOLD }, { p: [0, 5.75, 0], s: [2.0, 0.35, 1.35] }),
  rOnly('legs', 'crotch', { shape: 'wedge', color: GOLD }, { p: [0, 4.3, 0.62], r: [Math.PI, 0, 0], s: [0.7, 0.8, 0.3] }),
  ...pair((sd, n) => rOnly('legs', n, { color: NAVY }, { p: [sd * 1.5, 4.7, 0], r: mr(sd, [0, 0, 0.18]), s: [0.45, 1.3, 1.35] }), 'skirt'),
  ...pair((sd, n) => rOnly('legs', n, { color: NAVY, limb: leg(sd) }, { p: [sd * 0.85, 3.65, 0.12], s: [1.2, 1.7, 1.4] }), 'thigh'),
  ...pair((sd, n) => rOnly('legs', n, { color: WHITE, limb: leg(sd) }, { p: [sd * 1.05, 3.75, 0.2], s: [0.85, 1.3, 1.42] }), 'thighPlate'),
  ...pair((sd, n) => rOnly('legs', n, { color: WHITE, limb: leg(sd) }, { p: [sd * 0.85, 1.6, 0.5], r: [0.06, 0, 0], s: [1.15, 1.9, 0.5] }), 'shin'),
  ...pair((sd, n) => rOnly('legs', n, { color: DARK, limb: leg(sd) }, { p: [sd * 1.38, 1.5, -0.05], s: [0.06, 1.3, 0.8] }), 'vent'),
  ...pair((sd, n) => rOnly('legs', n, { shape: 'wedge', color: GOLD, limb: leg(sd) }, { p: [sd * 0.85, 0.35, 1.5], s: [1.25, 0.5, 0.55] }), 'toe'),
  ...pair((sd, n) => rOnly('legs', n, { shape: 'cyl', color: DARK, limb: leg(sd) }, { p: [sd * 0.85, 0.45, -0.85], r: SPIN_X, s: [0.32, 0.5, 0.32] }), 'heel'),

  // ── 裝甲車的細節：圓輪、砲塔與砲管、擋風玻璃、大燈、飾條
  // 裝甲車的輪子：前四個裝到兩條小腿外側，最後兩個收起來
  ...[-1.5, 0, 1.5].flatMap((z, i) => pair((sd, n) => i < 2
    ? morph('arms', n, { shape: 'cyl', color: DARK, limb: leg(sd) }, { p: [sd * 1.15, 0.38, z], r: SPIN_Z, s: [0.38, 0.32, 0.38] }, { p: [sd * 1.45, 0.9 + i * 1.1, 0], r: SPIN_Z, s: [0.42, 0.3, 0.42] })
    : vOnly('arms', n, { shape: 'cyl', color: DARK }, { p: [sd * 1.15, 0.38, z], r: SPIN_Z, s: [0.38, 0.32, 0.38] }), `tire${i}`)),
  // 裝甲車的砲塔與砲管裝到右肩變成肩砲
  morph('arms', 'turret', { shape: 'cyl', color: NAVY }, { p: [0, 2.15, 0.3], s: [0.55, 0.35, 0.55] }, { p: [2.2, 9.55, 0], s: [0.5, 0.35, 0.5] }),
  morph('arms', 'cannon', { shape: 'cyl', color: DARK }, { p: [0, 2.2, 1.25], r: SPIN_X, s: [0.12, 1.6, 0.12] }, { p: [2.2, 9.65, 1.0], r: SPIN_X, s: [0.15, 2.0, 0.15] }),
  vOnly('arms', 'windshield', { shape: 'wedge', color: GLASS, glow: 'always' }, { p: [0, 1.45, 1.75], s: [1.8, 0.45, 0.55] }),
  ...pair((sd, n) => vOnly('arms', n, { color: '#fff6d8', glow: 'always' }, { p: [sd * 0.75, 0.95, 2.21], s: [0.32, 0.16, 0.04] }), 'headlight'),
  ...pair((sd, n) => vOnly('arms', n, { color: GOLD }, { p: [sd * 1.11, 0.95, 0], s: [0.03, 0.2, 4.0] }), 'trim'),
  // ── 機器人手臂與腹部：上臂、手肘、前臂護甲與刃、指節、肩甲上蓋與肩翼、腹肌線
  ...pair((sd, n) => rOnly('arms', n, { color: WHITE, limb: arm(sd, 'upper') }, { p: [sd * 2.15, 7.25, 0], s: [1.05, 1.5, 1.05] }), 'upperArm'),
  ...pair((sd, n) => rOnly('arms', n, { shape: 'cyl', color: GOLD, limb: arm(sd, 'upper') }, { p: [sd * 2.15, 6.35, 0], r: SPIN_Z, s: [0.5, 1.25, 0.5] }), 'elbow'),
  ...pair((sd, n) => rOnly('arms', n, { color: NAVY, limb: arm(sd, 'lower') }, { p: [sd * 2.15, 5.3, 0], s: [0.95, 2.0, 0.95] }), 'innerFore'),
  ...pair((sd, n) => rOnly('arms', n, { color: WHITE, limb: arm(sd, 'lower') }, { p: [sd * 2.15, 5.2, 0.08], s: [1.35, 1.8, 1.35] }), 'forearm'),
  ...pair((sd, n) => rOnly('arms', n, { shape: 'wedge', color: NAVY, limb: arm(sd, 'lower') }, { p: [sd * 2.9, 5.3, -0.1], r: [-Math.PI / 2, 0, 0], s: [0.22, 1.0, 1.7] }), 'blade'),
  ...pair((sd, n) => rOnly('arms', n, { color: GOLD, limb: arm(sd, 'lower') }, { p: [sd * 2.15, 5.95, 0.1], s: [1.42, 0.14, 1.42] }), 'cuff'),
  ...pair((sd, n) => rOnly('arms', n, { color: GOLD, limb: arm(sd, 'lower') }, { p: [sd * 2.15, 4.25, 0.62], s: [1.0, 0.3, 0.16] }), 'knuckle'),
  ...pair((sd, n) => rOnly('arms', n, { color: WHITE }, { p: [sd * 2.3, 8.95, 0], r: [0, 0, -0.22 * sd], s: [2.0, 0.5, 2.0] }), 'pauldron'),
  ...pair((sd, n) => rOnly('arms', n, { color: GOLD }, { p: [sd * 3.2, 8.7, 0], r: [0, 0, -0.22 * sd], s: [0.25, 0.65, 2.05] }), 'pauldronEdge'),
  ...pair((sd, n) => rOnly('arms', n, { shape: 'wedge', color: NAVY }, { p: [sd * 3.05, 9.35, -0.1], r: [-Math.PI / 2, 0, 0], s: [0.14, 0.9, 1.3] }), 'shoulderFin'),
  ...[5.85, 6.45].map((y, i) => rOnly('arms', `abLine${i}`, { color: DARK }, { p: [0, y, 0.76], s: [1.6, 0.06, 0.04] })),

  // ── 噴射機的細節：鼻錐、進氣口、雙引擎與尾焰、前翼、雙垂尾、翼上金條
  // 噴射機鼻錐變成頭盔上往前上方翹的角
  morph('head', 'noseCone', { shape: 'cone', color: WHITE }, { p: [0, 0.62, 2.55], r: SPIN_X, s: [0.32, 0.9, 0.32] }, { p: [0, 10.6, 0.55], r: [Math.PI / 2 - 0.7, 0, 0], s: [0.2, 0.8, 0.2] }),
  ...pair((sd, n) => vOnly('head', n, { color: DARK }, { p: [sd * 0.58, 0.5, 0.6], s: [0.3, 0.42, 1.0] }), 'intake'),
  // 噴射機的雙引擎變成背後推進器
  ...pair((sd, n) => morph('head', n, { shape: 'cyl', color: DARK }, { p: [sd * 0.33, 0.6, -2.05], r: SPIN_X, s: [0.25, 0.6, 0.25] }, { p: [sd * 0.75, 8.3, -1.3], r: SPIN_X, s: [0.36, 0.9, 0.36] }), 'engine'),
  ...pair((sd, n) => vOnly('head', n, { color: NAVY }, { p: [sd * 0.8, 0.72, 1.55], s: [0.75, 0.06, 0.4] }), 'canard'),
  ...pair((sd, n) => vOnly('head', n, { shape: 'wedge', color: NAVY }, { p: [sd * 0.5, 1.2, -1.75], r: [-Math.PI / 2, 0, 0.3 * sd], s: [0.08, 0.9, 0.85] }), 'tail'),
  ...pair((sd, n) => vOnly('head', n, { color: GOLD }, { p: [sd * 1.5, 0.62, -0.4], s: [0.9, 0.02, 1.4] }), 'wingStripe'),
  // ── 機器人胸口與頭：胸甲、核心金環、領口、脖子、頭盔、面罩、V 角、額頭寶石、背後推進器
  ...pair((sd, n) => rOnly('head', n, { color: NAVY }, { p: [sd * 1.22, 7.9, 0.45], s: [0.62, 1.9, 1.0] }), 'chestSide'),
  ...pair((sd, n) => rOnly('head', n, { color: WHITE }, { p: [sd * 0.62, 8.55, 0.92], r: [0, -0.18 * sd, 0], s: [1.05, 0.75, 0.3] }), 'pec'),
  vOnly('head', 'canopy', { shape: 'wedge', color: CORE, glow: 'always' }, { p: [0, 1.08, 1.25], s: [0.55, 0.38, 1.0] }),
  rOnly('head', 'core', { shape: 'cyl', color: CORE, glow: 'always', metal: false }, { p: [0, 8.0, 0.98], r: SPIN_X, s: [0.48, 0.16, 0.48] }),
  rOnly('head', 'coreRing', { shape: 'cyl', color: GOLD }, { p: [0, 8.0, 0.94], r: SPIN_X, s: [0.62, 0.14, 0.62] }),
  rOnly('head', 'collar', { color: GOLD }, { p: [0, 9.05, 0.05], s: [1.9, 0.25, 1.3] }),
  rOnly('head', 'neck', { shape: 'cyl', color: DARK }, { p: [0, 9.2, 0], s: [0.4, 0.5, 0.4] }),
  rOnly('head', 'helmet', { color: NAVY }, { p: [0, 10.3, -0.05], s: [1.45, 0.55, 1.3] }),
  ...pair((sd, n) => rOnly('head', n, { color: NAVY }, { p: [sd * 0.72, 9.75, -0.05], s: [0.16, 1.1, 1.2] }), 'cheek'),
  rOnly('head', 'mask', { shape: 'wedge', color: SILVER }, { p: [0, 9.5, 0.66], r: [Math.PI, 0, 0], s: [0.8, 0.42, 0.14] }),
  ...pair((sd, n) => rOnly('head', n, { shape: 'wedge', color: GOLD }, { p: [sd * 0.6, 10.75, 0.5], r: [0, 0, 0.55 * sd], s: [1.3, 0.2, 0.22] }), 'vFin'),
  rOnly('head', 'gem', { color: RED, glow: 'always' }, { p: [0, 10.38, 0.72], s: [0.28, 0.28, 0.08] }),
  ...pair((sd, n) => rOnly('head', n, { shape: 'cone', color: FLAME, glow: 'always' }, { p: [sd * 0.75, 8.3, -1.95], r: [-Math.PI / 2, 0, 0], s: [0.28, 0.6, 0.28] }), 'thrustFlame'),
  // 展開翅膀的金邊（上緣）與白羽（下緣）：沿翅膀方向，往翅膀的上側／下側各偏一點
  ...pair((sd, n) => { const th = sd > 0 ? 0.9 : Math.PI - 0.9, nx = sd > 0 ? -Math.sin(th) : Math.sin(th), ny = sd > 0 ? Math.cos(th) : -Math.cos(th); return rOnly('head', n, { color: GOLD }, { p: [sd * 2.75 + nx * 0.85, 11.1 + ny * 0.85, -1.6], r: [0, 0, th], s: [4.2, 0.28, 0.45] }); }, 'wingEdge'),
  ...pair((sd, n) => { const th = sd > 0 ? 0.9 : Math.PI - 0.9, nx = sd > 0 ? -Math.sin(th) : Math.sin(th), ny = sd > 0 ? Math.cos(th) : -Math.cos(th); return rOnly('head', n, { color: WHITE }, { p: [sd * 2.75 - nx * 0.7, 11.1 - ny * 0.7, -1.6], r: [0, 0, th], s: [3.4, 0.24, 0.55] }); }, 'wingFeather')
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

/** 擺姿勢到哪（0 立正、1 招牌姿勢）。 */
export const poseBlend = (tc: number) => smooth((tc - POSE_AT[0]) / (POSE_AT[1] - POSE_AT[0]));

/** 眼睛亮多少（0～1）。 */
export const eyesGlow = (tc: number) => smooth((tc - EYES_AT[0]) / (EYES_AT[1] - EYES_AT[0]));

/** 合體時三台先升到哪（機器人座標，載具原點）、朝哪（相對機器人朝向）：腳在原地、手在背後上方、頭胸在正上方。 */
export const FORMATION: Record<Role, { p: Vec3; heading: number }> = {
  legs: { p: [0, 0, 0], heading: 0 },
  arms: { p: [0, 6.5, -5], heading: 0 },
  head: { p: [0, 13, 1.5], heading: 0 }
};

/** 全部零件：變形的主體＋只屬於一個形態的細節。 */
export const PARTS: PartSpec[] = [...MORPH, ...DETAILS];

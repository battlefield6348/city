// 三軸合神的零件（S207 第 2 段，純資料與時間軸）：每塊零件同時記「載具時」（載具自己的座標）與「機器人時」（機器人的座標）的位置、角度、大小，
// 合體時照自己的時間窗在兩者之間內插。載具與機器人共用這一份，所以第 1 段的三台載具也是照「載具時」畫的。
// 座標：+z 朝前、y 朝上、原點在底部中央。每塊零件兩個形態都在：載具上的變到機器人身上，機器人自己的裝甲平常收在車身裡（`stow`）。機器人約 10.6 高（40 公尺）。
import type { Role } from './combiner';

export type Shape = 'box' | 'cone' | 'cyl' | 'wedge' | 'swept' | 'track' | 'flame' | 'taper' | 'dome' | 'frustum' | 'bevel' | 'bevelSide';
// wedge：上面從後往前斜下去的楔形（擋風玻璃、斜裝甲、V 角）
// swept：後掠翼的平面（x 是翼展、翼根在 −x；y 是弦長、前緣在 +y，翼尖只剩三成五、往後縮；z 是厚度）
// track：履帶（兩頭圓的長條，長 z、高 y 是 5:1 時兩頭剛好是半圓）
// flame：尾焰（圓錐尖朝 +y，疊加發光、會閃）
// bevel：四面往上斜收的裝甲車身（頂面窄、前後上緣倒角）；bevelSide：只有 +x 那側往上斜收（左右對半的車身，左邊那半繞 y 轉半圈）
// frustum：上面小一點的圓台（砲塔）；taper：往 +y 收窄的方塊（+y 那頭只剩三成五寬，機頭段）；dome：上半球（底在 y 0、往 +y 鼓，座艙罩）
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
const UP = -Math.PI / 2; // 繞 x 轉 −90 度：本來沿 +z 的長邊直立起來
const VERT: Vec3 = [Math.PI / 2, Math.PI / 2, 0]; // 後掠翼直立：翼展朝上、前緣朝前（垂直尾翼、背鰭）
/** 直立的後掠翼往外倒 0.3（雙垂尾）：右邊 sd 1、左邊 −1。 */
const CANT = (sd: number): Vec3 => (sd > 0 ? [Math.PI / 2, 1.2708, 0] : [-Math.PI / 2, 1.2708, -Math.PI]);

export const COMBINE = 15; // 合體動畫秒數
export const RISE = 3; // 三台先升到定位、變大
export const GROW = 2.5; // 載具變大幾倍（機器人比載具大很多）
// 三台同時變形（2026-11-30 使用者：不要腳、身體、頭一段一段來）
export const MORPH_AT: [number, number] = [3, 9.5];
export const LEGS_AT = MORPH_AT;
export const ARMS_AT = MORPH_AT;
export const HEAD_AT = MORPH_AT;
export const CHEST_AT: [number, number] = [8.5, 11.5]; // 鑽頭、砲塔這些別台的東西最後才裝上胸口與左手（身體成形之後）
export const EYES_AT: [number, number] = [12, 13]; // 眼睛亮起
export const SHOCK_AT = 12.5; // 落地衝擊波
export const TITLE_AT = 13; // 大字「合體完成」
/** 合體完成的招牌姿勢（使用者給的參考圖：雙腳張開、上臂往外抬、手肘彎起握拳舉在肩前、翅膀展開）：眼睛亮時擺好。 */
export const POSE_AT: [number, number] = [12.4, 13.6];
export const POSE = { shoulderZ: 1.3, shoulderX: 0.35, elbowZ: 2.0, elbowX: 0.6, hipZ: 0.2 }; // X 正的是往前（前臂舉起來時正的才在胸前）
export const PIVOT = { shoulder: [2.15, 8.25, 0] as Vec3, elbow: [2.15, 6.35, 0] as Vec3, hip: [0.85, 4.7, 0] as Vec3 }; // 右邊的，左邊 x 反過來


// 機器人才看得到的裝甲平常收在載具車身裡（使用者：不要載具的東西消掉、機器人憑空生成）：照它在機器人上的相對位置
// 對到車身裡同一個方位、縮小收著，合體時從車身裡伸出來、展開到定位。HULL 是車身（載具座標）、BODY 是那部位在機器人上的範圍。
const HULL: Record<Role, { c: Vec3; h: Vec3 }> = { legs: { c: [0, 0.9, 0], h: [0.9, 0.4, 1.8] }, arms: { c: [0, 0.85, 0], h: [1.0, 0.45, 2.0] }, head: { c: [0, 0.6, 0], h: [0.4, 0.3, 2.0] } };
const BODY: Record<Role, { c: Vec3; h: Vec3 }> = { legs: { c: [0, 3, 0], h: [1.8, 3, 1.6] }, arms: { c: [0, 6.8, 0], h: [3.3, 2.8, 1.3] }, head: { c: [0, 9.5, 0], h: [4.5, 2.5, 2] } };
const STOW = 0.22; // 收著時縮成幾倍
function stow(role: Role, r: Form): Form {
  const hull = HULL[role], body = BODY[role];
  const s = r.s.map((n, i) => Math.min(n * STOW, hull.h[i]! * 1.6)) as Vec3;
  const p = r.p.map((n, i) => {
    const room = Math.max(0, hull.h[i]! - s[i]! / 2);
    return hull.c[i]! + Math.max(-1, Math.min(1, (n - body.c[i]!) / body.h[i]!)) * room;
  }) as Vec3;
  return { p, s };
}

const MORPH: PartSpec[] = [
  // ── 腳：鑽頭戰車 → 腰與雙腿。兩條履帶立起來變成腿、車身變成腰、鑽頭裝到胸口、膝蓋腳掌從車身伸出
  { role: 'legs', name: 'pelvis', shape: 'bevel', color: WHITE, v: { p: [0, 0.9, 0], s: [2.0, 0.9, 3.8] }, r: { p: [0, 5.0, 0], s: [2.6, 1.2, 1.6] }, at: LEGS_AT },
  { role: 'legs', name: 'legL', limb: { kind: 'leg', side: -1, seg: 'upper' }, shape: 'track', color: DARK, v: { p: [-1.15, 0.4, 0], s: [0.55, 0.8, 4.0] }, r: { p: [-0.85, 2.4, 0], r: [UP, 0, 0], s: [1.0, 1.3, 4.4] }, at: LEGS_AT },
  { role: 'legs', name: 'legR', limb: { kind: 'leg', side: 1, seg: 'upper' }, shape: 'track', color: DARK, v: { p: [1.15, 0.4, 0], s: [0.55, 0.8, 4.0] }, r: { p: [0.85, 2.4, 0], r: [UP, 0, 0], s: [1.0, 1.3, 4.4] }, at: LEGS_AT },
  // 鑽頭戰車的鑽頭變成胸口正中間往前的鑽頭（使用者指定）；等頭胸扣上前後才裝上去
  { role: 'legs', name: 'drill', shape: 'cone', color: GOLD, metal: true, v: { p: [0, 0.9, 2.8], r: [Math.PI / 2, 0, 0], s: [0.8, 1.8, 0.8] }, r: { p: [0, 7.85, 1.75], r: [Math.PI / 2, 0, 0], s: [0.5, 1.5, 0.5] }, at: CHEST_AT },
  { role: 'legs', name: 'kneeL', limb: { kind: 'leg', side: -1, seg: 'upper' }, shape: 'box', color: GOLD, v: stow('legs', { p: [-0.85, 2.6, 0.75], s: [0.9, 0.8, 0.5] }), r: { p: [-0.85, 2.6, 0.75], s: [0.9, 0.8, 0.5] }, at: LEGS_AT },
  { role: 'legs', name: 'kneeR', limb: { kind: 'leg', side: 1, seg: 'upper' }, shape: 'box', color: GOLD, v: stow('legs', { p: [0.85, 2.6, 0.75], s: [0.9, 0.8, 0.5] }), r: { p: [0.85, 2.6, 0.75], s: [0.9, 0.8, 0.5] }, at: LEGS_AT },
  { role: 'legs', name: 'footL', limb: { kind: 'leg', side: -1, seg: 'upper' }, shape: 'box', color: WHITE, v: stow('legs', { p: [-0.85, 0.3, 0.35], s: [1.3, 0.6, 2.0] }), r: { p: [-0.85, 0.3, 0.35], s: [1.3, 0.6, 2.0] }, at: LEGS_AT },
  { role: 'legs', name: 'footR', limb: { kind: 'leg', side: 1, seg: 'upper' }, shape: 'box', color: WHITE, v: stow('legs', { p: [0.85, 0.3, 0.35], s: [1.3, 0.6, 2.0] }), r: { p: [0.85, 0.3, 0.35], s: [1.3, 0.6, 2.0] }, at: LEGS_AT },

  // ── 手：裝甲車從中間分成兩半轉到兩側變手臂，裝甲變腹部，金色肩甲扣上肩膀，輪子收起、長出拳頭
  { role: 'arms', name: 'armL', limb: { kind: 'arm', side: -1, seg: 'upper' }, shape: 'bevelSide', color: NAVY, v: { p: [-0.55, 0.8, 0], r: [0, Math.PI, 0], s: [1.1, 1.0, 4.4] }, r: { p: [-2.15, 7.3, 0], r: [UP, Math.PI, 0], s: [1.0, 1.0, 1.9] }, at: ARMS_AT },
  { role: 'arms', name: 'armR', limb: { kind: 'arm', side: 1, seg: 'upper' }, shape: 'bevelSide', color: NAVY, v: { p: [0.55, 0.8, 0], s: [1.1, 1.0, 4.4] }, r: { p: [2.15, 7.3, 0], r: [UP, 0, 0], s: [1.0, 1.0, 1.9] }, at: ARMS_AT },
  { role: 'arms', name: 'abdomen', shape: 'bevel', color: WHITE, v: { p: [0, 1.6, -0.6], s: [2.0, 0.6, 2.2] }, r: { p: [0, 6.45, 0], s: [1.9, 1.3, 1.25] }, at: ARMS_AT },
  { role: 'arms', name: 'shoulderL', shape: 'wedge', color: GOLD, v: { p: [-0.8, 2.0, -0.6], s: [0.7, 0.5, 0.9] }, r: { p: [-2.15, 8.3, 0], s: [1.6, 1.0, 1.7] }, at: ARMS_AT },
  { role: 'arms', name: 'shoulderR', shape: 'wedge', color: GOLD, v: { p: [0.8, 2.0, -0.6], s: [0.7, 0.5, 0.9] }, r: { p: [2.15, 8.3, 0], s: [1.6, 1.0, 1.7] }, at: ARMS_AT },
  { role: 'arms', name: 'fistL', limb: { kind: 'arm', side: -1, seg: 'lower' }, shape: 'box', color: WHITE, v: { p: [-0.5, 0.5, 2.25], s: [0.9, 0.25, 0.14] }, r: { p: [-2.15, 4.0, 0.1], s: [1.1, 1.0, 1.1] }, at: ARMS_AT },
  { role: 'arms', name: 'fistR', limb: { kind: 'arm', side: 1, seg: 'lower' }, shape: 'box', color: WHITE, v: { p: [0.5, 0.5, 2.25], s: [0.9, 0.25, 0.14] }, r: { p: [2.15, 4.0, 0.1], s: [1.1, 1.0, 1.1] }, at: ARMS_AT },
  // 裝甲車的紅色警示燈變成額頭寶石
  { role: 'arms', name: 'beacon', shape: 'box', color: RED, glow: 'always', v: { p: [0, 2.0, 1.2], s: [0.4, 0.2, 0.2] }, r: { p: [0, 10.38, 0.72], s: [0.28, 0.28, 0.08] }, at: CHEST_AT },

  // ── 頭胸：噴射機機身嵌進胸口、機翼往後摺成背翼、座艙變胸口核心、機頭翻起變頭盔角，長出臉與眼睛
  { role: 'head', name: 'chest', shape: 'bevel', color: WHITE, v: { p: [0, 0.6, -0.4], s: [0.9, 0.7, 3.4] }, r: { p: [0, 8.0, 0], s: [3.0, 2.0, 1.8] }, at: HEAD_AT },
  // 噴射機主翼左右兩片變成背後往上展開的大翅膀（θ 讓翼的 +x 往外上方：右 0.9、左 π − 0.9）
  // 載具時平放、前緣朝前；機器人時翼面朝前、往外上方張開（左邊先繞 y 轉半圈再張）
  ...([-1, 1] as const).map((sd): PartSpec => ({ role: 'head', name: sd < 0 ? 'wingL' : 'wingR', shape: 'swept', color: NAVY, v: { p: [sd * 1.6, 0.5, -0.55], r: [Math.PI / 2, sd > 0 ? 0 : Math.PI, 0], s: [2.5, 2.3, 0.1] }, r: { p: [sd * 2.75, 11.1, -1.6], r: [0, sd > 0 ? 0 : Math.PI, 0.9], s: [4.4, 2.4, 0.22] }, at: HEAD_AT })),
  { role: 'head', name: 'crest', shape: 'box', color: GOLD, v: stow('head', { p: [0, 10.55, 0.4], s: [0.5, 0.35, 0.3] }), r: { p: [0, 10.55, 0.4], s: [0.5, 0.35, 0.3] }, at: HEAD_AT },
  { role: 'head', name: 'fin', shape: 'swept', color: NAVY, v: { p: [0, 1.12, -1.45], r: VERT, s: [0.5, 0.9, 0.08] }, r: { p: [0, 9.6, -1.35], r: VERT, s: [1.6, 1.3, 0.25] }, at: HEAD_AT }, // 機背矮矮的背鰭，合體後變背包上的背鰭
  { role: 'head', name: 'face', shape: 'box', color: WHITE, v: stow('head', { p: [0, 9.75, 0.1], s: [1.3, 1.25, 1.1] }), r: { p: [0, 9.75, 0.1], s: [1.3, 1.25, 1.1] }, at: HEAD_AT },
  { role: 'head', name: 'eyes', shape: 'box', color: CORE, glow: 'eyes', v: stow('head', { p: [0, 9.92, 0.67], s: [0.95, 0.17, 0.06] }), r: { p: [0, 9.92, 0.67], s: [0.95, 0.17, 0.06] }, at: HEAD_AT }
];


// 細節零件：載具上的每一塊都變到機器人身上（morph）；機器人自己的裝甲收在車身裡（rOnly）
const WINDOW: Record<Role, [number, number]> = { legs: LEGS_AT, arms: ARMS_AT, head: HEAD_AT };
type Look = { shape?: Shape; color: string; glow?: 'always' | 'eyes'; metal?: boolean; limb?: Limb };
const arm = (side: 1 | -1, seg: 'upper' | 'lower'): Limb => ({ kind: 'arm', side, seg });
const leg = (side: 1 | -1): Limb => ({ kind: 'leg', side, seg: 'upper' });
/** 機器人的裝甲：平常收在車身裡（stow），合體時伸出來。 */
const rOnly = (role: Role, name: string, look: Look, r: Form, at: [number, number] = WINDOW[role]): PartSpec => ({ role, name, shape: look.shape ?? 'box', color: look.color, glow: look.glow, metal: look.metal ?? true, limb: look.limb, v: stow(role, r), r, at });
/** 載具上的零件換到機器人身上（同一塊變形過去）。 */
const morph = (role: Role, name: string, look: Look, v: Form, r: Form, at: [number, number] = WINDOW[role]): PartSpec => ({ role, name, shape: look.shape ?? 'box', color: look.color, glow: look.glow, metal: look.metal, limb: look.limb, v, r, at });
/** 左右一對（x 鏡射、繞 y、z 的角度反過來）。 */
const pair = (make: (side: 1 | -1, n: string) => PartSpec, name: string) => [make(-1, `${name}L`), make(1, `${name}R`)];
const m = (side: number, v: Vec3): Vec3 => [v[0] * side, v[1], v[2]];
const mr = (side: number, r: Vec3): Vec3 => [r[0], r[1] * side, r[2] * side];
const SPIN_X: Vec3 = [Math.PI / 2, 0, 0]; // 圓柱躺平、軸沿 z（噴嘴、砲管、鑽頭）
const SPIN_Z: Vec3 = [0, 0, Math.PI / 2]; // 圓柱軸沿 x（輪子、手肘）

export const DETAILS: PartSpec[] = [
  // ── 鑽頭戰車的細節：路輪、座艙、排氣管、金色飾條、鑽頭螺紋
  // 路輪：膝蓋外側、腳踝外側、髖關節、小腿後面（履帶的輪子跟著履帶變成的腿走）
  ...[-1.4, -0.5, 0.4, 1.3].flatMap((z, i) => pair((sd, n) => morph('legs', n, { shape: 'cyl', color: SILVER, limb: leg(sd) }, { p: [sd * 1.47, 0.4, z], r: SPIN_Z, s: [0.3, 0.1, 0.3] },
    ([{ p: [sd * 1.5, 2.6, 0.1], r: SPIN_Z, s: [0.42, 0.25, 0.42] }, { p: [sd * 1.45, 0.75, -0.2], r: SPIN_Z, s: [0.36, 0.25, 0.36] }, { p: [sd * 1.75, 4.85, 0], r: SPIN_Z, s: [0.5, 0.3, 0.5] }, { p: [sd * 0.85, 1.7, -0.55], r: SPIN_Z, s: [0.32, 0.7, 0.32] }] as Form[])[i]!), `roadWheel${i}`)),
  morph('legs', 'drillTip', { shape: 'cone', color: SILVER }, { p: [0, 0.9, 3.62], r: SPIN_X, s: [0.15, 0.35, 0.15] }, { p: [0, 7.85, 2.42], r: SPIN_X, s: [0.11, 0.28, 0.11] }, CHEST_AT),
  // 履帶上面的履齒：立起來後變成腿背的一條條肋
  ...[-1.4, -1.0, -0.6, -0.2, 0.2, 0.6, 1.0, 1.4].flatMap((z, i) => pair((sd, n) => morph('legs', n, { color: '#4a505c', limb: leg(sd) }, { p: [sd * 1.15, 0.82, z], s: [0.6, 0.06, 0.13] }, { p: [sd * 0.85, 2.4 + z * 1.1, -0.69], s: [1.05, 0.14, 0.08] }), `cleat${i}`)),
  // 履帶兩頭的主動輪（金色輪轂）：變成膝蓋與腳踝前面的關節蓋
  ...[-1.7, 1.7].flatMap((z, i) => pair((sd, n) => morph('legs', n, { shape: 'cyl', color: GOLD, limb: leg(sd) }, { p: [sd * 1.45, 0.4, z], r: SPIN_Z, s: [0.2, 0.08, 0.2] }, { p: [sd * 0.85, i ? 3.1 : 0.9, 0.62], r: SPIN_X, s: [0.25, 0.1, 0.25] }), `sprocket${i}`)),
  // 座艙玻璃變成腰帶正中間發光的扣環
  morph('legs', 'cockpit', { shape: 'wedge', color: GLASS, glow: 'always' }, { p: [0, 1.55, 0.9], s: [1.2, 0.45, 0.9] }, { p: [0, 5.75, 0.72], r: [-Math.PI / 2, 0, 0], s: [0.8, 0.12, 0.45] }),
  // 排氣管變成腳跟噴嘴
  ...pair((sd, n) => morph('legs', n, { shape: 'cyl', color: DARK, limb: leg(sd) }, { p: [sd * 0.6, 1.6, -1.6], s: [0.14, 0.7, 0.14] }, { p: [sd * 0.85, 0.45, -0.85], r: SPIN_X, s: [0.32, 0.5, 0.32] }), 'exhaust'),
  // 車身金條變成小腿正面的金線
  ...pair((sd, n) => morph('legs', n, { color: GOLD, limb: leg(sd) }, { p: [sd * 1.01, 1.05, 0], s: [0.04, 0.16, 3.4] }, { p: [sd * 0.85, 1.6, 0.77], s: [0.14, 1.5, 0.05] }), 'stripe'),
  ...[0.35, 0.8, 1.2].map((d, i) => morph('legs', `drillRing${i}`, { shape: 'cyl', color: SILVER }, { p: [0, 0.9, 2.15 + d], r: SPIN_X, s: [0.72 - d * 0.45, 0.12, 0.72 - d * 0.45] }, { p: [0, 7.85, 1.05 + d * 0.8], r: SPIN_X, s: [0.6 - d * 0.3, 0.12, 0.6 - d * 0.3] }, CHEST_AT)),
  // ── 第三輪細節（每塊都變到機器人身上）
  // 噴射機：翼尖航行燈（左紅右綠）→ 機器人翅膀尖端；機鼻空速管 → 頭右側天線；機背金線 → 胸口中線；機身面板線 → 胸口橫紋
  ...pair((sd, n) => morph('head', n, { color: sd < 0 ? RED : '#3dff6a', glow: 'always' }, { p: [sd * 2.86, 0.5, -1.35], s: [0.06, 0.07, 0.18] }, { p: [sd * 4.6, 12.3, -1.62], s: [0.22, 0.22, 0.22] }), 'navLight'),
  morph('head', 'pitot', { shape: 'cyl', color: SILVER }, { p: [0, 0.62, 3.1], r: SPIN_X, s: [0.02, 0.32, 0.02] }, { p: [0.85, 11.0, -0.25], s: [0.03, 1.1, 0.03] }),
  morph('head', 'spineStripe', { color: GOLD }, { p: [0, 0.97, -1.45], s: [0.1, 0.02, 1.2] }, { p: [0, 6.95, 0.93], s: [0.12, 0.9, 0.04] }),
  ...[0, 1].map((k) => morph('head', `panel${k}`, { color: DARK }, { p: [0, 0.955, -0.05 - k * 1.3], s: [0.62, 0.01, 0.03] }, { p: [0, 8.95 - k * 1.85, 0.92], s: [2.4, 0.04, 0.03] })),
  // 裝甲車：後照鏡 → 頭盔兩側的耳甲；車廂側扶手 → 上臂外側護條；後門 → 背板；砲塔機槍 → 左手第二根槍管；探照燈 → 左前臂的燈
  ...pair((sd, n) => morph('arms', n, { color: DARK }, { p: [sd * 1.2, 1.35, 1.3], s: [0.1, 0.14, 0.06] }, { p: [sd * 0.86, 9.95, -0.05], s: [0.12, 0.32, 0.42] }, CHEST_AT), 'mirror'),
  ...pair((sd, n) => morph('arms', n, { color: SILVER, limb: arm(sd, 'upper') }, { p: [sd * 0.83, 1.75, -0.6], s: [0.04, 0.04, 1.6] }, { p: [sd * 2.7, 7.3, 0], s: [0.05, 1.2, 0.05] }), 'rail'),
  morph('arms', 'rearDoor', { color: '#26345e' }, { p: [0, 0.8, -2.21], s: [0.8, 0.7, 0.03] }, { p: [0, 6.8, -0.66], s: [1.3, 0.9, 0.04] }),
  morph('arms', 'mg', { shape: 'cyl', color: DARK, limb: arm(-1, 'lower') }, { p: [0.22, 2.5, 0.4], r: SPIN_X, s: [0.025, 0.55, 0.025] }, { p: [-2.92, 4.4, 0.32], s: [0.05, 1.4, 0.05] }, CHEST_AT),
  morph('arms', 'spotlight', { color: '#fff6d8', glow: 'always', limb: arm(-1, 'lower') }, { p: [-0.42, 2.4, 0.42], s: [0.14, 0.1, 0.06] }, { p: [-3.2, 5.05, 0.3], s: [0.06, 0.2, 0.2] }, CHEST_AT),
  // 鑽頭戰車：鑽頭馬達座 → 骨盆正面的圓蓋；擋泥板上的工具箱 → 大腿外側的小箱；車頂艙蓋 → 後腰圓蓋；車身扶手 → 大腿正面護條；天線 → 背包天線
  morph('legs', 'drillMotor', { shape: 'cyl', color: DARK }, { p: [0, 0.9, 1.8], r: SPIN_X, s: [0.5, 0.3, 0.5] }, { p: [0, 5.0, 0.82], r: SPIN_X, s: [0.35, 0.12, 0.35] }),
  ...pair((sd, n) => morph('legs', n, { shape: 'bevel', color: GOLD, limb: leg(sd) }, { p: [sd * 1.15, 1.03, -1.15], s: [0.42, 0.22, 0.55] }, { p: [sd * 1.55, 3.6, -0.3], s: [0.22, 0.6, 0.6] }), 'toolbox'),
  morph('legs', 'hatch', { shape: 'cyl', color: DARK }, { p: [0, 1.36, -0.7], s: [0.3, 0.04, 0.3] }, { p: [0, 5.0, -0.82], r: SPIN_X, s: [0.35, 0.05, 0.35] }),
  ...pair((sd, n) => morph('legs', n, { color: SILVER, limb: leg(sd) }, { p: [sd * 0.78, 1.26, 0], s: [0.04, 0.04, 1.8] }, { p: [sd * 0.85, 3.7, 0.84], s: [0.05, 1.0, 0.05] }), 'grab'),
  morph('legs', 'mast', { shape: 'cyl', color: DARK }, { p: [0.55, 1.85, -1.3], s: [0.02, 1.0, 0.02] }, { p: [0.4, 10.1, -1.65], s: [0.03, 1.2, 0.03] }, CHEST_AT),
  // ── 機器人下半身：大腿、膝、小腿裝甲、腳尖、腳跟噴嘴、腰、側裙甲、胯下 V
  rOnly('legs', 'waist', { color: GOLD }, { p: [0, 5.75, 0], s: [2.0, 0.35, 1.35] }),
  rOnly('legs', 'crotch', { shape: 'wedge', color: GOLD }, { p: [0, 4.3, 0.62], r: [Math.PI, 0, 0], s: [0.7, 0.8, 0.3] }),
  ...pair((sd, n) => rOnly('legs', n, { color: NAVY }, { p: [sd * 1.5, 4.7, 0], r: mr(sd, [0, 0, 0.18]), s: [0.45, 1.3, 1.35] }), 'skirt'),
  ...pair((sd, n) => rOnly('legs', n, { color: NAVY, limb: leg(sd) }, { p: [sd * 0.85, 3.65, 0.12], s: [1.2, 1.7, 1.4] }), 'thigh'),
  // 履帶上面的白色擋泥板變成大腿外側的裝甲；車頭燈變成膝蓋燈；車尾散熱格柵變成後腰的格柵
  ...pair((sd, n) => morph('legs', n, { color: WHITE, limb: leg(sd) }, { p: [sd * 1.15, 0.9, 0.1], s: [0.66, 0.06, 3.3] }, { p: [sd * 1.05, 3.75, 0.2], s: [0.85, 1.3, 1.42] }), 'thighPlate'),
  ...pair((sd, n) => morph('legs', n, { color: '#fff6d8', glow: 'always', limb: leg(sd) }, { p: [sd * 0.72, 1.12, 1.91], s: [0.24, 0.12, 0.04] }, { p: [sd * 0.85, 2.75, 1.01], s: [0.3, 0.1, 0.04] }), 'lamp'),
  morph('legs', 'radiator', { color: DARK }, { p: [0, 1.0, -1.91], s: [1.3, 0.4, 0.04] }, { p: [0, 5.75, -0.69], s: [1.4, 0.25, 0.04] }),
  ...pair((sd, n) => rOnly('legs', n, { color: WHITE, limb: leg(sd) }, { p: [sd * 0.85, 1.6, 0.5], r: [0.06, 0, 0], s: [1.15, 1.9, 0.5] }), 'shin'),
  // 噴射機主翼後緣的襟翼（深色）：合體後變小腿外側的散熱鰭
  ...pair((sd, n) => morph('head', n, { color: DARK, limb: leg(sd) }, { p: [sd * 1.6, 0.56, -1.6], s: [2.2, 0.03, 0.18] }, { p: [sd * 1.38, 1.5, -0.05], s: [0.06, 1.3, 0.8] }), 'flap'),
  ...pair((sd, n) => rOnly('legs', n, { shape: 'wedge', color: GOLD, limb: leg(sd) }, { p: [sd * 0.85, 0.35, 1.5], s: [1.25, 0.5, 0.55] }), 'toe'),

  // ── 裝甲車的細節：圓輪、砲塔與砲管、擋風玻璃、大燈、飾條
  // 裝甲車的輪子：前排變手肘關節、中排變肩膀後面的輪、後排變手腕外側的滾輪
  ...[-1.5, 0, 1.5].flatMap((z, i) => pair((sd, n) => morph('arms', n, { shape: 'cyl', color: DARK, limb: arm(sd, i === 1 ? 'upper' : 'lower') }, { p: [sd * 1.15, 0.38, z], r: SPIN_Z, s: [0.38, 0.32, 0.38] },
    ([{ p: [sd * 2.15, 6.35, 0], r: SPIN_Z, s: [0.5, 1.25, 0.5] }, { p: [sd * 2.3, 8.3, -1.05], r: SPIN_Z, s: [0.45, 0.3, 0.45] }, { p: [sd * 2.95, 4.6, 0], r: SPIN_Z, s: [0.32, 0.22, 0.32] }] as Form[])[i]!), `tire${i}`)),
  // 輪轂（銀色）跟著輪子走，貼在外側
  ...[-1.5, 0, 1.5].flatMap((z, i) => pair((sd, n) => morph('arms', n, { shape: 'cyl', color: SILVER, limb: arm(sd, i === 1 ? 'upper' : 'lower') }, { p: [sd * 1.32, 0.38, z], r: SPIN_Z, s: [0.18, 0.04, 0.18] },
    ([{ p: [sd * 2.82, 6.35, 0], r: SPIN_Z, s: [0.25, 0.05, 0.25] }, { p: [sd * 2.47, 8.3, -1.05], r: SPIN_Z, s: [0.22, 0.05, 0.22] }, { p: [sd * 3.08, 4.6, 0], r: SPIN_Z, s: [0.16, 0.05, 0.16] }] as Form[])[i]!), `hub${i}`)),
  // 裝甲車的砲塔與砲管變成左手前臂外側的手砲（使用者指定），砲口順著前臂往拳頭那頭
  morph('arms', 'turret', { shape: 'frustum', color: NAVY, limb: arm(-1, 'lower') }, { p: [0, 2.15, 0.3], s: [0.6, 0.38, 0.6] }, { p: [-2.95, 5.4, 0], r: SPIN_Z, s: [0.55, 0.45, 0.55] }, CHEST_AT),
  // 砲盾（砲管根部的方形護盾）與砲塔頂的指揮塔
  // 車頂兩側各兩根煙幕彈發射管（斜向前上）：合體後變成肩甲後面的排氣管
  ...[0, 1].flatMap((k) => pair((sd, n) => morph('arms', n, { shape: 'cyl', color: DARK }, { p: [sd * (0.65 + k * 0.22), 2.3, -0.2], r: [0.7, 0, 0], s: [0.07, 0.3, 0.07] }, { p: [sd * (2.0 + k * 0.35), 9.1, -0.95], r: [-0.4, 0, 0], s: [0.1, 0.5, 0.1] }), `smoke${k}`)),
  morph('arms', 'mantlet', { color: '#26345e', limb: arm(-1, 'lower') }, { p: [0, 2.2, 0.82], s: [0.42, 0.3, 0.22] }, { p: [-3.05, 5.05, 0], s: [0.42, 0.24, 0.42] }, CHEST_AT),
  morph('arms', 'cupola', { shape: 'cyl', color: DARK, limb: arm(-1, 'lower') }, { p: [-0.22, 2.4, 0.15], s: [0.14, 0.12, 0.14] }, { p: [-3.25, 5.7, 0], r: SPIN_Z, s: [0.18, 0.12, 0.18] }, CHEST_AT),
  morph('arms', 'cannon', { shape: 'cyl', color: DARK, limb: arm(-1, 'lower') }, { p: [0, 2.2, 1.25], r: SPIN_X, s: [0.12, 1.6, 0.12] }, { p: [-3.05, 4.3, 0], s: [0.16, 2.4, 0.16] }, CHEST_AT),
  // 擋風玻璃變成腹部的發光窗；大燈變成肩甲正面的燈；金條變成前臂護腕
  morph('arms', 'windshield', { shape: 'wedge', color: GLASS, glow: 'always' }, { p: [0, 1.45, 1.75], s: [1.8, 0.45, 0.55] }, { p: [0, 6.15, 0.68], r: [-Math.PI / 2, 0, 0], s: [1.3, 0.1, 0.35] }),
  ...pair((sd, n) => morph('arms', n, { color: '#fff6d8', glow: 'always' }, { p: [sd * 0.75, 0.95, 2.21], s: [0.32, 0.16, 0.04] }, { p: [sd * 2.3, 8.85, 1.02], s: [0.45, 0.18, 0.05] }), 'headlight'),
  ...pair((sd, n) => morph('arms', n, { color: GOLD, limb: arm(sd, 'lower') }, { p: [sd * 1.13, 1.0, 0], s: [0.07, 0.06, 3.6] }, { p: [sd * 2.15, 5.95, 0.1], s: [1.42, 0.14, 1.42] }), 'trim'),
  // ── 機器人手臂與腹部：上臂、手肘、前臂護甲與刃、指節、肩甲上蓋與肩翼、腹肌線
  ...pair((sd, n) => rOnly('arms', n, { color: WHITE, limb: arm(sd, 'upper') }, { p: [sd * 2.15, 7.25, 0], s: [1.05, 1.5, 1.05] }), 'upperArm'),
  ...pair((sd, n) => rOnly('arms', n, { color: NAVY, limb: arm(sd, 'lower') }, { p: [sd * 2.15, 5.3, 0], s: [0.95, 2.0, 0.95] }), 'innerFore'),
  ...pair((sd, n) => rOnly('arms', n, { color: WHITE, limb: arm(sd, 'lower') }, { p: [sd * 2.15, 5.2, 0.08], s: [1.35, 1.8, 1.35] }), 'forearm'),
  // 裝甲車兩側的側裙甲變成前臂外側的刃
  ...pair((sd, n) => morph('arms', n, { color: '#26345e', limb: arm(sd, 'lower') }, { p: [sd * 1.13, 0.86, 0], s: [0.06, 0.22, 3.6] }, { p: [sd * 2.9, 5.3, -0.1], s: [0.16, 1.7, 1.0] }), 'blade'),
  // 車尾備胎變成背後的圓盾；尾燈變成腳尖的紅燈；天線變成頭側的天線
  morph('arms', 'spare', { shape: 'cyl', color: DARK }, { p: [0, 1.0, -2.3], r: SPIN_X, s: [0.34, 0.16, 0.34] }, { p: [0, 6.8, -0.78], r: SPIN_X, s: [0.5, 0.12, 0.5] }),
  ...pair((sd, n) => morph('arms', n, { color: RED, glow: 'always' }, { p: [sd * 0.8, 1.0, -2.21], s: [0.26, 0.14, 0.04] }, { p: [sd * 0.85, 0.45, 1.79], s: [0.32, 0.1, 0.04] }), 'tailLight'),
  morph('arms', 'antenna', { shape: 'cyl', color: DARK }, { p: [-0.85, 2.6, -1.6], s: [0.02, 1.2, 0.02] }, { p: [-0.85, 11.0, -0.25], s: [0.03, 1.1, 0.03] }, CHEST_AT),
  // 裝甲車車頭兩個金色拖車鉤：合體後變拳頭的指節
  ...pair((sd, n) => morph('arms', n, { color: GOLD, limb: arm(sd, 'lower') }, { p: [sd * 0.5, 0.42, 2.27], s: [0.16, 0.14, 0.1] }, { p: [sd * 2.15, 4.25, 0.62], s: [1.0, 0.3, 0.16] }), 'knuckle'),
  ...pair((sd, n) => rOnly('arms', n, { color: WHITE }, { p: [sd * 2.3, 8.95, 0], r: [0, 0, -0.22 * sd], s: [2.0, 0.5, 2.0] }), 'pauldron'),
  ...pair((sd, n) => rOnly('arms', n, { color: GOLD }, { p: [sd * 3.2, 8.7, 0], r: [0, 0, -0.22 * sd], s: [0.25, 0.65, 2.05] }), 'pauldronEdge'),
  ...[5.85, 6.45].map((y, i) => rOnly('arms', `abLine${i}`, { color: DARK }, { p: [0, y, 0.76], s: [1.6, 0.06, 0.04] })),

  // ── 噴射機的細節：鼻錐、進氣口、雙引擎與尾焰、前翼、雙垂尾、翼上金條
  // 噴射機鼻錐變成頭盔上往前上方翹的角
  // 機頭段（往前收窄）接到鼻錐：合體後翻到背後變背包
  morph('head', 'noseSection', { shape: 'taper', color: WHITE }, { p: [0, 0.6, 1.75], r: SPIN_X, s: [0.9, 0.9, 0.7] }, { p: [0, 9.1, -1.25], r: [-Math.PI / 2, 0, 0], s: [1.3, 0.8, 0.9] }),
  // 座艙後面的機背隆起：變成脖子後面的護頸
  morph('head', 'spine', { shape: 'wedge', color: WHITE }, { p: [0, 1.02, -0.5], r: [0, Math.PI, 0], s: [0.42, 0.2, 1.7] }, { p: [0, 9.3, -0.55], s: [1.0, 0.5, 0.4] }),
  // 翼下兩枚飛彈（白彈身、紅彈頭）：合體後裝到兩邊肩甲上面朝前
  ...pair((sd, n) => morph('head', n, { shape: 'cyl', color: WHITE }, { p: [sd * 1.75, 0.38, -0.3], r: SPIN_X, s: [0.07, 0.9, 0.07] }, { p: [sd * 2.3, 9.4, 0.15], r: SPIN_X, s: [0.1, 1.1, 0.1] }), 'missile'),
  ...pair((sd, n) => morph('head', n, { shape: 'cone', color: RED }, { p: [sd * 1.75, 0.38, 0.25], r: SPIN_X, s: [0.07, 0.2, 0.07] }, { p: [sd * 2.3, 9.4, 0.82], r: SPIN_X, s: [0.1, 0.25, 0.1] }), 'missileTip'),
  ...pair((sd, n) => morph('head', n, { color: DARK }, { p: [sd * 1.75, 0.46, -0.3], s: [0.04, 0.1, 0.5] }, { p: [sd * 2.3, 9.28, 0.15], s: [0.06, 0.1, 0.7] }), 'pylon'),
  morph('head', 'noseCone', { shape: 'cone', color: WHITE }, { p: [0, 0.62, 2.55], r: SPIN_X, s: [0.32, 0.9, 0.32] }, { p: [0, 10.6, 0.55], r: [Math.PI / 2 - 0.7, 0, 0], s: [0.2, 0.8, 0.2] }),
  // 進氣口變成胸口兩側的散熱口
  ...pair((sd, n) => morph('head', n, { color: DARK }, { p: [sd * 0.58, 0.5, 0.6], s: [0.3, 0.42, 1.0] }, { p: [sd * 1.22, 7.35, 0.97], s: [0.45, 0.55, 0.06] }), 'intake'),
  // 噴射機的雙引擎變成背後推進器
  ...pair((sd, n) => morph('head', n, { shape: 'cyl', color: '#3a404b' }, { p: [sd * 0.3, 0.55, -1.75], r: SPIN_X, s: [0.22, 1.2, 0.22] }, { p: [sd * 0.75, 8.3, -1.3], r: SPIN_X, s: [0.36, 0.9, 0.36] }), 'engine'),
  // 引擎尾端的噴嘴外罩（往後收一點）與兩圈金屬環
  ...pair((sd, n) => morph('head', n, { shape: 'taper', color: SILVER }, { p: [sd * 0.3, 0.55, -2.45], r: [-Math.PI / 2, 0, 0], s: [0.46, 0.25, 0.46] }, { p: [sd * 0.75, 8.3, -1.85], r: [-Math.PI / 2, 0, 0], s: [0.72, 0.22, 0.72] }), 'nozzleCap'),
  ...[0, 1].flatMap((k) => pair((sd, n) => morph('head', n, { shape: 'cyl', color: SILVER }, { p: [sd * 0.3, 0.55, -1.35 - k * 0.5], r: SPIN_X, s: [0.235, 0.05, 0.235] }, { p: [sd * 0.75, 8.3, -1.0 - k * 0.4], r: SPIN_X, s: [0.38, 0.06, 0.38] }), `engineBand${k}`)),
  // 噴嘴內圈的亮環，跟著引擎變成推進器噴口
  ...pair((sd, n) => morph('head', n, { shape: 'cyl', color: FLAME, glow: 'always' }, { p: [sd * 0.3, 0.55, -2.58], r: SPIN_X, s: [0.16, 0.03, 0.16] }, { p: [sd * 0.75, 8.3, -1.97], r: SPIN_X, s: [0.26, 0.03, 0.26] }), 'nozzle'),
  // 尾焰：亮黃的內焰加橘色外焰，尖端朝後、一直閃；合體後變成背後推進器的火焰
  ...pair((sd, n) => morph('head', n, { shape: 'flame', color: '#ffe07a' }, { p: [sd * 0.3, 0.55, -3.0], r: [-Math.PI / 2, 0, 0], s: [0.14, 0.85, 0.14] }, { p: [sd * 0.75, 8.3, -2.4], r: [-Math.PI / 2, 0, 0], s: [0.2, 0.85, 0.2] }), 'flameCore'),
  ...pair((sd, n) => morph('head', n, { shape: 'flame', color: FLAME }, { p: [sd * 0.3, 0.55, -3.2], r: [-Math.PI / 2, 0, 0], s: [0.22, 1.3, 0.22] }, { p: [sd * 0.75, 8.3, -2.65], r: [-Math.PI / 2, 0, 0], s: [0.32, 1.3, 0.32] }), 'flameOuter'),
  // 前翼變成頭盔兩側的護頰；雙垂尾變成肩膀上的尖翼；翼上金條變成頭盔的 V 角
  ...pair((sd, n) => morph('head', n, { shape: 'swept', color: NAVY }, { p: [sd * 0.75, 0.7, 1.45], r: [Math.PI / 2, sd > 0 ? 0 : Math.PI, 0], s: [0.65, 0.6, 0.05] }, { p: [sd * 0.72, 9.75, -0.05], r: [0, sd > 0 ? -Math.PI / 2 : Math.PI / 2, 0], s: [1.1, 1.2, 0.16] }), 'canard'),
  ...pair((sd, n) => morph('head', n, { shape: 'swept', color: NAVY }, { p: [sd * 0.45, 1.35, -1.65], r: CANT(sd), s: [1.0, 1.0, 0.06] }, { p: [sd * 3.05, 9.6, -0.1], r: CANT(sd), s: [1.0, 1.4, 0.14] }), 'tail'),
  ...pair((sd, n) => morph('head', n, { shape: 'wedge', color: GOLD }, { p: [sd * 1.25, 0.56, -0.5], s: [0.7, 0.02, 1.1] }, { p: [sd * 0.6, 10.75, 0.5], r: [0, 0, 0.55 * sd], s: [1.3, 0.2, 0.22] }), 'wingStripe'),
  // ── 機器人胸口與頭：胸甲、核心金環、領口、脖子、頭盔、面罩、V 角、額頭寶石、背後推進器
  ...pair((sd, n) => rOnly('head', n, { color: NAVY }, { p: [sd * 1.22, 7.9, 0.45], s: [0.62, 1.9, 1.0] }), 'chestSide'),
  ...pair((sd, n) => rOnly('head', n, { color: WHITE }, { p: [sd * 0.62, 8.55, 0.92], r: [0, -0.18 * sd, 0], s: [1.05, 0.75, 0.3] }), 'pec'),
  // 座艙罩變成胸口發光核心（鑽頭從核心中間伸出來）
  morph('head', 'canopy', { shape: 'dome', color: CORE, glow: 'always' }, { p: [0, 0.95, 0.6], s: [0.3, 0.3, 0.75] }, { p: [0, 7.85, 0.9], r: SPIN_X, s: [0.55, 0.14, 0.55] }),
  // 鑽頭戰車鑽頭根部的金色護圈：變成胸口核心外圈
  morph('legs', 'drillCollar', { shape: 'cyl', color: GOLD }, { p: [0, 0.9, 1.97], r: SPIN_X, s: [0.6, 0.18, 0.6] }, { p: [0, 7.85, 0.94], r: SPIN_X, s: [0.72, 0.14, 0.72] }, CHEST_AT),
  rOnly('head', 'collar', { color: GOLD }, { p: [0, 9.05, 0.05], s: [1.9, 0.25, 1.3] }),
  rOnly('head', 'neck', { shape: 'cyl', color: DARK }, { p: [0, 9.2, 0], s: [0.4, 0.5, 0.4] }),
  rOnly('head', 'helmet', { color: NAVY }, { p: [0, 10.3, -0.05], s: [1.45, 0.55, 1.3] }),
  // 裝甲車水箱護罩變成面罩
  morph('arms', 'grille', { shape: 'wedge', color: SILVER }, { p: [0, 0.75, 2.22], r: [-Math.PI / 2, 0, 0], s: [0.9, 0.06, 0.3] }, { p: [0, 9.5, 0.66], r: [Math.PI, 0, 0], s: [0.8, 0.42, 0.14] }, CHEST_AT),
  // 展開翅膀的金邊（上緣）與白羽（下緣）：沿翅膀方向，往翅膀的上側／下側各偏一點
  // 翅膀後面一片大一點的金色翼（邊緣露出來像金邊）、下面再一片往下張的白色副翼
  ...pair((sd, n) => rOnly('head', n, { shape: 'swept', color: GOLD }, { p: [sd * 2.75, 11.1, -1.72], r: [0, sd > 0 ? 0 : Math.PI, 0.9], s: [4.75, 2.75, 0.12] }), 'wingEdge'),
  ...pair((sd, n) => rOnly('head', n, { shape: 'swept', color: WHITE }, { p: [sd * 2.4, 9.9, -1.85], r: [0, sd > 0 ? 0 : Math.PI, 0.35], s: [3.4, 1.9, 0.14] }), 'wingFeather')
];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => { const c = clamp01(v); return c * c * (3 - 2 * c); };
const empty = (s: Vec3) => s.every((n) => n === 0);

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

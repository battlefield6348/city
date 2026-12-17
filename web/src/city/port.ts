// 軍港與停泊的軍艦（S140，規格 docs/designs/2026-11-16-sea-extension.md §4.5；純函式，不碰 Three.js）。
// 位置照 seaLayout 的 port（沙灘靠軍事基地那一端，2026-11-16 使用者決定）：陸地那三面圍籬（靠外環那一頭留大門），
// 圍籬兩頭一路伸進淺水區外緣（不然從水裡繞得過去）、四角哨塔（夜裡探照燈）、靠岸那片放貨櫃；軍艦固定停在軍港前面的海上，
// 從岸邊一條舷梯走上後甲板（甲板固定不動，照高度函式加範圍就好，不用 rail.ts 那套移動平台）。
// 軍艦用現成模型（使用者原則：城市不要自己拼幾何）：Poly Pizza「low poly battleship」，下面 SHIP 的甲板範圍是照那個模型量的。
// S146：有軍事基地時跟它合成一個基地（基地朝海那面牆拆掉、圍籬從基地角圍到海、沒有自己的大門），陸地整片鋪成水泥碼頭，岸邊有吊車、倉庫、海軍司令部。
// 座標同 beach.ts：u 沿岸（beachLat）、d 往海（beach.out）；海的那一邊都跟軸平行，所以圍籬、貨櫃的方框照樣跟軸平行。
import { beachWorld, sandAt, SEA_DROP, SHALLOW_W, shoreAt, slopeAt, type Beach } from './beach';
import { seaLayout, type SeaLayout } from './seaLayout';
import type { Suburbs } from './suburbs';
import type { Box, Point } from './walk';

/**
 * 軍艦模型（模型原本的座標，未縮放）：船頭朝 −z、船尾 +z、y 往上（龍骨約 −0.2）。
 * 後甲板 y 1.48，從後主砲塔座（z 5.3）到船尾，半寬照甲板外緣幾個點（z → 半寬）內插；中段整個是艦橋與副砲，前甲板走不過去，只開放後甲板。
 */
export const SHIP = {
  file: 'battleship.glb',
  zMin: -26.88, // 船頭
  zMax: 15.39, // 船尾
  beam: 4.99, // 最寬處半寬（含舷側副砲）
  deckY: 1.48,
  waterline: 0.55, // 吃水線在模型的哪個高度
  deckFrom: 5.45, // 後甲板前緣（後主砲塔座的牆）
  deckEdge: [[4.31, 3.26], [6.67, 3.1], [9.32, 2.9], [11.74, 2.69], [14.4, 2.43], [15.15, 1.22], [15.39, 0]] as const,
  gangZ: 9.5, // 舷梯接在後甲板哪裡
  hull: 3.15 // 舷梯那裡的船殼半寬（舷牆外緣）
} as const;
// 後主砲塔（S146 使用者：現代軍艦配古董加農砲不協調 → 改用模型自己的砲塔當艦砲）：這幾塊從船身切出來會轉；
// 砲座圓心（模型 x、z）是轉軸，砲管以耳軸（模型 y、z）抬仰角；模型原本砲塔朝船尾偏右舷，載入時照砲管位置量出來轉正
export const SHIP_TURRET = { house: ['polySurface153'], barrels: ['polySurface149', 'polySurface150', 'polySurface151', 'polySurface152'], pivot: { x: 0, z: 3.27 }, trunnion: { y: 2.72, z: 4.05 }, operator: 7 } as const;
// 舷側八門防空砲（2026-11-17 使用者要防空砲手同時操控）：左舷四門照模型（砲座、砲管、砲口）；右舷模型只有一門有砲管，
// 統一用同一列左舷的砲管、砲口鏡射過去（右舷原本的砲管、砲口丟掉），這幾塊從船身切出來會轉
const L = (h: number, b: number, t: number) => ({ house: `polySurface${h}`, barrel: `polySurface${b}`, tip: `polySurface${t}` });
export const SHIP_AA = {
  left: [L(138, 136, 137), L(141, 139, 140), L(144, 142, 143), L(147, 145, 146)],
  right: ['polySurface284', 'polySurface287', 'polySurface290', 'polySurface293'], // 第 i 門用 left[i] 的砲管鏡射
  drop: ['polySurface302', 'polySurface303', 'polySurface304', 'polySurface305', 'polySurface306', 'polySurface307', 'polySurface308', 'polySurface309']
} as const;
export const SHIP_LEN = 24; // 遊戲裡多長（約 90 公尺；S146 使用者要求從 48 縮一半：其他大型載具都縮小過，郵輪 10.6，48 時軍艦看起來是郵輪的四倍半）
export const SHIP_SCALE = SHIP_LEN / (SHIP.zMax - SHIP.zMin);
export const SHIP_CLEAR = 1.5; // 船殼最寬處到淺水區外緣（走路涉水碰不到船）
export const GANG_W = 1.1; // 舷梯寬
export const GANG_ROOT = 1.5; // 舷梯岸上那頭在海岸線往陸地多少
export const GANG_ONTO = 0.9; // 舷梯伸上甲板多少
export const BOARD_STEP = 0.45; // 腳下離舷梯、甲板這麼近（或更高）才算站上去（底下涉水的人不會被吸上去）

export const FENCE_IN = 1.5; // 陸地那面圍籬在沙灘內緣（平均）往陸地多少
export const FENCE_T = 0.15; // 圍籬厚
export const FENCE_SEA = 0.6; // 圍籬兩頭伸到淺水區外緣再往外多少
export const GATE_W = 2; // 大門寬
export const TOWER_SCALE = 0.5; // Pirate Kit 的 tower-base（高 2）上面疊 tower-watch（高 2.8），寬 3.2，縮多少
export const TOWER_BASE_H = 2; // tower-base 原本多高（tower-watch 疊在它上面）
export const TOWER_HALF = 0.8; // 哨塔占地半邊
export const TOWER_TOP = 2.1; // 探照燈裝在多高（瞭望台的窗口；塔頂約 2.4）
// 海面高（同 beachModel.ts 的 WATER_Y；那邊會拉 Three.js，純函式這裡照同一條式子）
export const WATER_Y = 0.06 - SEA_DROP;
export const CONTAINER = { w: 0.9, l: 1.8, h: 0.72 } as const; // 貨櫃（Watercraft Kit 縮 0.65）
// 水泥碼頭（S146 使用者要求美化、跟基地合併）：合併後基地朝海那面到岸壁整片是平的水泥地，岸壁在淺水區最外面那條線（沿岸取最遠的，直的）
export const QUAY_Y = 0; // 碼頭面高（同陸地）
export const QUAY_GAP = 0.5; // 岸壁到船殼最寬處
const GANG_ON_QUAY = 0.15; // 舷梯岸上那頭搭在碼頭上多少（從岸壁才往下降到甲板；審查抓到原本從碼頭上 2.6 就開始降，那段比碼頭面低、人陷進水泥）
export const CRANE = { gauge: 2.6, span: 2.2, h: 3.4, boom: 5, leg: 0.22 } as const; // 港口門形吊車（方塊拼，S146 使用者同意：找不到 CC0／CC-BY 模型）：兩腳沿岸距、跨距（垂直岸壁）、橫樑高、吊臂往海伸多長、腳粗
export const WAREHOUSE = { l: 4.6, w: 2, h: 1.8 } as const; // 倉庫（Kenney City Kit Industrial building-s 放大）：長（沿岸）、深、高
export const HQ = { l: 4, w: 2.4, h: 3.2 } as const; // 海軍司令部（同包 building-a 放大）

export type CargoKind = 'container-a' | 'container-b' | 'container-c' | 'pile-a' | 'pile-b';
export interface Cargo {
  kind: CargoKind;
  x: number;
  z: number;
  y: number; // 底部高度（疊第二層的是下面那個的頂）
  heading: number; // 長邊方向（0 朝 +z）
  pitch: number; // 順著沙灘坡往海那邊低多少（弧度）
}
export interface Ship {
  x: number; // 模型原點的世界座標
  z: number;
  y: number; // 模型原點的高度（吃水線在海面）
  heading: number; // 模型 +z（船尾）朝向，0 朝 +z
  scale: number;
  side: 1 | -1; // 靠岸那一舷是模型的 +x（1）還是 −x
  deckY: number; // 後甲板的世界高度
  docked: boolean; // 停在碼頭（S147 軍艦會開：開走時舷梯收起、甲板跟著船走；warship.ts 每格改 x、z、heading）
}
export interface Gangway {
  root: Point; // 岸上那頭
  tip: Point; // 甲板上那頭
  dir: Point; // root → tip 的單位向量
  len: number;
  hull: number; // 從 root 量到船舷多遠（之後是甲板，平的）
  y0: number; // 岸上那頭的地面高度
}
export type PortBuildingKind = 'warehouse' | 'hq';
export interface PortBuilding {
  kind: PortBuildingKind;
  x: number;
  z: number;
  heading: number; // 正面朝向（朝海）
  box: Box;
}
export interface Crane {
  x: number; // 門形中心
  z: number;
  heading: number; // 吊臂往海的方向（0 朝 +z）
  legs: Box[]; // 四隻腳
}
export interface Port {
  sea: SeaLayout;
  u0: number;
  u1: number;
  dIn: number; // 陸地那面圍籬
  gateEnd: 'u0' | 'u1'; // 大門在哪一頭（靠外環那頭；跟基地合併時是基地前牆那頭）
  fences: Box[]; // 圍籬（大門留開口），世界座標
  fenceLines: { a: Point; b: Point }[]; // 圍籬每一段的兩端（畫用，大門左右分開）
  gate: { at: Point; along: Point; w: number } | null; // 大門中心、開口方向（沿圍籬）；跟基地合併（S146）時沒有，走基地的大門
  barrier: Box | null; // 大門那格：只擋車
  merged: { uB: number; bd: number } | null; // 跟軍事基地合併（S146）：基地後牆的 u、基地朝海那面的 d（u 在前牆到後牆之間時，軍港的陸地從 bd 起算）
  quay: { d: number; y: number; regions: Box[] } | null; // 水泥碼頭（合併才有）：岸壁在哪個 d、碼頭面高、整塊的範圍（基地那段從基地朝海那面起、後面從軍港陸地邊起；畫地面、擋船用）
  cranes: Crane[];
  buildings: PortBuilding[]; // 倉庫、海軍司令部
  flag: Point | null; // 司令部前的旗杆
  lamps: { x: number; z: number; heading: number }[]; // 碼頭路燈（燈臂朝海）
  towers: { x: number; z: number; heading: number }[]; // 哨塔（heading 朝軍港裡面）
  lights: { x: number; z: number; y: number; aim: number }[]; // 探照燈（y 是燈的世界高度、aim 平常照的方向）
  cargo: Cargo[];
  ship: Ship;
  dock: { x: number; z: number; heading: number }; // 停靠位置（S147）
  gangway: Gangway;
  box: Box; // 軍港陸地加軍艦的外框（走路範圍要包到這裡）
}

const boxOf = (pts: Point[], r = 0): Box => ({
  minX: Math.min(...pts.map((p) => p.x)) - r,
  maxX: Math.max(...pts.map((p) => p.x)) + r,
  minZ: Math.min(...pts.map((p) => p.z)) - r,
  maxZ: Math.max(...pts.map((p) => p.z)) + r
});
const ground = (b: Beach, u: number, d: number) => slopeAt(b, u, d) ?? 0;

// 同一份郊區（同一片沙灘）只算一次：每格的 groundAt、keep 都會問
const cache = new WeakMap<Beach, Port | null>();
/** 軍港（沒有海、或 seaLayout 放不下就是 null）。要在 addBeach 之後問（沙灘的物件當快取鍵）。 */
export function portOf(s: Suburbs): Port | null {
  const b = s.beach;
  if (!b || b.noPort) return null;
  let p = cache.get(b);
  if (p === undefined) cache.set(b, (p = portFor(s)));
  return p;
}

export function portFor(s: Suburbs): Port | null {
  const sea = seaLayout(s);
  if (!sea) return null;
  const b = sea.beach;
  let { u0, u1 } = sea.port;
  const W = (u: number, d: number) => beachWorld(b, u, d);
  const dIn = b.sand - FENCE_IN;
  let dOut = (u: number) => shoreAt(b, u) + SHALLOW_W + FENCE_SEA;
  const gateEnd: 'u0' | 'u1' = sea.toBase > 0 ? 'u0' : 'u1'; // 靠外環那頭（從沙灘走過來）
  const into = sea.toBase; // 從大門那頭往軍港裡面是 u 的哪個方向
  const t = FENCE_T / 2;
  const seg = (a: Point, c: Point) => ({ a, b: c });
  // 跟軍事基地合併（S146 使用者要求一圈圍牆圍起來）：基地在沙灘旁邊那格、朝海那面的牆拆掉（addBeach），
  // 軍港沿岸從基地前牆排起、到原本的盡頭或基地後牆（取遠的）；前牆那條線從基地角一路圍到海、後面照原本圍；沒有軍港自己的大門
  const base = s.base;
  const lat = sea.lat;
  const uOf = (p: Point) => p.x * lat.x + p.z * lat.z;
  const dOf = (p: Point) => p.x * b.out.x + p.z * b.out.z;
  let merged: Port['merged'] = null;
  if (base) {
    const uF = uOf(base.door);
    const us = base.area.map(uOf);
    const uB = into > 0 ? Math.max(...us) : Math.min(...us);
    const bd = Math.max(...base.area.map(dOf));
    const uE = into > 0 ? Math.max(uB, u1) : Math.min(uB, u0);
    [u0, u1] = into > 0 ? [uF, uE] : [uE, uF];
    merged = { uB, bd };
  }
  // 碼頭岸壁：淺水區最外面那條（沿岸取最遠，岸壁是直的；海岸線彎進去的地方岸壁底下是水）
  let quay: Port['quay'] = null;
  if (merged) {
    let far = -Infinity;
    for (let u = u0; u <= u1; u += 1) far = Math.max(far, shoreAt(b, u) + SHALLOW_W);
    quay = { d: far, y: QUAY_Y, regions: [] };
    dOut = () => far + FENCE_SEA;
  }
  const qd = quay?.d ?? 0;
  const gu = gateEnd === 'u0' ? u0 : u1;
  const ge = gateEnd === 'u0' ? u1 : u0; // 遠的那頭
  const gd = (sandAt(b, gu) + shoreAt(b, gu)) / 2 - 2; // 大門在沙灘中間偏陸地（坡比較緩、離水遠）
  const fenceLines = merged
    ? (() => {
        const { uB, bd } = merged;
        const lines = [seg(W(gu, bd), W(gu, dOut(gu)))];
        if (Math.abs(uB - ge) < 0.5) return [...lines, seg(W(ge, bd), W(ge, dOut(ge)))];
        return [...lines, seg(W(uB, bd), W(uB, dIn)), seg(W(uB, dIn), W(ge, dIn)), seg(W(ge, dIn), W(ge, dOut(ge)))];
      })()
    : [
        seg(W(u0, dIn), W(u1, dIn)),
        ...[u0, u1].flatMap((u) =>
          u === gu ? [seg(W(u, dIn), W(u, gd - GATE_W / 2)), seg(W(u, gd + GATE_W / 2), W(u, dOut(u)))] : [seg(W(u, dIn), W(u, dOut(u)))]
        )
      ];
  const fences = fenceLines.map((l) => boxOf([l.a, l.b], t));
  const gate = merged ? null : { at: W(gu, gd), along: W(0, 1), w: GATE_W }; // 大門開口沿 d（往海）
  const barrier = merged ? null : boxOf([W(gu, gd - GATE_W / 2), W(gu, gd + GATE_W / 2)], t);

  // 哨塔：靠海那頭兩角（在岸上，離海岸線 3）；陸地那面的角——合併時前牆那角是基地自己的瞭望塔，只留遠的那角（基地後牆比軍港短才有）
  const inset = TOWER_HALF + 0.5;
  const mid = W((u0 + u1) / 2, (dIn + b.shore) / 2);
  const sideIn = (u: number) => (u === u0 ? inset : -inset);
  const landCorners = merged ? (Math.abs(merged.uB - ge) < 0.5 ? [] : [W(ge + sideIn(ge), dIn + inset)]) : [W(u0 + inset, dIn + inset), W(u1 - inset, dIn + inset)];
  const towerAt = [
    ...landCorners,
    W(u0 + inset, quay ? qd - 2.5 : shoreAt(b, u0 + inset) - 3),
    W(u1 - inset, quay ? qd - 2.5 : shoreAt(b, u1 - inset) - 3)
  ];
  const towers = towerAt.map((p) => ({ ...p, heading: Math.atan2(mid.x - p.x, mid.z - p.z) }));
  const lights = towers.map((p) => ({ x: p.x, z: p.z, y: (quay ? quay.y : groundAt(b, p)) + TOWER_TOP, aim: p.heading }));

  // 軍艦：船身沿岸、船尾朝大門那頭；船殼最寬處離淺水區外緣 SHIP_CLEAR
  const k = SHIP_SCALE;
  const uc = (u0 + u1) / 2;
  let far = -Infinity;
  for (let u = uc - SHIP_LEN / 2; u <= uc + SHIP_LEN / 2; u += 1) far = Math.max(far, shoreAt(b, u));
  const dc = quay ? qd + QUAY_GAP + SHIP.beam * k : far + SHALLOW_W + SHIP_CLEAR + SHIP.beam * k; // 合併：靠在碼頭岸壁邊
  const stern = W(-into, 0); // 模型 +z 的世界方向（往大門那頭）
  const heading = Math.atan2(stern.x, stern.z);
  const zMid = (SHIP.zMin + SHIP.zMax) / 2;
  const center = W(uc, dc);
  const origin = { x: center.x - stern.x * zMid * k, z: center.z - stern.z * zMid * k };
  const plusX = { x: Math.cos(heading), z: -Math.sin(heading) }; // 模型 +x 的世界方向
  const side: 1 | -1 = plusX.x * -b.out.x + plusX.z * -b.out.z > 0 ? 1 : -1;
  const ship: Ship = { ...origin, y: WATER_Y - SHIP.waterline * k, heading, scale: k, side, deckY: WATER_Y + (SHIP.deckY - SHIP.waterline) * k, docked: true };
  const dock = { x: ship.x, z: ship.z, heading: ship.heading }; // 停靠位置（ship 會跟著軍艦開走，這個不動）

  // 舷梯：從岸上（海岸線往陸地 GANG_ROOT）垂直海岸伸到甲板上
  const toWorld = (mx: number, mz: number) => shipWorld(ship, mx, mz);
  const tip = toWorld(side * (halfDeck(SHIP.gangZ) - GANG_ONTO), SHIP.gangZ);
  const hullPt = toWorld(side * SHIP.hull, SHIP.gangZ);
  const gu2 = tip.x * sea.lat.x + tip.z * sea.lat.z;
  const root = quay ? W(gu2, qd - GANG_ON_QUAY) : W(gu2, shoreAt(b, gu2) - GANG_ROOT);
  const len = Math.hypot(tip.x - root.x, tip.z - root.z);
  const dir = { x: (tip.x - root.x) / len, z: (tip.z - root.z) / len };
  const gangway: Gangway = { root, tip, dir, len, hull: (hullPt.x - root.x) * dir.x + (hullPt.z - root.z) * dir.z, y0: quay ? quay.y : ground(b, gu2, shoreAt(b, gu2) - GANG_ROOT) };

  // 貨櫃場：靠基地那半邊、岸邊比較平的那段，兩排（有幾格疊兩層、穿插兩堆散貨）；舷梯與大門那頭空著
  const cargo: Cargo[] = [];
  const kinds: CargoKind[] = ['container-a', 'container-b', 'container-c'];
  const len2 = u1 - u0;
  const first = 0.45 * len2;
  let n = 0;
  for (let a = first; a <= len2 - inset * 2 - 2; a += CONTAINER.l + 0.5, n++) {
    const u = gateEnd === 'u0' ? u0 + a : u1 - a;
    for (const [row, back] of [[0, 6], [1, 7.4]] as const) {
      const d = quay ? qd - back - 1 : shoreAt(b, u) - back; // 碼頭上：岸壁往內，吊車底下留通道
      const at = W(u, d);
      const y = quay ? quay.y : ground(b, u, d);
      const pitch = quay ? 0 : Math.atan2(ground(b, u, d - 0.4) - ground(b, u, d + 0.4), 0.8);
      const heading2 = Math.atan2(sea.lat.x, sea.lat.z);
      if ((n + row) % 5 === 3) {
        cargo.push({ kind: (n + row) % 2 ? 'pile-a' : 'pile-b', ...at, y, heading: heading2, pitch });
        continue;
      }
      cargo.push({ kind: kinds[(n * 2 + row) % 3]!, ...at, y, heading: heading2, pitch });
      if ((n + row * 2) % 3 === 0) cargo.push({ kind: kinds[(n + row + 1) % 3]!, ...at, y: y + CONTAINER.h, heading: heading2, pitch });
    }
  }

  // 碼頭設施（合併才有）：貨櫃場那段岸壁邊兩台門形吊車、陸地那側一排倉庫、前牆那角海軍司令部與旗杆、岸壁邊一排路燈
  const cranes: Crane[] = [];
  const buildings: PortBuilding[] = [];
  const lamps: Port['lamps'] = [];
  let flag: Point | null = null;
  if (quay) {
    const toSea = Math.atan2(b.out.x, b.out.z);
    const at = (a: number) => (gateEnd === 'u0' ? u0 + a : u1 - a); // 從前牆那頭量起
    const dLandAt = (u: number) => (merged && (u - gu) * (merged.uB - gu) >= 0 && Math.abs(u - gu) <= Math.abs(merged.uB - gu) ? merged.bd : dIn);
    for (const f of [0.62, 0.84]) {
      const u = at(f * len2);
      const c = W(u, qd - CRANE.span / 2 - 0.3);
      const legs = [-1, 1].flatMap((i) => [-1, 1].map((j) => W(u + (i * CRANE.gauge) / 2, qd - 0.3 - (j > 0 ? 0 : CRANE.span))));
      cranes.push({ ...c, heading: toSea, legs: legs.map((q) => boxOf([q], CRANE.leg)) });
    }
    // 倉庫：陸地那側、司令部後面排過去（離陸地邊 1，正面朝海）
    const hqU = at(HQ.l / 2 + 2.5);
    const hqD = dLandAt(hqU) + HQ.w / 2 + 1;
    const hq = W(hqU, hqD);
    buildings.push({ kind: 'hq', ...hq, heading: toSea, box: boxOf([W(hqU - HQ.l / 2, hqD - HQ.w / 2), W(hqU + HQ.l / 2, hqD + HQ.w / 2)]) });
    flag = W(hqU, hqD + HQ.w / 2 + 1.2);
    for (let a = HQ.l + 2.5 + 1.5 + WAREHOUSE.l / 2; a + WAREHOUSE.l / 2 < 0.55 * len2; a += WAREHOUSE.l + 1.2) {
      const u = at(a);
      const d = dLandAt(u) + WAREHOUSE.w / 2 + 1;
      buildings.push({ kind: 'warehouse', ...W(u, d), heading: toSea, box: boxOf([W(u - WAREHOUSE.l / 2, d - WAREHOUSE.w / 2), W(u + WAREHOUSE.l / 2, d + WAREHOUSE.w / 2)]) });
    }
    for (let a = 2; a < len2 - 1; a += 6) {
      const u = at(a);
      if (Math.abs(u - gu2) < 2) continue; // 舷梯口不放
      lamps.push({ ...W(u, qd - 0.6), heading: toSea });
    }
  }

  if (quay && merged) {
    const { uB, bd } = merged;
    quay.regions = Math.abs(uB - ge) < 0.5 ? [boxOf([W(gu, bd), W(ge, qd)])] : [boxOf([W(gu, bd), W(uB, qd)]), boxOf([W(uB, dIn), W(ge, qd)])];
  }

  const shipBox = boxOf([toWorld(-SHIP.beam, SHIP.zMin), toWorld(SHIP.beam, SHIP.zMin), toWorld(-SHIP.beam, SHIP.zMax), toWorld(SHIP.beam, SHIP.zMax)]);
  const dLand = merged ? Math.min(dIn, merged.bd) : dIn;
  const land = boxOf([W(u0, dLand), W(u1, dLand), W(u0, dOut(u0)), W(u1, dOut(u1))]);
  const box = { minX: Math.min(land.minX, shipBox.minX), maxX: Math.max(land.maxX, shipBox.maxX), minZ: Math.min(land.minZ, shipBox.minZ), maxZ: Math.max(land.maxZ, shipBox.maxZ) };
  return { sea, u0, u1, dIn, gateEnd, fences, fenceLines, gate, barrier, merged, quay, cranes, buildings, flag, lamps, towers, lights, cargo, ship, dock, gangway, box };
}


/** 軍港那裡的地面高度（沙灘坡、淺水區的底，陸地 0）：畫圍籬、哨塔用。 */
export const portGround = (port: Port, p: Point) => (onQuay(port, p) ? port.quay!.y : groundAt(port.sea.beach, p));

const groundAt = (b: Beach, p: Point) => {
  const u = p.x * -b.out.z + p.z * b.out.x;
  return ground(b, u, p.x * b.out.x + p.z * b.out.z);
};

/** 模型座標（未縮放）換到世界。 */
export function shipWorld(s: Ship, mx: number, mz: number): Point {
  const c = Math.cos(s.heading);
  const n = Math.sin(s.heading);
  return { x: s.x + (mx * c + mz * n) * s.scale, z: s.z + (-mx * n + mz * c) * s.scale };
}

/** 擋船的停泊軍艦與舷梯（佈局只用四個海岸方向，因此外框與世界軸平行）。 */
export function portBoatBoxes(p: Port): Box[] {
  return [
    boxOf([shipWorld(p.ship, -SHIP.beam, SHIP.zMin), shipWorld(p.ship, SHIP.beam, SHIP.zMin), shipWorld(p.ship, -SHIP.beam, SHIP.zMax), shipWorld(p.ship, SHIP.beam, SHIP.zMax)]),
    ...(p.ship.docked ? [boxOf([p.gangway.root, p.gangway.tip], GANG_W / 2)] : []), // 舷梯只在停靠時放下（S147）
    ...(p.quay?.regions ?? []) // 水泥碼頭（S146）：船開不進岸壁
  ];
}
/** 世界座標換回模型座標（未縮放）。 */
export function shipLocal(s: Ship, p: Point): { mx: number; mz: number } {
  const dx = (p.x - s.x) / s.scale;
  const dz = (p.z - s.z) / s.scale;
  const c = Math.cos(s.heading);
  const n = Math.sin(s.heading);
  return { mx: dx * c - dz * n, mz: dx * n + dz * c };
}

/** 後甲板在模型 z 處的半寬（照 SHIP.deckEdge 內插；範圍外 0）。 */
export function halfDeck(mz: number): number {
  const e = SHIP.deckEdge;
  if (mz < e[0][0] || mz > e[e.length - 1]![0]) return 0;
  for (let i = 1; i < e.length; i++) {
    const [z1, w1] = e[i]!;
    const [z0, w0] = e[i - 1]!;
    if (mz <= z1) return w0 + ((w1 - w0) * (mz - z0)) / (z1 - z0);
  }
  return 0;
}

/** 在後甲板上（人的半寬 m，世界單位）。 */
export function onDeck(port: Port, p: Point, m = 0): boolean {
  const { mx, mz } = shipLocal(port.ship, p);
  const mm = m / port.ship.scale;
  return mz >= SHIP.deckFrom + mm && Math.abs(mx) <= halfDeck(mz) - mm;
}

/** 舷梯上的位置：t 從岸上那頭量起、s 橫向（左右離中線）。 */
function gangLocal(g: Gangway, p: Point) {
  const dx = p.x - g.root.x;
  const dz = p.z - g.root.z;
  return { t: dx * g.dir.x + dz * g.dir.z, s: -dx * g.dir.z + dz * g.dir.x };
}
/** 舷梯在 t 處的高度：岸上那頭照地面、到船舷升到甲板，之後平的。 */
export function gangY(port: Port, t: number): number {
  const g = port.gangway;
  const k = Math.min(1, Math.max(0, t / g.hull));
  return g.y0 + (port.ship.deckY - g.y0) * k;
}
/** 在舷梯上（m 是人的半寬，只縮兩側；岸上那頭不縮，走得下去）。 */
export function onGangway(port: Port, p: Point, m = 0): boolean {
  const g = port.gangway;
  const { t, s } = gangLocal(g, p);
  return t >= 0 && t <= g.len && Math.abs(s) <= GANG_W / 2 - m;
}

/**
 * 舷梯、甲板的地面高度：p 在上面而且腳下 y 夠高（沒給 y 是從上面掉下來，一律算）才回高度，不然 null（照原本的地面）。
 * 在水裡涉水走到舷梯底下的人不會被吸上去（腳比舷梯低超過 BOARD_STEP）。
 */
export function shipFloor(port: Port | null, p: Point, y?: number): number | null {
  if (!port) return null;
  // 每格很多地方問（groundAt），先用軍艦附近擋掉（S147 起軍艦會開走，不能再用軍港外框）
  const s = port.ship;
  const near = Math.hypot(p.x - s.x, p.z - s.z) < (SHIP.zMax - SHIP.zMin) * s.scale;
  if (!near) return null;
  let h: number | null = null;
  if (onDeck(port, p)) h = port.ship.deckY;
  else if (s.docked && onGangway(port, p)) h = gangY(port, gangLocal(port.gangway, p).t);
  if (h === null) return null;
  return y === undefined || y >= h - BOARD_STEP ? h : null;
}

/**
 * 走在舷梯、甲板上（prev 站在上面）時的推回：還在上面（照人的半寬 m）就放行；從舷梯岸上那頭走下去也放行（回到地面，回 null 交給原本的 keep）；
 * 其他（走出甲板邊、舷梯兩側）沿軸滑，滑不過就留在原地。prev 不在上面回 null。
 */
export function keepAboard(port: Port | null, p: Point, prev: Point, m: number, y: number): Point | null {
  if (!port || shipFloor(port, prev, y) === null) return null;
  const ok = (q: Point) => onDeck(port, q, m) || (port.ship.docked && onGangway(port, q, m));
  if (ok(p)) return p;
  const { t, s } = gangLocal(port.gangway, p);
  if (t < 0 && Math.abs(s) <= GANG_W / 2) return null; // 走下舷梯
  const slide = [{ x: p.x, z: prev.z }, { x: prev.x, z: p.z }].find(ok);
  return slide ?? { x: prev.x, z: prev.z };
}

/** 擋的方框（加 radius）：圍籬、哨塔、貨櫃走路開車都擋；開車多擋大門（人走得過去）。 */
export function portBoxes(port: Port | null, radius: number, use: 'walk' | 'drive' | 'camera' = 'walk'): Box[] {
  if (!port) return [];
  const grow = (q: Box) => ({ minX: q.minX - radius, maxX: q.maxX + radius, minZ: q.minZ - radius, maxZ: q.maxZ + radius });
  const towers = port.towers.map((t) => ({ minX: t.x - TOWER_HALF, maxX: t.x + TOWER_HALF, minZ: t.z - TOWER_HALF, maxZ: t.z + TOWER_HALF }));
  // 貨櫃、散貨一格一個方框（疊第二層的不重複）
  const seen = new Set<string>();
  const cargo: Box[] = [];
  for (const c of port.cargo) {
    const key = `${c.x.toFixed(2)},${c.z.toFixed(2)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const along = Math.abs(Math.sin(c.heading)) > 0.5; // 長邊沿 x
    const hl = (c.kind.startsWith('pile') ? 1.4 : CONTAINER.l) / 2;
    const hw = (c.kind.startsWith('pile') ? 1.4 : CONTAINER.w) / 2;
    cargo.push({ minX: c.x - (along ? hl : hw), maxX: c.x + (along ? hl : hw), minZ: c.z - (along ? hw : hl), maxZ: c.z + (along ? hw : hl) });
  }
  const lampPoles = port.lamps.map((l) => ({ minX: l.x - 0.05, maxX: l.x + 0.05, minZ: l.z - 0.05, maxZ: l.z + 0.05 }));
  return [...port.fences, ...towers, ...cargo, ...port.buildings.map((q) => q.box), ...port.cranes.flatMap((c) => c.legs), ...lampPoles, ...(use === 'drive' && port.barrier ? [port.barrier] : [])].map(grow);
}

/** 在軍港圍籬裡（陸地那塊，不含海上）；跟基地合併（S146）時基地後牆以前那段從基地朝海那面算起。 */
export function inPort(port: Port | null, p: Point): boolean {
  if (!port) return false;
  const b = port.sea.beach;
  const u = p.x * port.sea.lat.x + p.z * port.sea.lat.z;
  const d = p.x * b.out.x + p.z * b.out.z;
  const m = port.merged;
  const front = port.gateEnd === 'u0' ? port.u0 : port.u1;
  const dLand = m && (u - front) * (m.uB - front) >= 0 && Math.abs(u - front) <= Math.abs(m.uB - front) ? m.bd : port.dIn;
  return u > port.u0 && u < port.u1 && d > dLand && d < (port.quay ? port.quay.d : shoreAt(b, u) + SHALLOW_W);
}

/** 在水泥碼頭上（S146，合併才有）：軍港沿岸範圍裡、陸地邊（基地那段從基地朝海那面）到岸壁。 */
export function onQuay(port: Port | null, p: Point): boolean {
  const q = port?.quay;
  if (!port || !q) return false;
  const b = port.sea.beach;
  const u = p.x * port.sea.lat.x + p.z * port.sea.lat.z;
  const d = p.x * b.out.x + p.z * b.out.z;
  if (u <= port.u0 || u >= port.u1 || d > q.d) return false;
  const m = port.merged!;
  const front = port.gateEnd === 'u0' ? port.u0 : port.u1;
  const inBaseSpan = (u - front) * (m.uB - front) >= 0 && Math.abs(u - front) <= Math.abs(m.uB - front);
  return d >= (inBaseSpan ? m.bd : port.dIn);
}

/** 站在碼頭上往岸壁外走（prev 在碼頭上）：夾回岸壁內側（扣掉半寬 m），同 pier.ts 的 keepOnPier；不然出了岸壁照淺水區外緣拉回，最多瞬移約 9。 */
export function keepOnQuay(port: Port | null, p: Point, prev: Point, m: number): Point | null {
  const q = port?.quay;
  if (!port || !q || !onQuay(port, prev)) return null;
  const b = port.sea.beach;
  const d = p.x * b.out.x + p.z * b.out.z;
  const lim = q.d - m;
  return d <= lim ? p : { x: p.x - b.out.x * (d - lim), z: p.z - b.out.z * (d - lim) };
}

/** 碼頭面高度（不在碼頭上 null）：場景 groundAt 用，蓋過底下的沙灘坡與淺水。 */
export const quayFloor = (port: Port | null, p: Point): number | null => (onQuay(port, p) ? port!.quay!.y : null);

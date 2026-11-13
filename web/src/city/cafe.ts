// 八卦山景觀咖啡廳（S133，純函式）：山頂往海那一側、開始下坡的地方，整棟順著坡嵌進山裡（使用者：建築要跟山坡融為一體，
// 參考照片是沿坡一層一層退下去、石砌擋土牆加植栽的房子）。門口跟山頂地面一樣高，進門後座位像階梯一樣 45 度一階一階往窗邊下去
// （使用者：不是緩緩下降），中間一條走道（小台階）走得下去；面海整面挑高落地玻璃，外面一塊石砌平台、再往下一段植栽階台接回山坡。
// 座標：咖啡廳自己的 f（從後牆往海）、s（往海看的左右，−W/2～W/2），原點在後牆中間。
import type { Box, Point } from './walk';

export const CAFE = {
  from: 36, // 後牆離山頂中心多遠（往海）：山頂往海 25 左右開始下坡，蓋在坡上
  W: 10, // 寬（約 37 公尺）
  entry: 1.6, // 門口那段平台多深
  tiers: 6, // 階梯幾階（最下面那階一路到窗邊）
  tierD: 0.4, // 一階多深
  drop: 0.4, // 一階低多少（跟 tierD 一樣：45 度）
  front: 1.4, // 最下面那階再往窗邊多深
  H: 2.2, // 後段屋頂比門口高多少
  aisle: 0.45, // 中間走道半寬（小台階，照斜坡走得上下）
  door: 1.4, // 後牆門口寬
  terrace: 1.4, // 窗外石砌平台多深（跟最下面那階一樣高）
  wall: 0.08
} as const;
/** 咖啡廳前面多遠、兩側各一半這麼遠不種樹（看得到海，使用者：前面的樹擋到）。 */
export const CAFE_VIEW = 40;
/** 室內深（後牆到面海的玻璃）。 */
export const CAFE_D = CAFE.entry + (CAFE.tiers - 1) * CAFE.tierD + CAFE.front;
/** 最下面那階（窗邊、窗外平台）比門口低多少。 */
export const CAFE_LOW = CAFE.tiers * CAFE.drop;
const SEAT_GAP = 0.6; // 坐墊左右間隔
const SEAT_IN = 0.12; // 坐墊離那一階後緣多遠（前面放矮桌）
export const SEAT_REACH = 0.45; // 離坐墊這麼近按 E 坐下

export interface CafeSeat {
  x: number;
  z: number;
  y: number; // 那一階的地板高
  heading: number; // 面向海
}
export interface Cafe {
  origin: Point; // 後牆中間（世界）
  f: Point; // 往海（單位向量）
  s: Point; // 往海看的左邊（單位向量）
  base: number; // 門口那段地板高（跟門外地面一樣）
  heading: number; // 面向海
  walls: Box[]; // 後牆（門口留開）、兩側、面海的玻璃，世界座標
  seats: CafeSeat[];
  box: Box; // 整棟含窗外平台的外框（世界）
}

/** 咖啡廳自己的座標換世界。 */
export const cafeWorld = (c: Pick<Cafe, 'origin' | 'f' | 's'>, f: number, s: number): Point => ({ x: c.origin.x + c.f.x * f + c.s.x * s, z: c.origin.z + c.f.z * f + c.s.z * s });
/** 世界換咖啡廳自己的座標。 */
export function cafeLocal(c: Pick<Cafe, 'origin' | 'f' | 's'>, p: Point) {
  const dx = p.x - c.origin.x;
  const dz = p.z - c.origin.z;
  return { f: dx * c.f.x + dz * c.f.z, s: dx * c.s.x + dz * c.s.z };
}
/** 第 k 階（0 起）從哪個 f 開始。 */
export const tierStart = (k: number) => CAFE.entry + k * CAFE.tierD;
/** 某個 f、s 的地板比門口低多少：門口平的、一階一階往下（45 度）、最下面那階到窗外平台；中間走道照斜坡（畫成小台階）。 */
export function tierDrop(f: number, s = 1): number {
  if (f < CAFE.entry) return 0;
  if (Math.abs(s) < CAFE.aisle) return Math.min(CAFE_LOW, ((f - CAFE.entry) / CAFE.tierD) * CAFE.drop);
  return (Math.min(CAFE.tiers - 1, Math.floor((f - CAFE.entry) / CAFE.tierD)) + 1) * CAFE.drop;
}

// 軸對齊的外框（f、s 兩個範圍換世界；out 是 90° 的倍數，轉完還是軸對齊）
function rect(c: Pick<Cafe, 'origin' | 'f' | 's'>, f0: number, f1: number, s0: number, s1: number): Box {
  const a = cafeWorld(c, f0, s0);
  const b = cafeWorld(c, f1, s1);
  return { minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minZ: Math.min(a.z, b.z), maxZ: Math.max(a.z, b.z) };
}

/** 山頂中心 summit、往海的方向 out（軸向單位向量），ground 是地形高度：門口地板跟後牆中間那裡的地面一樣高，往前順著坡嵌進山裡。 */
export function cafeAt(summit: Point, out: Point, ground: (p: Point) => number): Cafe {
  const f = { x: out.x, z: out.z };
  const s = { x: -out.z, z: out.x };
  const origin = { x: summit.x + f.x * CAFE.from, z: summit.z + f.z * CAFE.from };
  const c = { origin, f, s };
  const base = ground(cafeWorld(c, -0.3, 0)) + 0.03;
  const heading = Math.atan2(f.x, f.z);
  const T = CAFE.wall;
  const H = CAFE.W / 2;
  const D = CAFE_D;
  const walls = [
    rect(c, -T, 0, -H, -CAFE.door / 2),
    rect(c, -T, 0, CAFE.door / 2, H),
    rect(c, -T, D + CAFE.terrace + T, -H - T, -H),
    rect(c, -T, D + CAFE.terrace + T, H, H + T),
    rect(c, D, D + T, -H, H), // 面海的玻璃
    rect(c, D + CAFE.terrace, D + CAFE.terrace + T, -H, H) // 窗外平台前緣的玻璃欄杆
  ];
  const seats: CafeSeat[] = [];
  for (let k = 0; k < CAFE.tiers; k++) {
    const fa = tierStart(k) + SEAT_IN;
    for (let b = -H + 0.45; b <= H - 0.45 + 1e-9; b += SEAT_GAP) {
      if (Math.abs(b) < CAFE.aisle + 0.25) continue;
      seats.push({ ...cafeWorld(c, fa, b), y: base - tierDrop(fa, b), heading });
    }
  }
  return { origin, f, s, base, heading, walls, seats, box: rect(c, -T, D + CAFE.terrace + T, -H - T, H + T) };
}

/** 在咖啡廳（含窗外平台）範圍裡（含 margin）。 */
export function insideCafe(c: Pick<Cafe, 'origin' | 'f' | 's'> | null | undefined, p: Point, margin = 0): boolean {
  if (!c) return false;
  const q = cafeLocal(c, p);
  return q.f >= -margin && q.f <= CAFE_D + CAFE.terrace + margin && Math.abs(q.s) <= CAFE.W / 2 + margin;
}

/** 咖啡廳裡（含窗外平台）那一點的地板高；不在裡面回 null。 */
export function cafeFloor(c: Cafe | null | undefined, p: Point): number | null {
  if (!c || !insideCafe(c, p)) return null;
  const q = cafeLocal(c, p);
  return c.base - tierDrop(q.f, q.s);
}

const CARVE_SLOPE = 0.22; // 削平的山坡離建築每遠 1 往上多少（緩，接回原本的坡）
const CARVE_REACH = 30; // 削到多遠
/**
 * 咖啡廳兩側與前面的山坡要削到多低（使用者：側邊的山坡抹掉、要平順）：沿著座位的 45 度斜線再低一點，前面平台外繼續往下；
 * 離建築越遠允許越高（CARVE_SLOPE），超過原本的坡就不動。後牆以後（山頂那邊）回 null。
 */
export function cafeCarve(c: Cafe, p: Point): number | null {
  const q = cafeLocal(c, p);
  const W2 = CAFE.W / 2 + 0.3;
  const out = Math.max(0, Math.abs(q.s) - W2);
  if (q.f < 0 || q.f > CAFE_D + CAFE.terrace + CARVE_REACH || out > CARVE_REACH) return null;
  const run = CAFE.tiers * CAFE.tierD;
  const end = CAFE_D + CAFE.terrace;
  const line = q.f <= end ? c.base - CAFE_LOW * Math.min(1, Math.max(0, q.f - CAFE.entry) / run) : c.base - CAFE_LOW - (q.f - end) * 0.45;
  return line - 0.15 + out * CARVE_SLOPE;
}

/** 離 p 最近、SEAT_REACH 內、上面沒人的坐墊；沒有回 null。 */
export function nearSeat(c: Cafe | null | undefined, p: Point, others: Point[] = []): CafeSeat | null {
  let best: CafeSeat | null = null;
  let bd = SEAT_REACH;
  for (const st of c?.seats ?? []) {
    const d = Math.hypot(st.x - p.x, st.z - p.z);
    if (d >= bd || others.some((o) => Math.hypot(o.x - st.x, o.z - st.z) < 0.2)) continue;
    best = st;
    bd = d;
  }
  return best;
}

/**
 * 纜車山頂站走到咖啡廳門口的人行步道（使用者要求）：exit 是纜車站出口（世界）、slots 是山頂停車格（繞開那一邊）。
 * 出口已經在往海那側就直直走過去；在另一側就先往旁邊 PATH_SIDE、沿著山頂邊走過來，避開山頂中間的傳聞板、群眾與纜車站。回傳世界座標折線。
 */
export const PATH_SIDE = 3.5;
export function cafePath(c: Cafe, summit: Point, exit: Point, slots: Point[] = []): Point[] {
  const rel = (p: Point) => ({ a: (p.x - summit.x) * c.f.x + (p.z - summit.z) * c.f.z, l: (p.x - summit.x) * c.s.x + (p.z - summit.z) * c.s.z });
  const at = (a: number, l: number): Point => ({ x: summit.x + c.f.x * a + c.s.x * l, z: summit.z + c.f.z * a + c.s.z * l });
  const e = rel(exit);
  const door = at(CAFE.from - 0.05, 0);
  if (e.a > 2) return [exit, at(CAFE.from - 2, 0), door];
  const side = slots.reduce((t, p) => t + rel(p).l, 0) > 0 ? -PATH_SIDE : PATH_SIDE; // 停車格的另一邊
  return [exit, at(e.a, side), at(CAFE.from - 2, side), at(CAFE.from - 2, 0), door];
}

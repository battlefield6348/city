// 八卦山景觀咖啡廳（S133，純函式）：山頂往海那一側的山肩上、前半段懸空伸出山坡。
// 內裝照使用者給的照片：兩側與面海整面挑高落地玻璃、白色窗框、圓球吊燈、往窗邊一階一階下去的木頭座位區，坐墊上按 E 坐下看海。
// 座標：咖啡廳自己的 f（從後牆往海，0～CAFE.D）、s（往海看的左右，−W/2～W/2），原點在後牆中間。
import type { Box, Point } from './walk';

export const CAFE = {
  from: 16, // 後牆離山頂中心多遠（往海）：纜車上站有時在山頂往海 5 那邊，留開
  D: 9, // 深（約 34 公尺）
  W: 9, // 寬
  H: 2.6, // 牆高（約 10 公尺，挑高）
  entry: 2.5, // 門口那段平台多深
  tiers: 4, // 階梯座位幾階
  tierD: 1.3, // 一階多深
  drop: 0.09, // 一階低多少（約 34 公分，坐的高度）
  door: 1.4, // 後牆門口寬
  ramp: 2.2, // 門外台階多長（地板整個抬高到最低那階也在地形上面，門口比山頂高一截）
  wall: 0.08
} as const;
const SEAT_GAP = 0.6; // 坐墊左右間隔
const SEAT_BACK = 0.3; // 坐墊離那一階前緣多遠
const PLANTER = 0.55; // 中間兩階正中間是植栽（半寬），不放坐墊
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
  base: number; // 門口那段地板高
  rampY: number; // 門外台階最下面那頭的地面高
  heading: number; // 面向海
  walls: Box[]; // 後牆（門口留開）、兩側與前面的玻璃牆，世界座標
  seats: CafeSeat[];
  box: Box; // 整棟外框（世界）
}

/** 咖啡廳自己的座標換世界。 */
export const cafeWorld = (c: Pick<Cafe, 'origin' | 'f' | 's'>, f: number, s: number): Point => ({ x: c.origin.x + c.f.x * f + c.s.x * s, z: c.origin.z + c.f.z * f + c.s.z * s });
/** 世界換咖啡廳自己的座標。 */
export function cafeLocal(c: Pick<Cafe, 'origin' | 'f' | 's'>, p: Point) {
  const dx = p.x - c.origin.x;
  const dz = p.z - c.origin.z;
  return { f: dx * c.f.x + dz * c.f.z, s: dx * c.s.x + dz * c.s.z };
}
/** 某個 f 的地板比門口低多少：門口平的、一階一階往下、最前面靠窗的走道最低。 */
export function tierDrop(f: number) {
  if (f < CAFE.entry) return 0;
  const k = Math.min(CAFE.tiers, Math.floor((f - CAFE.entry) / CAFE.tierD));
  return (k + 1) * CAFE.drop;
}

// 軸對齊的外框（f、s 兩個範圍換世界；out 是 90° 的倍數，轉完還是軸對齊）
function rect(c: Pick<Cafe, 'origin' | 'f' | 's'>, f0: number, f1: number, s0: number, s1: number): Box {
  const a = cafeWorld(c, f0, s0);
  const b = cafeWorld(c, f1, s1);
  return { minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minZ: Math.min(a.z, b.z), maxZ: Math.max(a.z, b.z) };
}

/**
 * 山頂中心 summit、往海的方向 out（軸向單位向量），ground 是地形高度：地板放在整棟範圍裡地形最高那點上面一點（山肩比山頂略高），
 * 前半段地形往下掉，懸空（場景畫柱子撐著）。
 */
export function cafeAt(summit: Point, out: Point, ground: (p: Point) => number): Cafe {
  const f = { x: out.x, z: out.z };
  const s = { x: -out.z, z: out.x };
  const origin = { x: summit.x + f.x * CAFE.from, z: summit.z + f.z * CAFE.from };
  const c = { origin, f, s };
  let top = -Infinity;
  for (let a = 0; a <= CAFE.D; a += 0.5) for (let b = -CAFE.W / 2; b <= CAFE.W / 2; b += 0.5) top = Math.max(top, ground(cafeWorld(c, a, b)));
  const base = top + 0.06 + (CAFE.tiers + 1) * CAFE.drop; // 最前面靠窗的走道也在地形上面（山肩往海略高，不墊高的話山坡從下面幾階穿出來）
  const rampY = ground(cafeWorld(c, -CAFE.ramp, 0));
  const heading = Math.atan2(f.x, f.z);
  const T = CAFE.wall;
  const H = CAFE.W / 2;
  const walls = [
    rect(c, -T, 0, -H, -CAFE.door / 2),
    rect(c, -T, 0, CAFE.door / 2, H),
    rect(c, -T, CAFE.D + T, -H - T, -H),
    rect(c, -T, CAFE.D + T, H, H + T),
    rect(c, CAFE.D, CAFE.D + T, -H, H)
  ];
  const seats: CafeSeat[] = [];
  for (let k = 0; k < CAFE.tiers; k++) {
    const fa = CAFE.entry + (k + 1) * CAFE.tierD - SEAT_BACK;
    for (let b = -H + 0.5; b <= H - 0.5 + 1e-9; b += SEAT_GAP) {
      if ((k === 1 || k === 2) && Math.abs(b) < PLANTER + 0.2) continue;
      seats.push({ ...cafeWorld(c, fa, b), y: base - (k + 1) * CAFE.drop, heading });
    }
  }
  return { origin, f, s, base, rampY, heading, walls, seats, box: rect(c, -CAFE.ramp, CAFE.D + T, -H - T, H + T) };
}

/** 咖啡廳裡（牆內）那一點的地板高；不在裡面回 null。 */
export function cafeFloor(c: Cafe | null | undefined, p: Point): number | null {
  if (!c) return null;
  const q = cafeLocal(c, p);
  if (q.f < 0 && q.f >= -CAFE.ramp && Math.abs(q.s) <= CAFE.door / 2) return c.rampY + ((c.base - c.rampY) * (q.f + CAFE.ramp)) / CAFE.ramp; // 門外台階（照斜坡算，畫成一階一階）
  if (q.f < 0 || q.f > CAFE.D || Math.abs(q.s) > CAFE.W / 2) return null;
  return c.base - tierDrop(q.f);
}

/** 中間兩階的植栽範圍（咖啡廳座標，畫的時候用）。 */
export const planterSpan = () => ({ f0: CAFE.entry + CAFE.tierD, f1: CAFE.entry + 3 * CAFE.tierD, s: PLANTER });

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
  const door = at(CAFE.from - CAFE.ramp - 0.05, 0); // 接到門外台階下面
  if (e.a > 2) return [exit, at(CAFE.from - CAFE.ramp - 1.5, 0), door];
  const side = slots.reduce((t, p) => t + rel(p).l, 0) > 0 ? -PATH_SIDE : PATH_SIDE; // 停車格的另一邊
  return [exit, at(e.a, side), at(CAFE.from - CAFE.ramp - 1.5, side), at(CAFE.from - CAFE.ramp - 1.5, 0), door];
}

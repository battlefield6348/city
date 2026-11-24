// 環城高架快速道路（S35，使用者要求：道路要有變化、依城市規模自動變化；玩家能開上去、車流不上去）：純函式，不碰 Three.js。
// 高架是圓角矩形（使用者：高速公路不會有直角彎），在外圍道路外面隔一段空地繞一圈，中央有分隔島；交流道是菱形（S39）。
// 能走、能開的範圍＝城市、橋面兩邊的車道、帶狀路面（匝道、交流道道路）；碰撞照「離路中心線多遠」判斷，不用方框
// （方框照車身外框長大，斜著時比車身大一圈，轉彎容易卡住，使用者回報）。
// 同一個水平位置可能有上下兩層（交流道道路從橋面下穿過）：高度與碰撞都要給「腳下現在多高」，只算同一層。
import { lampPosts, ROAD, type CityLayout } from './layout';
import { airportAt, type Airport } from './airport';
import { walkBounds, type Box, type Point } from './walk';

export const HIGHWAY_HEIGHT = 1.2; // 高架高度（約 4.5 公尺）
export const PORTAL_OUT = ROAD / 2 + 0.1; // 門形橋墩的柱子離路中心線（人行道緣，路面不擋車）
const PORTAL_LAMP_GAP = 0.9; // 柱子離路燈（與旁邊停的摩托車）至少多遠
export const TRUNK_HEIGHT = 2.6; // 橫貫線高度（約 10 公尺：路燈頂 2.0，橋面底要高過它）
export const HIGHWAY_GAP = 8; // 城市外緣到高架內緣的空地（內側匝道在這裡爬升；高架外側也留這麼寬給外側匝道）
export const MEDIAN = 0.2; // 中央分隔島：兩個方向各走一邊，跨不過去
export const LANES = 2; // 主線每個方向幾線（2026-11-12 使用者要求環線、橫貫線都改兩線道；原本一線）
export const LANE = 1; // 一線多寬（約 3.75 公尺；車寬 0.6）
export const LANE_WIDTH = LANES * LANE + 0.2; // 主線一個方向的寬（分隔島一邊一條；兩線加一點路肩）
export const DECK_WIDTH = 2 * LANE_WIDTH + MEDIAN; // 高架路面寬（雙向各兩線，約 17 公尺；原本各一線 3）
export const CORNER = 8; // 高架轉角的圓弧半徑（中心線）
export const RAMP_WIDTH = 1.4; // 匝道、交流道道路寬（一線；原本跟主線一個方向一樣寬），加減速車道收進主線外側那線
const MIN_SIDE = 30; // 城市兩邊都至少這麼長才蓋（小城市不蓋）
const EXIT_EVERY = 90; // 每邊每這麼長一個交流道（至少一個）；2026-11-06 使用者回報 45 太密：一座沿邊約佔 35，兩座只隔約 10
const RAMP_START = 2.8; // 內側匝道從交流道道路分出去的地方離城市外緣多遠（外側匝道離高架外緣 HIGHWAY_GAP − 這個）
const RAMP_REACH = 11; // 匝道爬到橋面高度、貼到橋面邊的地方離交流道中心多遠（沿高架方向）
const TAPER = 6.5; // 加減速車道多長：從貼著橋面邊、同高度，斜斜地整條收進那個方向的車道（外緣剛好收到橋面邊，使用者回報方方的一塊凸在旁邊不順）
const CLEAR = 0.3; // 爬升、下降時離旁邊橋面的縫
const LINK_WIDTH = 2.2; // 郊區公路的獨立穿越道路寬（跟郊區公路 SUB_ROAD_W 一樣，雙向）
const LINK_CLEAR = 1; // 穿越道離交流道匝道、系統交流道的縫
const LINK_EDGE = 4; // 穿越道離城市兩端（外圍道路轉角）至少多遠
const LOOP_R = 2.5; // 系統交流道的環道半徑（中心線）
const TURN_R = 3; // 系統交流道左轉上橫貫線那個彎的半徑
const LEVEL_STEP = 0.4; // 腳下換到別的路面時最多差多少（上下兩層差一整層，不會互相跳）
const SEAM = 0.05; // highwayHeight 把路面邊往外多算這麼多，補匝道與橋面接縫
const WALK_STEP = 0.15; // 走路、開車能直接跨過去的高低差：比 LEVEL_STEP 嚴，不然爬到一半的匝道能橫著穿過擋牆跨上旁邊的橋面
const STEP = 0.5; // 帶狀路面取樣間距

export type Side = 'n' | 's' | 'e' | 'w';
// 一條帶狀路面：中心線取樣、每點的路面高度、每點兩側有沒有擋牆（[法線那側, 另一側]，法線見 ribbonNormal）
export interface Ribbon {
  kind: 'ramp' | 'cross' | 'trunk' | 'link'; // cross：交流道的地面道路（從城市外緣穿過高架下方）；trunk：橫貫線與它的系統交流道；link：郊區公路的獨立穿越道（不接匝道）
  pts: Point[];
  ys: number[];
  width: number;
  walls: [boolean, boolean][];
  box: Box; // 外框（含半寬），查詢時先用它排除
}
export interface Highway {
  city: Box; // 城市（含外圍道路）範圍，即 walkBounds
  hx: number; // 高架中心線（圓角矩形）的半寬、半深
  hz: number;
  outer: Box; // 走路、開車的總邊界（高架加所有帶狀路面）
  ribbons: Ribbon[];
  trunk: { axis: 'x' | 'z'; at: number } | null; // 橫貫線沿哪個軸、在另一軸的哪裡（沿 z 就是 x = at）；城市太小或沒有一路通到底的路是 null
  pillars: { x: number; z: number; y: number; city: boolean }[]; // 帶狀路面的橋墩（環線的照中心線另外放）；city：在城市裡，要擋人擋車
  portals: { a: Point; b: Point; y: number }[]; // 橫貫線在城裡的門形橋墩（S128）：兩根柱子（也在 pillars，city）立在兩側人行道，a、b 之間一根橫樑
  airport: Airport | null; // 郊區機場（S40）：有高架就有
}

/** 取樣點 k 的水平法線：切線 (tx, tz) 轉成 (−tz, tx)，往前看是右手邊（Ribbon.walls 的第一個是這邊）。 */
export function ribbonNormal(pts: Point[], k: number): Point {
  const q = pts[Math.min(pts.length - 1, k + 1)]!;
  const o = pts[Math.max(0, k - 1)]!;
  const l = Math.hypot(q.x - o.x, q.z - o.z) || 1;
  return { x: -(q.z - o.z) / l, z: (q.x - o.x) / l };
}

function ribbon(kind: Ribbon['kind'], pts: Point[], ys: number[], width: number): Ribbon {
  const e = width / 2;
  const box = { minX: Math.min(...pts.map((p) => p.x)) - e, maxX: Math.max(...pts.map((p) => p.x)) + e, minZ: Math.min(...pts.map((p) => p.z)) - e, maxZ: Math.max(...pts.map((p) => p.z)) + e };
  return { kind, pts, ys, width, walls: [], box };
}

// 一段一段接起來的路徑：點與高度（高度之後照累積長度在兩個高度之間線性分配）
class Path {
  pts: Point[] = [];
  constructor(start: Point) {
    this.pts.push(start);
  }
  private get last() {
    return this.pts[this.pts.length - 1]!;
  }
  to(p: Point) {
    const a = this.last;
    const n = Math.max(1, Math.ceil(Math.hypot(p.x - a.x, p.z - a.z) / STEP));
    for (let k = 1; k <= n; k++) this.pts.push({ x: a.x + ((p.x - a.x) * k) / n, z: a.z + ((p.z - a.z) * k) / n });
    return this;
  }
  // 三次貝茲：從現在的點出發，c1、c2 是控制點
  bez(c1: Point, c2: Point, p: Point) {
    const a = this.last;
    const n = Math.max(4, Math.ceil((Math.hypot(c1.x - a.x, c1.z - a.z) + Math.hypot(c2.x - c1.x, c2.z - c1.z) + Math.hypot(p.x - c2.x, p.z - c2.z)) / STEP));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const u = 1 - t;
      const f = (w: number, x: number, y: number, z: number) => u * u * u * w + 3 * u * u * t * x + 3 * u * t * t * y + t * t * t * z;
      this.pts.push({ x: f(a.x, c1.x, c2.x, p.x), z: f(a.z, c1.z, c2.z, p.z) });
    }
    return this;
  }
  // 繞 c 轉圓弧，從 a0 轉到 a1（角度照 (cos, sin) 量在 x、z 上）
  arc(c: Point, r: number, a0: number, a1: number) {
    const n = Math.max(4, Math.ceil((Math.abs(a1 - a0) * r) / STEP));
    for (let k = 1; k <= n; k++) {
      const a = a0 + ((a1 - a0) * k) / n;
      this.pts.push({ x: c.x + r * Math.cos(a), z: c.z + r * Math.sin(a) });
    }
    return this;
  }
  get length() {
    return this.pts.length;
  }
}

// 照累積長度給高度：marks 是 [取樣點編號, 高度]，中間線性
function heights(pts: Point[], marks: [number, number][]): number[] {
  const s = [0];
  for (let k = 1; k < pts.length; k++) s.push(s[k - 1]! + Math.hypot(pts[k]!.x - pts[k - 1]!.x, pts[k]!.z - pts[k - 1]!.z));
  return pts.map((_, k) => {
    let i = 0;
    while (i + 1 < marks.length && marks[i + 1]![0] <= k) i++;
    const [k0, y0] = marks[i]!;
    const next = marks[i + 1];
    if (!next || k <= k0) return y0;
    const [k1, y1] = next;
    return y0 + ((y1 - y0) * (s[k]! - s[k0]!)) / (s[k1]! - s[k0]! || 1);
  });
}

// 橫貫線一端的局部座標：u 沿橫貫線往外（往環線）、v 是往外看的右手邊；world(u, v) 是世界座標（右轉 90 度旋轉，不是鏡射，靠右行駛才不會反過來）
interface Frame {
  world: (u: number, v: number) => Point;
  R: number; // 環線中心線離城市中心多遠（沿 u）
  side: Side;
  lat: (v: number) => number; // 局部 v 在這一邊的沿邊座標（跟菱形交流道的 c 同一個量）
}

// 沿城市較長那邊、離中心最近、而且整條路兩側都沒有街區擋住的那條路（外圍道路不算）；
// 較長那邊沒有這種路就換另一邊（街區一排一排擺，東西向的路一定通到底、南北向的常常被下一排擋住）；都沒有回 null
function trunkLine(layout: CityLayout, city: Box): Highway['trunk'] {
  const long = city.maxZ - city.minZ > city.maxX - city.minX ? 'z' : 'x';
  const half = ROAD / 2;
  const line = (axis: 'x' | 'z') => {
    const edge = (axis === 'z' ? city.maxX : city.maxZ) - ROAD;
    const at = layout.roads
      .filter((r) => (axis === 'z' ? r.x1 === r.x2 : r.z1 === r.z2))
      .map((r) => (axis === 'z' ? r.x1 : r.z1))
      .filter((c) => Math.abs(c) < edge)
      .filter((c) => layout.districts.every((d) => (axis === 'z' ? d.x >= c + half || d.x + d.width <= c - half : d.z >= c + half || d.z + d.depth <= c - half)))
      .sort((a, b) => Math.abs(a) - Math.abs(b))[0];
    return at === undefined ? null : { axis, at };
  };
  return line(long) ?? line(long === 'z' ? 'x' : 'z');
}

/**
 * 橫貫線的一端（S39）：橫貫線兩個方向（各 LANE_WIDTH、中間空出分隔島）與 T 型系統交流道（靠右行駛）：
 * 往外的那個方向右轉從城市這側分出去、下到環線內側車道；環線內側車道右轉同樣從城市這側爬上來；
 * 往外左轉：直接跨過環線、在外面繞 270 度的環道下來、併進外側車道（環道從自己的入口上方跨過）；
 * 外側車道左轉上來：在環道外面繞過去、邊走邊爬，再左轉跨過環線接上往內的方向。
 * 交叉的地方都是一上一下（高架 1.2、橫貫線 2.6）。回這一端的帶狀路面與用到的 v 範圍。
 */
function trunkEnd(f: Frame, cityEdge: number): { ribbons: Ribbon[]; vmin: number; vmax: number } {
  const H = HIGHWAY_HEIGHT;
  const T = TRUNK_HEIGHT;
  const lw = LANE_WIDTH / 2;
  const rw = RAMP_WIDTH / 2;
  const lane = MEDIAN / 2 + lw; // 兩個方向的中心線離分隔島中心
  const W = f.world;
  const eIn = f.R - DECK_WIDTH / 2;
  const eOut = f.R + DECK_WIDTH / 2;
  const out: Ribbon[] = [];
  const add = (kind: Ribbon['kind'], p: Path, marks: [number, number][], width: number) => out.push(ribbon(kind, p.pts, heights(p.pts, marks), width));
  // 往外的方向：跨過環線，外面繞 270 度環道（+u 右轉到 −v）邊繞邊下來，接著往 −v 從橫貫線下方穿過、併進外側車道
  const adjOut = eOut + lw + CLEAR;
  const u1 = adjOut + LOOP_R; // 環道起點
  const a = new Path(W(-0.5, lane)).to(W(u1, lane)); // 從中心往回多 0.5：兩端各自的這一段在中間疊一點，接縫不會兩邊都不算
  const loopStart = a.length - 1;
  // 環道：圓心在 (u1, lane + LOOP_R)，從正上方（−v 那側）順時針（往 +v 轉）轉 270 度
  const c = W(u1, lane + LOOP_R);
  const ang = (u: number, v: number) => {
    const p = W(u, v);
    return Math.atan2(p.z - c.z, p.x - c.x);
  };
  const a0 = ang(u1, lane);
  const a90 = ang(u1 + LOOP_R, lane + LOOP_R);
  const turn = Math.atan2(Math.sin(a90 - a0), Math.cos(a90 - a0)); // +90 度在世界座標是正還是負
  a.arc(c, LOOP_R, a0, a0 + 3 * turn);
  const loopEnd = a.length - 1;
  a.to(W(adjOut, -(lane + lw + 1.2)))
    .to(W(eOut + lw, -(lane + lw + 2.7)))
    .to(W(eOut - lw, -(lane + lw + 2.7 + TAPER)));
  add('trunk', a, [[0, T], [loopStart, T], [loopEnd, H]], LANE_WIDTH);
  // 外側車道左轉上來（往內的方向）：從環道南邊的外側車道分出去，繞到環道外面往 −v 走、邊走邊爬，左轉跨過環線
  const uc = u1 + LOOP_R + lw + rw + 1 + TURN_R; // 繞過環道外側那段的 u
  const vT = lane + 2 * LOOP_R + lw + 1.5; // 繞過去之前要先閃開環道（環道最遠到 lane + 2 LOOP_R）
  const vS = vT + 10;
  const v4 = vS + 1.5 + TAPER;
  const b = new Path(W(eOut - lw, v4)).to(W(eOut + lw, vS + 1.5)).to(W(adjOut, vS));
  const climb = b.length - 1;
  b.bez(W(adjOut, vS - 5), W(uc, vT + 5), W(uc, vT)).to(W(uc, -lane + TURN_R));
  const cb = W(uc - TURN_R, -lane + TURN_R);
  const b0 = Math.atan2(W(uc, 0).z - W(uc - TURN_R, 0).z, W(uc, 0).x - W(uc - TURN_R, 0).x);
  const bTurn = Math.atan2(W(0, -1).z - W(0, 0).z, W(0, -1).x - W(0, 0).x) - b0;
  b.arc(cb, TURN_R, b0, b0 + Math.atan2(Math.sin(bTurn), Math.cos(bTurn)));
  const top = b.length - 1;
  b.to(W(-0.5, -lane));
  add('trunk', b, [[0, H], [climb, H], [top, T]], LANE_WIDTH);
  // 城市這側的右轉：往外的方向分出去、下到內側車道（+v）；內側車道爬上來接往內的方向（−v，同一條的鏡射）
  const adjIn = eIn - rw - CLEAR;
  const vE = DECK_WIDTH / 2 + rw + CLEAR + 8.4;
  for (const s of [1, -1]) {
    const r = new Path(W(cityEdge - 4, s * lane))
      .to(W(cityEdge + 2.5, s * (DECK_WIDTH / 2 + rw)))
      .to(W(cityEdge + 4, s * (DECK_WIDTH / 2 + rw + CLEAR)));
    const down = r.length - 1;
    r.bez(W(cityEdge + 6, s * (DECK_WIDTH / 2 + rw + CLEAR)), W(adjIn, s * (vE - 4)), W(adjIn, s * vE));
    const low = r.length - 1;
    r.to(W(eIn - rw, s * (vE + 1.5))).to(W(eIn + rw, s * (vE + 1.5 + TAPER)));
    add('ramp', r, [[0, T], [down, T], [low, H]], RAMP_WIDTH);
  }
  return { ribbons: out, vmin: -(vE + 1.5 + TAPER), vmax: v4 };
}

/**
 * 這座城市的高架；太小（任一邊不到 MIN_SIDE）不蓋，回 null。交流道數照每邊長度：每 EXIT_EVERY 一個、平均分布。
 * 交流道是菱形（使用者要求仿現實）：一條地面道路從城市外緣穿過高架下方到外側，高架兩側各一上一下兩條匝道——
 * 中央有分隔島，內側匝道只接內側車道、外側匝道只接外側車道，兩條都是同方向分流、匯流，不會像路口一樣隨便轉。
 * 橫貫線（S39）：沿城市較長那邊（那邊沒有一路通到底的路就換另一邊），在中間那條路正上方，兩端用系統交流道接環線，城裡不設出入口；兩端的環線直線段放得下才蓋。
 * 郊區公路的穿越道（S38，kind 'link'）：每邊交流道之間的空檔一條，地面穿過高架下方、不接匝道；放不下的那邊沒有。
 */
export function highwayFor(layout: CityLayout): Highway | null {
  const city = walkBounds(layout);
  const w = city.maxX - city.minX;
  const d = city.maxZ - city.minZ;
  if (w < MIN_SIDE || d < MIN_SIDE) return null;
  const hx = city.maxX + HIGHWAY_GAP + DECK_WIDTH / 2;
  const hz = city.maxZ + HIGHWAY_GAP + DECK_WIDTH / 2;
  const ribbons: Ribbon[] = [];
  // 橫貫線：兩端各一個局部座標（東端 u = +x、v = +z，其他三端是它轉 90 度的倍數）
  let trunk = trunkLine(layout, city);
  const keepOut = new Map<Side, [number, number]>(); // 系統交流道占掉的沿邊範圍，菱形交流道避開
  if (trunk) {
    const t = trunk;
    const ends: Frame[] =
      t.axis === 'x'
        ? [
            { side: 'e', R: hx, world: (u, v) => ({ x: u, z: t.at + v }), lat: (v) => t.at + v },
            { side: 'w', R: hx, world: (u, v) => ({ x: -u, z: t.at - v }), lat: (v) => t.at - v }
          ]
        : [
            { side: 's', R: hz, world: (u, v) => ({ x: t.at - v, z: u }), lat: (v) => t.at - v },
            { side: 'n', R: hz, world: (u, v) => ({ x: t.at + v, z: -u }), lat: (v) => t.at + v }
          ];
    const straight = (t.axis === 'x' ? hz : hx) - CORNER; // 兩端那一邊的環線直線段（沿邊座標 ±這個）
    const built = ends.map((f) => ({ f, ...trunkEnd(f, f.R - DECK_WIDTH / 2 - HIGHWAY_GAP) }));
    if (built.every(({ f, vmin, vmax }) => Math.max(Math.abs(f.lat(vmin)), Math.abs(f.lat(vmax))) <= straight - 1)) {
      for (const { f, ribbons: rs, vmin, vmax } of built) {
        ribbons.push(...rs);
        const [l0, l1] = [f.lat(vmin), f.lat(vmax)].sort((p, q) => p - q) as [number, number];
        keepOut.set(f.side, [l0 - 4, l1 + 4]);
      }
    } else trunk = null;
  }
  const crosses: { side: Side; c: number; r: Ribbon }[] = []; // 菱形交流道的地面道路（S40 機場的聯絡道從其中一條延伸）
  const along = (len: number, lo: number) => {
    const n = Math.max(1, Math.round(len / EXIT_EVERY));
    return Array.from({ length: n }, (_, i) => lo + (len * (i + 0.5)) / n);
  };
  // 一邊的座標：a 是沿邊座標、b 是離城市中心的距離（往外為正），P 換成世界座標
  const sideFrame = (side: Side) => {
    const alongX = side === 'n' || side === 's';
    const out = side === 'n' || side === 'w' ? -1 : 1;
    const P = (a: number, b: number): Point => (alongX ? { x: a, z: out * b } : { x: out * b, z: a });
    const R = alongX ? hz : hx; // 高架中心線
    return { P, R, cityEdge: R - DECK_WIDTH / 2 - HIGHWAY_GAP, farEnd: R + DECK_WIDTH / 2 + HIGHWAY_GAP - RAMP_START };
  };
  const exits = new Map<Side, number[]>(); // 每邊蓋了的菱形交流道（沿邊位置），穿越道避開
  // 一個菱形交流道：沿邊位置 c
  const exit = (side: Side, c: number) => {
    const ko = keepOut.get(side);
    if (ko && c + RAMP_REACH + TAPER >= ko[0] && c - RAMP_REACH - TAPER <= ko[1]) return;
    exits.set(side, [...(exits.get(side) ?? []), c]);
    const { P, R, cityEdge, farEnd } = sideFrame(side);
    const cr = ribbon('cross', [P(c, cityEdge), P(c, farEnd)], [0, 0], RAMP_WIDTH);
    ribbons.push(cr);
    crosses.push({ side, c, r: cr });
    // 內側：從交流道道路分出去、貼到橋面內緣；外側同樣、貼到橋面外緣
    const sides = [
      { start: cityEdge + RAMP_START, lane: R - DECK_WIDTH / 2 - RAMP_WIDTH / 2, deck: 1 },
      { start: farEnd, lane: R + DECK_WIDTH / 2 + RAMP_WIDTH / 2, deck: -1 }
    ];
    for (const { start, lane, deck } of sides) {
      for (const dir of [-1, 1]) {
        // 三次貝茲：沿著高架方向分出去、爬升、靠過去，最後貼著橋面邊（控制點都在 lane 這側，不會先碰到橋面）；
        // 接著加減速車道斜斜地收進橋面那個方向的車道
        const p = new Path(P(c, start)).bez(P(c + dir * 4, start), P(c + dir * (RAMP_REACH - 5), lane), P(c + dir * RAMP_REACH, lane));
        const top = p.length - 1;
        p.to(P(c + dir * (RAMP_REACH + TAPER), lane + deck * RAMP_WIDTH));
        ribbons.push(ribbon('ramp', p.pts, heights(p.pts, [[0, 0], [top, HIGHWAY_HEIGHT]]), RAMP_WIDTH));
      }
    }
  };
  for (const x of along(w, city.minX)) {
    exit('n', x);
    exit('s', x);
  }
  for (const z of along(d, city.minZ)) {
    exit('w', z);
    exit('e', z);
  }
  // 郊區公路的獨立穿越道（S38，使用者選的 own-underpass：接在交流道道路外端會跟匝道疊在一起）：每邊在相鄰兩座交流道中間
  // 另開一條地面道路，從城市外緣直接穿過高架下方到外側，不接匝道；避開匝道（交流道 ±RAMP_REACH + TAPER）、系統交流道與城市兩端，
  // 有好幾個空檔挑中心離這邊中間最近的那個、放在空檔正中間；放不下就不開（郊區公路退回接交流道道路）
  const link = (side: Side, lo: number, hi: number) => {
    const pad = LINK_WIDTH / 2 + LINK_CLEAR;
    const taken = (exits.get(side) ?? []).map((c): [number, number] => [c - RAMP_REACH - TAPER - pad, c + RAMP_REACH + TAPER + pad]);
    const ko = keepOut.get(side);
    if (ko) taken.push([ko[0] - pad, ko[1] + pad]);
    taken.sort((p, q) => p[0] - q[0]);
    const gaps: [number, number][] = [];
    let from = lo + LINK_EDGE;
    for (const [a, b] of taken) {
      if (a >= from) gaps.push([from, a]);
      from = Math.max(from, b);
    }
    if (hi - LINK_EDGE >= from) gaps.push([from, hi - LINK_EDGE]);
    const mid = (lo + hi) / 2;
    const c = gaps.map(([a, b]) => (a + b) / 2).reduce<number | null>((best, m) => (best === null || Math.abs(m - mid) < Math.abs(best - mid) ? m : best), null);
    if (c === null) return;
    const { P, cityEdge, farEnd } = sideFrame(side);
    ribbons.push(ribbon('link', [P(c, cityEdge), P(c, farEnd)], [0, 0], LINK_WIDTH));
  };
  // 機場那一邊（S40，城市較長那邊）不開穿越道：郊區外環不從那邊接（機場有自己的聯絡道），開了是一條死路（S38 審查抓到）
  const airSide: Side = d >= w ? 'e' : 's';
  for (const [side, lo, hi] of [['n', city.minX, city.maxX], ['s', city.minX, city.maxX], ['w', city.minZ, city.maxZ], ['e', city.minZ, city.maxZ]] as const) if (side !== airSide) link(side, lo, hi);
  const e = DECK_WIDTH / 2;
  const outer = { minX: -hx - e, maxX: hx + e, minZ: -hz - e, maxZ: hz + e };
  const fit = (b: Box) => {
    outer.minX = Math.min(outer.minX, b.minX);
    outer.maxX = Math.max(outer.maxX, b.maxX);
    outer.minZ = Math.min(outer.minZ, b.minZ);
    outer.maxZ = Math.max(outer.maxZ, b.maxZ);
  };
  for (const r of ribbons) fit(r.box);
  // 機場（S40）：城市較長那邊（東西都行就東邊），那一側離中心最近的交流道道路延伸成聯絡道；那一側的交流道被橫貫線的系統交流道占掉時，
  // 從城市外緣中間另外拉一條地面道路過去（從環線、系統交流道底下穿過，那些最低都是 1.2，跟交流道道路一樣）。機場放在高架與匝道外面，所以照現在的外框算
  const side = airSide;
  const edge = side === 'e' ? outer.maxX : outer.maxZ;
  const cr = crosses.filter((q) => q.side === side).sort((a, b) => Math.abs(a.c) - Math.abs(b.c))[0];
  const airport = airportAt(side, edge, cr?.c ?? 0);
  {
    const start = cr ? cr.r.pts[0]! : side === 'e' ? { x: city.maxX, z: 0 } : { x: 0, z: city.maxZ };
    const road = ribbon('cross', [start, airport.entry], [0, 0], RAMP_WIDTH);
    if (cr) ribbons[ribbons.indexOf(cr.r)] = road;
    else ribbons.push(road);
    airport.pads.forEach(fit);
    for (const q of airport.blocks) fit(q.box);
  }
  const hw: Highway = { city, hx, hz, outer, ribbons, trunk, pillars: [], portals: [], airport };
  // 擋牆：離地的路面邊上，外面不是同高度的路面就有（加減速車道、橫貫線分隔島兩邊照這個自動決定）
  for (const r of ribbons) {
    r.walls = r.pts.map((p, k): [boolean, boolean] => {
      const y = r.ys[k]!;
      if (y <= 0.05) return [false, false];
      const n = ribbonNormal(r.pts, k);
      const open = (s: number) => {
        const q = { x: p.x + n.x * s * (r.width / 2 + 0.15), z: p.z + n.z * s * (r.width / 2 + 0.15) };
        return surfaces(hw, q, 0, true).some((h) => Math.abs(h - y) < 0.05);
      };
      return [!open(1), !open(-1)];
    });
  }
  // 橋墩：帶狀路面每 3 單位一根，底下有別的路面、在城市裡（街道上）不放；橫貫線在城裡另外放門形橋墩（下面）
  for (const r of ribbons) {
    for (let k = 3; k < r.pts.length; k += 6) {
      const p = r.pts[k]!;
      const y = r.ys[k]!;
      if (y < 0.4 || inside(p, city) || surfaces(hw, p, 0, false).some((h) => h < y - 0.3)) continue;
      hw.pillars.push({ x: p.x, z: p.z, y, city: false });
    }
  }
  if (trunk) {
    const t = trunk;
    const lo = t.axis === 'x' ? city.minX : city.minZ;
    const hi = t.axis === 'x' ? city.maxX : city.maxZ;
    // 門形橋墩（S128 使用者：橋墩不該立在馬路中間）：兩根柱子立在兩側人行道緣（PORTAL_OUT），橫樑托住橋面；
    // 每 5 一組，避開路口與路燈（照原位往兩旁挪，都挪不開就不放這組）
    const at = (s: number, off: number): Point => (t.axis === 'x' ? { x: s, z: t.at + off } : { x: t.at + off, z: s });
    const lamps = lampPosts(layout);
    const clear = (s: number) =>
      [-1, 1].every((k) => {
        const p = at(s, k * PORTAL_OUT);
        return !layout.intersections.some((i) => Math.hypot(i.x - p.x, i.z - p.z) < ROAD / 2 + 0.8) && !lamps.some((l) => Math.hypot(l.x - p.x, l.z - p.z) < PORTAL_LAMP_GAP);
      });
    for (let s0 = lo + 2.5; s0 < hi; s0 += 5) {
      const s = [0, 0.6, -0.6, 1.2, -1.2].map((d) => s0 + d).find((v) => v > lo && v < hi && clear(v));
      if (s === undefined) continue;
      const a = at(s, -PORTAL_OUT);
      const b = at(s, PORTAL_OUT);
      hw.pillars.push({ ...a, y: TRUNK_HEIGHT, city: true }, { ...b, y: TRUNK_HEIGHT, city: true });
      hw.portals.push({ a, b, y: TRUNK_HEIGHT });
    }
  }
  return hw;
}

const inside = (p: Point, b: Box, m = 0) => p.x >= b.minX + m && p.x <= b.maxX - m && p.z >= b.minZ + m && p.z <= b.maxZ - m;

/** 到高架中心線（圓角矩形）的帶號距離：外面正、裡面負。 */
export function ringOffset(hw: Highway, p: Point): number {
  const qx = Math.abs(p.x) - (hw.hx - CORNER);
  const qz = Math.abs(p.z) - (hw.hz - CORNER);
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - CORNER;
}

// 到帶狀路面中心線最近的點：第幾段、段上的比例、距離
function nearestOn(r: Ribbon, p: Point) {
  let best = { i: 0, f: 0, d: Infinity, x: 0, z: 0 };
  for (let i = 0; i + 1 < r.pts.length; i++) {
    const a = r.pts[i]!;
    const b = r.pts[i + 1]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const f = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    const x = a.x + dx * f;
    const z = a.z + dz * f;
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < best.d) best = { i, f, d, x, z };
  }
  return best;
}

// 帶狀路面的路段格子索引：每段外擴半寬加 GRID_PAD 碰到的格子記下段號（照段號由小到大）
const GRID_CELL = 4;
const GRID_PAD = 0.1; // 查詢的 m 最小是 −SEAM（0.05）；更小的退回逐段掃
const gridKey = (x: number, z: number) => Math.floor(x / GRID_CELL) * 100003 + Math.floor(z / GRID_CELL);
const grids = new WeakMap<Ribbon, Map<number, number[]>>();
function segmentGrid(r: Ribbon): Map<number, number[]> {
  let g = grids.get(r);
  if (g) return g;
  g = new Map();
  const e = r.width / 2 + GRID_PAD;
  for (let i = 0; i + 1 < r.pts.length; i++) {
    const a = r.pts[i]!, b = r.pts[i + 1]!;
    for (let cx = Math.floor((Math.min(a.x, b.x) - e) / GRID_CELL); cx <= Math.floor((Math.max(a.x, b.x) + e) / GRID_CELL); cx++)
      for (let cz = Math.floor((Math.min(a.z, b.z) - e) / GRID_CELL); cz <= Math.floor((Math.max(a.z, b.z) + e) / GRID_CELL); cz++) {
        const k = cx * 100003 + cz;
        const list = g.get(k);
        if (list) list.push(i);
        else g.set(k, [i]);
      }
  }
  grids.set(r, g);
  return g;
}

// 這一點在帶狀路面上（離中心線半寬 − m 內、不在頭尾的延長線上）的路面高度：照最近的那段；一條可能從自己底下穿過
// （系統交流道的環道尾巴從入口下面過），所以離最近那段很遠（取樣點差超過 4 個）、而且投影落在段中間的也算——
// 只看最近那段的話，入口旁邊會被當成在底下那層，車被推過分隔島（瀏覽器實測抓到）
// 只看格子裡的路段（segmentGrid）：結果跟逐段掃一樣——離中心線超過半寬的路段本來就不算，
// 最近那段在半寬內就一定在格子裡、略過的前後 4 段也一樣；在半寬外的話兩種都回空的。
// 原本每次查詢逐段掃兩遍，橫貫線外框蓋住整座城，城裡每個人、車、影子每格都掃（走路時每格約 3.6 ms）
export function ribbonHeights(r: Ribbon, p: Point, m: number): number[] {
  const hs: number[] = [];
  const last = r.pts.length - 2;
  const half = r.width / 2 - m;
  const segs = m < -GRID_PAD ? null : segmentGrid(r).get(gridKey(p.x, p.z));
  if (m >= -GRID_PAD && !segs) return hs;
  let n = { i: -10, f: 0, d: Infinity };
  for (const i of segs ?? r.pts.slice(1).keys()) {
    const a = r.pts[i]!;
    const b = r.pts[i + 1]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const f = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    const d = Math.hypot(p.x - (a.x + dx * f), p.z - (a.z + dz * f)); // 同 nearestOn 的算法（浮點順序一樣，邊界上才不會差）
    if (d < n.d) n = { i, f, d };
  }
  if (n.d <= half && !(n.i === 0 && n.f === 0) && !(n.i === last && n.f === 1)) hs.push(r.ys[n.i]! + (r.ys[n.i + 1]! - r.ys[n.i]!) * n.f);
  for (const i of segs ?? r.pts.slice(1).keys()) {
    if (Math.abs(i - n.i) <= 4) continue;
    const a = r.pts[i]!;
    const b = r.pts[i + 1]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const f = ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1);
    if (f < 0 || f > 1 || (i === 0 && f === 0) || (i === last && f === 1) || Math.hypot(p.x - a.x - dx * f, p.z - a.z - dz * f) > half) continue;
    const h = r.ys[i]! + (r.ys[i + 1]! - r.ys[i]!) * f;
    if (!hs.some((q) => Math.abs(q - h) < 0.3)) hs.push(h);
  }
  return hs;
}

// 這一點有的高架路面高度（城市地面另外算）：walk 時橋面只算分隔島兩邊的車道、邊界往內縮 m
function surfaces(hw: Highway, p: Point, m: number, walk: boolean): number[] {
  const hs: number[] = [];
  if (hw.airport?.pads.some((b) => inside(p, b, m))) hs.push(0); // 機場的地面（S40）
  const ring = Math.abs(ringOffset(hw, p));
  if (ring <= DECK_WIDTH / 2 - m && (!walk || ring >= MEDIAN / 2 + m)) hs.push(HIGHWAY_HEIGHT);
  for (const r of hw.ribbons) {
    if (!inside(p, r.box)) continue;
    hs.push(...ribbonHeights(r, p, m));
  }
  return hs;
}

/**
 * 這一點腳下的高架路面高度；城市地面、空地回 null。同一個水平位置可能有好幾層（高架下穿過的交流道道路），
 * 取不高過 y + LEVEL_STEP 的最高那層（y 是腳下現在的高度；沒給是最高那層，從上面掉下來的東西用）。
 */
export function highwayHeight(hw: Highway, p: Point, y = Infinity): number | null {
  // 路面各往外多算 SEAM：匝道斜斜併進橋面時，匝道邊和橋面邊之間有一條約 0.02 的縫，車剛好停在縫上會掉到地面（2026-11-03 使用者回報）
  const hs = surfaces(hw, p, -SEAM, false);
  if (inside(p, hw.city)) hs.push(NaN); // 城市地面（高度照場景算，回 null）
  if (!hs.length) return null;
  const level = (h: number) => (Number.isNaN(h) ? 0 : h);
  const below = hs.filter((h) => level(h) <= y + LEVEL_STEP);
  // 腳下以下最高的那層；全都比腳高（例如從底下鑽出來）就取最低的
  const pick = below.length ? below.reduce((a, h) => (level(h) > level(a) ? h : a)) : hs.reduce((a, h) => (level(h) < level(a) ? h : a));
  return Number.isNaN(pick) ? null : pick;
}

// 這一點在哪幾塊同一層的路面上（'city'、橋面內外兩邊 'in'／'out'、帶狀路面的編號），keepOnRoad 認「剛才在哪一塊」用
function onWhich(hw: Highway, q: Point, y: number): Set<string | number> {
  const ids = new Set<string | number>();
  if (y <= WALK_STEP && inside(q, hw.city)) ids.add('city');
  hw.airport?.pads.forEach((b, i) => y <= WALK_STEP && inside(q, b) && ids.add(`pad${i}`));
  const ring = ringOffset(hw, q);
  if (Math.abs(HIGHWAY_HEIGHT - y) <= WALK_STEP && Math.abs(ring) <= DECK_WIDTH / 2 && Math.abs(ring) >= MEDIAN / 2) ids.add(ring < 0 ? 'in' : 'out');
  hw.ribbons.forEach((r, i) => {
    if (!inside(q, r.box)) return;
    if (ribbonHeights(r, q, 0).some((h) => Math.abs(h - y) <= WALK_STEP)) ids.add(i);
  });
  return ids;
}

/**
 * 走、開出能走的範圍時，推回路面上（m 是人或車的半寬：邊界往內縮這麼多；y 是腳下現在的高度，只算同一層的路面——
 * 高架下的交流道道路不能走進橋面範圍、橋面上也不能走到底下的道路）；本來就在裡面原樣回傳。
 * prev 是上一步的位置（在路面上）：優先推回它所在的那幾塊，沒有才推到最近的——只看最近的話，
 * 系統交流道環道一開始往旁邊彎走、對向那條就在分隔島另一邊 0.2，車直直衝會被推過分隔島（瀏覽器實測抓到）。
 * 每格的位移很小，推回去就是沿著邊滑，不會卡住。
 */
export function keepOnRoad(hw: Highway, p: Point, m: number, y: number, prev?: Point): Point {
  // 自己這一點與前後左右各 m 都在同一層的路面上（不分哪一塊：匝道與橋面接起來的地方各自往內縮 m 的話，中間會有一條兩邊都不算的縫）
  const on = (q: Point) => (y <= WALK_STEP && inside(q, hw.city)) || surfaces(hw, q, 0, true).some((h) => Math.abs(h - y) <= WALK_STEP);
  const ok = (q: Point) => on(q) && on({ x: q.x + m, z: q.z }) && on({ x: q.x - m, z: q.z }) && on({ x: q.x, z: q.z + m }) && on({ x: q.x, z: q.z - m });
  if (ok(p)) return p;
  const options: { q: Point; id: string | number }[] = [];
  // 城市：夾進城市範圍往內 m（夾在邊上的話前後左右 m 有一點在城外，通不過 ok，會被推去別塊路面）
  options.push({ id: 'city', q: { x: Math.min(Math.max(p.x, hw.city.minX + m), hw.city.maxX - m), z: Math.min(Math.max(p.z, hw.city.minZ + m), hw.city.maxZ - m) } });
  // 橋面兩邊的車道：沿著帶號距離的梯度推回車道範圍（數值梯度）
  const ring = ringOffset(hw, p);
  const e = 0.01;
  const gx = (ringOffset(hw, { x: p.x + e, z: p.z }) - ringOffset(hw, { x: p.x - e, z: p.z })) / (2 * e);
  const gz = (ringOffset(hw, { x: p.x, z: p.z + e }) - ringOffset(hw, { x: p.x, z: p.z - e })) / (2 * e);
  const g = Math.hypot(gx, gz) || 1;
  const lo = MEDIAN / 2 + m + 1e-6;
  const hi = DECK_WIDTH / 2 - m - 1e-6;
  for (const [a, b, id] of [[lo, hi, 'out'], [-hi, -lo, 'in']] as const) {
    const to = Math.min(Math.max(ring, a), b);
    options.push({ id, q: { x: p.x - (gx / g) * (ring - to), z: p.z - (gz / g) * (ring - to) } });
  }
  // 機場的地面（S40）：夾進每一塊（邊界往內縮 m）
  hw.airport?.pads.forEach((b, i) => {
    if (!inside(p, b, -1)) return; // 附近的才算（不然城裡每次推都多算八塊）
    const x = Math.min(Math.max(p.x, b.minX + m), b.maxX - m);
    const z = Math.min(Math.max(p.z, b.minZ + m), b.maxZ - m);
    options.push({ id: `pad${i}`, q: { x, z } });
  });
  // 帶狀路面（附近的）：推回離中心線半寬 − m
  hw.ribbons.forEach((r, i) => {
    if (!inside(p, r.box, -1)) return;
    const n = nearestOn(r, p);
    const k = n.d > 1e-9 ? (r.width / 2 - m - 1e-6) / n.d : 0;
    options.push({ id: i, q: { x: n.x + (p.x - n.x) * k, z: n.z + (p.z - n.z) * k } });
  });
  const dist = (o: { q: Point }) => Math.hypot(o.q.x - p.x, o.q.z - p.z);
  const good = options.filter((o) => ok(o.q));
  const was = prev ? onWhich(hw, prev, y) : null;
  const same = was ? good.filter((o) => was.has(o.id)) : [];
  const pool = same.length ? same : good.length ? good : options;
  return pool.reduce((a, b) => (dist(b) < dist(a) ? b : a)).q;
}

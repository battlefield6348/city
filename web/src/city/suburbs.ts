// 郊區（S38，使用者決定）：五稜星地形（參考五稜郭），城市在中間，五個尖角各一座聖地，外緣一圈護城河；
// 東西南北四座交流道出去的公路通到尖角的平台（南邊對著凹口，T 字分兩邊）。平台上可以下車走、是安全區（不能打、不會受傷）；
// 公路與星形裡的草地只能開車（草地開得慢、濺泥巴）。純函式，不碰 Three.js。
// 有環城高架時郊區公路走獨立穿越道（S38，使用者選的 own-underpass：接在菱形交流道外端會跟匝道疊在一起）：每邊在兩座交流道中間
// 另一條地面道路（highway.ts 的 kind 'link'），從城市外緣穿過高架下方出城、不接匝道；那邊放不下才退回接交流道的地面道路。
// 高架正下方那段同一個位置有兩層（地面、橋面），開車的層由場景照腳下高度選。沒有高架（小城市）就從城市外緣直接出去。
import { CHURCH_D, CHURCH_INTERIOR, CHURCH_W } from './church';
import { DECK_WIDTH, highwayHeight, ringOffset, type Highway, type Side } from './highway';
import type { CityLayout } from './layout';
import { MAZU_INTERIOR } from './mazu';
import { SANSA_INTERIOR } from './sansa';
import { pyramidParts } from './pyramid';
import { shrineParts } from './shrine';
import { walkBounds, type Box, type Point } from './walk';

export type SiteKind = 'mazu' | 'sansa' | 'church' | 'shrine' | 'pyramid';
export const SITE_NAMES: Record<SiteKind, string> = { mazu: '媽祖廟', sansa: '山寺', church: '教堂', shrine: '神社', pyramid: '金字塔' };

export const SUB_ROAD_W = 2.2; // 郊區公路寬（雙向，約 8 公尺）
export const PLAZA = 22; // 平台邊長（約 80 公尺）
export const HILL = 3; // 山寺那座山的高度（約 11 公尺）
export const HILL_RUN = 25; // 山寺平台前那面坡多長（坡是平面，髮夾彎坡度 ≈ 2 × HILL ÷（π × HILL_RUN），約 7.6%；中間的直路斜著爬，2～4%）
const HAIRPIN_R = 3.5; // 髮夾彎半徑（約 13 公尺；車的轉彎半徑 ≈ 車速 ÷ 2.2，車速 7 以下轉得過）
const HAIRPIN_W = 2.8; // 髮夾彎路面加寬（一般 SUB_ROAD_W）
const CURVE_R = 5; // 一般公路轉角的圓弧半徑（約 19 公尺）
// 菱形交流道外側（照壓縮型菱形：匝道路口離橋約 45 公尺、匝道坡度 5% 以下）：兩條斜向匝道在穿越道上同一點從兩邊接進來，成十字路口

export interface RoadPt extends Point {
  y: number;
}
export interface Plaza {
  kind: SiteKind;
  box: Box; // 建築與停車場那塊方形平台
  area: Point[]; // 整個稜堡（兩個凹口與尖端圍成的三角形）：都是腹地，可以下車走、是安全區
  y: number;
  center: Point;
  rotY: number; // 建築正面朝向（朝公路來的方向）
  lot: Box; // 停車場（公路進來那側、偏一邊）
  slots: { x: number; z: number; heading: number }[]; // 車頭朝公路入口，開出去往公路一轉就是
}
export interface SubRoad {
  pts: RoadPt[];
  rails?: RoadPt[][]; // 山路下坡那側（彎道是外側）的護欄，一段一段（換邊或離開山坡就斷開）
  w: number; // 路寬
}
export interface Hill {
  origin: Point; // 坡腳中間
  up: Point; // 上坡方向（單位向量，朝尖端）
  run: number;
  y: number;
  outline: Point[]; // 坡腳左、坡頂左、尖端、坡頂右、坡腳右（畫山用）
}
export interface Suburbs {
  roads: SubRoad[];
  plazas: Plaza[];
  hill: Hill | null; // 山寺那個尖角（一面平的坡，坡頂到尖端是山頂）
  star: Point[]; // 五稜星外緣（護城河內岸）
  bounds: Box; // 五稜星的外框
  hw: Highway | null;
  city: Box;
  airport: Box | null; // 同事的郊區機場（S40）整塊的範圍（含 AIRPORT_CLEAR）：不是草地、公路繞開
}

const OUT: Record<Side, Point> = { n: { x: 0, z: -1 }, s: { x: 0, z: 1 }, e: { x: 1, z: 0 }, w: { x: -1, z: 0 } };

const at = (o: Point, d: Point, k: number): Point => ({ x: o.x + d.x * k, z: o.z + d.z * k });
const pt = (p: Point, y: number): RoadPt => ({ x: p.x, z: p.z, y });

// 折線的每個轉角換成半徑 r 的圓弧（太短的邊就縮小半徑；二次貝茲近似圓弧）
function fillet(pts: Point[], r: number): Point[] {
  const outPts: Point[] = [pts[0]!];
  for (let i = 1; i + 1 < pts.length; i++) {
    const [a, b, c] = [pts[i - 1]!, pts[i]!, pts[i + 1]!];
    const l1 = Math.hypot(b.x - a.x, b.z - a.z);
    const l2 = Math.hypot(c.x - b.x, c.z - b.z);
    const u1 = { x: (b.x - a.x) / l1, z: (b.z - a.z) / l1 };
    const u2 = { x: (c.x - b.x) / l2, z: (c.z - b.z) / l2 };
    const th = Math.acos(Math.min(1, Math.max(-1, u1.x * u2.x + u1.z * u2.z)));
    const t = Math.min(r * Math.tan(th / 2), l1 / 2, l2 / 2);
    const s0 = at(b, u1, -t);
    const s1 = at(b, u2, t);
    const n = Math.max(2, Math.ceil(th / 0.15));
    for (let k = 0; k <= n; k++) {
      const f = k / n;
      const g = 1 - f;
      outPts.push({ x: g * g * s0.x + 2 * g * f * b.x + f * f * s1.x, z: g * g * s0.z + 2 * g * f * b.z + f * f * s1.z });
    }
  }
  outPts.push(pts[pts.length - 1]!);
  return outPts;
}

// 停車場：離平台中心往公路那側 LOT_FRONT、往旁邊 LOT_SIDE，車位沿公路方向一排（使用者：要留空位給開車來的人，
// 所以格子比平常停的車多，見 CityScene 的 LOT_PARKED）
const LOT_SIDE = 7;
const LOT_FRONT = [-10.2, -8.9, -7.6, -6.3, -5.0, -3.7];
const LOT_MID = -6.95;
const LOT_HALF = { side: 1.4, front: 3.9 };

function plazaAround(kind: SiteKind, near: Point, out: Point, y: number, area: Point[]): Plaza {
  const center = at(near, out, PLAZA / 2);
  const h = PLAZA / 2;
  const side = { x: -out.z, z: out.x };
  const heading = Math.atan2(-side.x, -side.z);
  const lotC = at(at(center, side, LOT_SIDE), out, LOT_MID);
  const hx = Math.abs(side.x) * LOT_HALF.side + Math.abs(out.x) * LOT_HALF.front;
  const hz = Math.abs(side.z) * LOT_HALF.side + Math.abs(out.z) * LOT_HALF.front;
  return {
    kind,
    box: { minX: center.x - h, maxX: center.x + h, minZ: center.z - h, maxZ: center.z + h },
    area,
    y,
    center,
    rotY: Math.atan2(-out.x, -out.z),
    lot: { minX: lotC.x - hx, maxX: lotC.x + hx, minZ: lotC.z - hz, maxZ: lotC.z + hz },
    slots: LOT_FRONT.map((f) => ({ ...at(at(center, side, LOT_SIDE), out, f), heading }))
  };
}

/**
 * 郊區公路的起點：這邊的獨立穿越道（highway.ts 的 kind 'link'，S38 使用者選的 own-underpass）在高架外的那一端；
 * 這邊放不下穿越道就退回離中間最近的菱形交流道（S39）地面道路外端；都沒有（系統交流道占掉）回 null。
 */
function exitNear(hw: Highway, side: Side): Point | null {
  const ns = side === 'n' || side === 's';
  const sign = side === 'n' || side === 'w' ? -1 : 1;
  const endsOf = (kind: 'link' | 'cross') =>
    hw.ribbons
      .filter((r) => r.kind === kind)
      .map((r) => r.pts[r.pts.length - 1]!)
      .filter((p) => (ns ? sign * p.z > hw.hz : sign * p.x > hw.hx));
  const link = endsOf('link');
  const ends = link.length ? link : endsOf('cross');
  return ends.reduce<Point | null>((a, b) => (!a || Math.abs(ns ? b.x : b.z) < Math.abs(ns ? a.x : a.z) ? b : a), null);
}


// 機場（S40）整塊的範圍：地面與建築的外框再往外 AIRPORT_CLEAR；沒有高架就沒有機場
const AIRPORT_CLEAR = 3;
function airportBox(hw: Highway | null): Box | null {
  const ap = hw?.airport;
  if (!ap) return null;
  const all = [...ap.pads, ...ap.blocks.map((b) => b.box)];
  return {
    minX: Math.min(...all.map((b) => b.minX)) - AIRPORT_CLEAR,
    maxX: Math.max(...all.map((b) => b.maxX)) + AIRPORT_CLEAR,
    minZ: Math.min(...all.map((b) => b.minZ)) - AIRPORT_CLEAR,
    maxZ: Math.max(...all.map((b) => b.maxZ)) + AIRPORT_CLEAR
  };
}

/**
 * 從 start（高架外那一端）往外走會撞到機場的話，繞過去：先往外 2、沿邊走到機場比較靠 toward 那一側的外面、再往外走過機場，
 * 回傳經過的點（第一個是 start，最後一個是繞完的地方）；不會撞到就只有 start。
 */
export function detour(airport: Box | null, ns: boolean, out: Point, start: Point, toward: Point): Point[] {
  if (!airport) return [start];
  const lat = (p: Point) => (ns ? p.x : p.z);
  const lo = ns ? airport.minX : airport.minZ;
  const hi = ns ? airport.maxX : airport.maxZ;
  const s0 = ns ? start.z * out.z : start.x * out.x; // 離城市中心多遠（往外為正）
  const far = ns ? (out.z > 0 ? airport.maxZ : -airport.minZ) : out.x > 0 ? airport.maxX : -airport.minX;
  const near = ns ? (out.z > 0 ? airport.minZ : -airport.maxZ) : out.x > 0 ? airport.minX : -airport.maxX;
  if (lat(start) <= lo || lat(start) >= hi || far <= s0) return [start]; // 不在機場正前方或機場在後面
  const edge = Math.abs(lat(toward) - lo) < Math.abs(lat(toward) - hi) ? lo - 1 : hi + 1;
  const P = (l: number, d: number): Point => (ns ? { x: l, z: d * out.z } : { x: d * out.x, z: l });
  // 起點已經在機場裡（那一邊沒有穿越道、退回接交流道道路，而那條道路被延長成機場的聯絡道）：退回機場外緣，從聯絡道分岔出去
  if (s0 >= near - 1) {
    const back = P(lat(start), near - 1);
    return [back, P(edge, near - 1), P(edge, far + 3)];
  }
  const d1 = Math.min(s0 + 2, near - 1);
  return [start, P(lat(start), d1), P(edge, d1), P(edge, far + 3)];
}

// 五稜星（S38，使用者要求參考五稜郭）：郊區地形是以城市中心為中心的五角星，尖角朝 TIP_DEG，
// 五座聖地各在一個尖角；星形外緣一圈護城河（車開不過去）。凹口半徑照城市（含交流道）大小算，尖角是凹口的 STAR_RATIO 倍
const STAR_RATIO = 2;
const STAR_MARGIN = 12; // 凹口離交流道外緣多遠
const TIP_DEG: Record<SiteKind, number> = { sansa: 0, mazu: 72, church: 144, shrine: 216, pyramid: 288 }; // 從北順時針
export const MOAT_W = 6; // 護城河寬（約 22 公尺）
const TIP_SITES: Record<Side, SiteKind[]> = { n: ['sansa'], e: ['mazu'], s: ['church', 'shrine'], w: ['pyramid'] }; // 南邊交流道剛好對著凹口，T 字分兩邊

const bearing = (deg: number): Point => ({ x: Math.sin((deg * Math.PI) / 180), z: -Math.cos((deg * Math.PI) / 180) });

function starPolygon(rIn: number, rOut: number): Point[] {
  return Array.from({ length: 10 }, (_, k) => at({ x: 0, z: 0 }, bearing(k * 36), k % 2 ? rIn : rOut));
}

export function inPolygon(poly: Point[], p: Point): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

// 到星形邊最近的點與那條邊往內的法線（星形對中心是星狀的，往中心那側就是裡面）
function nearestEdge(poly: Point[], p: Point) {
  let best = { d: Infinity, x: 0, z: 0, nx: 0, nz: 0 };
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    const n = nearest({ ...a, y: 0 }, { ...b, y: 0 }, p);
    if (n.d >= best.d) continue;
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    let nx = -(b.z - a.z) / l;
    let nz = (b.x - a.x) / l;
    if (nx * -a.x + nz * -a.z < 0) [nx, nz] = [-nx, -nz];
    best = { d: n.d, x: n.x, z: n.z, nx, nz };
  }
  return best;
}

/** 星形往外推 w 的多邊形（每條邊平移、相鄰兩條取交點）：護城河外岸。 */
export function offsetStar(poly: Point[], w: number): Point[] {
  const lines = poly.map((a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    let nx = -(b.z - a.z) / l;
    let nz = (b.x - a.x) / l;
    if (nx * -a.x + nz * -a.z < 0) [nx, nz] = [-nx, -nz];
    return { a: at(a, { x: -nx, z: -nz }, w), d: { x: (b.x - a.x) / l, z: (b.z - a.z) / l } };
  });
  return lines.map((l2, i) => {
    const l1 = lines[(i - 1 + lines.length) % lines.length]!;
    const den = l1.d.x * l2.d.z - l1.d.z * l2.d.x;
    const t = ((l2.a.x - l1.a.x) * l2.d.z - (l2.a.z - l1.a.z) * l2.d.x) / den;
    return at(l1.a, l1.d, t);
  });
}

/** 這座城市的郊區：四座交流道（沒有高架就從城市外緣每邊正中間）出去的公路，通到五稜星五個尖角的平台。 */
export function suburbsFor(layout: CityLayout, hw: Highway | null): Suburbs {
  const city = walkBounds(layout);
  const roads: SubRoad[] = [];
  const plazas: Plaza[] = [];
  let hill: Hill | null = null;
  const road = (pts: RoadPt[]) => roads.push({ pts, w: SUB_ROAD_W });
  const flat = (q: Point) => pt(q, 0);
  const reachOf = (ns: boolean) => (hw ? (ns ? hw.outer.maxZ : hw.outer.maxX) : ns ? city.maxZ : city.maxX);
  const rIn = Math.max(reachOf(true), reachOf(false)) + STAR_MARGIN;
  const airport = airportBox(hw);
  const star = starPolygon(rIn, rIn * STAR_RATIO);
  // 平台放在尖角裡：從尖端往中心退，退到整個平台（多留 1）都在星形裡；平台朝向取尖角方向較大的那個軸
  const plazaIn = (kind: SiteKind) => {
    const a = bearing(TIP_DEG[kind]);
    const out = Math.abs(a.x) > Math.abs(a.z) ? { x: Math.sign(a.x), z: 0 } : { x: 0, z: Math.sign(a.z) };
    const tip = at({ x: 0, z: 0 }, a, rIn * STAR_RATIO);
    const h = PLAZA / 2 + 1;
    const notch = (sg: number) => at({ x: 0, z: 0 }, bearing(TIP_DEG[kind] + sg * 36), rIn);
    for (let t = 10; ; t += 0.5) {
      const c = at(tip, a, -t);
      if ([-1, 1].every((sx) => [-1, 1].every((sz) => inPolygon(star, { x: c.x + sx * h, z: c.z + sz * h })))) return { near: at(c, out, -PLAZA / 2), out, a, tip, area: [notch(-1), tip, notch(1)] };
    }
  };
  for (const side of ['n', 'e', 's', 'w'] as Side[]) {
    const out = OUT[side];
    const ns = side === 'n' || side === 's';
    // 有高架就從那邊穿越道（放不下是菱形交流道的地面道路）外端接出去；都沒有或沒有高架就從城市外緣正中間
    const exitAt = (hw && exitNear(hw, side)) ?? at({ x: 0, z: 0 }, out, ns ? city.maxZ : city.maxX);
    // 機場那一邊（S40 機場蓋在高架外，使用者要郊區不要跟它重疊）：出了高架先往側邊繞到機場外、再往外，才接到聖地；
    // 往哪側繞看那一邊的聖地在哪
    const toward = plazaIn(TIP_SITES[side][0]!).near;
    const around = detour(airport, ns, out, exitAt, toward);
    if (around.length > 1) road(fillet(around, CURVE_R).map(flat));
    const start = around[around.length - 1]!;
    if (side === 's') {
      // 南邊對著凹口：直走一小段到 T 字路口，往左右垂直分出去再彎進兩個尖角
      const j = at(start, out, 6);
      road([flat(start), flat(j)]);
      for (const kind of TIP_SITES.s) {
        const z = plazaIn(kind);
        const dir = { x: Math.sign(z.a.x), z: 0 };
        road(fillet([j, at(j, dir, 10), at(z.near, z.out, -8), z.near], CURVE_R).map(flat));
        plazas.push(plazaAround(kind, z.near, z.out, 0, z.area));
      }
      continue;
    }
    const kind = TIP_SITES[side][0]!;
    const z = plazaIn(kind);
    if (kind !== 'sansa') {
      road(fillet([start, at(start, out, 8), at(z.near, z.out, -8), z.near], CURVE_R).map(flat));
      plazas.push(plazaAround(kind, z.near, z.out, 0, z.area));
      continue;
    }
    // 山寺：北尖角整片往尖端抬高，平台前 HILL_RUN 是一面平的坡（u 往東、s 往上坡），坡上兩個髮夾彎；平台以外的尖端是山頂
    const up = z.a;
    const u = { x: -up.z, z: up.x };
    const origin = at(z.near, up, -HILL_RUN);
    const sideAt = (s0: number, sign: number) => {
      // 坡上 s0 那條等高線和星形邊（尖端到凹口）的交點
      const notch = at({ x: 0, z: 0 }, bearing(TIP_DEG.sansa + sign * 36), rIn);
      const q = at(origin, up, s0);
      const t = ((q.x - z.tip.x) * up.x + (q.z - z.tip.z) * up.z) / ((notch.x - z.tip.x) * up.x + (notch.z - z.tip.z) * up.z);
      return { x: z.tip.x + (notch.x - z.tip.x) * t, z: z.tip.z + (notch.z - z.tip.z) * t };
    };
    hill = { origin, up, run: HILL_RUN, y: HILL, outline: [sideAt(0, -1), sideAt(HILL_RUN, -1), z.tip, sideAt(HILL_RUN, 1), sideAt(0, 1)] };
    const Q = ([a, b]: readonly [number, number]) => at(at(origin, u, a), up, b);
    const onHill = (q: Point) => pt(q, slopeY(hill!, q));
    const leg = (...ps: (readonly [number, number])[]) => fillet(ps.map(Q), CURVE_R).map(onHill);
    const R = HAIRPIN_R;
    const turn = (cu: number, cs: number, sign: number) =>
      Array.from({ length: 13 }, (_, k) => {
        const a = (k / 12) * Math.PI;
        return onHill(Q([cu + sign * Math.sin(a) * R, cs - Math.cos(a) * R]));
      });
    const t1 = { u: -10, s: 3.5 + R };
    const t2 = { u: 10, s: t1.s + R + 3.5 };
    const pieces = [
      { pts: [onHill(start), ...leg([u.x * (start.x - origin.x) + u.z * (start.z - origin.z), -8], [0, -6], [-4, t1.s - R], [t1.u, t1.s - R])], w: SUB_ROAD_W },
      { pts: turn(t1.u, t1.s, -1), w: HAIRPIN_W, c: t1 },
      { pts: leg([t1.u, t1.s + R], [4, t2.s - R], [t2.u, t2.s - R]), w: SUB_ROAD_W },
      { pts: turn(t2.u, t2.s, 1), w: HAIRPIN_W, c: t2 },
      { pts: leg([t2.u, t2.s + R], [2, t2.s + R], [0, HILL_RUN], [0, HILL_RUN + 6]), w: SUB_ROAD_W }
    ];
    for (const { pts, w, c } of pieces) {
      // 護欄：彎道在外側（離彎心遠的那邊）；直路在下坡那側；平地與山頂不放
      const cc = c && Q([c.u, c.s]);
      const rails: RoadPt[][] = [];
      let run: RoadPt[] = [];
      let last = 0;
      const flush = () => {
        if (run.length > 1) rails.push(run);
        run = [];
      };
      pts.forEach((q, k) => {
        const nb = pts[Math.min(k + 1, pts.length - 1)]!;
        const pb = pts[Math.max(k - 1, 0)]!;
        const l = Math.hypot(nb.x - pb.x, nb.z - pb.z) || 1;
        const n = { x: -(nb.z - pb.z) / l, z: (nb.x - pb.x) / l };
        const a = at(q, n, w / 2 + 0.15);
        const b = at(q, n, -(w / 2 + 0.15));
        const side = cc ? (Math.hypot(a.x - cc.x, a.z - cc.z) > Math.hypot(b.x - cc.x, b.z - cc.z) ? 1 : -1) : slopeY(hill!, a) < slopeY(hill!, b) ? 1 : -1;
        if (q.y <= 0.05 || q.y >= HILL - 0.05 || side !== last) flush();
        last = side;
        if (q.y <= 0.05 || q.y >= HILL - 0.05) return;
        const pick = side > 0 ? a : b;
        run.push(pt(pick, slopeY(hill!, pick)));
      });
      flush();
      roads.push({ pts, w, ...(rails.length ? { rails } : {}) });
    }
    plazas.push(plazaAround('sansa', z.near, z.out, HILL, z.area));
  }
  const xs = star.map((p) => p.x);
  const zs = star.map((p) => p.z);
  return { roads, plazas, hill, star, hw, city, airport, bounds: { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) } };
}

/** 山寺那面坡的高度：沿 up 從 origin 走 run 由 0 升到 y，再往上（尖端那塊山頂）都是 y；坡下是 0。 */
export function slopeY(h: Hill, p: Point): number {
  const s = (p.x - h.origin.x) * h.up.x + (p.z - h.origin.z) * h.up.z;
  return h.y * Math.min(1, Math.max(0, s / h.run));
}

/** 郊區草地（S38，使用者要求不擋車，只是開得慢、濺泥巴）：五稜星裡、高架外緣以外（沒有高架是城市以外）。 */
export function inCountry(s: Suburbs, p: Point, m = 0): boolean {
  if (!inPolygon(s.star, p) || (m > 0 && nearestEdge(s.star, p).d < m)) return false;
  if (s.airport && inBox(p, { minX: s.airport.minX - m, maxX: s.airport.maxX + m, minZ: s.airport.minZ - m, maxZ: s.airport.maxZ + m })) return false;
  return s.hw ? ringOffset(s.hw, p) > DECK_WIDTH / 2 + m : !inBox(p, { minX: s.city.minX - m, maxX: s.city.maxX + m, minZ: s.city.minZ - m, maxZ: s.city.maxZ + m });
}

/** 開在草地上（不在公路、平台上）。 */
export const onGrass = (s: Suburbs, p: Point) => inCountry(s, p) && !plazaAt(s, p) && !segments(s).some(([a, b, h]) => nearest(a, b, p).d <= h);

const inBox = (p: Point, b: Box, m = 0) => p.x >= b.minX + m && p.x <= b.maxX - m && p.z >= b.minZ + m && p.z <= b.maxZ - m;

// 到一段公路中心線最近的點：比例、距離、那點
function nearest(a: RoadPt, b: RoadPt, p: Point) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const f = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  const x = a.x + dx * f;
  const z = a.z + dz * f;
  return { f, d: Math.hypot(p.x - x, p.z - z), x, z, y: a.y + (b.y - a.y) * f };
}

/** 到一條路中心線的距離。 */
export const roadDist = (pts: RoadPt[], p: Point) => Math.min(...pts.slice(1).map((b, i) => nearest(pts[i]!, b, p).d));

function segments(s: Suburbs) {
  return s.roads.flatMap((r) => r.pts.slice(1).map((b, i) => [r.pts[i]!, b, r.w / 2] as const));
}

const RAMP_WALL_Y = 0.3; // 高架匝道離地超過這個高度那段有擋牆：草地上的車開不上去

// 草地上能開的地方：底下沒有架高的高架路面（S39 的匝道、橋面；地面道路與接地那段不算）
const grassOk = (s: Suburbs, p: Point, m: number) => inCountry(s, p, m) && !(s.hw && [0, 1, 2, 3].some((k) => (highwayHeight(s.hw!, { x: p.x + Math.cos((k * Math.PI) / 2) * m, z: p.z + Math.sin((k * Math.PI) / 2) * m }) ?? 0) > RAMP_WALL_Y));

/** 站在哪個平台上（安全區），沒有回 null。 */
export const plazaAt = (s: Suburbs, p: Point): Plaza | null => s.plazas.find((z) => inBox(p, z.box) || inPolygon(z.area, p)) ?? null;

// 稜堡裡、離三邊都至少 m
const inArea = (z: Plaza, p: Point, m: number) => inPolygon(z.area, p) && edgeDist(z.area, p) >= m;
function edgeDist(poly: Point[], p: Point): number {
  return Math.min(...poly.map((a, i) => nearest({ ...a, y: 0 }, { ...poly[(i + 1) % poly.length]!, y: 0 }, p).d));
}

/** 稜堡的地面高度：山寺那座照山坡（坡下 0、山頂 HILL），其他都是平地。 */
const plazaY = (s: Suburbs, z: Plaza, p: Point) => (z.y && s.hill ? slopeY(s.hill, p) : z.y);

/** 平台、公路路面的高度；不在上面回 null。 */
export function suburbHeight(s: Suburbs, p: Point): number | null {
  const z = plazaAt(s, p);
  if (z) return plazaY(s, z, p);
  let best: { d: number; y: number } | null = null;
  for (const [a, b, h] of segments(s)) {
    const n = nearest(a, b, p);
    if (n.d <= h && (!best || n.d < best.d)) best = n;
  }
  if (best) return best.y;
  return s.hill && inCountry(s, p) ? slopeY(s.hill, p) || null : null;
}

/** 在不在郊區能去的地方（m 是人或車的半寬）：平台都行；開車多公路與草地。 */
export function onSuburb(s: Suburbs, p: Point, m: number, walking: boolean): boolean {
  if (s.plazas.some((z) => inBox(p, z.box, m) || inArea(z, p, m))) return true;
  return !walking && (segments(s).some(([a, b, h]) => nearest(a, b, p).d <= h - m) || grassOk(s, p, m));
}

/** 推回郊區最近能去的地方（給 onSuburb 不成立時用）。 */
export function pushOntoSuburb(s: Suburbs, p: Point, m: number, walking: boolean): Point {
  const options: Point[] = s.plazas.flatMap(({ box: b, area }) => {
    // 稜堡：推到最近那條邊往重心退 m
    const g = { x: (area[0]!.x + area[1]!.x + area[2]!.x) / 3, z: (area[0]!.z + area[1]!.z + area[2]!.z) / 3 };
    const e = area.map((a, i) => nearest({ ...a, y: 0 }, { ...area[(i + 1) % 3]!, y: 0 }, p)).reduce((a, b) => (b.d < a.d ? b : a));
    const l = Math.hypot(g.x - e.x, g.z - e.z) || 1;
    return [
      { x: Math.min(Math.max(p.x, b.minX + m), b.maxX - m), z: Math.min(Math.max(p.z, b.minZ + m), b.maxZ - m) },
      { x: e.x + ((g.x - e.x) / l) * (m + 0.02), z: e.z + ((g.z - e.z) / l) * (m + 0.02) }
    ];
  });
  if (!walking) {
    // 草地的邊：星形邊往內（護城河岸）
    const e = nearestEdge(s.star, p);
    const inStar = inPolygon(s.star, p);
    if (!inStar || e.d < m) {
      options.push({ x: e.x + e.nx * (m + 0.01), z: e.z + e.nz * (m + 0.01) });
    }
    // 高架外緣往外（沿帶號距離的梯度推）
    if (s.hw) {
      const e = 0.01;
      const r = ringOffset(s.hw, p);
      const gx = (ringOffset(s.hw, { x: p.x + e, z: p.z }) - ringOffset(s.hw, { x: p.x - e, z: p.z })) / (2 * e);
      const gz = (ringOffset(s.hw, { x: p.x, z: p.z + e }) - ringOffset(s.hw, { x: p.x, z: p.z - e })) / (2 * e);
      const g = Math.hypot(gx, gz) || 1;
      const push = DECK_WIDTH / 2 + m + 0.01 - r;
      if (push > 0) options.push({ x: p.x + (gx / g) * push, z: p.z + (gz / g) * push });
    }
    // 撞上架高匝道的草地車：往四周找最近能開的草地（在匝道上的那台由場景的 keepOnRoad 推回路面）
    for (let r = 0.1; r <= 2; r += 0.1) {
      const q = Array.from({ length: 16 }, (_, k) => ({ x: p.x + Math.cos((k * Math.PI) / 8) * r, z: p.z + Math.sin((k * Math.PI) / 8) * r })).find((c) => grassOk(s, c, m));
      if (q) {
        options.push(q);
        break;
      }
    }
    for (const [a, b, h] of segments(s)) {
      const n = nearest(a, b, p);
      const k = n.d > 1e-9 ? (h - m) / n.d : 0;
      options.push({ x: n.x + (p.x - n.x) * k, z: n.z + (p.z - n.z) * k });
    }
  }
  return options.reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a));
}

// 建築占地（寬：左右、深：前後，單位同城市；1 ≈ 3.75 公尺），放在平台中間往後退 SITE_BACK，前面留廣場
export const SITE_SIZE: Record<SiteKind, { w: number; d: number }> = {
  mazu: { w: 9, d: 6 },
  sansa: { w: 8, d: 6 },
  church: { w: CHURCH_W, d: CHURCH_D },
  shrine: { w: 6, d: 9 },
  pyramid: { w: 10, d: 10 }
};
export const SITE_BACK = 3;

/** 建築的中心（平台中心往後退）。 */
export const siteCenter = (z: Plaza): Point => ({ x: z.center.x - Math.sin(z.rotY) * SITE_BACK, z: z.center.z - Math.cos(z.rotY) * SITE_BACK });

/** 建築自己的座標（正面 +z、原點在地面中央，同模型）換到世界：跟模型的 rotation.y = rotY 一樣轉。 */
export function siteToWorld(z: Plaza, p: Point): Point {
  const c = siteCenter(z);
  const cos = Math.cos(z.rotY);
  const sin = Math.sin(z.rotY);
  return { x: c.x + p.x * cos + p.z * sin, z: c.z - p.x * sin + p.z * cos };
}

// 走得進去的建築（S38-3 起）：牆（門口留開）與室內擋人的家具，建築自己的座標；沒列的整棟是一個實心方框
// 神社、金字塔（S38-4、S38-5）只有牆，`props` 是建築外的小東西（鳥居柱、方尖碑…），放在 SITE_OUTSIDE 走路、開車、鏡頭都擋
const SHRINE_PARTS = shrineParts();
const PYRAMID_PARTS = pyramidParts();
export const SITE_INTERIOR: Partial<Record<SiteKind, { walls: Box[]; props: Box[] }>> = {
  mazu: MAZU_INTERIOR,
  sansa: SANSA_INTERIOR,
  church: CHURCH_INTERIOR,
  shrine: { walls: SHRINE_PARTS.walls, props: [] },
  pyramid: { walls: PYRAMID_PARTS.walls, props: [] }
};
const SITE_OUTSIDE: Partial<Record<SiteKind, Box[]>> = { shrine: SHRINE_PARTS.props, pyramid: PYRAMID_PARTS.props };

// 建築座標的方框換到世界（rotY 都是 90° 的倍數，轉完還是軸對齊）再往外加 radius
function worldBox(z: Plaza, b: Box, radius: number): Box {
  const a = siteToWorld(z, { x: b.minX, z: b.minZ });
  const c = siteToWorld(z, { x: b.maxX, z: b.maxZ });
  return { minX: Math.min(a.x, c.x) - radius, maxX: Math.max(a.x, c.x) + radius, minZ: Math.min(a.z, c.z) - radius, maxZ: Math.max(a.z, c.z) + radius };
}

/**
 * 建築擋人、擋車、拉近鏡頭的方框。`walk`：走得進去的建築是牆加家具（人從門口進去），其他整棟；
 * `drive`：一律整棟（車開不進去）；`camera`：走得進去的只有牆（第三人稱鏡頭不被長椅拉近），其他整棟。
 */
export function siteBoxes(s: Suburbs, radius: number, use: 'walk' | 'drive' | 'camera' = 'walk'): Box[] {
  return s.plazas.flatMap((z) => {
    const inside = use !== 'drive' ? SITE_INTERIOR[z.kind] : undefined;
    const { w, d } = SITE_SIZE[z.kind];
    const own = inside ? (use === 'walk' ? [...inside.walls, ...inside.props] : inside.walls) : [{ minX: -w / 2, maxX: w / 2, minZ: -d / 2, maxZ: d / 2 }];
    return [...own, ...(SITE_OUTSIDE[z.kind] ?? [])].map((b) => worldBox(z, b, radius));
  });
}

/** 在公路或草地上（不在平台、也不在城市或高架那段起點）：這裡不能下車。 */
export function onSuburbRoad(s: Suburbs, p: Point, city: Box): boolean {
  if (plazaAt(s, p) || inBox(p, city)) return false;
  return inCountry(s, p) || segments(s).some(([a, b, h]) => nearest(a, b, p).d <= h);
}

// 腹地的地面（使用者選）：金字塔沙漠、山寺森林、神社竹林、教堂草地、媽祖廟石子路
export type Ground = 'desert' | 'forest' | 'bamboo' | 'grass' | 'gravel';
export const SITE_GROUND: Record<SiteKind, Ground> = { pyramid: 'desert', sansa: 'forest', shrine: 'bamboo', church: 'grass', mazu: 'gravel' };

/**
 * 森林、竹林的植物位置：腹地（三角形）裡固定種子撒點，避開平台方框（建築與停車場）外 1、公路兩側 1、星形邊 1，
 * 彼此至少隔 gap。只是畫的，不擋人車。
 */
export function plantSpots(s: Suburbs, z: Plaza, count: number, gap: number, seed = 1): Point[] {
  let x = seed >>> 0 || 1;
  const rand = () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const [a, b, c] = z.area as [Point, Point, Point];
  const out: Point[] = [];
  for (let tries = 0; out.length < count && tries < count * 30; tries++) {
    let u = rand();
    let v = rand();
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const p = { x: a.x + (b.x - a.x) * u + (c.x - a.x) * v, z: a.z + (b.z - a.z) * u + (c.z - a.z) * v };
    if (inBox(p, { minX: z.box.minX - 1, maxX: z.box.maxX + 1, minZ: z.box.minZ - 1, maxZ: z.box.maxZ + 1 })) continue;
    if (nearestEdge(s.star, p).d < 1) continue;
    if (s.roads.some((r) => roadDist(r.pts, p) < r.w / 2 + 1)) continue;
    if (out.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < gap)) continue;
    out.push(p);
  }
  return out;
}

/**
 * 車輪底下是哪種郊外地面（S38，使用者要不同地面濺不同的東西、車速也不同）：
 * 聖地腹地照 SITE_GROUND（平台方框——建築與停車場——與公路不算），星形裡其他草地是 'field'；都不是回 null。
 */
export function groundUnder(s: Suburbs, p: Point): Ground | 'field' | null {
  if (!inCountry(s, p) || segments(s).some(([a, b, h]) => nearest(a, b, p).d <= h)) return null;
  const z = s.plazas.find((q) => inPolygon(q.area, p));
  if (!z) return 'field';
  return inBox(p, z.box) ? null : SITE_GROUND[z.kind];
}

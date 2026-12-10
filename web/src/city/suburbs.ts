// 郊區（S38，使用者決定）：高架外一圈外環道路，五座聖地是外環外側的方正園區（使用者 2026-11-02 從五稜星改成這樣），
// 城裡經過穿越道出城接到外環。園區裡可以下車走、是安全區（不能打、不會受傷）；公路與草地只能開車（草地開得慢、濺東西）。
// 純函式，不碰 Three.js。
// 有環城高架時郊區公路走獨立穿越道（S38，使用者選的 own-underpass：接在菱形交流道外端會跟匝道疊在一起）：每邊在兩座交流道中間
// 另一條地面道路（highway.ts 的 kind 'link'），從城市外緣穿過高架下方出城、不接匝道；那邊放不下才退回接交流道的地面道路。
// 高架正下方那段同一個位置有兩層（地面、橋面），開車的層由場景照腳下高度選。沒有高架（小城市）就從城市外緣直接出去。
import { CHURCH_D, CHURCH_INTERIOR, CHURCH_W } from './church';
import type { CampusCtx, CampusRoad } from './campusRoads';
import { roadChurch } from './roadChurch';
import { roadMazu } from './roadMazu';
import { roadPyramid } from './roadPyramid';
import { roadShrine } from './roadShrine';
import { DECK_WIDTH, highwayHeight, ringOffset, type Highway, type Side } from './highway';
import type { CityLayout } from './layout';
import { MAZU_INTERIOR } from './mazu';
import { SANSA_INTERIOR } from './sansa';
import { pyramidParts } from './pyramid';
import { carTrack, TRACK_D, TRACK_W, type Track } from './raceTrack';
import { BASE_D, BASE_W, baseAt, baseBoxes, onBase, openToSea, type Base } from './base';
import { COSTCO_D, COSTCO_W, costcoAt, costcoBoxes, onCostco, type Costco } from './costco';
import { LAB_D, LAB_W, labAt, labBoxes, onLab, type Lab } from './lab';
import { portBoxes, portOf } from './port';
import { beachBoxes, beachLat, beachProps, beachY, sandOf, SHALLOW_W, SHORE_WIGGLE, shoreOf, type Beach } from './beach';
import { shrineParts } from './shrine';
import { bikewayOf, onBikeway, type Bikeway } from './bikeway';
import { seaLayout } from './seaLayout';
import { walkBounds, type Box, type Point } from './walk';

export type SiteKind = 'mazu' | 'sansa' | 'church' | 'shrine' | 'pyramid';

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
  area: Point[]; // 整個園區（外環外側的矩形）：都是腹地，可以下車走、是安全區
  y: number;
  center: Point;
  rotY: number; // 建築正面朝向（朝公路來的方向）
  lot: Box; // 停車場（公路進來那側、偏一邊）
  slots: { x: number; z: number; heading: number }[]; // 車頭朝公路入口，開出去往公路一轉就是
  gate: Point; // 園區在外環上的門口（S50：被通緝時警察在這裡等）
  props: Box[]; // 進園道路上擋人擋車的東西（S50，例如鳥居柱），世界座標
  decor: Record<string, unknown>; // 進園道路的裝飾資料（S50，campusDecor 照聖地畫）
}
export interface SubRoad {
  pts: RoadPt[];
  rails?: RoadPt[][]; // 山路下坡那側（彎道是外側）的護欄，一段一段（換邊或離開山坡就斷開）
  w: number; // 路寬
  race?: true; // 賽道（S88）：不畫中間虛線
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
  hill: Hill | null; // 山寺園區那座山（一面平的坡，坡頂到園區後緣是山頂）
  zone: Point[]; // 郊區外緣（外環與園區外框再多 ZONE_MARGIN 的矩形，整片是可以開車的草地）
  bounds: Box; // 郊區的外框（同 zone）
  hw: Highway | null;
  city: Box;
  airport: Box | null; // 同事的郊區機場（S40）整塊的範圍（含 AIRPORT_CLEAR）：不是草地、公路繞開
  tracks: Track[]; // 賽道（S88）：媽祖廟那一邊、媽祖廟旁
  base: Base | null; // 軍事基地（S128）：機場那一邊、外環外側；沒有機場（小城市）就沒有
  costco: Costco | null; // 好市多大賣場（S160）：媽祖廟那一邊另一側、外環外側
  lab: Lab | null; // 高級實驗室（S193）：逆時針那一邊正中間、外環外側；門口按 E 開實驗室課程
  beach: Beach | null; // 沙灘與海（S132）：機場順時針那一邊；addBeach 在八卦山算好後才補上
  bikeway: Bikeway | null; // 海邊自行車道（S158）：addBeach 一起算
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

function plazaAround(kind: SiteKind, near: Point, out: Point, y: number, area: Point[]): Omit<Plaza, 'gate' | 'props' | 'decor'> {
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

// 外環道路＋園區（使用者 2026-11-02 決定改掉五稜星，「現代化的土地分配」）：高架（含機場）外框再往外 RING_GAP 一圈圓角矩形的
// 平面外環道路，城裡經過穿越道出城直接接到外環；五座聖地是掛在外環外側的方正園區（一塊一座、鋪自己的地面），
// 機場那一邊不放聖地（機場在外環內側、緊鄰高架）、對面那一邊放一座、兩旁各放兩座。外環以外整片是可以開車的草地（zone）
const RING_GAP = 8; // 高架（含機場）外框到外環道路中心線
const RING_R = 12; // 外環轉角圓弧半徑
const CAMPUS_GAP = 4; // 外環中心線到園區前緣
const CAMPUS_W = 32; // 園區沿外環的寬（髮夾彎左右各約 14 要放得下）
const CAMPUS_D = 52; // 園區往外的深（S50 從 30 加深：進園的路要放得下沙丘、鳥居、拱橋、圓環）
const CAMPUS_ROAD_W = 2.2; // 進園道路預設寬（同郊區公路）
// 每座的進園道路（S50）：山寺的髮夾彎在下面另外做
const CAMPUS_ROADS: Record<Exclude<SiteKind, 'sansa'>, (c: CampusCtx, w: number) => CampusRoad> = { mazu: roadMazu, church: roadChurch, shrine: roadShrine, pyramid: roadPyramid };
const TRACK_GAP = 6; // 賽道跟園區之間至少隔多遠（S88）
const ZONE_MARGIN = 8; // 郊區（草地）比外環與園區多出去多少
// 每邊放哪幾座（S132 使用者決定）：對面一座、機場那一邊兩座（夾著軍事基地）、逆時針那一邊兩座；機場順時針那一邊是沙灘與海
const SLOTS: Record<'opposite' | 'airside' | 'ccw', readonly SiteKind[]> = { opposite: ['mazu'], airside: ['sansa', 'church'], ccw: ['shrine', 'pyramid'] };
const CW: Record<Side, Side> = { n: 'e', e: 's', s: 'w', w: 'n' };
const OPP: Record<Side, Side> = { n: 's', s: 'n', e: 'w', w: 'e' };

const boxOf = (pts: Point[]): Box => ({ minX: Math.min(...pts.map((p) => p.x)), maxX: Math.max(...pts.map((p) => p.x)), minZ: Math.min(...pts.map((p) => p.z)), maxZ: Math.max(...pts.map((p) => p.z)) });
// 園區的外框；山寺那座山四周的緩坡（HILL_SKIRT）也算
const skirted = (z: Plaza): Box => {
  const b = boxOf(z.area);
  const k = z.kind === 'sansa' ? HILL_SKIRT : 0;
  return { minX: b.minX - k, maxX: b.maxX + k, minZ: b.minZ - k, maxZ: b.maxZ + k };
};
const touches = (a: Box, b: Box, gap: number) => a.minX < b.maxX + gap && b.minX < a.maxX + gap && a.minZ < b.maxZ + gap && b.minZ < a.maxZ + gap;

export function inPolygon(poly: Point[], p: Point): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

// 到郊區邊（凸多邊形）最近的點與那條邊往內的法線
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

/**
 * 這座城市的郊區：高架外一圈外環道路、城裡出城的路接到外環、外環外側五座聖地園區（山寺園區是一座山）。
 * ringGap（S231 巨人城）：外環離高架或城市多遠，巨人城拉到城牆加森林的外面。
 * bare（S225 賽博龐克城市，2026-12-02 使用者：周邊景點先移除）：不放聖地、賽道、好市多、實驗室，只留外環、出城的路與軍事基地。
 * withBase（S229 魔法學院城）：false 連軍事基地也不放。
 */
export function suburbsFor(layout: CityLayout, hw: Highway | null, bare = false, ringGap = RING_GAP, withBase = true): Suburbs {
  const city = walkBounds(layout);
  const roads: SubRoad[] = [];
  const plazas: Plaza[] = [];
  let hill: Hill | null = null;
  const road = (pts: RoadPt[]) => roads.push({ pts, w: SUB_ROAD_W });
  const flat = (q: Point) => pt(q, 0);
  const airport = airportBox(hw);
  const base = hw ? hw.outer : city;
  const ring = { minX: base.minX - ringGap, maxX: base.maxX + ringGap, minZ: base.minZ - ringGap, maxZ: base.maxZ + ringGap };
  // 外環：從北邊正中間出發繞一圈回來，四個角換成圓弧
  const midN = { x: (ring.minX + ring.maxX) / 2, z: ring.minZ };
  road(fillet([midN, { x: ring.maxX, z: ring.minZ }, { x: ring.maxX, z: ring.maxZ }, { x: ring.minX, z: ring.maxZ }, { x: ring.minX, z: ring.minZ }, midN], RING_R).map(flat));
  // 一邊的座標：l 沿邊、d 離中心往外；edge 是外環那一邊的 d，lo／hi 是沿邊的範圍
  const frame = (side: Side) => {
    const out = OUT[side];
    const ns = side === 'n' || side === 's';
    const P = (l: number, d: number): Point => (ns ? { x: l, z: d * out.z } : { x: d * out.x, z: l });
    const lat = (p: Point) => (ns ? p.x : p.z);
    const edge = ns ? (out.z > 0 ? ring.maxZ : -ring.minZ) : out.x > 0 ? ring.maxX : -ring.minX;
    const cityEdge = ns ? (out.z > 0 ? city.maxZ : -city.minZ) : out.x > 0 ? city.maxX : -city.minX;
    const [lo, hi] = ns ? [ring.minX, ring.maxX] : [ring.minZ, ring.maxZ];
    return { out, P, lat, edge, cityEdge, lo, hi };
  };
  const airSide: Side = hw?.airport?.side ?? 'e'; // 沒有機場時東邊空著當公園
  const sites: [Side, readonly SiteKind[]][] = [
    [OPP[airSide], SLOTS.opposite],
    [airSide, SLOTS.airside],
    [CW[OPP[airSide]], SLOTS.ccw]
  ];
  // 城裡出城的路接到外環：有高架就從那邊穿越道（放不下是菱形交流道的地面道路）外端直直往外，沒有高架從城市外緣正中間；
  // 機場那一邊不接（機場有自己的聯絡道，往外會穿過機場）
  for (const side of ['n', 'e', 's', 'w'] as Side[]) {
    if (hw?.airport && side === airSide) continue;
    const f = frame(side);
    // 有高架但那邊沒有穿越道也沒有菱形交流道（被系統交流道占掉）就不接——從城市外緣中間直直出去會穿過系統交流道（審查抓到），其他邊照樣接得到外環
    const exitAt = hw ? exitNear(hw, side) : f.P((f.lo + f.hi) / 2, f.cityEdge);
    if (!exitAt) continue;
    road([flat(exitAt), flat(f.P(f.lat(exitAt), f.edge))]);
  }
  let baseLat: number | null = null; // 軍事基地在機場那一邊的沿邊位置（S146）
  for (const [side, kinds] of sites) {
    const f = frame(side);
    const mid = (f.lo + f.hi) / 2;
    const len = f.hi - f.lo;
    // 機場那一邊三格（S146 使用者要求基地跟山寺對調、基地跟軍港合併）：山寺在中間、軍事基地在靠海那格（沙灘在機場順時針那一邊）、教堂在另一格
    const air = side === airSide && !!hw?.airport;
    const spread = Math.max(len / 4, CAMPUS_W / 2 + 2, air ? BASE_W / 2 + TRACK_GAP + HILL_SKIRT + CAMPUS_W / 2 : 0); // 山寺的緩坡往外伸 HILL_SKIRT，不能蓋進基地
    const sea = OUT[CW[airSide]];
    const step = { x: f.P(mid + 1, f.edge).x - f.P(mid, f.edge).x, z: f.P(mid + 1, f.edge).z - f.P(mid, f.edge).z };
    const toSea = air ? (step.x * sea.x + step.z * sea.z >= 0 ? 1 : -1) : 0;
    if (air) baseLat = mid + toSea * spread;
    kinds.forEach((kind, k) => {
      if (bare) return;
      const l = kinds.length === 1 ? mid : air ? (kind === 'sansa' ? mid : mid - toSea * spread) : mid + (k ? 1 : -1) * spread;
      const front = f.edge + CAMPUS_GAP;
      const depth = kind === 'sansa' ? HILL_RUN + PLAZA + 8 : CAMPUS_D;
      const area = [f.P(l - CAMPUS_W / 2, front), f.P(l + CAMPUS_W / 2, front), f.P(l + CAMPUS_W / 2, front + depth), f.P(l - CAMPUS_W / 2, front + depth)];
      const gate = f.P(l, f.edge);
      if (kind !== 'sansa') {
        // 平台在園區後段，前面是進園的路（S50：每座各自的產生函式；u 跟 f.P 的 l 同向）
        const approach = depth - PLAZA - 2;
        const near = f.P(l, front + approach);
        const ctx: CampusCtx = { Q: (u, s) => f.P(l + u, f.edge + s), len: front + approach - f.edge, halfW: CAMPUS_W / 2 };
        const cr = CAMPUS_ROADS[kind](ctx, CAMPUS_ROAD_W);
        roads.push({ pts: cr.pts, w: cr.w });
        if (cr.more) roads.push(...cr.more);
        plazas.push({ ...plazaAround(kind, near, f.out, 0, area), gate, props: cr.props, decor: cr.decor });
        return;
      }
      // 山寺園區：從園區前緣往外整片抬高成一座山，前面 HILL_RUN 是一面平的坡、坡上兩個髮夾彎，坡頂是平台（山頂一直到園區後緣）
      const up = f.out;
      const u = { x: -up.z, z: up.x };
      const origin = f.P(l, front + 2);
      const W = CAMPUS_W / 2;
      const back = at(origin, up, depth - 2);
      const top = at(origin, up, HILL_RUN);
      const h: Hill = { origin, up, run: HILL_RUN, y: HILL, outline: [at(origin, u, -W), at(top, u, -W), at(back, u, -W), at(back, u, W), at(top, u, W), at(origin, u, W)] };
      hill = h;
      const Q = ([a, b]: readonly [number, number]) => at(at(origin, u, a), up, b);
      const onHill = (q: Point) => pt(q, slopeY(h, q));
      const leg = (...ps: (readonly [number, number])[]) => fillet(ps.map(Q), CURVE_R).map(onHill);
      const R = HAIRPIN_R;
      const turn = (cu: number, cs: number, sign: number) =>
        Array.from({ length: 13 }, (_, n) => {
          const a = (n / 12) * Math.PI;
          return onHill(Q([cu + sign * Math.sin(a) * R, cs - Math.cos(a) * R]));
        });
      const t1 = { u: -10, s: 3.5 + R };
      const t2 = { u: 10, s: t1.s + R + 3.5 };
      const pieces = [
        { pts: [onHill(gate), ...leg([0, -1], [-4, t1.s - R], [t1.u, t1.s - R])], w: SUB_ROAD_W },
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
          const side = cc ? (Math.hypot(a.x - cc.x, a.z - cc.z) > Math.hypot(b.x - cc.x, b.z - cc.z) ? 1 : -1) : slopeY(h, a) < slopeY(h, b) ? 1 : -1;
          if (q.y <= 0.05 || q.y >= HILL - 0.05 || side !== last) flush();
          last = side;
          if (q.y <= 0.05 || q.y >= HILL - 0.05) return;
          const pick = side > 0 ? a : b;
          run.push(pt(pick, slopeY(h, pick)));
        });
        flush();
        roads.push({ pts, w, ...(rails.length ? { rails } : {}) });
      }
      plazas.push({ ...plazaAround('sansa', top, up, HILL, area), gate, props: [], decor: {} });
    });
  }
  // 賽道（S88）：媽祖廟那一邊、媽祖廟兩旁（汽車、機車各一側）；往外推到不碰其他園區（小城市時轉角另一邊的園區會伸過來）
  const tracks: Track[] = [];
  for (const [dir, make] of bare ? [] : ([[-1, carTrack]] as const)) { // 一條（S134：汽車機車共用，原本另一側的機車越野賽道拿掉了）
    const f = frame(OPP[airSide]);
    const lc = (f.lo + f.hi) / 2 + dir * (CAMPUS_W / 2 + TRACK_GAP + TRACK_W / 2);
    const Q = (u: number, s: number) => f.P(lc + u, f.edge + s);
    const rect = (s0: number) => boxOf([Q(-TRACK_W / 2, s0), Q(TRACK_W / 2, s0 + TRACK_D)]);
    let s0 = CAMPUS_GAP;
    while (plazas.some((z) => touches(boxOf(z.area), rect(s0), TRACK_GAP))) s0 += 2;
    const t = make(Q, s0);
    roads.push(...t.roads);
    tracks.push(t.track);
  }
  // 軍事基地（S128）：機場那一邊外環外側（S146 起在靠海那格，原本正中間）；往外推到不碰其他園區與賽道（小城市時轉角的園區會伸過來）
  let milBase: Base | null = null;
  if (hw?.airport && withBase) {
    const f = frame(airSide);
    const lc = baseLat ?? (f.lo + f.hi) / 2;
    const Q = (u: number, s: number) => f.P(lc + u, f.edge + s);
    const rect = (s0: number) => boxOf([Q(-BASE_W / 2, s0), Q(BASE_W / 2, s0 + BASE_D)]);
    const taken = [...plazas.map((z) => skirted(z)), ...tracks.map((t) => boxOf(t.area))];
    let s0 = CAMPUS_GAP;
    while (taken.some((b) => touches(b, rect(s0), TRACK_GAP))) s0 += 2;
    milBase = baseAt(Q, s0);
    roads.push(milBase.road);
  }
  // 好市多大賣場（S160）：媽祖廟那一邊與賽道對稱的另一側（外環旁，留出八卦山聯絡道空間）
  let costco: Costco | null = null;
  if (hw?.airport && !bare) {
    const f = frame(OPP[airSide]);
    const lc = (f.lo + f.hi) / 2 + (CAMPUS_W / 2 + TRACK_GAP + 6 + COSTCO_W / 2);
    const Q = (u: number, s: number) => f.P(lc + u, f.edge + s);
    const rect = (s0: number) => boxOf([Q(-COSTCO_W / 2, s0), Q(COSTCO_W / 2, s0 + COSTCO_D)]);
    const taken = [...plazas.map((z) => skirted(z)), ...tracks.map((t) => boxOf(t.area)), ...(milBase ? [boxOf(milBase.area)] : [])];
    let s0 = CAMPUS_GAP;
    while (taken.some((b) => touches(b, rect(s0), TRACK_GAP))) s0 += 2;
    costco = costcoAt(Q, s0);
    roads.push(costco.road);
  }
  // 高級實驗室（S193）：逆時針那一邊兩座園區中間（外環外側）；城市小、放不下就往外推到不碰其他東西
  let lab: Lab | null = null;
  if (!bare) {
    const f = frame(CW[OPP[airSide]]);
    const Q = (u: number, s: number) => f.P((f.lo + f.hi) / 2 + u, f.edge + s);
    const rect = (s0: number) => boxOf([Q(-LAB_W / 2, s0), Q(LAB_W / 2, s0 + LAB_D)]);
    const taken = [...plazas.map((z) => skirted(z)), ...tracks.map((t) => boxOf(t.area)), ...(milBase ? [boxOf(milBase.area)] : []), ...(costco ? [boxOf(costco.area)] : [])];
    let s0 = CAMPUS_GAP;
    while (taken.some((b) => touches(b, rect(s0), TRACK_GAP))) s0 += 2;
    lab = labAt(Q, s0);
    roads.push(lab.road);
  }
  // 郊區範圍：外環、所有園區、賽道、基地、好市多與實驗室的外框再多 ZONE_MARGIN（整片草地可以開車）
  const corners = [{ x: ring.minX, z: ring.minZ }, { x: ring.maxX, z: ring.maxZ }, ...plazas.flatMap((z) => z.area), ...tracks.flatMap((t) => t.area), ...(milBase?.area ?? []), ...(costco?.area ?? []), ...(lab?.area ?? [])];
  const xs = corners.map((p) => p.x);
  const zs = corners.map((p) => p.z);
  const bounds = { minX: Math.min(...xs) - ZONE_MARGIN, maxX: Math.max(...xs) + ZONE_MARGIN, minZ: Math.min(...zs) - ZONE_MARGIN, maxZ: Math.max(...zs) + ZONE_MARGIN };
  const zone = [{ x: bounds.minX, z: bounds.minZ }, { x: bounds.maxX, z: bounds.minZ }, { x: bounds.maxX, z: bounds.maxZ }, { x: bounds.minX, z: bounds.maxZ }];
  return { roads, plazas, hill, zone, hw, city, airport, bounds, tracks, base: milBase, costco, lab, beach: null, bikeway: null };
}

export const SAND_W = 18; // 沙灘多寬（約 67 公尺）
const BEACH_GAP = 4; // 外環、園區等最外緣到沙灘內緣
const outDist = (b: Beach, p: Point) => p.x * b.out.x + p.z * b.out.z;

/**
 * 在機場順時針那一邊補上沙灘與海（S132）：沙灘內緣在那個方向所有東西（外環、園區、賽道、基地、機場、avoid——八卦山）最外面再 BEACH_GAP，
 * 郊區範圍（bounds、zone）往海那邊延伸到淺水區外緣。要在 leisureFor 之後呼叫（八卦山的範圍算進 avoid）。
 */
export function addBeach(s: Suburbs, avoid: Box[] = [], port = true): Beach {
  const side = CW[s.hw?.airport?.side ?? 'e'];
  const out = OUT[side];
  const far = (b: Box) => (out.x ? (out.x > 0 ? b.maxX : -b.minX) : out.z > 0 ? b.maxZ : -b.minZ);
  const taken: Box[] = [
    roadBox(s.roads[0]!.pts, s.roads[0]!.w / 2),
    s.city,
    ...s.plazas.map(skirted),
    ...s.tracks.map((t) => boxOf(t.area)),
    ...(s.base ? [boxOf(s.base.area)] : []),
    ...(s.costco ? [boxOf(s.costco.area)] : []),
    ...(s.airport ? [s.airport] : []),
    ...avoid
  ];
  const sand = Math.max(...taken.map(far)) + BEACH_GAP;
  // 躺椅、救生員塔排在外環那一段沿岸範圍（地圖再寬的地方只有沙灘）
  const lat = beachLat({ out });
  const ring = s.roads[0]!.pts.map((q) => q.x * lat.x + q.z * lat.z);
  const shore = sand + SAND_W;
  const beach: Beach = { side, out, sand, shore, ...beachProps({ out, shore, sand }, Math.min(...ring), Math.max(...ring)), ...(port ? {} : { noPort: true as const }) };
  const edge = beach.shore + SHORE_WIGGLE + SHALLOW_W;
  const b = s.bounds;
  if (out.x > 0) b.maxX = Math.max(b.maxX, edge);
  else if (out.x < 0) b.minX = Math.min(b.minX, -edge);
  else if (out.z > 0) b.maxZ = Math.max(b.maxZ, edge);
  else b.minZ = Math.min(b.minZ, -edge);
  s.zone = [{ x: b.minX, z: b.minZ }, { x: b.maxX, z: b.minZ }, { x: b.maxX, z: b.maxZ }, { x: b.minX, z: b.maxZ }];
  s.beach = beach;
  // 軍事基地在沙灘旁邊那格（S146），跟軍港合成一個基地：朝海那面牆拆掉（軍港 port.ts 從那兩角圍到海）
  if (s.base) openToSea(s.base, out);
  s.bikeway = bikewayOf(seaLayout(s));
  return beach;
}

/** 在沙灘上（不含淺水）。 */
export const onSand = (s: Suburbs, p: Point) => !!s.beach && outDist(s.beach, p) >= sandOf(s.beach, p) && outDist(s.beach, p) <= shoreOf(s.beach, p);
/** 在海裡（含淺水）。 */
export const inSea = (s: Suburbs, p: Point) => !!s.beach && outDist(s.beach, p) > shoreOf(s.beach, p);
/** 在淺水區（走得進去的那段海）。 */
export const inShallow = (s: Suburbs, p: Point) => inSea(s, p) && outDist(s.beach!, p) <= shoreOf(s.beach!, p) + SHALLOW_W;

/** 擋在海邊（S132）：走路最遠到淺水區外緣、開車到海岸線（各往內 m），超過就沿 out 拉回來，沿岸方向照走（沿著水邊滑）。 */
export function keepAshore(s: Suburbs, p: Point, m: number, walking: boolean): Point {
  const b = s.beach;
  if (!b) return p;
  const shore = shoreOf(b, p); // 沿 out 拉回不改沿岸位置，同一條海岸線
  const limit = (walking ? shore + SHALLOW_W : shore) - m;
  const over = outDist(b, p) - limit;
  return over > 0 ? { x: p.x - b.out.x * over, z: p.z - b.out.z * over } : p;
}

/** 山寺那面坡的高度：沿 up 從 origin 走 run 由 0 升到 y，再往上（尖端那塊山頂）都是 y；坡下與山的外框（outline）以外是 0。 */
export function slopeY(h: Hill, p: Point): number {
  // 只看 up 方向的話，同一排的教堂進園道路也被畫成往上翹（2026-11-05 使用者回報）
  if (!inPolygon(h.outline, p)) return 0;
  const s = (p.x - h.origin.x) * h.up.x + (p.z - h.origin.z) * h.up.z;
  return h.y * Math.min(1, Math.max(0, s / h.run));
}

export const HILL_SKIRT = 12; // 山寺那座山四周往外落到地面的緩坡多寬（S125 使用者回報山壁垂直像蛋糕；最陡約 1.5 × HILL ÷ 12 ≈ 37%）

/** 山在自己的座標：u 橫向（坡腳左右 ±w）、s 沿上坡（0 坡腳～back 後緣）。outline 是長方形（suburbsFor 建的）。 */
function hillFrame(h: Hill, p: Point) {
  const side = { x: -h.up.z, z: h.up.x };
  const rel = (q: Point) => ({ u: (q.x - h.origin.x) * side.x + (q.z - h.origin.z) * side.z, s: (q.x - h.origin.x) * h.up.x + (q.z - h.origin.z) * h.up.z });
  const w = Math.abs(rel(h.outline[0]!).u);
  const back = rel(h.outline[2]!).s;
  return { ...rel(p), w, back, side };
}

/** 山寺那座山的地面高度含四周的緩坡：外框裡同 slopeY，外面照最近那點的高度在 HILL_SKIRT 內平滑落到 0。 */
export function hillY(h: Hill, p: Point): number {
  const { u, s, w, back } = hillFrame(h, p);
  const cu = Math.max(-w, Math.min(w, u));
  const cs = Math.max(0, Math.min(back, s));
  const edge = h.y * Math.min(1, cs / h.run);
  const t = Math.min(1, Math.hypot(u - cu, s - cs) / HILL_SKIRT);
  return edge * (1 - t * t * (3 - 2 * t));
}

/** 畫山用的格線（山的座標，u 與 s 各一串）：坡頂、外框都剛好落在格線上，畫出來跟 hillY 的折線一致。 */
export function hillGrid(h: Hill, step = 1.5) {
  const { w, back, side } = hillFrame(h, h.origin);
  const line = (a: number, b: number, keep: number[]) => {
    const out = new Set(keep);
    for (let x = a; x < b; x += step) out.add(+x.toFixed(4));
    out.add(b);
    return [...out].filter((x) => x >= a && x <= b).sort((m, n) => m - n);
  };
  const us = line(-w - HILL_SKIRT, w + HILL_SKIRT, [-w, w]);
  const ss = line(0, back + HILL_SKIRT, [h.run, back]);
  const world = (u: number, s: number): Point => ({ x: h.origin.x + side.x * u + h.up.x * s, z: h.origin.z + side.z * u + h.up.z * s });
  return { us, ss, world };
}

/**
 * 郊區草地（S38，使用者要求不擋車，只是開得慢、濺東西）：郊區範圍裡、城市以外、不是機場。
 * 城市邊與高架底下也是（2026-11-03 使用者要求城市邊開出去、高架底下只有橋墩擋；原本只到高架外緣以外）；
 * 城市那邊不留 m：車中心一出城市就算草地，城市裡由場景照舊放行，邊上才不會兩邊都不收。
 */
export function inCountry(s: Suburbs, p: Point, m = 0): boolean {
  if (!inPolygon(s.zone, p) || (m > 0 && nearestEdge(s.zone, p).d < m)) return false;
  if (s.beach && outDist(s.beach, p) > shoreOf(s.beach, p) - m) return false; // 海（S132）不是草地、車開不進去
  if (s.airport && inBox(p, { minX: s.airport.minX - m, maxX: s.airport.maxX + m, minZ: s.airport.minZ - m, maxZ: s.airport.maxZ + m })) return false;
  return !inBox(p, s.city);
}

/** 開在草地上（不在公路、平台上）。 */
export const onGrass = (s: Suburbs, p: Point) => inCountry(s, p) && !plazaAt(s, p) && !segmentsAt(s, p).some(([a, b, h]) => nearest(a, b, p).d <= h);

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

/** 點到一條折線路的最短距離（迴圈直接找最小，不建中間陣列：載入城市時每條公路的標線要量上萬次）。 */
export function roadDist(pts: RoadPt[], p: Point): number {
  let d = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const v = nearest(pts[i - 1]!, pts[i]!, p).d;
    if (v < d) d = v;
  }
  return d;
}

/** 一條路的外框（往外加 margin）：點在外框外就一定離這條路超過 margin，不用逐段量距離。 */
export type RoadBox = { minX: number; maxX: number; minZ: number; maxZ: number };
export function roadBox(pts: RoadPt[], margin: number): RoadBox {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const q of pts) {
    if (q.x < minX) minX = q.x;
    if (q.x > maxX) maxX = q.x;
    if (q.z < minZ) minZ = q.z;
    if (q.z > maxZ) maxZ = q.z;
  }
  return { minX: minX - margin, maxX: maxX + margin, minZ: minZ - margin, maxZ: maxZ + margin };
}

/** 點在不在外框裡（含邊）：在外框外面就一定離這條路超過 margin，不必再量距離。載入城市時每一小塊標線、每個植物候選點都先過這一關。 */
export const inRoadBox = (b: RoadBox, x: number, z: number) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;

type Seg = readonly [RoadPt, RoadPt, number];
// 每條路的段落與外框，同一個郊區只算一次（賽道 S88 取樣密，全部段落上千個，每格逐段量太慢）
const segCache = new WeakMap<Suburbs, { box: RoadBox; segs: Seg[] }[]>();
function roadSegs(s: Suburbs) {
  let c = segCache.get(s);
  if (!c) segCache.set(s, (c = s.roads.map((r) => ({ box: roadBox(r.pts, r.w / 2), segs: r.pts.slice(1).map((b, i): Seg => [r.pts[i]!, b, r.w / 2]) }))));
  return c;
}
const segments = (s: Suburbs) => roadSegs(s).flatMap((r) => r.segs);
/**
 * p 附近的段落（照路、段的順序）：量「在不在路上」用，離 p 在路寬一半內的段落一定在裡面（呼叫的都再量 d ≤ 路寬一半）。
 * 用格子索引：原本取外框含 p 的整條路，外環、賽道的外框蓋住一大片，每格每個查詢都掃上千段（2026-11-24 量到開車每格約 4 ms）
 */
const SEG_CELL = 4;
const segGrids = new WeakMap<Suburbs, { roads: unknown; grid: Map<number, Seg[]> }>();
function segmentsAt(s: Suburbs, p: Point): Seg[] {
  const roads = roadSegs(s);
  let c = segGrids.get(s);
  if (!c || c.roads !== roads) {
    const grid = new Map<number, Seg[]>();
    for (const r of roads)
      for (const sg of r.segs) {
        const [a, b, h] = sg;
        const e = h + 0.01;
        for (let cx = Math.floor((Math.min(a.x, b.x) - e) / SEG_CELL); cx <= Math.floor((Math.max(a.x, b.x) + e) / SEG_CELL); cx++)
          for (let cz = Math.floor((Math.min(a.z, b.z) - e) / SEG_CELL); cz <= Math.floor((Math.max(a.z, b.z) + e) / SEG_CELL); cz++) {
            const k = cx * 100003 + cz;
            const list = grid.get(k);
            if (list) list.push(sg);
            else grid.set(k, [sg]);
          }
      }
    segGrids.set(s, (c = { roads, grid }));
  }
  return c.grid.get(Math.floor(p.x / SEG_CELL) * 100003 + Math.floor(p.z / SEG_CELL)) ?? [];
}

const RAMP_WALL_Y = 0.3; // 高架匝道離地超過這個高度那段有擋牆：草地上的車開不上去
export const UNDER_CLEAR = 0.9; // 高架路面高過這個，車從底下鑽得過去（橋面 1.2）

// 草地上能開的地方：上面沒有太低、鑽不過去的高架路面（匝道 RAMP_WALL_Y～UNDER_CLEAR 那段；橋面底下只有橋墩擋，場景另外放方框）
const tooLow = (h: number | null) => h !== null && h > RAMP_WALL_Y && h < UNDER_CLEAR;
/** p（含四周 m）上面有太低、地面那層鑽不過去的高架路面。 */
export const underLowDeck = (hw: Highway, p: Point, m: number) => [0, 1, 2, 3].some((k) => tooLow(highwayHeight(hw, { x: p.x + Math.cos((k * Math.PI) / 2) * m, z: p.z + Math.sin((k * Math.PI) / 2) * m })));
const grassOk = (s: Suburbs, p: Point, m: number) => inCountry(s, p, m) && !(s.hw && underLowDeck(s.hw, p, m));

/** 站在哪個平台上（安全區），沒有回 null。 */
export const plazaAt = (s: Suburbs, p: Point): Plaza | null => s.plazas.find((z) => inBox(p, z.box) || inPolygon(z.area, p)) ?? null;

// 園區裡、離每邊都至少 m
const inArea = (z: Plaza, p: Point, m: number) => inPolygon(z.area, p) && edgeDist(z.area, p) >= m;
function edgeDist(poly: Point[], p: Point): number {
  return Math.min(...poly.map((a, i) => nearest({ ...a, y: 0 }, { ...poly[(i + 1) % poly.length]!, y: 0 }, p).d));
}

/** 園區的地面高度：山寺那座照山坡（坡下 0、山頂 HILL），其他都是平地。 */
const plazaY = (s: Suburbs, z: Plaza, p: Point) => (z.y && s.hill ? slopeY(s.hill, p) : z.y);

/** 平台、公路路面的高度；不在上面回 null。 */
export function suburbHeight(s: Suburbs, p: Point): number | null {
  const by = s.beach && beachY(s.beach, p); // 沙灘往海的坡與淺水區的底（S132）
  if (by != null) return by;
  const z = plazaAt(s, p);
  // 建築與停車場那塊平台照平台高度；園區其他地方站在進園道路上就照路面（S50：拱橋、沙丘），不在路上才照平台
  if (z && inBox(p, z.box)) return plazaY(s, z, p);
  let best: { d: number; y: number } | null = null;
  for (const [a, b, h] of segmentsAt(s, p)) {
    const n = nearest(a, b, p);
    if (n.d <= h && (!best || n.d < best.d)) best = n;
  }
  // 山寺的路照坡面（跟畫的 ey 一樣）：只照中心線的話髮夾彎橫向是平的，路邊跟山坡差到 0.15，開出路邊那格被 stepAir 拋起來（使用者截圖）
  if (best) return z?.y && s.hill ? slopeY(s.hill, p) : best.y;
  if (z) return plazaY(s, z, p);
  return s.hill ? hillY(s.hill, p) || null : null; // 緩坡比郊區外緣（ZONE_MARGIN）寬，不看 inCountry，不然在外緣那圈又是一道牆
}

const STEP_UP = 0.3; // 一步往上跨超過這個就是牆（坡面、路面一步只差幾公分）
/** 從腳下高度 y 走到 p 要往上跨太多（山寺的山壁、賽道土堤的側面）：場景擋住，不然一步被墊上去、車被拋飛（2026-11-05 使用者回報）。 */
// 沒有郊區地形的地方（null）不算：那裡的路面高由場景決定，地下道坑道比 0 低，當成 0 會在坑道深 STEP_UP 那裡被當牆擋住（2026-11-06 使用者回報地下道下不去）
export const tooSteep = (s: Suburbs, p: Point, y: number) => {
  const h = suburbHeight(s, p);
  return h != null && h - y > STEP_UP;
};

/** 在不在郊區能去的地方（m 是人或車的半寬）：平台都行；開車多公路與草地。 */
export function onSuburb(s: Suburbs, p: Point, m: number, walking: boolean): boolean {
  if (s.plazas.some((z) => inBox(p, z.box, m) || inArea(z, p, m))) return true;
  if (s.tracks.some((t) => inBox(p, t.lot, m))) return true; // 賽道入口的停車場（S88）可以下車走、換車
  if (onBase(s.base, p, m)) return true; // 軍事基地（S128）：門前廣場與圍牆裡都能走（圍牆、建築由方框擋）
  if (onCostco(s.costco, p, m)) return true; // 好市多（S160）：停車場與賣場內部都能走
  return !walking && (segmentsAt(s, p).some(([a, b, h]) => nearest(a, b, p).d <= h - m) || grassOk(s, p, m));
}

/** 推回郊區最近能去的地方（給 onSuburb 不成立時用）。 */
export function pushOntoSuburb(s: Suburbs, p: Point, m: number, walking: boolean): Point {
  const options: Point[] = s.plazas.flatMap(({ box: b, area }) => {
    // 園區（多邊形，現在是矩形）：推到最近那條邊往重心退 m（五稜星時是三角形，寫死 3 個角，審查抓到）
    const g = { x: area.reduce((t, q) => t + q.x, 0) / area.length, z: area.reduce((t, q) => t + q.z, 0) / area.length };
    const e = area.map((a, i) => nearest({ ...a, y: 0 }, { ...area[(i + 1) % area.length]!, y: 0 }, p)).reduce((a, b) => (b.d < a.d ? b : a));
    const l = Math.hypot(g.x - e.x, g.z - e.z) || 1;
    return [
      { x: Math.min(Math.max(p.x, b.minX + m), b.maxX - m), z: Math.min(Math.max(p.z, b.minZ + m), b.maxZ - m) },
      { x: e.x + ((g.x - e.x) / l) * (m + 0.02), z: e.z + ((g.z - e.z) / l) * (m + 0.02) }
    ];
  });
  const bb = s.base?.box;
  if (bb) options.push({ x: Math.min(Math.max(p.x, bb.minX + m), bb.maxX - m), z: Math.min(Math.max(p.z, bb.minZ + m), bb.maxZ - m) });
  const cb = s.costco?.box;
  if (cb) options.push({ x: Math.min(Math.max(p.x, cb.minX + m), cb.maxX - m), z: Math.min(Math.max(p.z, cb.minZ + m), cb.maxZ - m) });
  if (!walking) {
    // 草地的邊：郊區邊往內
    const e = nearestEdge(s.zone, p);
    const inZone = inPolygon(s.zone, p);
    if (!inZone || e.d < m) {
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
    // 進園道路上的東西（S50，已經是世界座標）照樣往外加 radius
    // 進園道路上的東西（S50，已經是世界座標）照樣往外加 radius
    const props = z.props.map((b) => ({ minX: b.minX - radius, maxX: b.maxX + radius, minZ: b.minZ - radius, maxZ: b.maxZ + radius }));
    return [...[...own, ...(SITE_OUTSIDE[z.kind] ?? [])].map((b) => worldBox(z, b, radius)), ...props];
  }).concat(s.tracks.flatMap((t) => t.props.map((b) => ({ minX: b.minX - radius, maxX: b.maxX + radius, minZ: b.minZ - radius, maxZ: b.maxZ + radius })))) // 越野賽道彎道外側的土堤（S88）
    .concat(baseBoxes(s.base, radius, use)) // 軍事基地的圍牆、瞭望塔、建築（S128；開車多擋大門柵欄）
    .concat(costcoBoxes(s.costco, radius, use)) // 好市多（S160）：走路擋外牆與貨架棧板、鏡頭只擋外牆、開車擋整棟賣場
    .concat(labBoxes(s.lab ?? null, radius)) // 高級實驗室（S193）：主建築整棟（進不去，門口按 E）
    .concat(beachBoxes(s.beach, radius, use)) // 沙灘（S132）：救生員塔擋人擋車，躺椅與傘只擋車
    .concat(portBoxes(portOf(s), radius, use)); // 軍港（S140）：圍籬、哨塔、貨櫃擋人擋車，大門只擋車
}

/** 在公路或草地上（不在平台、也不在城市或高架那段起點）：這裡不能下車。 */
export function onSuburbRoad(s: Suburbs, p: Point, city: Box): boolean {
  if (plazaAt(s, p) || inBox(p, city) || s.tracks.some((t) => inBox(p, t.lot)) || onBase(s.base, p) || onCostco(s.costco, p) || onLab(s.lab ?? null, p)) return false;
  return inCountry(s, p) || segmentsAt(s, p).some(([a, b, h]) => nearest(a, b, p).d <= h);
}

// 腹地的地面（使用者選）：金字塔沙漠、山寺森林、神社竹林、教堂草地、媽祖廟石子路
export type Ground = 'desert' | 'forest' | 'bamboo' | 'grass' | 'gravel' | 'sand';
export const SITE_GROUND: Record<SiteKind, Ground> = { pyramid: 'desert', sansa: 'forest', shrine: 'bamboo', church: 'grass', mazu: 'gravel' };

/**
 * 森林、竹林的植物位置：腹地（三角形）裡固定種子撒點，避開平台方框（建築與停車場）外 1、公路兩側 1、郊區邊 1，
 * 彼此至少隔 gap。只是畫的，不擋人車。
 */
export function plantSpots(s: Suburbs, z: Plaza, count: number, gap: number, seed = 1): Point[] {
  let x = seed >>> 0 || 1;
  const rand = () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const xs = z.area.map((q) => q.x);
  const zs = z.area.map((q) => q.z);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  // 每條路先算外框（往外加 路寬一半＋1）：點在外框外面就一定離路夠遠，不用逐段量距離
  const roadBoxes = s.roads.map((r) => ({ r, ...roadBox(r.pts, r.w / 2 + 1) }));
  const out: Point[] = [];
  for (let tries = 0; out.length < count && tries < count * 30; tries++) {
    const p = { x: x0 + (x1 - x0) * rand(), z: z0 + (z1 - z0) * rand() };
    if (!inPolygon(z.area, p)) continue;
    if (inBox(p, { minX: z.box.minX - 1, maxX: z.box.maxX + 1, minZ: z.box.minZ - 1, maxZ: z.box.maxZ + 1 })) continue;
    if (nearestEdge(s.zone, p).d < 1) continue;
    if (roadBoxes.some((b) => inRoadBox(b, p.x, p.z) && roadDist(b.r.pts, p) < b.r.w / 2 + 1)) continue;
    if (out.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < gap)) continue;
    out.push(p);
  }
  return out;
}

/**
 * 車輪底下是哪種郊外地面（S38，使用者要不同地面濺不同的東西、車速也不同）：
 * 聖地腹地照 SITE_GROUND（平台方框——建築與停車場——與公路不算），郊區裡其他草地是 'field'；都不是回 null。
 */
export function groundUnder(s: Suburbs, p: Point): Ground | 'field' | null {
  if (!inCountry(s, p) || onBase(s.base, p) || onCostco(s.costco, p) || segmentsAt(s, p).some(([a, b, h]) => nearest(a, b, p).d <= h)) return null; // 基地（S128）與好市多（S160）是水泥／柏油地
  const z = s.plazas.find((q) => inPolygon(q.area, p));
  if (!z) return onBikeway(s.bikeway, s.beach, p) ? null : onSand(s, p) ? 'sand' : 'field'; // 自行車道（S158）是鋪面
  return inBox(p, z.box) ? null : SITE_GROUND[z.kind];
}

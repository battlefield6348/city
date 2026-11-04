// 環狀線鐵路（使用者要求：能搭乘、四個站，機場站地下化、其他三站高架；純函式，不碰 Three.js）。
// 路線走城市外圍道路正上方（三站在市區），靠機場那一邊跨過高架接到機場、在航廈正下方地下化（機場站）。
// 列車照全城同一個時鐘（Date.now）跑固定時刻表，不用同步：每個分頁算出來的車都在同一個位置。
import type { Highway } from './highway';
import { ROAD } from './layout';
import type { Box, Point } from './walk';

export const RAIL_Y = 3.6; // 高架段軌面高（約 13 公尺：跨過橫貫線 2.6、高架 1.2）
export const UNDER_Y = -1.6; // 機場站軌面（列車頂 -0.8，地面下）
export const TRAIN_H = 0.8; // 車廂高
export const CAR_LEN = 2.4; // 一節車廂長
export const CAR_GAP = 0.15;
export const CARS = 3;
export const TRAIN_LEN = CARS * CAR_LEN + (CARS - 1) * CAR_GAP;
export const PLATFORM_LEN = TRAIN_LEN + 1;
export const PILLAR_MIN = 1.6; // 軌面高過這個才立橋墩，底下走得過去；更低的那段（接地下的引道）整段擋
export const BOARD_RANGE = 1.6; // 站在入口這麼近才能按 F 進站
const CITY_R = 4; // 市區轉角半徑（外圍道路的路口）
const LEG_R = 7; // 往機場那幾個轉角
const TOWER_IN = 1.7; // 市區車站樓梯塔離軌道中心（外圍道路外緣外）
const TOWER_OUT = 2.9;
const ENTRY_ALONG = 1.4; // 入口在樓梯塔側面（沿線方向），出站面向市區時塔不擋視線
const STEP = 1; // 取樣間隔
const FLAT = PLATFORM_LEN / 2 + 1.5; // 機場站兩邊平的那段（離站中心）
const RAMP = 36; // 從地下爬到高架的長度（坡度最陡約 1.5 × 5.2 ÷ 36 = 22%）
const TUNNEL_TOP = -0.05; // 隧道天花板（地面下一點）
const SPEED = 8; // 列車最高速（約時速 110）
const ACCEL = 1.6;
export const DWELL = 8; // 停站秒數
const TRAINS = 3;

export interface RailPose {
  x: number;
  y: number; // 軌面高
  z: number;
  heading: number; // 0 朝 +z（同車）
  pitch: number; // 往上正
}
export interface Station {
  name: string;
  s: number; // 站中心在路線上的位置
  under: boolean;
  entry: Point; // 地面入口（按 F 進站的地方）
  side: Point; // 月台在軌道哪一邊（水平單位向量）
}
export interface Rail {
  pts: { x: number; y: number; z: number }[]; // 封閉路線（最後一點不重複第一點）
  cum: number[]; // 累積長度，cum[i] 是 pts[i]；cum[pts.length] 是總長
  length: number;
  stations: Station[]; // 照 s 排
  pillars: { x: number; y: number; z: number; cx: number; cz: number }[]; // 高架橋墩：軌道那點（y 是軌面高）與柱子立在哪（市區在外圍道路外緣外，其他在軌道正下方）
  blocks: Box[]; // 擋人擋車：橋墩、車站入口、接地下的引道（還沒加人的半徑）
  towers: Box[]; // 其中的車站建築（高架站樓梯塔、機場站入口）：第三人稱鏡頭也要避開
  cuts: Box[]; // 地面要挖掉的地方（引道往下那段，草地不能蓋住）
  tunnel: Box; // 機場地下段（含車站）水平範圍
  hall: Box; // 機場地下車站（比隧道寬，含月台）
  legs: { from: number; dist: number; time: number }[]; // 每一站開到下一站
  period: number; // 一圈（含停站）幾秒
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const boxOf = (ps: Point[], m = 0): Box => ({ minX: Math.min(...ps.map((p) => p.x)) - m, maxX: Math.max(...ps.map((p) => p.x)) + m, minZ: Math.min(...ps.map((p) => p.z)) - m, maxZ: Math.max(...ps.map((p) => p.z)) + m });

// 一段距離照梯形速度（加速、等速、減速）要開幾秒、τ 秒時開了多遠
function runTime(d: number) {
  return d >= (SPEED * SPEED) / ACCEL ? d / SPEED + SPEED / ACCEL : 2 * Math.sqrt(d / ACCEL);
}
function runDist(d: number, tau: number) {
  const total = runTime(d);
  const ta = Math.min(SPEED / ACCEL, total / 2);
  const v = ACCEL * ta;
  if (tau <= ta) return 0.5 * ACCEL * tau * tau;
  if (tau >= total - ta) return d - 0.5 * ACCEL * (total - tau) ** 2;
  return 0.5 * ACCEL * ta * ta + v * (tau - ta);
}

const SIDE_NAMES: Record<'n' | 's' | 'e' | 'w', string> = { n: '北門站', s: '南門站', e: '東門站', w: '西門站' };

// 多邊形（封閉）每個角用圓弧接起來（角的兩邊太短時圓弧縮小），每 STEP 取一點
function filleted(poly: Point[], radii: number[]): Point[] {
  const n = poly.length;
  const corners = poly.map((v, i) => {
    const p = poly[(i + n - 1) % n]!;
    const q = poly[(i + 1) % n]!;
    const l1 = Math.hypot(v.x - p.x, v.z - p.z);
    const l2 = Math.hypot(q.x - v.x, q.z - v.z);
    const d1 = { x: (v.x - p.x) / l1, z: (v.z - p.z) / l1 };
    const d2 = { x: (q.x - v.x) / l2, z: (q.z - v.z) / l2 };
    const turn = Math.acos(Math.min(1, Math.max(-1, d1.x * d2.x + d1.z * d2.z)));
    const t = Math.min(radii[i]! * Math.tan(turn / 2), l1 * 0.45, l2 * 0.45);
    const r = turn > 1e-6 ? t / Math.tan(turn / 2) : 0;
    const sgn = Math.sign(d1.x * d2.z - d1.z * d2.x) || 1;
    const a = { x: v.x - d1.x * t, z: v.z - d1.z * t };
    const c = { x: a.x - sgn * d1.z * r, z: a.z + sgn * d1.x * r }; // 圓心在轉過去那側
    return { a, b: { x: v.x + d2.x * t, z: v.z + d2.z * t }, c, r, turn, sgn };
  });
  const out: Point[] = [];
  corners.forEach((k, i) => {
    const m = Math.ceil((k.turn * k.r) / STEP);
    const from = Math.atan2(k.a.z - k.c.z, k.a.x - k.c.x);
    for (let j = 0; j < m; j++) {
      const th = from + (k.sgn * k.turn * j) / m;
      out.push({ x: k.c.x + Math.cos(th) * k.r, z: k.c.z + Math.sin(th) * k.r });
    }
    const nx = corners[(i + 1) % n]!.a;
    const len = Math.hypot(nx.x - k.b.x, nx.z - k.b.z);
    const steps = Math.max(1, Math.ceil(len / STEP));
    for (let j = 0; j < steps; j++) out.push({ x: k.b.x + ((nx.x - k.b.x) * j) / steps, z: k.b.z + ((nx.z - k.b.z) * j) / steps });
  });
  return out;
}

/**
 * 環狀線：沒有機場（沒有高架）就沒有。走城市外圍道路的正上方（三邊，車站在這三邊的中間、跨在外圍道路上），
 * 靠機場那一邊從城市兩個角跨過高架斜斜地接到機場、沿航廈中間（局部 u0 + 5）下到地下，機場站在航廈正下方。
 * clear(p) 是那一點地面上沒有路、建築（橋墩、車站樓梯塔才放得下）；車站被擋就沿那一邊往兩旁挪，整邊都放不下那一邊就沒有站。
 */
export function railFor(hw: Highway, clear: (p: Point) => boolean): Rail | null {
  const ap = hw.airport;
  if (!ap) return null;
  // 局部座標：原點在機場站（航廈中間、聯絡道正對面），u 從城市往外、v 沿機場那一邊
  const at = ap.world(ap.u0 + 5, 0);
  const o = ap.world(0, 0);
  const ov = { x: ap.world(1, 0).x - o.x, z: ap.world(1, 0).z - o.z };
  const av = { x: ap.world(0, 1).x - o.x, z: ap.world(0, 1).z - o.z };
  const local = (du: number, v: number): Point => ({ x: at.x + ov.x * du + av.x * v, z: at.z + ov.z * du + av.z * v });
  const toLocal = (p: Point) => ({ u: (p.x - at.x) * ov.x + (p.z - at.z) * ov.z, v: (p.x - at.x) * av.x + (p.z - at.z) * av.z });
  const city = hw.city;
  const e = ROAD / 2; // 外圍道路中心線在城市邊往內半個路寬
  const cs = [
    { x: city.minX + e, z: city.minZ + e },
    { x: city.maxX - e, z: city.maxZ - e }
  ].map(toLocal);
  const uMin = Math.min(cs[0]!.u, cs[1]!.u);
  const uMax = Math.max(cs[0]!.u, cs[1]!.u);
  const vMin = Math.min(cs[0]!.v, cs[1]!.v);
  const vMax = Math.max(cs[0]!.v, cs[1]!.v);
  const L = FLAT + RAMP + 8; // 機場那段直線的半長（下坡都在直線上）
  const poly = [local(uMin, vMin), local(uMax, vMin), local(0, -L), local(0, L), local(uMax, vMax), local(uMin, vMax)];
  const flat = filleted(poly, [CITY_R, LEG_R, LEG_R, LEG_R, LEG_R, CITY_R]);
  const n = flat.length;
  const cum = [0];
  for (let i = 0; i < n; i++) {
    const a = flat[i]!;
    const b = flat[(i + 1) % n]!;
    cum.push(cum[i]! + Math.hypot(b.x - a.x, b.z - a.z));
  }
  const length = cum[n]!;
  const nearestI = (p: Point) => {
    let best = 0;
    flat.forEach((q, i) => {
      if (Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(flat[best]!.x - p.x, flat[best]!.z - p.z)) best = i;
    });
    return best;
  };
  const wrap = (s: number) => ((s % length) + length) % length;
  const circ = (a: number, b: number) => {
    const d = Math.abs(wrap(a) - wrap(b));
    return Math.min(d, length - d);
  };
  const sa = cum[nearestI(at)]!;
  const yAt = (s: number) => {
    const d = circ(s, sa);
    if (d <= FLAT) return UNDER_Y;
    if (d >= FLAT + RAMP) return RAIL_Y;
    return UNDER_Y + (RAIL_Y - UNDER_Y) * smooth((d - FLAT) / RAMP);
  };
  const pts = flat.map((p, i) => ({ x: p.x, y: yAt(cum[i]!), z: p.z }));
  // 往機場站中心沿線方向：離站中心多遠時軌面是 y（二分）
  const dWhere = (y: number) => {
    let lo = FLAT;
    let hi = FLAT + RAMP;
    for (let k = 0; k < 40; k++) {
      const mid = (lo + hi) / 2;
      if (UNDER_Y + (RAIL_Y - UNDER_Y) * smooth((mid - FLAT) / RAMP) < y) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  const strip = (v1: number, v2: number, w1: number, w2: number) => boxOf([local(w1, v1), local(w2, v2)]);
  const dTunnel = dWhere(TUNNEL_TOP - TRAIN_H - 0.05); // 列車整台在地面下的最遠處
  const dGround = dWhere(0);
  const dClear = dWhere(PILLAR_MIN);
  const tunnel = strip(-dTunnel, dTunnel, -0.8, 0.8);
  // 地下車站：月台在城市那側（局部 u 小的那邊），入口在航廈一頭外面（v 小的那頭）、下車處那側
  const hall = strip(-FLAT, FLAT, -2.4, 0.8);
  const stations: Station[] = [{ name: '機場站', s: sa, under: true, entry: local(-1.8, -(10 + 1.4)), side: { x: -ov.x, z: -ov.z } }];
  const cuts = [strip(dTunnel - 0.2, dGround, -0.8, 0.8), strip(-dGround, -dTunnel + 0.2, -0.8, 0.8)];
  const towers: Box[] = [boxOf([stations[0]!.entry], 0.6)];
  const inCity = (p: Point) => p.x > city.minX && p.x < city.maxX && p.z > city.minZ && p.z < city.maxZ;

  // 市區三站：外圍道路那三邊的中間，月台、樓梯塔、入口在城市外側（外圍道路外緣外），往兩旁每 3 找放得下的地方
  const sides = [
    { mid: local((uMin + uMax) / 2, vMin), dir: av, out: { x: -av.x, z: -av.z }, half: (uMax - uMin) / 2 },
    { mid: local(uMin, (vMin + vMax) / 2), dir: av, out: { x: -ov.x, z: -ov.z }, half: (vMax - vMin) / 2 },
    { mid: local((uMin + uMax) / 2, vMax), dir: av, out: av, half: (uMax - uMin) / 2 }
  ];
  sides[0]!.dir = ov;
  sides[2]!.dir = ov;
  for (const sd of sides) {
    const pt = (c: Point, a: number, b: number): Point => ({ x: c.x + sd.dir.x * a + sd.out.x * b, z: c.z + sd.dir.z * a + sd.out.z * b });
    const fits = (c: Point) => {
      for (const a of [-0.7, 0, 0.7]) for (const b of [TOWER_IN, TOWER_IN + 0.6, TOWER_OUT]) if (!clear(pt(c, a, b)) || inCity(pt(c, a, b))) return false;
      return clear(pt(c, ENTRY_ALONG, (TOWER_IN + TOWER_OUT) / 2));
    };
    const room = sd.half - CITY_R - PLATFORM_LEN / 2 - 1;
    for (let k = 0; k * 3 <= room; k++) {
      const c = [pt(sd.mid, k * 3, 0), pt(sd.mid, -k * 3, 0)].find(fits);
      if (!c) continue;
      const name = Math.abs(sd.out.x) > 0.5 ? (sd.out.x > 0 ? SIDE_NAMES.e : SIDE_NAMES.w) : sd.out.z > 0 ? SIDE_NAMES.s : SIDE_NAMES.n;
      stations.push({ name, s: cum[nearestI(c)]!, under: false, entry: pt(c, ENTRY_ALONG, (TOWER_IN + TOWER_OUT) / 2), side: sd.out });
      towers.push(boxOf([pt(c, -0.7, TOWER_IN), pt(c, 0.7, TOWER_OUT)])); // 樓梯塔（從地面到月台）
      break;
    }
  }
  stations.sort((a, b) => a.s - b.s);

  const blocks: Box[] = [...towers, strip(dTunnel, dClear, -0.9, 0.9), strip(-dClear, -dTunnel, -0.9, 0.9)];
  // 橋墩：軌面夠高才立；在市區（外圍道路上）立在路外緣外、伸一根橫樑過來，路面不擋車；地面要空著
  const pillars: Rail['pillars'] = [];
  for (let i = 0; i < n; i += 3) {
    const p = pts[i]!;
    if (p.y < PILLAR_MIN) continue;
    let col: Point = p;
    if (inCity(p)) {
      const q = pts[(i + 1) % n]!;
      const l = Math.hypot(q.x - p.x, q.z - p.z) || 1;
      let nx = -(q.z - p.z) / l;
      let nz = (q.x - p.x) / l;
      if (nx * p.x + nz * p.z < 0) [nx, nz] = [-nx, -nz]; // 朝城市外
      col = { x: p.x + nx * (e + 0.3), z: p.z + nz * (e + 0.3) };
      if (inCity(col)) continue;
    }
    if (!clear(col)) continue;
    pillars.push({ x: p.x, y: p.y, z: p.z, cx: col.x, cz: col.z });
    blocks.push(boxOf([col], 0.22));
  }

  // 時刻表：車頭停在站中心往前半列車（整列停在月台中間）
  const stops = stations.map((st) => wrap(st.s + TRAIN_LEN / 2));
  const legs = stops.map((s, i) => {
    const next = stops[(i + 1) % stops.length]!;
    const dist = stops.length === 1 ? length : wrap(next - s) || length;
    return { from: s, dist, time: runTime(dist) };
  });
  const period = legs.reduce((t, l) => t + l.time + DWELL, 0);
  return { pts, cum, length, stations, pillars, blocks, towers, cuts, tunnel, hall, legs, period };
}

/** 路線上 s 那一點的位置、方向、坡度。 */
export function railPose(r: Rail, s: number): RailPose {
  s = ((s % r.length) + r.length) % r.length;
  let lo = 0;
  let hi = r.pts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (r.cum[mid]! <= s) lo = mid;
    else hi = mid - 1;
  }
  const a = r.pts[lo]!;
  const b = r.pts[(lo + 1) % r.pts.length]!;
  const seg = r.cum[lo + 1]! - r.cum[lo]!;
  const t = seg > 0 ? (s - r.cum[lo]!) / seg : 0;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  return { x: a.x + dx * t, y: a.y + (b.y - a.y) * t, z: a.z + dz * t, heading: Math.atan2(dx, dz), pitch: Math.atan2(b.y - a.y, Math.hypot(dx, dz)) };
}

export interface TrainAt {
  s: number; // 車頭在路線上的位置
  stop: number | null; // 停在第幾站（Rail.stations 的索引），開著是 null
  left: number; // 停站還剩幾秒
}

/** t 秒（電腦時間）時每一列車在哪：TRAINS 列照時刻表平均錯開，同一個時間每個分頁算出來一樣。 */
export function trainsAt(r: Rail, t: number): TrainAt[] {
  return Array.from({ length: TRAINS }, (_, k) => {
    let tau = (((t + (k * r.period) / TRAINS) % r.period) + r.period) % r.period;
    for (let i = 0; i < r.legs.length; i++) {
      const leg = r.legs[i]!;
      if (tau < DWELL) return { s: leg.from, stop: i, left: DWELL - tau };
      tau -= DWELL;
      if (tau < leg.time) return { s: (leg.from + runDist(leg.dist, tau)) % r.length, stop: null, left: 0 };
      tau -= leg.time;
    }
    return { s: r.legs[0]!.from, stop: 0, left: DWELL }; // 浮點誤差剛好跑完一圈
  });
}

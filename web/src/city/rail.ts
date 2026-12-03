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
export const CARS = 2; // 一列兩節（使用者要求）
export const TRAIN_LEN = CARS * CAR_LEN + (CARS - 1) * CAR_GAP;
export const PLATFORM_LEN = TRAIN_LEN + 1;
export const PILLAR_MIN = 1.6; // 軌面高過這個才立橋墩，底下走得過去；更低的那段（接地下的引道）整段擋
// 車站（站自己的座標：a 沿行車方向、b 從軌道往月台那側）：月台、樓梯都走得上去；車廂地板跟月台一樣高
export const FLOOR = 0.25; // 月台面、車廂地板比軌面高
export const PLAT_IN = 0.65; // 月台邊（車身半寬 0.475，中間留一條縫）
export const PLAT_OUT = 1.85; // 月台外緣＝樓梯內緣（中間有欄杆，只有樓梯頂端那段接平台）
export const STAIR_OUT = 2.55; // 樓梯外緣
const STAIR_SLOPE = 0.7; // 樓梯坡度（高 ÷ 長）
const CITY_R = 4; // 市區轉角半徑（外圍道路的路口）
const LEG_R = 7; // 往機場那幾個轉角
const STEP = 1; // 取樣間隔
const FLAT = PLATFORM_LEN / 2 + 1.5; // 機場站兩邊平的那段（離站中心）
const RAMP = 36; // 從地下爬到高架的長度（坡度最陡約 1.5 × 5.2 ÷ 36 = 22%）
const TUNNEL_TOP = -0.05; // 隧道天花板（地面下一點）
const SPEED = 8; // 列車最高速（約時速 110）
const ACCEL = 1.6;
export const DWELL = 14; // 停站秒數（人要自己走進走出車廂）
const TRAINS = 1; // 整條路線只有一列（使用者要求）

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
  entry: Point; // 樓梯口外面的地面（站名、測試用）
  side: Point; // 月台在軌道哪一邊（水平單位向量，站座標的 +b）
  dir: Point; // 行車方向（站座標的 +a）
  center: Point; // 站中心（軌道上）
  floor: number; // 月台面高（世界）
  top: number; // 樓梯頂端（站座標 a，接月台那頭）
  foot: number; // 樓梯底（a，地面那頭；往 +a 再出去就是地面）
  // 轉乘站（S125）：環狀線那站是 'stairs'（樓梯歸它畫、外側欄杆打開接支線月台），支線那站是 'platform'（不畫樓梯，跟環狀線共用）
  transfer?: 'stairs' | 'platform';
}
export interface Rail {
  name?: string;
  guideway?: 'monorail' | 'suspended';
  pts: { x: number; y: number; z: number }[]; // 封閉路線（最後一點不重複第一點）
  cum: number[]; // 累積長度，cum[i] 是 pts[i]；cum[pts.length] 是總長
  length: number;
  stations: Station[]; // 照 s 排
  pillars: { x: number; y: number; z: number; cx: number; cz: number }[]; // 高架橋墩：軌道那點（y 是軌面高）與柱子立在哪（市區在外圍道路外緣外，其他在軌道正下方）
  blocks: Box[]; // 擋人擋車：橋墩、車站入口、接地下的引道（還沒加人的半徑）
  towers: Box[]; // 其中的高架站樓梯：第三人稱鏡頭也要避開
  cuts: Box[]; // 地面要挖掉的地方（引道往下那段、機場站樓梯口）
  tunnel: Box; // 機場地下段（含車站）水平範圍
  hall: Box; // 機場地下車站（比隧道寬，含月台）
  opening: Box; // 機場站樓梯口（地面挖開、天花板挖開）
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
  const hall = strip(-FLAT, FLAT, -(STAIR_OUT + 0.1), 0.8);
  const dirAt = (i: number): Point => {
    const a = flat[i]!;
    const b = flat[(i + 1) % n]!;
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: (b.x - a.x) / l, z: (b.z - a.z) / l };
  };
  // 站座標 → 世界
  const at2 = (c: Point, dir: Point, side: Point, a: number, b: number): Point => ({ x: c.x + dir.x * a + side.x * b, z: c.z + dir.z * a + side.z * b });
  const station = (name: string, i: number, under: boolean, side: Point): Station => {
    const floor = (under ? UNDER_Y : RAIL_Y) + FLOOR;
    // 樓梯：地下站從月台中段往 +a 爬上地面（還在地下車站範圍裡）；高架站頂端在月台中間偏後、往 +a 下到月台外面的地面
    const top = under ? 2.4 : -PLATFORM_LEN / 2 + 1.1; // 高架站頂端留一段平台接月台
    const foot = top + Math.abs(floor) / STAIR_SLOPE;
    const center = flat[i]!;
    const dir = dirAt(i);
    return { name, s: cum[i]!, under, side, dir, center, floor, top, foot, entry: at2(center, dir, side, foot + 0.6, (PLAT_OUT + STAIR_OUT) / 2) };
  };
  const airportSt = station('機場站', nearestI(at), true, { x: -ov.x, z: -ov.z });
  const stations: Station[] = [airportSt];
  const opening = boxOf([at2(airportSt.center, airportSt.dir, airportSt.side, airportSt.top, PLAT_OUT), at2(airportSt.center, airportSt.dir, airportSt.side, airportSt.foot, STAIR_OUT)]);
  const cuts = [strip(dTunnel - 0.2, dGround, -0.8, 0.8), strip(-dGround, -dTunnel + 0.2, -0.8, 0.8), opening];
  const towers: Box[] = [];
  // 樓梯口四周擋人擋車（從 +a 那頭走進去）
  const stairBlocks: Box[] = [boxOf([at2(airportSt.center, airportSt.dir, airportSt.side, airportSt.top - 0.1, PLAT_OUT - 0.1), at2(airportSt.center, airportSt.dir, airportSt.side, airportSt.foot - 0.45, STAIR_OUT + 0.1)])];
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
    const name = Math.abs(sd.out.x) > 0.5 ? (sd.out.x > 0 ? SIDE_NAMES.e : SIDE_NAMES.w) : sd.out.z > 0 ? SIDE_NAMES.s : SIDE_NAMES.n;
    // 樓梯整段（含樓梯口外一點）的地面要空著、在城市外
    const fits = (st: Station) => {
      // 整個車站在那一邊的直線段上（不跨進轉角）
      for (const a of [-PLATFORM_LEN / 2, st.foot + 0.6]) {
        const d = dirAt(nearestI(at2(st.center, st.dir, st.side, a, 0)));
        if (d.x * st.dir.x + d.z * st.dir.z < 0.999) return false;
      }
      for (let a = -PLATFORM_LEN / 2; a <= st.foot + 0.6; a += 0.5) for (const b of [PLAT_OUT, (PLAT_OUT + STAIR_OUT) / 2, STAIR_OUT]) {
        const p = at2(st.center, st.dir, st.side, a, b);
        if (!clear(p) || inCity(p)) return false;
      }
      return true;
    };
    for (let k = 0; k <= sd.half; k++) {
      const c = [k, -k].map((d) => station(name, nearestI({ x: sd.mid.x + sd.dir.x * d, z: sd.mid.z + sd.dir.z * d }), false, sd.out)).find(fits);
      if (!c) continue;
      stations.push(c);
      const box = boxOf([at2(c.center, c.dir, c.side, -PLATFORM_LEN / 2 - 0.1, PLAT_OUT - 0.15), at2(c.center, c.dir, c.side, c.foot - 0.45, STAIR_OUT + 0.1)]);
      towers.push(box);
      stairBlocks.push(box);
      break;
    }
  }
  stations.sort((a, b) => a.s - b.s);

  const blocks: Box[] = [...stairBlocks, strip(dTunnel, dClear, -0.9, 0.9), strip(-dClear, -dTunnel, -0.9, 0.9)];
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
    if (!clear(col) || stairBlocks.some((q) => col.x > q.minX - 0.3 && col.x < q.maxX + 0.3 && col.z > q.minZ - 0.3 && col.z < q.maxZ + 0.3)) continue; // 樓梯那段不立（月台由樓梯撐著）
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
  return { pts, cum, length, stations, pillars, blocks, towers, cuts, tunnel, hall, opening, legs, period };
}

const BRANCH_SPLIT = 8; // 支線上下行軌道的間距
/** 支線轉乘站的軌道離環狀線軌道多遠：兩站樓梯重疊（支線月台在環狀線樓梯外側） */
export const TRANSFER_GAP = PLAT_OUT + STAIR_OUT;

/**
 * 八卦山支線（S125 重做，使用者回報原本的路線穿過交流道、媽祖廟、山坡）：
 * - 轉乘站：環狀線面向山的那站，支線軌道在它樓梯外側平行（間距 TRANSFER_GAP），兩線共用樓梯；並排過了月台才分岔
 * - 上下行相距 BRANCH_SPLIT；中段整組往旁邊挪，直到 free 的地方（避開郊區園區、機場建物；高架從上面過，柱子另外看 clear）
 * - 山腳站照 target（月台中心）放、月台旁邊朝纜車站；折返在山腳平地上，不鑽進山坡
 * 回 null：找不到面向山的站，或山太近
 */
export function mountainBranch(ring: Rail, target: Point, gondola: Point, clear: (p: Point) => boolean = () => true, free: (p: Point) => boolean = () => true): Rail | null {
  // 面向山的那一站（站的外側 side 指向山）
  const facing = (st: Station) => st.side.x * (target.x - st.center.x) + st.side.z * (target.z - st.center.z);
  const ringSt = ring.stations.filter((st) => !st.under).sort((a, b) => facing(b) - facing(a))[0];
  if (!ringSt) return null;
  // (u, v) 座標：u 沿環狀線那站的行車方向，v 往外（往山）；原點在那站中心
  const U = ringSt.dir;
  const V = ringSt.side;
  const o = ringSt.center;
  const world = (u: number, v: number): Point => ({ x: o.x + U.x * u + V.x * v, z: o.z + U.z * u + V.z * v });
  const tu = (target.x - o.x) * U.x + (target.z - o.z) * U.z;
  const tv = (target.x - o.x) * V.x + (target.z - o.z) * V.z;
  if (tv < 40) return null;
  const gu = (gondola.x - o.x) * U.x + (gondola.z - o.z) * U.z;
  // 山腳站在哪條：纜車在 −u 側就放回程（u 小那條、往 −v 開），在 +u 側就放去程；月台都朝纜車
  const onReturn = gu < tu;
  const ch = onReturn ? tu + BRANCH_SPLIT / 2 : tu - BRANCH_SPLIT / 2; // 山腳那段上下行的中線
  const half = PLATFORM_LEN / 2;
  const floor = RAIL_Y + FLOOR;
  const top = -half + 1.1;
  const foot = top + floor / STAIR_SLOPE;
  const uS = -half - 4; // 轉乘站那段直線的兩頭
  const uN = foot + 0.6 + 4;
  const vR = TRANSFER_GAP + BRANCH_SPLIT; // 回程轉回轉乘站前，跟轉乘站那段平行的距離
  const vW = tv + (onReturn ? half : foot + 0.6) + 4; // 山腳折返（月台／樓梯之後）
  // 中段的中線：至少整組在轉乘站北邊（不跟轉乘站那段交叉），往旁邊挪到兩條都 free
  const legFree = (c: number, v1: number, v2: number) => {
    for (let v = v1; v <= v2; v += 2) for (const u of [c - BRANCH_SPLIT / 2, c + BRANCH_SPLIT / 2]) for (const du of [-2, 0, 2]) if (!free(world(u + du, v))) return false;
    return true;
  };
  const jogOf = (c: number) => Math.max(BRANCH_SPLIT, Math.abs(c - ch));
  const vJOf = (c: number) => tv - foot - 6 - jogOf(c); // 中段到這裡為止，接著斜過去山腳那段
  const base = Math.max(ch, uN + BRANCH_SPLIT);
  let cm: number | null = null;
  for (let k = 0; k <= 60 && cm === null; k++) {
    for (const c of k === 0 ? [base] : [base + 2 * k]) if (legFree(c, vR, vJOf(c))) cm = c;
  }
  if (cm === null) cm = base; // 怎麼挪都有東西：照最近的放（高架從上面過）
  const jog = jogOf(cm);
  const vJ = vJOf(cm);
  const h = BRANCH_SPLIT / 2;
  const poly: Point[] = [
    world(uS, TRANSFER_GAP), // 轉乘站那段（往 +u，跟環狀線同方向並排）
    world(cm + h, TRANSFER_GAP),
    world(cm + h, vJ), // 去程中段
    world(ch + h, vJ + jog),
    world(ch + h, vW), // 山腳折返
    world(ch - h, vW),
    world(ch - h, vJ + jog), // 回程
    world(cm - h, vJ),
    world(cm - h, vR),
    world(uS, vR)
  ];
  const flat = filleted(poly, [3, 4, 4, 4, 3.5, 3.5, 4, 4, 4, 3]);
  const pts = flat.map((p) => ({ ...p, y: RAIL_Y }));
  const cum = [0];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length]!;
    cum.push(cum[i]! + Math.hypot(q.x - p.x, q.z - p.z));
  });
  const length = cum[pts.length]!;
  const nearestI = (c: Point) => {
    let i = 0;
    flat.forEach((p, k) => {
      if (Math.hypot(p.x - c.x, p.z - c.z) < Math.hypot(flat[i]!.x - c.x, flat[i]!.z - c.z)) i = k;
    });
    return i;
  };
  const station = (name: string, center: Point, dir: Point, side: Point, transfer?: Station['transfer']): Station => {
    const at = (a: number, b: number) => ({ x: center.x + dir.x * a + side.x * b, z: center.z + dir.z * a + side.z * b });
    return { name, center, s: cum[nearestI(center)]!, dir, side, under: false, floor, top, foot, entry: at(foot + 0.6, (PLAT_OUT + STAIR_OUT) / 2), transfer };
  };
  // 轉乘站：同方向（樓梯的 top／foot 才對得上），月台朝環狀線那側
  const tr = station(ringSt.name, world(0, TRANSFER_GAP), U, { x: -V.x, z: -V.z }, 'platform');
  ringSt.transfer = 'stairs';
  const vDir = onReturn ? { x: -V.x, z: -V.z } : V;
  const sideU = onReturn ? { x: -U.x, z: -U.z } : U;
  const hill = station('八卦山站', world(tu, tv), vDir, sideU);
  const stations = [tr, hill].sort((a, b) => a.s - b.s);
  const box = (st: Station) => boxOf([-half - 0.1, st.foot - 0.45].flatMap((a) => [PLAT_OUT - 0.15, STAIR_OUT + 0.1].map((b) => ({ x: st.center.x + st.dir.x * a + st.side.x * b, z: st.center.z + st.dir.z * a + st.side.z * b }))));
  const towers = [box(hill)];
  // 轉乘站月台底下、環狀線樓梯那一帶不立柱（月台由樓梯塔撐著）
  const noPillar = [...towers, boxOf([world(-half - 0.5, 0), world(foot + 0.6, TRANSFER_GAP + 0.8)]), ...ring.blocks];
  const pillars = pts
    .filter((_, i) => i % 3 === 0)
    .filter((p) => clear(p) && !noPillar.some((b) => p.x > b.minX - 0.3 && p.x < b.maxX + 0.3 && p.z > b.minZ - 0.3 && p.z < b.maxZ + 0.3))
    .map((p) => ({ ...p, cx: p.x, cz: p.z }));
  const blocks = [...towers, ...pillars.map((p) => boxOf([p], 0.22))];
  const stops = stations.map((st) => (st.s + TRAIN_LEN / 2) % length);
  const legs = stops.map((from, i) => {
    const dist = ((((stops[(i + 1) % stops.length]! - from) % length) + length) % length) || length;
    return { from, dist, time: runTime(dist) };
  });
  const empty = { minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
  return { name: '八卦山支線', pts, cum, length, stations, pillars, blocks, towers, cuts: [], tunnel: empty, hall: empty, opening: empty, legs, period: legs.reduce((t, l) => t + l.time + DWELL, 0) };
}

/** 以既有雙站轉乘路徑、車廂高度與月台座標構成 AI 城懸吊線。 */
export function suspendedBranch(ring: Rail, clear: (p: Point) => boolean, free: (p: Point) => boolean): Rail | null {
  for (const anchor of ring.stations.filter((station) => !station.under)) {
    for (const offset of [0, 9, -9, 18, -18]) {
      const target = {
        x: anchor.center.x + anchor.side.x * 46 + anchor.dir.x * offset,
        z: anchor.center.z + anchor.side.z * 46 + anchor.dir.z * offset
      };
      const trialRing = { ...ring, stations: ring.stations.map((station) => ({ ...station })) };
      const branch = mountainBranch(trialRing, target, anchor.center, () => true, free);
      if (!branch || branch.pts.some((point) => !free(point))) continue;
      const terminus = branch.stations.find((station) => !station.transfer)!;
      if (!clear(terminus.entry) || branch.towers.some((box) => [box.minX, box.maxX]
        .some((x) => [box.minZ, box.maxZ].some((z) => !free({ x, z }))))) continue;
      terminus.name = '外環站';
      const transfer = ring.stations.find((station) => trialRing.stations.some((trial) => trial.transfer && trial.name === station.name));
      if (transfer) transfer.transfer = 'stairs';
      const supports = branch.pillars.flatMap((point) => {
        const index = branch.pts.findIndex((sample) => sample.x === point.x && sample.z === point.z);
        if (index < 0) return [];
        const { heading } = railPose(branch, branch.cum[index]!);
        for (const side of [1.25, -1.25]) {
          const foot = { x: point.x + Math.cos(heading) * side, z: point.z - Math.sin(heading) * side };
          if (clear(foot) && free(foot) && ![...ring.blocks, ...branch.towers].some((box) =>
            foot.x >= box.minX - 0.3 && foot.x <= box.maxX + 0.3 && foot.z >= box.minZ - 0.3 && foot.z <= box.maxZ + 0.3)) {
            return [{ ...point, cx: foot.x, cz: foot.z }];
          }
        }
        return [];
      });
      return {
        ...branch, name: 'B 線', guideway: 'suspended', pillars: supports,
        blocks: [...branch.towers, ...supports.map(({ cx, cz }) => boxOf([{ x: cx, z: cz }], 0.22))]
      };
    }
  }
  return null;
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

/** 最近一班抵達本站的剩餘秒數。 */
export function railArrival(r: Rail, station: number, time: number): number {
  let arrival = 0;
  for (let k = 0; k < station; k++) arrival += DWELL + r.legs[k]!.time; // 每格每站都算，不建暫時陣列
  const gap = r.period / TRAINS;
  return ((arrival - time) % gap + gap) % gap;
}

/** 車廂行駛中最接近的前方停站。 */
export function nextRailStop(r: Rail, train: TrainAt): Station | undefined {
  if (train.stop !== null) return r.stations[(train.stop + 1) % r.stations.length];
  let next = -1;
  let remaining = Infinity;
  r.legs.forEach(({ from }, index) => {
    const distance = (from - train.s + r.length) % r.length;
    if (distance < remaining) {
      next = index;
      remaining = distance;
    }
  });
  return r.stations[next];
}

export function atRailExit(station: Station, along: number, across: number): boolean {
  return along >= station.foot - 0.75 && across >= PLAT_OUT && across <= STAIR_OUT;
}

/** 車門開多少（0 關、1 全開）：停站後 0.8 秒內打開，開車前 0.4 秒起 0.8 秒內關好。 */
export function doorsOpen(t: TrainAt): number {
  if (t.stop === null) return 0;
  return Math.max(0, Math.min(1, (DWELL - t.left) / 0.8, (t.left - 0.4) / 0.8));
}

/** 站座標 (a, b) 的樓梯／月台面高度；走不到的地方回 null（不含月台邊往車廂那段，那段看車門）。r 是人的半徑。 */
export function stationFloor(st: Station, a: number, b: number, r: number): number | null {
  const L = PLATFORM_LEN / 2;
  if (a < -L + r) return null;
  if (b >= PLAT_OUT && b <= STAIR_OUT - r && a <= st.foot + 0.6) {
    if (a <= st.top) return st.floor;
    if (a >= st.foot) return 0;
    return st.floor * (1 - (a - st.top) / (st.foot - st.top));
  }
  if (b >= PLAT_IN + r && b < PLAT_OUT && a <= L - r) return st.floor;
  return null;
}

/** t 秒時路線上 s 那一點有沒有列車（車身前後各多 pad，人的半徑）：有就回那列車，沒有 null。車站裡用 st.s + 站座標 a（車站都在直線段上）。 */
export function trainOver(r: Rail, s: number, t: number, pad: number): TrainAt | null {
  for (const tr of trainsAt(r, t)) {
    const d = (((tr.s - s) % r.length) + r.length) % r.length; // 車頭在這點前面多遠
    if (d <= TRAIN_LEN + pad || d >= r.length - pad) return tr;
  }
  return null;
}

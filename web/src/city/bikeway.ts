// 海邊自行車道（S158，純函式；使用者參考新竹 17 公里海岸線）：沿沙灘內緣、外環外側那一條，兩旁租車站停腳踏車，往海那側幾座觀海平台放長椅。
// 座標同 beach.ts：u 沿岸（beachLat）、d 往海（beach.out）。車道跟著 sandAt 彎，永遠在沙灘內緣往陸地 PATH_IN，草地上、高度 0。
import { beachLat, beachWorld, sandAt, type Beach } from './beach';
import type { Pose } from './drive';
import type { SeaLayout } from './seaLayout';
import type { Box, Point } from './walk';

export const PATH_IN = 1.6; // 車道中心在沙灘內緣往陸地多少（addBeach 讓內緣離外環等東西至少 BEACH_GAP 4，車道外緣離它們還有 1.85 以上）
export const PATH_HALF = 0.55; // 車道半寬（約 4 公尺，雙向各一線）
const STEP = 2; // 中心線每隔多少沿岸取一點
const END_GAP = 4; // 外環那段沿岸兩端往內收多少
const PORT_CLEAR = 4; // 軍港放不下往內挪時，車道離軍港沿岸範圍多少
const STATION_SLOTS = 6; // 每個租車站停幾台（前 STATION_BIKES 台腳踏車、其他滑板車）
export const STATION_BIKES = 4;
const SLOT_GAP = 0.5; // 租車站車位間隔（腳踏車半長 0.24）
const SLOT_OFF = 0.45; // 車位離車道外緣（陸地那側）多遠
export const DECK_LEN = 3.6; // 觀海平台從車道外緣往海伸多長（前段懸在沙灘坡上）
export const DECK_HALF = 1.2; // 觀海平台沿岸半寬
export const DECK_Y = 0.06; // 平台面高（車道、草地是 0；沙灘往海越來越低，平台前段變成架高的）
const DECK_AT = [1 / 6, 1 / 3, 3 / 4]; // 觀海平台在車道的哪幾成（租車站在兩端與正中間，平台排在它們之間；審查抓到原本中間那座往後挪 8，小城市會跟第三座疊在一起）
const BENCH_IN = 0.5; // 長椅離平台前緣多遠（往陸地）
const BENCH_GAP = 0.6; // 一座平台兩張長椅離中線多遠
export const BENCH_REACH = 0.6; // 離長椅這麼近按 E 坐下
const BENCH_TAKEN = 0.2; // 長椅上 0.2 內有人就算有人坐

export interface Bench {
  x: number;
  z: number;
  heading: number; // 面向海（0 朝 +z，同角色）
}
export interface Deck {
  u: number; // 沿岸中心
  d0: number; // 陸地那頭（車道外緣）
  d1: number; // 海那頭
  box: Box; // 世界座標外框（out 一定沿 x 或 z 軸，所以是正的長方形）
  benches: Bench[];
}
export interface Bikeway {
  out: Point;
  lat: Point;
  u0: number;
  u1: number;
  pts: Point[]; // 中心線（沿岸 u0 → u1）
  stations: { at: Point; heading: number; slots: Pose[] }[]; // 租車站：看板位置與朝向（面向車道）、車位（車頭順著車道；前 STATION_BIKES 格腳踏車、後面滑板車）
  decks: Deck[];
}

type Shore = Pick<Beach, 'out' | 'sand'>;
/** 沿岸 u 那裡的車道中心（往海的距離）。 */
export const pathD = (b: Pick<Beach, 'sand'>, u: number) => sandAt(b, u) - PATH_IN;

/** 照海邊配置算車道（沒有沙灘就沒有）：外環那段沿岸 [r0, r1] 兩端各收 END_GAP；軍港擠進外環範圍時（小城市）車道停在軍港前。 */
export function bikewayOf(lay: SeaLayout | null): Bikeway | null {
  if (!lay) return null;
  const b = lay.beach;
  let [u0, u1] = [lay.ring[0] + END_GAP, lay.ring[1] - END_GAP];
  if (lay.toBase > 0) u1 = Math.min(u1, lay.port.u0 - PORT_CLEAR);
  else u0 = Math.max(u0, lay.port.u1 + PORT_CLEAR);
  if (u1 - u0 < 20) return null;
  const n = Math.max(2, Math.ceil((u1 - u0) / STEP));
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const u = u0 + ((u1 - u0) * i) / n;
    return beachWorld(b, u, pathD(b, u));
  });
  const lat = beachLat(b);
  // 租車站：兩端與中間；車位排在車道陸地那側，車頭順著沿岸方向
  const along = Math.atan2(lat.x, lat.z);
  const stationAt = (u: number) => {
    const d = pathD(b, u) - PATH_HALF - SLOT_OFF;
    const slots = Array.from({ length: STATION_SLOTS }, (_, i) => {
      const su = u + (i - (STATION_SLOTS - 1) / 2) * SLOT_GAP;
      return { ...beachWorld(b, su, pathD(b, su) - PATH_HALF - SLOT_OFF), heading: along };
    });
    // 看板在車位旁邊（沿岸再往外一格），面向車道（朝海）
    const bu = u + (STATION_SLOTS / 2 + 0.6) * SLOT_GAP;
    return { at: beachWorld(b, bu, d - 0.1), heading: Math.atan2(b.out.x, b.out.z), slots };
  };
  const stations = [u0 + 3, (u0 + u1) / 2, u1 - 3].map(stationAt);
  // 觀海平台：租車站之間平均放，避開租車站與碼頭
  const decks: Deck[] = [];
  const span = u1 - u0;
  for (const f of DECK_AT) {
    let u = u0 + span * f;
    if (Math.abs(u - lay.pier.u) < 6) u -= Math.sign(lay.pier.u - u || 1) * 8;
    decks.push(makeDeck(b, u));
  }
  return { out: b.out, lat, u0, u1, pts, stations, decks };
}

function makeDeck(b: Shore, u: number): Deck {
  const d0 = pathD(b, u) + PATH_HALF;
  const d1 = d0 + DECK_LEN;
  const corners = [beachWorld(b, u - DECK_HALF, d0), beachWorld(b, u + DECK_HALF, d1)];
  const box = { minX: Math.min(corners[0]!.x, corners[1]!.x), maxX: Math.max(corners[0]!.x, corners[1]!.x), minZ: Math.min(corners[0]!.z, corners[1]!.z), maxZ: Math.max(corners[0]!.z, corners[1]!.z) };
  const heading = Math.atan2(b.out.x, b.out.z);
  const benches = [-1, 1].map((s) => ({ ...beachWorld(b, u + s * BENCH_GAP, d1 - BENCH_IN), heading }));
  return { u, d0, d1, box, benches };
}

const local = (w: Pick<Bikeway, 'out' | 'lat'>, p: Point) => ({ u: p.x * w.lat.x + p.z * w.lat.z, d: p.x * w.out.x + p.z * w.out.z });

/** 在車道上（往內縮 m）。 */
export function onBikeway(w: Bikeway | null, b: Pick<Beach, 'sand'> | null, p: Point, m = 0): boolean {
  if (!w || !b) return false;
  const { u, d } = local(w, p);
  if (u < w.u0 - 1e-6 || u > w.u1 + 1e-6) return false;
  return Math.abs(d - pathD(b, u)) <= PATH_HALF - m;
}

/** 站在哪座觀海平台上（往內縮 m）；不在回 null。 */
export function deckOn(w: Bikeway | null, p: Point, m = 0): Deck | null {
  if (!w) return null;
  const { u, d } = local(w, p);
  return w.decks.find((k) => Math.abs(u - k.u) <= DECK_HALF - m && d >= k.d0 - m && d <= k.d1 - m) ?? null;
}

/** 平台擋車（整塊）；人走得上去。 */
export const deckBoxes = (w: Bikeway | null): Box[] => w?.decks.map((k) => k.box) ?? [];

/** 走到哪張長椅旁邊、上面沒人（others 是別人站的位置）；沒有回 null。 */
export function nearBench(w: Bikeway | null, p: Point, others: Point[] = []): Bench | null {
  if (!w) return null;
  let best: Bench | null = null;
  let bd = BENCH_REACH;
  for (const k of w.decks)
    for (const b of k.benches) {
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      if (d > bd || others.some((o) => Math.hypot(o.x - b.x, o.z - b.z) < BENCH_TAKEN)) continue;
      bd = d;
      best = b;
    }
  return best;
}

import type { CityLayout } from './layout';
import { ROAD } from './layout';

// 路上跑的車：純函式，不碰 Three.js。每段路兩條車道（靠右行駛），車在路段上沿車道直走，
// 到路口用二次貝茲曲線轉到相連的另一段路（隨機挑，不迴轉）；終點路口有紅綠燈時，不是綠燈就停在斑馬線前；
// 同車道跟前車保持距離。車是環境：不擋人、不參與點擊與篩選。

// 紅綠燈週期（秒）：東西向綠 → 黃 → 紅，南北向反過來；全城同步（場景的燈號也用這裡算）
export const GREEN_SECONDS = 6;
export const YELLOW_SECONDS = 2;
export type SignalAxis = 'ew' | 'ns';
export type SignalColor = 'red' | 'yellow' | 'green';

/** t 秒時管 axis 方向的燈是什麼顏色。 */
export function signalColor(axis: SignalAxis, t: number): SignalColor {
  const half = GREEN_SECONDS + YELLOW_SECONDS;
  const k = ((t % (half * 2)) + half * 2) % (half * 2);
  if ((axis === 'ew') !== k < half) return 'red';
  return k % half < GREEN_SECONDS ? 'green' : 'yellow';
}

export const LANE_OFFSET = ROAD / 4; // 車道中心離路中心線多遠（路寬一半的一半）
export const CAR_SPEED = 3; // 單位/秒，約 40 公里/時
const CAR_GAP = 1.6; // 同車道前後兩車中心的最小距離（一台車約 1.2 長）
const CAR_HALF = 0.65; // 停車時車頭到車身中心
const STOP_LINE = ROAD / 2 + 0.25 + 0.7; // 斑馬線外緣離路口中心多遠（場景的斑馬線從 ROAD / 2 + 0.25 開始、深 0.7）
const MAX_CARS = 30;

interface Vec {
  x: number;
  z: number;
}

export interface Lane {
  road: number; // layout.roads 的索引
  from: string; // 起點、終點路口中心（`x,z`）
  to: string;
  dir: Vec; // 行進方向（單位向量）
  start: Vec; // s = 0 的位置：離起點路口中心 ROAD / 2（路口外緣）、往右偏 LANE_OFFSET
  length: number; // 兩端路口外緣之間
  signal: SignalAxis | null; // 終點路口有紅綠燈、而且停得下來時，這條車道看哪個方向的燈
  stopAt: number; // 紅燈時車身中心停在哪個 s
}

// 在路口轉彎：從 from 車道的終點沿貝茲曲線（p0 → p2，控制點 p1 是兩條車道線的交點）到 next 車道的起點
export interface Turn {
  from: number;
  next: number;
  t: number; // 0～1
  len: number; // 曲線長（用控制多邊形長度近似）
  p0: Vec;
  p1: Vec;
  p2: Vec;
}

export interface Car {
  lane: number;
  s: number; // 在車道上走了多遠
  turn: Turn | null; // 正在路口轉彎時；轉完才換到下一條車道
  variant: number; // 哪一款車（0～variants-1）
}

export interface Traffic {
  lanes: Lane[];
  cars: Car[];
  out: Map<string, number[]>; // 從某個路口出發的車道
  seed: number;
}

const key = (x: number, z: number) => `${x},${z}`;

// LCG：同一個種子跑出同一個車流（測試要能重現）
function rand(tr: Traffic) {
  tr.seed = (tr.seed * 1103515245 + 12345) % 2147483648;
  return tr.seed / 2147483648;
}

/** 依路網建車道，放 min(路段數, MAX_CARS) 台車，每台在不同車道上。variants 是有幾款車。 */
export function createTraffic(layout: CityLayout, seed: number, variants: number): Traffic {
  const arms = new Map(layout.intersections.map((n) => [key(n.x, n.z), n.arms]));
  const lanes: Lane[] = [];
  layout.roads.forEach((r, road) => {
    const len = Math.hypot(r.x2 - r.x1, r.z2 - r.z1);
    const axis: SignalAxis = r.z1 === r.z2 ? 'ew' : 'ns';
    for (const [ax, az, bx, bz] of [[r.x1, r.z1, r.x2, r.z2], [r.x2, r.z2, r.x1, r.z1]] as const) {
      const dir = { x: (bx - ax) / len, z: (bz - az) / len };
      const length = len - ROAD;
      const stopAt = length + ROAD / 2 - STOP_LINE - CAR_HALF;
      lanes.push({
        road,
        from: key(ax, az),
        to: key(bx, bz),
        dir,
        // 右手邊 = (−dir.z, dir.x)
        start: { x: ax + (dir.x * ROAD) / 2 - dir.z * LANE_OFFSET, z: az + (dir.z * ROAD) / 2 + dir.x * LANE_OFFSET },
        length,
        // 兩個路口貼著的短路段停不下來，當成路口的一部分直接開過
        signal: (arms.get(key(bx, bz)) ?? 0) >= 3 && stopAt >= 0 ? axis : null,
        stopAt
      });
    }
  });
  const out = new Map<string, number[]>();
  lanes.forEach((l, i) => out.set(l.from, [...(out.get(l.from) ?? []), i]));

  const tr: Traffic = { lanes, cars: [], out, seed };
  const pool = lanes.map((_, i) => i).filter((i) => lanes[i]!.length >= CAR_GAP);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand(tr) * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  for (const lane of pool.slice(0, Math.min(MAX_CARS, layout.roads.length))) {
    tr.cars.push({ lane, s: rand(tr) * lanes[lane]!.length, turn: null, variant: Math.floor(rand(tr) * variants) });
  }
  return tr;
}

/** 往前跑 dt 秒；t 是燈號的時間（秒）。 */
export function stepTraffic(tr: Traffic, dt: number, t: number) {
  const move = CAR_SPEED * dt;
  // 先記下每台車這格開始時在哪條車道的哪裡（轉彎中的算在原車道的延長線上），跟車都照這份算：前車這格怎麼動都追不上
  const occupied = tr.cars.map((c) =>
    c.turn ? { lane: c.turn.from, s: tr.lanes[c.turn.from]!.length + c.turn.t * c.turn.len } : { lane: c.lane, s: c.s }
  );
  tr.cars.forEach((c, i) => {
    if (c.turn) {
      const turn = c.turn;
      turn.t = Math.min(1, turn.t + move / turn.len);
      if (turn.t < 1) return;
      // 轉完：下一條車道的起點有車就在路口等
      if (occupied.some((o, j) => j !== i && o.lane === turn.next && o.s < CAR_GAP)) return;
      c.lane = turn.next;
      c.s = 0;
      c.turn = null;
      return;
    }
    const lane = tr.lanes[c.lane]!;
    let limit = lane.length;
    if (lane.signal && c.s <= lane.stopAt + 1e-9 && signalColor(lane.signal, t) !== 'green') limit = lane.stopAt;
    occupied.forEach((o, j) => {
      if (j !== i && o.lane === c.lane && o.s > c.s) limit = Math.min(limit, o.s - CAR_GAP);
    });
    c.s = Math.max(c.s, Math.min(c.s + move, limit));
    if (c.s >= lane.length) c.turn = startTurn(tr, c.lane);
  });
}

// 到路口：從終點路口出發的車道隨機挑一條（不挑同一段路，死路才迴轉）
function startTurn(tr: Traffic, from: number): Turn {
  const lane = tr.lanes[from]!;
  const all = tr.out.get(lane.to) ?? [];
  const options = all.filter((k) => tr.lanes[k]!.road !== lane.road);
  const pool = options.length ? options : all;
  const next = pool[Math.floor(rand(tr) * pool.length)]!;
  const n = tr.lanes[next]!;
  const p0 = { x: lane.start.x + lane.dir.x * lane.length, z: lane.start.z + lane.dir.z * lane.length };
  const p2 = n.start;
  // 控制點：轉彎是兩條車道線的交點，直走（或迴轉）取中點
  let p1 = { x: (p0.x + p2.x) / 2, z: (p0.z + p2.z) / 2 };
  if (lane.dir.x === 0 && n.dir.z === 0) p1 = { x: p0.x, z: p2.z };
  else if (lane.dir.z === 0 && n.dir.x === 0) p1 = { x: p2.x, z: p0.z };
  const len = Math.hypot(p1.x - p0.x, p1.z - p0.z) + Math.hypot(p2.x - p1.x, p2.z - p1.z) || 1e-6;
  return { from, next, t: 0, len, p0, p1, p2 };
}

/** 車身中心的位置與朝向（heading 是繞 y 軸的角度，0 朝 +z）。 */
export function carPose(tr: Traffic, c: Car): { x: number; z: number; heading: number } {
  if (!c.turn) {
    const l = tr.lanes[c.lane]!;
    return { x: l.start.x + l.dir.x * c.s, z: l.start.z + l.dir.z * c.s, heading: Math.atan2(l.dir.x, l.dir.z) };
  }
  const { t, p0, p1, p2 } = c.turn;
  const a = (1 - t) * (1 - t);
  const b = 2 * (1 - t) * t;
  const d = t * t;
  // 切線方向 = 曲線的導數
  const dx = 2 * (1 - t) * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
  const dz = 2 * (1 - t) * (p1.z - p0.z) + 2 * t * (p2.z - p1.z);
  return { x: a * p0.x + b * p1.x + d * p2.x, z: a * p0.z + b * p1.z + d * p2.z, heading: Math.atan2(dx, dz) };
}

// 賽道計時（S88-3）：檢查點、圈數、圈速；純函式，不碰 Three.js。多人競賽（S88-4）也照這套判斷每個人過了幾個檢查點。
// 一圈要依序經過全部檢查點、再回到終點線才算（抄捷徑跳過檢查點不算）。
import type { Track } from './raceTrack';
import type { Point } from './walk';

export const GATES = 8; // 每條賽道幾個檢查點（含終點線）
const GATE_R = 2.6; // 經過檢查點：這一格移動的線段離檢查點中心這麼近（路寬 3.2，貼著路邊開也算）

export interface Gate {
  x: number;
  z: number;
  heading: number; // 這裡的行進方向（同車的 heading）
  y: number; // 路面高（迴圈有架高段；畫檢查點拱門用）
}

/** 一趟計時：next 下一個要過的檢查點（0 是終點線）、lap 第幾圈（從 1 起）、start 這圈開始的時間、laps 跑完的每圈時間。 */
export interface Lap {
  next: number;
  lap: number;
  start: number;
  laps: number[];
}

/** 檢查點：第 0 個在終點線，其他沿迴圈照距離平均分布。 */
export function gatesOf(t: Track): Gate[] {
  const L = t.loop;
  const along = [0];
  for (let k = 1; k < L.length; k++) along.push(along[k - 1]! + Math.hypot(L[k]!.x - L[k - 1]!.x, L[k]!.z - L[k - 1]!.z));
  const total = along[along.length - 1]!;
  const fi = L.reduce((b, p, i) => (Math.hypot(p.x - t.finish.x, p.z - t.finish.z) < Math.hypot(L[b]!.x - t.finish.x, L[b]!.z - t.finish.z) ? i : b), 0);
  return Array.from({ length: GATES }, (_, g) => {
    if (!g) return { x: t.finish.x, z: t.finish.z, heading: t.finish.heading, y: L[fi]!.y };
    const d = (along[fi]! + (g * total) / GATES) % total;
    const k = Math.min(along.findIndex((a) => a >= d), L.length - 2);
    const [p, q] = [L[k]!, L[k + 1]!];
    return { x: p.x, z: p.z, heading: Math.atan2(q.x - p.x, q.z - p.z), y: p.y };
  });
}

/** 從 a 開到 b（這一格）有沒有經過檢查點 g：線段到檢查點中心的距離（只看終點的話快車一格跨過去會漏掉）。 */
export function crossed(g: Point, a: Point, b: Point): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((g.x - a.x) * dx + (g.z - a.z) * dz) / l2)) : 0;
  return Math.hypot(a.x + dx * t - g.x, a.z + dz * t - g.z) <= GATE_R;
}

/** 順著行進方向開過終點線：開始計時（回 null 是沒開始）。 */
export function startLap(gates: Gate[], a: Point, b: Point, now: number): Lap | null {
  const g = gates[0]!;
  const forward = (b.x - a.x) * Math.sin(g.heading) + (b.z - a.z) * Math.cos(g.heading) > 0;
  return forward && crossed(g, a, b) ? { next: 1, lap: 1, start: now, laps: [] } : null;
}

/** 每格：過了下一個檢查點就往後一個；過完全部回到終點線記一圈、下一圈開始。沒變回同一個物件。 */
export function stepLap(gates: Gate[], s: Lap, a: Point, b: Point, now: number): Lap {
  if (!crossed(gates[s.next]!, a, b)) return s;
  if (s.next) return { ...s, next: (s.next + 1) % gates.length };
  return { next: 1, lap: s.lap + 1, start: now, laps: [...s.laps, now - s.start] };
}

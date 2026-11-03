// 金字塔沙丘路（S50-2）：中心線與沙覆路段都以同一組取樣點產生。
import type { CampusCtx, CampusRoad } from './campusRoads';
import type { Plaza, RoadPt } from './suburbs';
import type { Point } from './walk';

export interface PyramidDecor {
  path: RoadPt[];
  sand: RoadPt[][];
  w: number;
}

const HILLS = [
  { s0: 1.5, s1: 14.5, h: 1.75 },
  { s0: 15, s1: 24, h: 1.2 },
  { s0: 24.5, s1: 31, h: 0.8 }
];
const SAND = [[4.5, 6.5], [17, 19.5], [26, 28.5]] as const;
const SAMPLE = 0.25;

function height(s: number, len: number): number {
  return HILLS.reduce((y, hill) => {
    const start = (hill.s0 / 32) * len;
    const end = (hill.s1 / 32) * len;
    return s <= start || s >= end ? y : y + hill.h * (1 - Math.abs((2 * s - start - end) / (end - start)));
  }, 0);
}

export function roadPyramid(c: CampusCtx, w: number): CampusRoad {
  const at = (s: number): RoadPt => {
    const u = s === 0 || s === c.len ? 0 : Math.min(0.5, c.halfW - w / 2 - 2.1) * Math.sin((Math.PI * s) / c.len) * Math.sin((2 * Math.PI * s) / c.len);
    return { ...c.Q(u, s), y: height(s, c.len) };
  };
  const sample = (s0: number, s1: number) => {
    const n = Math.max(1, Math.ceil((s1 - s0) / SAMPLE));
    return Array.from({ length: n + 1 }, (_, i) => at(s0 + ((s1 - s0) * i) / n));
  };
  const path = sample(0, c.len);
  const sand = SAND.map(([s0, s1]) => sample((s0 / 32) * c.len, (s1 / 32) * c.len));
  return { pts: path, w, props: [], decor: { path, sand, w } satisfies PyramidDecor };
}

/** 車輪在蓋沙的路面上（不把園區其他沙地算進來）。 */
export function pyramidSandAt(plaza: Plaza, p: Point): boolean {
  if (plaza.kind !== 'pyramid') return false;
  const decor = plaza.decor as unknown as PyramidDecor;
  if (!decor.sand || !decor.w) return false;
  const radius2 = (decor.w / 2) ** 2;
  return decor.sand.some((strip) => strip.slice(1).some((b, i) => {
    const a = strip[i]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
    return (p.x - a.x - t * dx) ** 2 + (p.z - a.z - t * dz) ** 2 <= radius2;
  }));
}

// 城裡街道用 Kenney City Kit Roads 的方格零件拼（S44，使用者決定；純函式，不碰 Three.js）。
// 零件原始 1 × 1，放大成路寬 ROAD；原始方向（從上往下看）：直路、斑馬線沿 x，丁字路口開 +x、−x、+z，轉角開 −x、+z，死路開 +x。
import { ROAD, type CityLayout } from './layout';
import type { Box } from './walk';

export type TileKind = 'straight' | 'crossing' | 'tee' | 'cross' | 'corner' | 'end';
/** 一塊零件：中心、繞 y 轉 ry（同 three 的 rotateY）、沿零件自己的 x 拉成 len（其他兩軸照 ROAD 放大）。 */
export interface RoadTile {
  kind: TileKind;
  x: number;
  z: number;
  ry: number;
  len: number;
}

type Dir = { x: number; z: number };
const OPEN: Record<Exclude<TileKind, 'straight' | 'crossing'>, Dir[]> = {
  cross: [{ x: 1, z: 0 }, { x: -1, z: 0 }, { x: 0, z: 1 }, { x: 0, z: -1 }],
  tee: [{ x: 1, z: 0 }, { x: -1, z: 0 }, { x: 0, z: 1 }],
  corner: [{ x: -1, z: 0 }, { x: 0, z: 1 }],
  end: [{ x: 1, z: 0 }]
};
const CROSS_LEN = 1.2; // 斑馬線零件沿路壓短：斑馬線落在離路口中心 ROADSIDE + 0.35（同 S35 起畫的位置，車停在它外面）
const CROSS_MIN = 2 * CROSS_LEN + 0.6; // 路口之間至少這麼長才放斑馬線（太短的路段原本也不畫標線）

const key = (x: number, z: number) => `${x.toFixed(3)},${z.toFixed(3)}`;
// three 的 rotateY(ry)：(x, z) → (x cos + z sin, −x sin + z cos)
const turn = (d: Dir, ry: number): Dir => ({ x: Math.round(d.x * Math.cos(ry) + d.z * Math.sin(ry)), z: Math.round(-d.x * Math.sin(ry) + d.z * Math.cos(ry)) });
const same = (a: Dir[], b: Dir[]) => a.length === b.length && a.every((d) => b.some((e) => e.x === d.x && e.z === d.z));

/** 路口要放哪塊、轉多少：照接出去的方向挑（兩條對面的是直路）。 */
export function nodeTile(dirs: Dir[]): { kind: TileKind; ry: number } {
  for (const kind of ['cross', 'tee', 'corner', 'end'] as const) {
    for (let k = 0; k < 4; k++) {
      const ry = (k * Math.PI) / 2;
      if (same(OPEN[kind].map((d) => turn(d, ry)), dirs)) return { kind, ry };
    }
  }
  // 兩條對面：直路；沿 z 的轉 90 度
  return { kind: 'straight', ry: dirs.some((d) => d.z !== 0) ? Math.PI / 2 : 0 };
}

/** 整座城的街道零件。skip 裡（地下道坑道）的路段不鋪：跨過邊界的零件裁掉裡面那段、外面照鋪成直路（整塊丟掉的話坑道口空一截，審查抓到）；路口照放（路口那格的上層還是地面）。 */
export function roadTiles(layout: CityLayout, skip: Box[] = []): RoadTile[] {
  const dirs = new Map<string, { x: number; z: number; d: Dir[] }>();
  const add = (x: number, z: number, d: Dir) => {
    const k = key(x, z);
    if (!dirs.has(k)) dirs.set(k, { x, z, d: [] });
    dirs.get(k)!.d.push(d);
  };
  const tiles: RoadTile[] = [];
  for (const r of layout.roads) {
    const ew = r.z1 === r.z2;
    add(r.x1, r.z1, ew ? { x: 1, z: 0 } : { x: 0, z: 1 });
    add(r.x2, r.z2, ew ? { x: -1, z: 0 } : { x: 0, z: -1 });
    const len = (ew ? r.x2 - r.x1 : r.z2 - r.z1) - ROAD; // 兩頭路口各占半個路寬
    if (len <= 0.01) continue;
    const ry = ew ? 0 : Math.PI / 2;
    const at = (t: number) => (ew ? { x: r.x1 + ROAD / 2 + t, z: r.z1 } : { x: r.x1, z: r.z1 + ROAD / 2 + t });
    // skip 的方框投到這條路上（沿路 t 的範圍；橫跨路面有重疊才算）
    const cut = skip
      .filter((b) => (ew ? b.minZ < r.z1 + ROAD / 2 && b.maxZ > r.z1 - ROAD / 2 : b.minX < r.x1 + ROAD / 2 && b.maxX > r.x1 - ROAD / 2))
      .map((b) => (ew ? [b.minX - r.x1 - ROAD / 2, b.maxX - r.x1 - ROAD / 2] : [b.minZ - r.z1 - ROAD / 2, b.maxZ - r.z1 - ROAD / 2]) as [number, number]);
    const piece = (kind: TileKind, from: number, l: number) => {
      let free: [number, number][] = [[from, from + l]];
      for (const [lo, hi] of cut) free = free.flatMap(([a, b]) => [[a, Math.min(b, lo)], [Math.max(a, hi), b]] as [number, number][]).filter(([a, b]) => b - a > 0.01);
      for (const [a, b] of free) {
        const whole = a === from && b === from + l; // 被裁過的斑馬線只剩一截，當直路鋪
        tiles.push({ kind: whole ? kind : 'straight', ...at((a + b) / 2), ry, len: b - a });
      }
    };
    const zebra = len >= CROSS_MIN;
    const mid = zebra ? len - 2 * CROSS_LEN : len;
    const start = zebra ? CROSS_LEN : 0;
    if (zebra) {
      piece('crossing', 0, CROSS_LEN);
      piece('crossing', len - CROSS_LEN, CROSS_LEN);
    }
    // 中間鋪直路，每塊接近路寬（長度不是整數倍就平均拉長）
    const n = Math.max(1, Math.round(mid / ROAD));
    for (let i = 0; i < n; i++) piece('straight', start + (mid / n) * i, mid / n);
  }
  for (const { x, z, d } of dirs.values()) tiles.push({ ...nodeTile(d), x, z, len: ROAD });
  return tiles;
}

/** 斑馬線中心離路口中心多遠（同 S35 起畫的位置 ROADSIDE + 0.35，車流的停止線在它外面）。 */
export const ZEBRA_AT = ROAD / 2 + CROSS_LEN / 2;

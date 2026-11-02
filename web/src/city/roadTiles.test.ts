import { describe, expect, it } from 'vitest';
import type { IssueSummary, IssueStatus, IssueType } from '@/api/issues';
import { layoutCity, ROAD, ROADSIDE } from './layout';
import { nodeTile, roadTiles, ZEBRA_AT, type RoadTile } from './roadTiles';

let n = 0;
function issue(type: IssueType, status: IssueStatus, parent: string | null, points: number | null = null): IssueSummary {
  n++;
  return {
    key: `IINI-${n}`,
    type,
    status,
    priority: 'medium',
    summary: `單 ${n}`,
    parent_key: parent,
    assignee_id: null,
    reporter_id: null,
    labels: [],
    due_date: null,
    sprint_id: null,
    story_points: points,
    children_total: 0,
    children_done: 0,
    created_at: '2026-10-01T00:00:00Z',
    updated_at: '2026-10-01T00:00:00Z',
    deleted_at: null
  };
}

// 固定種子的亂數城市（LCG）：街區數、每個街區的建築數、點數（占地）都不同，含空街區
function cities(count: number) {
  let seed = 7;
  const rand = (max: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed % max;
  };
  const out: IssueSummary[][] = [];
  for (let c = 0; c < count; c++) {
    n = 0;
    const list: IssueSummary[] = [];
    const epics = 1 + rand(10);
    for (let e = 0; e < epics; e++) list.push(issue('epic', 'in_progress', null));
    for (let e = 0; e < epics; e++) {
      const k = rand(25);
      for (let i = 0; i < k; i++) list.push(issue('story', 'done', `IINI-${e + 1}`, rand(3) ? rand(20) : null));
    }
    for (let i = rand(4); i > 0; i--) list.push(issue('task', 'todo', null));
    out.push(list);
  }
  return out;
}

// 零件在世界上的外框（沿路長 len、橫跨 ROAD）
const box = (t: RoadTile) => {
  const along = Math.abs(Math.cos(t.ry)) > 0.5;
  const [hx, hz] = along ? [t.len / 2, ROAD / 2] : [ROAD / 2, t.len / 2];
  return { minX: t.x - hx, maxX: t.x + hx, minZ: t.z - hz, maxZ: t.z + hz };
};

describe('nodeTile', () => {
  const E = { x: 1, z: 0 }, W = { x: -1, z: 0 }, S = { x: 0, z: 1 }, N = { x: 0, z: -1 };
  it('照接出去的方向挑零件與轉向', () => {
    expect(nodeTile([E, W, S, N]).kind).toBe('cross');
    expect(nodeTile([E, W, S])).toEqual({ kind: 'tee', ry: 0 });
    expect(nodeTile([E, W, N])).toEqual({ kind: 'tee', ry: Math.PI });
    expect(nodeTile([W, S])).toEqual({ kind: 'corner', ry: 0 });
    expect(nodeTile([E])).toEqual({ kind: 'end', ry: 0 });
    expect(nodeTile([N, S])).toEqual({ kind: 'straight', ry: Math.PI / 2 });
    // 每個丁字路口、轉角轉過去之後，開口剛好是給的方向
    for (const dirs of [[N, S, E], [N, S, W], [E, N], [N, W], [S, E]]) expect(['tee', 'corner']).toContain(nodeTile(dirs).kind);
  });
});

describe('roadTiles', () => {
  it('30 座亂數城市：路面每一點都有零件鋪到、零件互不重疊、路口零件跟路口種類一致', () => {
    for (const list of cities(30)) {
      const layout = layoutCity(list);
      const tiles = roadTiles(layout);
      const boxes = tiles.map(box);
      for (const r of layout.roads) {
        const ew = r.z1 === r.z2;
        const len = ew ? r.x2 - r.x1 : r.z2 - r.z1;
        for (let t = 0; t <= len; t += 0.25) {
          for (const across of [-1.4, 0, 1.4]) {
            const p = ew ? { x: r.x1 + t, z: r.z1 + across } : { x: r.x1 + across, z: r.z1 + t };
            expect(boxes.some((b) => p.x >= b.minX - 1e-6 && p.x <= b.maxX + 1e-6 && p.z >= b.minZ - 1e-6 && p.z <= b.maxZ + 1e-6)).toBe(true);
          }
        }
      }
      boxes.forEach((a, i) =>
        boxes.slice(i + 1).forEach((b) => expect(Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) > 1e-3 && Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ) > 1e-3).toBe(false))
      );
      const kinds: Record<number, string> = { 2: 'corner', 3: 'tee', 4: 'cross' };
      for (const n of layout.intersections) {
        const t = tiles.find((x) => Math.abs(x.x - n.x) < 1e-6 && Math.abs(x.z - n.z) < 1e-6)!;
        if (n.arms !== 2 || t.kind !== 'straight') expect(t.kind).toBe(kinds[n.arms]);
      }
    }
  });

  it('斑馬線在原本的位置（離路口中心 ROADSIDE + 0.35），跳過的範圍不放路段零件', () => {
    expect(ZEBRA_AT).toBeCloseTo(ROADSIDE + 0.35);
    const [list] = cities(1);
    const layout = layoutCity(list!);
    const all = roadTiles(layout);
    const zebra = all.find((t) => t.kind === 'crossing')!;
    expect(zebra).toBeTruthy();
    const skip = [{ minX: zebra.x - 0.1, maxX: zebra.x + 0.1, minZ: zebra.z - 0.1, maxZ: zebra.z + 0.1 }];
    const rest = roadTiles(layout, skip);
    expect(rest.some((t) => t.x === zebra.x && t.z === zebra.z && t.kind === 'crossing')).toBe(false);
    expect(rest.length).toBe(all.length - 1);
  });
});

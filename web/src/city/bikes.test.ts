import { describe, expect, it } from 'vitest';
import type { IssueSummary, IssueStatus, IssueType } from '@/api/issues';
import { bikeSpots } from './bikes';
import { carBox, MOTO } from './drive';
import { layoutCity, ROAD } from './layout';
import { blockers, propBlockers, type Box } from './walk';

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

const overlap = (a: Box, b: Box) => a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ;

describe('bikeSpots', () => {
  it('同資料停在同位置，數量照建築數 3～10 台', () => {
    const [list] = cities(1);
    const a = bikeSpots(layoutCity(list!));
    expect(bikeSpots(layoutCity([...list!].reverse()))).toEqual(a);
    expect(a.length).toBeGreaterThanOrEqual(3);
    expect(a.length).toBeLessThanOrEqual(10);
  });

  it('30 座亂數城市：不壓建築、路燈桿、樹、花台，不在車道上，彼此不重疊', () => {
    for (const list of cities(30)) {
      const layout = layoutCity(list);
      const spots = bikeSpots(layout);
      const boxes = spots.map((p) => carBox({ ...p, body: MOTO.body }, 0));
      const solid = [...blockers(layout, 0), ...propBlockers(layout, 0)];
      for (const b of boxes) {
        expect(solid.some((s) => overlap(b, s))).toBe(false);
        // 車身整個在路面外（路寬 ROAD，中心線是 roads）
        for (const r of layout.roads) {
          const road = { minX: Math.min(r.x1, r.x2) - (r.z1 === r.z2 ? 0 : ROAD / 2), maxX: Math.max(r.x1, r.x2) + (r.z1 === r.z2 ? 0 : ROAD / 2), minZ: Math.min(r.z1, r.z2) - (r.z1 === r.z2 ? ROAD / 2 : 0), maxZ: Math.max(r.z1, r.z2) + (r.z1 === r.z2 ? ROAD / 2 : 0) };
          expect(overlap(b, road)).toBe(false);
        }
      }
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => expect(overlap(a, b)).toBe(false)));
    }
  });
});

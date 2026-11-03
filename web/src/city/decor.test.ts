import { describe, expect, it } from 'vitest';

import type { IssueSummary, IssueStatus, IssueType } from '@/api/issues';
import { DECOR_RADIUS, EDGE_CLEARANCE, decorHalf, decorSpots } from './decor';
import { LOT_PAD, ROAD, layoutCity } from './layout';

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

describe('decorSpots', () => {
  it('同資料擺出同位置（跟輸入順序無關）', () => {
    const [list] = cities(1);
    const a = decorSpots(layoutCity(list!));
    const b = decorSpots(layoutCity([...list!].reverse()));
    expect(a.length).toBeGreaterThan(0);
    expect(b).toEqual(a);
  });

  it('不壓建築占地、不在路上、不靠近紅綠燈與路燈、都在街區內', { timeout: 20_000 }, () => { // 100 座城市，整套平行跑時常超過預設 5 秒
    for (const list of cities(100)) {
      const layout = layoutCity(list);
      for (const s of decorSpots(layout)) {
        const r = DECOR_RADIUS[s.kind];
        const h = decorHalf(s);
        // 建築占地（含地基）
        for (const b of layout.buildings) {
          const half = (b.size + LOT_PAD) / 2;
          const apart = Math.abs(s.x - b.x) >= half + h.x || Math.abs(s.z - b.z) >= half + h.z;
          expect(apart, `${s.kind} (${s.x}, ${s.z}) 壓到 ${b.key}`).toBe(true);
        }
        // 路面
        for (const road of layout.roads) {
          const inRoad =
            s.x > road.x1 - ROAD / 2 - r && s.x < road.x2 + ROAD / 2 + r && s.z > road.z1 - ROAD / 2 - r && s.z < road.z2 + ROAD / 2 + r;
          expect(inRoad).toBe(false);
        }
        // 紅綠燈
        for (const p of layout.signals) expect(Math.hypot(s.x - p.x, s.z - p.z)).toBeGreaterThan(r + 0.2);
        // 在某個街區裡，而且離街區邊緣夠遠（路燈、紅綠燈、人行道緣都在邊緣這一圈）
        const inside = layout.districts.some(
          (d) =>
            s.x - h.x >= d.x + EDGE_CLEARANCE - 1e-9 && s.x + h.x <= d.x + d.width - EDGE_CLEARANCE + 1e-9 &&
            s.z - h.z >= d.z + EDGE_CLEARANCE - 1e-9 && s.z + h.z <= d.z + d.depth - EDGE_CLEARANCE + 1e-9
        );
        expect(inside, `${s.kind} (${s.x}, ${s.z}) 不在街區內`).toBe(true);
      }
    }
  });

  it('裝飾之間不互相重疊', () => {
    for (const list of cities(30)) {
      const spots = decorSpots(layoutCity(list));
      for (let i = 0; i < spots.length; i++) {
        for (let j = i + 1; j < spots.length; j++) {
          const a = spots[i]!;
          const b = spots[j]!;
          expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(DECOR_RADIUS[a.kind] + DECOR_RADIUS[b.kind]);
        }
      }
    }
  });

  it('留白帶的花台跟建築之間留得下車寬（S63：原本放中線，最多只剩 0.65）', () => {
    for (const list of cities(30)) {
      const layout = layoutCity(list);
      for (const s of decorSpots(layout).filter((p) => p.kind === 'planter')) {
        const h = decorHalf(s);
        for (const b of layout.buildings.filter((x) => x.size <= 2)) {
          const gap = Math.max(Math.abs(s.x - b.x) - h.x - b.size / 2, Math.abs(s.z - b.z) - h.z - b.size / 2);
          expect(gap, `花台 (${s.x}, ${s.z}) 離 ${b.key} 太近`).toBeGreaterThan(0.9);
        }
      }
    }
  });

  it('沒有資料就沒有裝飾', () => {
    expect(decorSpots(layoutCity([]))).toEqual([]);
  });
});

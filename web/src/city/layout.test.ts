import { describe, expect, it } from 'vitest';

import type { IssueSummary, IssueStatus, IssueType } from '@/api/issues';
import { BUILDING_SIZE, CELL, CIVIC_KEY, LOT_PAD, ROAD, centerOut, layoutCity } from './layout';

let n = 0;
function issue(type: IssueType, status: IssueStatus, parent: string | null, children = 0, done = 0): IssueSummary {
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
    story_points: null,
    children_total: children,
    children_done: done,
    created_at: '2026-10-01T00:00:00Z',
    updated_at: '2026-10-01T00:00:00Z',
    deleted_at: null
  };
}

// 2 個街區（IINI-1 有 5 棟、IINI-2 有 2 棟）、1 個空街區、1 棟沒有父層；子任務不會變成建築
function sample(): IssueSummary[] {
  n = 0;
  const list = [issue('epic', 'in_progress', null), issue('epic', 'idea', null), issue('epic', 'idea', null)];
  list.push(
    issue('story', 'done', 'IINI-1', 3, 3),
    issue('story', 'in_progress', 'IINI-1', 4, 1),
    issue('task', 'todo', 'IINI-1'),
    issue('bug', 'in_review', 'IINI-1', 2, 2),
    issue('feature', 'idea', 'IINI-1'),
    issue('story', 'done', 'IINI-2'),
    issue('story', 'todo', 'IINI-2'),
    issue('task', 'in_progress', null),
    issue('subtask', 'done', 'IINI-4')
  );
  return list;
}

describe('layoutCity', () => {
  it('同樣的資料排出同樣的城市（跟輸入順序無關），建築都在自己的街區裡且不重疊', () => {
    const a = layoutCity(sample());
    const b = layoutCity([...sample()].reverse());
    expect(b).toEqual(a);

    expect(a.districts.map((d) => d.key)).toEqual(['IINI-1', CIVIC_KEY, 'IINI-2', null, 'IINI-3']);
    expect(a.buildings).toHaveLength(8);
    expect(a.buildings.some((x) => x.type === 'subtask' || x.type === 'epic')).toBe(false);

    const spots = new Set(a.buildings.map((x) => `${x.x},${x.z}`));
    expect(spots.size).toBe(a.buildings.length);
    for (const bld of a.buildings) {
      const d = a.districts.find((x) => x.key === bld.districtKey)!;
      expect(bld.x).toBeGreaterThanOrEqual(d.x);
      expect(bld.x).toBeLessThanOrEqual(d.x + d.width);
      expect(bld.z).toBeGreaterThanOrEqual(d.z);
      expect(bld.z).toBeLessThanOrEqual(d.z + d.depth);
    }
  });

  it('樓層數 = 點數（小數進位、沒估點或 0 點算 1 層、To Do 是空地 0 層），蓋好的樓層只看狀態：Done 整棟、其他 0', () => {
    n = 0;
    const floorsOf = (points: number | null, status: IssueStatus) => {
      const b = layoutCity([{ ...issue('story', status, null, 4, 2), story_points: points }]).buildings[0]!;
      return [b.floors, b.builtFloors];
    };
    expect(floorsOf(5, 'done')).toEqual([5, 5]);
    expect(floorsOf(13, 'in_progress')).toEqual([13, 0]);
    expect(floorsOf(null, 'idea')).toEqual([1, 0]);
    expect(floorsOf(0, 'done')).toEqual([1, 1]);
    expect(floorsOf(2.5, 'in_review')).toEqual([3, 0]);
    expect(floorsOf(0.5, 'done')).toEqual([1, 1]);
    expect(floorsOf(8, 'todo')).toEqual([0, 0]);
  });

  it('狀態對應外觀：To Do 空地、Idea 鷹架、In Progress 施工中、In Review 驗收中、Done 完工', () => {
    const { buildings } = layoutCity(sample());
    const stage = (key: string) => buildings.find((x) => x.key === key)!.stage;
    expect(stage('IINI-6')).toBe('lot');
    expect(stage('IINI-8')).toBe('scaffold');
    expect(stage('IINI-5')).toBe('construction');
    expect(stage('IINI-7')).toBe('review');
    expect(stage('IINI-4')).toBe('done');
  });
});

describe('建築占地', () => {
  it('每棟一樣大，跟點數無關，連地基都不超出格子', () => {
    n = 0;
    const list = [1, 8, null, 40].map((points) => ({ ...issue('story', 'in_progress', null), story_points: points }));
    expect(new Set(layoutCity(list).buildings.map((b) => b.size))).toEqual(new Set([BUILDING_SIZE]));
    expect(BUILDING_SIZE + LOT_PAD).toBeLessThan(CELL);
  });
});

describe('路網', () => {
  it('道路不壓到街區，每段兩端都是路口', () => {
    const { roads, intersections, districts } = layoutCity(sample());
    expect(roads.length).toBeGreaterThan(0);
    for (const r of roads) {
      expect(r.x1 === r.x2 || r.z1 === r.z2).toBe(true);
      // 路面（中心線往兩側各 ROAD/2）不含兩端路口，和每個街區都不重疊
      const ew = r.z1 === r.z2;
      const minX = ew ? r.x1 + ROAD / 2 : r.x1 - ROAD / 2;
      const maxX = ew ? r.x2 - ROAD / 2 : r.x2 + ROAD / 2;
      const minZ = ew ? r.z1 - ROAD / 2 : r.z1 + ROAD / 2;
      const maxZ = ew ? r.z2 + ROAD / 2 : r.z2 - ROAD / 2;
      for (const d of districts) {
        const overlap = minX < d.x + d.width && maxX > d.x && minZ < d.z + d.depth && maxZ > d.z;
        expect(overlap).toBe(false);
      }
      for (const [x, z] of [[r.x1, r.z1], [r.x2, r.z2]]) {
        expect(intersections.some((i) => i.x === x && i.z === z)).toBe(true);
      }
    }
  });

  it('外圍一圈路包住整座城市，四個角是轉角', () => {
    const { intersections, width, depth } = layoutCity(sample());
    const corners = intersections.filter((i) => i.arms === 2);
    expect(corners).toHaveLength(4);
    for (const c of corners) {
      expect(Math.abs(c.x)).toBe(width / 2 + ROAD / 2);
      expect(Math.abs(c.z)).toBe(depth / 2 + ROAD / 2);
    }
    expect(intersections.every((i) => i.arms >= 2 && i.arms <= 4)).toBe(true);
  });

  it('紅綠燈立在路邊，不會站在路中間；丁字和十字路口各兩座', () => {
    // 各種街區數與大小，會排出相鄰兩排錯開一個路寬的丁字路口（審查抓到燈桿站在隔壁路口的路中間）
    // 固定種子的亂數（LCG），每次跑都是同樣 300 座城市
    let seed = 42;
    const rand = (max: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % max;
    };
    for (let city = 0; city < 300; city++) {
      n = 0;
      const list: IssueSummary[] = [];
      const epics = 1 + rand(12);
      for (let e = 0; e < epics; e++) list.push(issue('epic', 'in_progress', null));
      for (let e = 0; e < epics; e++) {
        const count = rand(30);
        for (let k = 0; k < count; k++) list.push(issue('story', 'done', `IINI-${e + 1}`));
      }
      const { roads, intersections, signals } = layoutCity(list);
      for (const s of signals) {
        const inRoad = roads.some(
          (r) => s.x > Math.min(r.x1, r.x2) - ROAD / 2 && s.x < Math.max(r.x1, r.x2) + ROAD / 2 &&
            s.z > Math.min(r.z1, r.z2) - ROAD / 2 && s.z < Math.max(r.z1, r.z2) + ROAD / 2
        );
        expect(inRoad).toBe(false);
      }
      const busy = intersections.filter((i) => i.arms >= 3).length;
      expect(signals).toHaveLength(busy * 2);
      expect(signals.filter((s) => s.axis === 'ew')).toHaveLength(busy);
    }
  });

  it('市政廣場在市中心附近，不跟其他街區重疊', () => {
    n = 0;
    const list: IssueSummary[] = [];
    for (let e = 0; e < 30; e++) {
      const epic = issue('epic', 'idea', null);
      list.push(epic);
      for (let k = 0; k < (e * 7) % 11; k++) list.push(issue('story', 'todo', epic.key));
    }
    const { districts, width, depth } = layoutCity(list);
    const civic = districts.filter((d) => d.civic);
    expect(civic).toHaveLength(1);
    const c = civic[0]!;
    expect(Math.abs(c.x + c.width / 2)).toBeLessThan(width / 4);
    expect(Math.abs(c.z + c.depth / 2)).toBeLessThan(depth / 4);
    for (const d of districts) {
      if (d === c) continue;
      const apart = d.x >= c.x + c.width || d.x + d.width <= c.x || d.z >= c.z + c.depth || d.z + d.depth <= c.z;
      expect(apart).toBe(true);
    }
  });

  it('沒有資料就沒有路', () => {
    const empty = layoutCity([]);
    expect(empty.roads).toEqual([]);
    expect(empty.intersections).toEqual([]);
  });
});

describe('高樓從街區中間往外', () => {
  it('centerOut 先中心、再一圈一圈往外', () => {
    const c = centerOut(3, 3);
    expect(c[0]).toEqual([1, 1]);
    expect(c.slice(1, 5).sort()).toEqual([[0, 1], [1, 0], [1, 2], [2, 1]]);
    expect(c.slice(5).every(([x, z]) => x !== 1 && z !== 1)).toBe(true); // 四個角最後
  });
  it('樓層最多的在中間那格、空地在外圈', () => {
    const epic = issue('epic', 'todo', null);
    const list = Array.from({ length: 9 }, (_, i) => ({ ...issue('story', i === 0 ? 'todo' : 'done', epic.key), story_points: i + 1 }));
    const { districts, buildings } = layoutCity([epic, ...list]);
    const d = districts.find((x) => x.key === epic.key)!;
    const tallest = buildings.reduce((a, b) => (b.floors > a.floors ? b : a));
    expect(tallest.x).toBeCloseTo(d.x + d.width / 2);
    expect(tallest.z).toBeCloseTo(d.z + d.depth / 2);
    const lot = buildings.find((b) => b.floors === 0)!;
    expect(lot.x === tallest.x || lot.z === tallest.z).toBe(false); // To Do 空地被排到角落
  });
});

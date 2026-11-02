import { describe, expect, it } from 'vitest';

import type { IssueSummary, IssueStatus, IssueType } from '@/api/issues';
import { layoutCity, type CityLayout } from './layout';
import {
  applyResidents,
  createResidents,
  DOWN_SECONDS,
  FLEE_SECONDS,
  knockDown,
  nearestOnLoops,
  MAX_RESIDENTS,
  packResidents,
  RES_INSET,
  RESPAWN_SECONDS,
  residentCount,
  scare,
  stepResidents,
  type Residents
} from './residents';
import { blockers, walkBounds } from './walk';

let n = 0;
function issue(type: IssueType, status: IssueStatus, parent: string | null): IssueSummary {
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
    children_total: 0,
    children_done: 0,
    created_at: '2026-10-01T00:00:00Z',
    updated_at: '2026-10-01T00:00:00Z',
    deleted_at: null
  };
}

// 固定種子的亂數城市（同 traffic.test.ts）
function cities(count: number): CityLayout[] {
  let seed = 7;
  const rand = (max: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed % max;
  };
  const out: CityLayout[] = [];
  for (let c = 0; c < count; c++) {
    n = 0;
    const list: IssueSummary[] = [];
    const epics = 1 + rand(8);
    for (let e = 0; e < epics; e++) list.push(issue('epic', 'in_progress', null));
    for (let e = 0; e < epics; e++) {
      const k = rand(20);
      for (let i = 0; i < k; i++) list.push(issue('story', 'done', `IINI-${e + 1}`));
    }
    out.push(layoutCity(list));
  }
  return out;
}

// 在人行道那一圈上：在某個街區往內 RES_INSET 的矩形邊上
function onSidewalk(layout: CityLayout, p: { x: number; z: number }) {
  return layout.districts.some((d) => {
    const [x0, x1, z0, z1] = [d.x + RES_INSET, d.x + d.width - RES_INSET, d.z + RES_INSET, d.z + d.depth - RES_INSET];
    const inside = p.x >= x0 - 1e-6 && p.x <= x1 + 1e-6 && p.z >= z0 - 1e-6 && p.z <= z1 + 1e-6;
    const edge = Math.min(Math.abs(p.x - x0), Math.abs(p.x - x1), Math.abs(p.z - z0), Math.abs(p.z - z1)) < 1e-6;
    return inside && edge;
  });
}

const run = (r: Residents, layout: CityLayout, seconds: number, host = true) => {
  const boxes = blockers(layout);
  const bounds = walkBounds(layout);
  for (let t = 0; t < seconds; t += 0.1) stepResidents(r, 0.1, boxes, bounds, host);
};

describe('居民', () => {
  it('人數照建築數、有上下限', () => {
    for (const layout of cities(10)) {
      const r = createResidents(layout, 1);
      expect(r.list.length).toBe(residentCount(layout));
      expect(r.list.length).toBeGreaterThanOrEqual(8);
      expect(r.list.length).toBeLessThanOrEqual(MAX_RESIDENTS);
    }
  });

  it('平常一直走在人行道那一圈上、不進建築', () => {
    for (const layout of cities(10)) {
      const r = createResidents(layout, 3);
      const boxes = blockers(layout, 0);
      const bounds = walkBounds(layout);
      for (let t = 0; t < 60; t += 0.1) {
        stepResidents(r, 0.1, blockers(layout), bounds, true);
        for (const p of r.list) {
          expect(onSidewalk(layout, p)).toBe(true);
          expect(boxes.some((b) => p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ)).toBe(false);
        }
      }
    }
  });

  it('範圍內的事件讓居民往遠離的方向跑，範圍外的不理', () => {
    const layout = cities(3)[2]!;
    const r = createResidents(layout, 5);
    const near = r.list[0]!;
    const src = { x: near.x + 1, z: near.z };
    const far = r.list.filter((p) => Math.hypot(p.x - src.x, p.z - src.z) > 5);
    scare(r, [{ ...src, r: 5 }]);
    expect(near.state).toBe('flee');
    for (const p of far) expect(p.state).not.toBe('flee');
    const before = Math.hypot(near.x - src.x, near.z - src.z);
    run(r, layout, 2);
    expect(Math.hypot(near.x - src.x, near.z - src.z)).toBeGreaterThan(before + 1);
  });

  it('跑完會走回人行道繼續走', () => {
    const layout = cities(3)[2]!;
    const r = createResidents(layout, 5);
    const p = r.list[0]!;
    scare(r, [{ x: p.x + 0.5, z: p.z, r: 3 }]);
    run(r, layout, FLEE_SECONDS + 30);
    expect(p.state === 'walk' || p.state === 'idle').toBe(true);
    expect(onSidewalk(layout, p)).toBe(true);
  });

  it('打倒的居民倒地、時間到消失，主機補回一樣的人數', () => {
    const layout = cities(3)[1]!;
    const r = createResidents(layout, 9);
    const count = r.list.length;
    const id = r.list[0]!.id;
    const threat = knockDown(r, id);
    expect(threat).not.toBeNull();
    expect(knockDown(r, id)).toBeNull(); // 已經倒了
    run(r, layout, DOWN_SECONDS - 0.5);
    expect(r.list.find((p) => p.id === id)?.state).toBe('down');
    run(r, layout, 1);
    expect(r.list.some((p) => p.id === id)).toBe(false);
    run(r, layout, RESPAWN_SECONDS + 0.5);
    expect(r.list.length).toBe(count);
    expect(new Set(r.list.map((p) => p.id)).size).toBe(count);
  });

  it('不是主機時不移人、不補人', () => {
    const layout = cities(3)[1]!;
    const r = createResidents(layout, 9);
    const count = r.list.length;
    knockDown(r, r.list[0]!.id);
    run(r, layout, DOWN_SECONDS + RESPAWN_SECONDS + 1, false);
    expect(r.list.length).toBe(count);
  });

  it('打包拆開後一樣，編號接著最大的', () => {
    const layout = cities(3)[0]!;
    const a = createResidents(layout, 2);
    run(a, layout, 5);
    scare(a, [{ x: a.list[0]!.x, z: a.list[0]!.z, r: 3 }]);
    const b = createResidents(layout, 99);
    expect(applyResidents(b, JSON.parse(JSON.stringify(packResidents(a))))).toBe(true);
    expect(b.list.map((p) => [p.id, p.model, p.state])).toEqual(a.list.map((p) => [p.id, p.model, p.state]));
    b.list.forEach((p, i) => expect(Math.hypot(p.x - a.list[i]!.x, p.z - a.list[i]!.z)).toBeLessThan(0.01));
    expect(b.nextId).toBeGreaterThan(Math.max(...a.list.map((p) => p.id)));
  });

  it('壞資料整包不收', () => {
    const layout = cities(3)[0]!;
    const r = createResidents(layout, 2);
    const good = packResidents(r);
    const before = r.list;
    const bad: unknown[] = [
      null,
      'x',
      [[1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]], // 少一欄
      [[1, 99, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]], // 模型超出
      [[1, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0]], // 方向不對
      [[1, 0, 0, 0, 1, 0, 0, 0, 9, 0, 0, 0]], // 狀態超出
      [[1, 0, 0, NaN, 1, 0, 0, 0, 0, 0, 0, 0]],
      [good[0], good[0]], // 編號重複
      Array.from({ length: MAX_RESIDENTS * 2 + 1 }, (_, i) => [i, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0])
    ];
    for (const d of bad) expect(applyResidents(r, d)).toBe(false);
    expect(r.list).toBe(before);
  });

  it('主機的街區比自己多時，那個人改成走回人行道，不整包丟掉', () => {
    const layout = cities(3)[0]!;
    const r = createResidents(layout, 2);
    expect(applyResidents(r, [[7, 0, 999, 0, 1, 1, 1, 0, 0, 0, 0, 0]])).toBe(true);
    expect(r.list[0]).toMatchObject({ id: 7, loop: 0, state: 'back' });
  });

  it('走回人行道時被建築擋住會繞過去', () => {
    const layout = cities(3)[2]!;
    const r = createResidents(layout, 5);
    const d = layout.districts[0]!;
    const p = r.list[0]!;
    // 站在街區中間，最近的那一圈點跟人之間擋一道寬 2 的牆（直直走一定撞上）
    Object.assign(p, { x: d.x + d.width / 2, z: d.z + d.depth / 2, state: 'back' });
    const near = nearestOnLoops(r.loops, p);
    const [ux, uz] = [(near.x - p.x) / Math.hypot(near.x - p.x, near.z - p.z), (near.z - p.z) / Math.hypot(near.x - p.x, near.z - p.z)];
    const mid = { x: p.x + ux * 0.3, z: p.z + uz * 0.3 };
    const half = { x: Math.abs(uz) * 1 + Math.abs(ux) * 0.05, z: Math.abs(ux) * 1 + Math.abs(uz) * 0.05 };
    const wall = [{ minX: mid.x - half.x, maxX: mid.x + half.x, minZ: mid.z - half.z, maxZ: mid.z + half.z }];
    for (let t = 0; t < 60; t += 0.1) stepResidents(r, 0.1, wall, walkBounds(layout), true);
    expect(p.state === 'walk' || p.state === 'idle').toBe(true);
  });

  it('同種子結果一樣', () => {
    const layout = cities(2)[1]!;
    const a = createResidents(layout, 4);
    const b = createResidents(layout, 4);
    run(a, layout, 20);
    run(b, layout, 20);
    expect(packResidents(a)).toEqual(packResidents(b));
  });
});

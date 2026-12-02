import { describe, expect, it } from 'vitest';

import type { IssueSummary } from '@/api/issues';
import { cyberDecor, flyerFall, flyerPose, footprint, skyLanes, skylineTowers, SKY_MARGIN, SKYLINE_GAP } from './cyberpunk';
import { layoutCity } from './layout';
import { doorSide, setUrbanOnly } from './model';

// 賽博龐克城市只蓋大樓（主題 neon），照實際跑的選模型方式測；describe 收集時就算佈局，所以在最外層設（vitest 每個檔各自隔離）
setUrbanOnly(true);

let n = 0;
const issue = (type: IssueSummary['type'], status: IssueSummary['status'], parent: string | null, points: number | null = null): IssueSummary => ({
  key: `IINI-${++n}`, type, status, priority: 'medium', summary: `單 ${n}`, parent_key: parent, assignee_id: null, reporter_id: null, labels: [],
  due_date: null, sprint_id: null, story_points: points, children_total: 0, children_done: 0,
  created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null
});
function city() {
  n = 0;
  const list = [issue('epic', 'in_progress', null), issue('epic', 'in_progress', null)];
  for (let i = 0; i < 30; i++) list.push(issue('story', i % 4 ? 'done' : 'todo', `IINI-${1 + (i % 2)}`, 1 + ((i * 7) % 15)));
  return layoutCity(list);
}

describe('cyberDecor', () => {
  const layout = city();
  const decor = cyberDecor(layout);
  const built = layout.buildings.filter((b) => b.builtFloors > 0);

  it('同一座城算出來一樣（重建、別人的電腦都一樣）', () => {
    expect(cyberDecor(layout)).toEqual(decor);
  });

  it('東西都貼著自己那棟：離外牆不超過招牌伸出去的距離、不高過大樓頂', () => {
    const near = (x: number, z: number, y: number) =>
      built.some((b) => {
        const d = layout.districts.find((q) => q.key === b.districtKey)!;
        const f = footprint(b, doorSide(b, d))!;
        return Math.abs(x - b.x) <= f.hx + 0.3 && Math.abs(z - b.z) <= f.hz + 0.3 && y <= f.top + 0.01;
      });
    for (const p of [...decor.facades, ...decor.neons, ...decor.blades, ...decor.holos, ...decor.props]) expect(near(p.x, p.z, p.y)).toBe(true);
    // 空地（To Do）沒有
    expect(decor.props.length).toBeGreaterThan(built.length - 1);
    for (const b of layout.buildings.filter((q) => q.builtFloors === 0)) {
      expect(decor.props.some((p) => Math.hypot(p.x - b.x, p.z - b.z) < 0.5)).toBe(false);
    }
  });

  it('街邊店面、中型樓和高樓各有立體配件，保留街面通行空間', () => {
    expect(new Set(decor.facades.map((part) => part.color))).toEqual(new Set([0, 1, 2]));
    for (const part of decor.facades) {
      expect(part.y - part.h / 2).toBeGreaterThan(0.5);
      expect(Math.min(part.w, part.h, part.d)).toBeGreaterThan(0);
    }
  });

  it('高樓才有全息看板與直立招牌', () => {
    expect(decor.holos.length).toBeGreaterThan(0);
    expect(decor.blades.length).toBeGreaterThan(0);
  });
});

describe('skyLanes', () => {
  const layout = city();
  const lanes = skyLanes(layout.roads);

  it('沿街道正上方、兩端伸出城外、交叉的航道錯開高度', () => {
    expect(lanes.length).toBeGreaterThan(2);
    for (const l of lanes) {
      const h = l.z1 === l.z2;
      const on = layout.roads.some((r) => (h ? r.z1 === r.z2 && r.z1 === l.z1 : r.x1 === r.x2 && r.x1 === l.x1));
      expect(on).toBe(true);
      expect(Math.max(Math.abs(l.x1), Math.abs(l.x2), Math.abs(l.z1), Math.abs(l.z2))).toBeGreaterThan(Math.max(layout.width, layout.depth) / 2 + SKY_MARGIN - 1);
    }
    expect(new Set(lanes.map((l) => l.y)).size).toBeGreaterThan(1);
  });

  it('飛到盡頭從另一頭再進來、兩個方向各靠一邊', () => {
    const l = lanes[0]!;
    const len = Math.hypot(l.x2 - l.x1, l.z2 - l.z1);
    const a = flyerPose(l, 1, 0, 0);
    const b = flyerPose(l, 1, 0, len / 5); // 剛好一整圈
    expect(b.x).toBeCloseTo(a.x, 5);
    expect(b.z).toBeCloseTo(a.z, 5);
    const fwd = flyerPose(l, 1, 0.3, 0);
    const back = flyerPose(l, -1, 0.7, 0); // 同一點、反方向
    expect(Math.hypot(fwd.x - back.x, fwd.z - back.z)).toBeCloseTo(0.9, 5);
    expect(Math.abs(fwd.heading - back.heading)).toBeCloseTo(Math.PI, 5);
  });
});

describe('skylineTowers', () => {
  const box = { minX: -100, maxX: 100, minZ: -80, maxZ: 80 };

  it('都在郊區外框外面、同一個外框算出來一樣', () => {
    const t = skylineTowers(box, null);
    expect(t.length).toBeGreaterThan(20);
    expect(skylineTowers(box, null)).toEqual(t);
    for (const k of t) {
      const outside = k.x - k.w / 2 >= box.maxX + SKYLINE_GAP - 0.01 || k.x + k.w / 2 <= box.minX - SKYLINE_GAP + 0.01 || k.z - k.d / 2 >= box.maxZ + SKYLINE_GAP - 0.01 || k.z + k.d / 2 <= box.minZ - SKYLINE_GAP + 0.01;
      expect(outside).toBe(true);
    }
  });

  it('海那邊不放', () => {
    const t = skylineTowers(box, { out: { x: 1, z: 0 }, sand: 90 });
    expect(t.length).toBeGreaterThan(10);
    for (const k of t) expect(k.x).toBeLessThan(90);
  });
});

describe('flyerFall', () => {
  const from = { x: 0, y: 10, z: 0, heading: 0 };
  it('往前甩著往下掉，落地停住', () => {
    const a = flyerFall(from, 0.5, 0);
    expect(a.y).toBeLessThan(10);
    expect(a.z).toBeGreaterThan(0);
    expect(a.landed).toBe(false);
    const b = flyerFall(from, 5, 0);
    const c = flyerFall(from, 9, 0);
    expect(b.landed).toBe(true);
    expect(b.y).toBe(0);
    expect(c).toEqual(b);
  });
});

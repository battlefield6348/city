import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

import type { IssueSummary } from '@/api/issues';
import { cyberDecor, cyberWires, flyerFall, flyerPose, footprint, pickSwarm, swarmSlot, SWARM_MAX, SWARM_RADIUS, skyLanes, skylineTowers, SKY_MARGIN, SKYLINE_GAP, spanBoxes, spanHit, wallPipeBoxes } from './cyberpunk';
import { walkBounds } from './walk';
import { CELL, layoutCity, type CityLayout } from './layout';
import { doorSide, FLOOR_HEIGHT, setUrbanOnly } from './model';
import { CityScene } from './CityScene';
import { WorldGeometry } from './world/cityWorld';
import { setCityTheme } from './cityRuntime';
import { CITY_THEMES } from './cityThemes';
import type { CyberCity } from './cyberpunkModel';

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

describe('cyberWires 大樓之間的纜線管線', () => {
  const layout = city();
  const plate = 0.05;
  const w = cyberWires(layout, plate);
  const roofOf = (x: number, z: number) => {
    const b = layout.buildings.find((q) => Math.abs(q.x - x) < 1.5 && Math.abs(q.z - z) < 1.5)!;
    const d = layout.districts.find((q) => q.key === b.districtKey)!;
    return { b, f: footprint(b, doorSide(b, d))! };
  };

  it('外框覆寫（S227 系列大樓）：外牆直管高度照覆寫的屋頂（五成到滿）', () => {
    const o = cyberWires(layout, plate, (b) => ({ hx: b.size * 0.45, hz: b.size * 0.45, roof: 9 }));
    expect(o.spans.length).toBeGreaterThan(3);
    expect(o.pipes.every((p) => p.top >= plate + 4.5 && p.top <= plate + 9)).toBe(true);
  });

  it('AI 城重建街廓時，纜線兩端貼齊相鄰完工系列大樓的外框', () => {
    const scene = new THREE.Scene();
    const cityScene = Object.assign(Object.create(CityScene.prototype) as {
      buildCityBuildings(layout: CityLayout): void;
      cyber: CyberCity | null;
    }, {
      scene, worldGeometry: new WorldGeometry(layout), rebuildHide: new Set<string>(), rebuilds: new Map(), cyberKit: null, cyber: null as CyberCity | null,
      // 略過工單模型及選取上色，纜線與管線仍走實際的 Three.js 幾何生成。
      addBuildings: vi.fn(), paint: vi.fn()
    });
    const plot = () => {};
    vi.stubGlobal('document', {
      createElement: () => ({
        getContext: () => ({
          createRadialGradient: () => ({ addColorStop: plot }),
          save: plot, restore: plot, translate: plot, fillRect: plot, strokeRect: plot,
          beginPath: plot, ellipse: plot, stroke: plot, fillText: plot
        })
      })
    });
    try {
      setCityTheme(CITY_THEMES.cyberpunk);
      cityScene.buildCityBuildings(layout);
      const cyber = cityScene.cyber!;
      expect(scene.children).toContain(cyber.root);
      const cables = cyber.wires.spans.filter((span) => span.kind === 'cable');
      expect(cables.length).toBeGreaterThan(0);

      for (const cable of cables) {
        const start = cable.pts[0]!;
        const end = cable.pts[cable.pts.length - 1]!;
        const alongX = start.x !== end.x;
        const wallAt = (point: typeof start, sign: number) => layout.buildings.find((b) => {
          if (b.stage !== 'done' || b.builtFloors < 2) return false;
          const half = b.size * 0.45;
          const along = alongX ? point.x - b.x : point.z - b.z;
          const across = alongX ? point.z - b.z : point.x - b.x;
          return Math.abs(along - sign * half) < 1e-6 && Math.abs(across) <= half;
        });
        const from = wallAt(start, 1);
        const to = wallAt(end, -1);
        expect(from, '起點應貼在完工系列大樓的外牆').toBeDefined();
        expect(to, '終點應貼在完工系列大樓的外牆').toBeDefined();
        expect(from!.districtKey).toBe(to!.districtKey);
        expect(to!.x - from!.x).toBeCloseTo(alongX ? CELL : 0);
        expect(to!.z - from!.z).toBeCloseTo(alongX ? 0 : CELL);
        const roof = 0.05 + Math.min(from!.builtFloors, to!.builtFloors) * FLOOR_HEIGHT;
        expect(Math.max(start.y, end.y)).toBeLessThan(roof);
      }
    } finally {
      cityScene.cyber?.dispose();
      setCityTheme(CITY_THEMES.default);
      setUrbanOnly(true);
      vi.unstubAllGlobals();
    }
  });

  it('有拉線、同一座城算出來一樣', () => {
    expect(w.spans.length).toBeGreaterThan(3);
    expect(w.pipes.length).toBeGreaterThan(3);
    expect(cyberWires(layout, plate)).toEqual(w);
  });

  it('兩頭貼在同一街區兩棟的外牆上、低於兩棟屋頂，不跨馬路', () => {
    for (const s of w.spans) {
      const a = s.pts[0]!;
      const z = s.pts[s.pts.length - 1]!;
      const A = roofOf(a.x, a.z);
      const B = roofOf(z.x, z.z);
      expect(A.b).not.toBe(B.b);
      expect(A.b.districtKey).toBe(B.b.districtKey);
      for (const [p, o] of [[a, A], [z, B]] as const) {
        const onWall = Math.abs(Math.abs(p.x - o.b.x) - o.f.hx) < 1e-6 || Math.abs(Math.abs(p.z - o.b.z) - o.f.hz) < 1e-6;
        expect(onWall).toBe(true);
        expect(p.y).toBeLessThan(plate + o.f.roof);
      }
      for (const p of s.pts) expect(p.y).toBeGreaterThan(plate);
    }
  });

  it('碰撞：取樣點上碰得到，上下、旁邊離遠了碰不到', () => {
    const s = w.spans[0]!;
    const q = s.pts[Math.floor(s.pts.length / 2)]!;
    expect(spanHit(w.spans, q, q.y - 0.1, 0.3, 0.2)).toBe(true);
    expect(spanHit(w.spans, q, q.y + 0.5, 0.3, 0.2)).toBe(false);
    expect(spanHit(w.spans, q, q.y - 1, 0.3, 0.2)).toBe(false);
    expect(spanHit(w.spans, { x: q.x + 50, z: q.z }, q.y, 0.3, 0.2)).toBe(false);
    expect(spanBoxes(w.spans, q.y - 0.1, 0.3, 0.2).length).toBeGreaterThan(0);
    expect(spanBoxes(w.spans, -10, 0.3, 0.2)).toEqual([]);
  });

  it('外牆直管貼牆、在城市範圍裡，方框照粗細加 pad', () => {
    const bounds = walkBounds(layout);
    for (const p of w.pipes) {
      expect(p.x).toBeGreaterThan(bounds.minX);
      expect(p.x).toBeLessThan(bounds.maxX);
      expect(p.top).toBeGreaterThan(plate);
    }
    const [box] = wallPipeBoxes(w.pipes.slice(0, 1), 0.1);
    expect(box!.maxX - box!.minX).toBeCloseTo(2 * (w.pipes[0]!.r + 0.1));
  });
});

describe('通緝時圍過來的無人機', () => {
  const at = { x: 0, z: 0 };
  const cands = Array.from({ length: 12 }, (_, i) => ({ i, x: i * 10, z: 0 }));

  it('只挑附近最近的幾台', () => {
    const got = pickSwarm(cands, at, new Set());
    expect([...got].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4].slice(0, SWARM_MAX));
    expect(pickSwarm([{ i: 0, x: SWARM_RADIUS + 1, z: 0 }], at, new Set()).size).toBe(0);
  });

  it('已經在追的留著，不會被更近的換掉', () => {
    const keep = new Set([9, 10]);
    const got = pickSwarm(cands, at, keep);
    expect(got.has(9) && got.has(10)).toBe(true);
    expect(got.size).toBe(SWARM_MAX);
  });

  it('圍在玩家頭上一圈、機頭朝玩家', () => {
    const p = { x: 5, y: 1, z: -3 };
    for (let k = 0; k < 4; k++) {
      const s = swarmSlot(k, 4, 12.3, p);
      const r = Math.hypot(s.x - p.x, s.z - p.z);
      expect(r).toBeGreaterThan(3);
      expect(r).toBeLessThan(5);
      expect(s.y).toBeGreaterThan(p.y + 2.5);
      expect(Math.sin(s.heading) * (p.x - s.x) + Math.cos(s.heading) * (p.z - s.z)).toBeCloseTo(r);
    }
  });
});

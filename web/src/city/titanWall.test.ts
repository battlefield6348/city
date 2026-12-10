import { describe, expect, it } from 'vitest';

import { layoutCity } from './layout';
import { suburbsFor } from './suburbs';
import { walkBounds, type Box, type Point } from './walk';
import { COACH_R, ENCLOSE_PAD, FOREST_DEPTH, GATE_W, nearCoach, nearSchool, titanWallFor, WALL_GAP, wallBoxes, WALL_H } from './titanWall';
import type { IssueSummary } from '@/api/issues';

function issue(n: number): IssueSummary {
  return { key: `IINI-${n}`, type: 'story', status: 'done', priority: 'medium', summary: '', parent_key: `E-${n % 6}`, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null };
}

const inBox = (b: Box, p: Point) => p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ;

describe('巨人城的城牆（S231）', () => {
  for (const n of [12, 80, 200]) {
    const layout = layoutCity(Array.from({ length: n }, (_, i) => issue(i + 1)));
    const city = walkBounds(layout);
    const w = titanWallFor(city);
    const ground = wallBoxes(w, 0);

    it(`${n} 棟：牆包住所有工單地塊、牆比巨人矮一截`, () => {
      for (const b of layout.buildings) {
        expect(b.x - b.size / 2).toBeGreaterThan(w.line.minX + 1);
        expect(b.x + b.size / 2).toBeLessThan(w.line.maxX - 1);
        expect(b.z - b.size / 2).toBeGreaterThan(w.line.minZ + 1);
        expect(b.z + b.size / 2).toBeLessThan(w.line.maxZ - 1);
      }
      // 城市（含外圈道路）整個在牆裡、不被牆壓到
      for (const g of ground) expect(g.maxX <= city.minX || g.minX >= city.maxX || g.maxZ <= city.minZ || g.minZ >= city.maxZ).toBe(true);
      expect(WALL_H).toBeGreaterThan(8);
      expect(WALL_H).toBeLessThan(12);
    });

    it(`${n} 棟：四座城門落在出城道路上，從城門走得出去`, () => {
      expect(w.gates).toHaveLength(4);
      const s = suburbsFor(layout, null, true, WALL_GAP + FOREST_DEPTH);
      for (const g of w.gates) {
        // 出城道路（城市外緣直直往外接外環）經過城門中心
        const onRoad = s.roads.some((r) => {
          const [a, b] = [r.pts[0]!, r.pts[r.pts.length - 1]!];
          const seg = { minX: Math.min(a.x, b.x) - 0.01, maxX: Math.max(a.x, b.x) + 0.01, minZ: Math.min(a.z, b.z) - 0.01, maxZ: Math.max(a.z, b.z) + 0.01 };
          return r.pts.length === 2 && inBox(seg, g.at);
        });
        expect(onRoad).toBe(true);
        // 沿門往外一路沒有牆擋
        for (let k = -WALL_GAP; k <= WALL_GAP; k += 0.25) {
          const p = { x: g.at.x + g.out.x * k, z: g.at.z + g.out.z * k };
          expect(ground.some((b) => inBox(b, p))).toBe(false);
        }
      }
    });

    it(`${n} 棟：不經城門往外走都會被牆擋`, () => {
      const halfGate = GATE_W / 2 + 0.5;
      for (let a = 0; a < 360; a += 3) {
        const d = { x: Math.cos((a * Math.PI) / 180), z: Math.sin((a * Math.PI) / 180) };
        let blocked = false;
        let gate = false;
        for (let k = 0; k < 2000 && !blocked; k++) {
          const p = { x: d.x * k * 0.1, z: d.z * k * 0.1 };
          if (!inBox({ minX: w.line.minX - 2, maxX: w.line.maxX + 2, minZ: w.line.minZ - 2, maxZ: w.line.maxZ + 2 }, p)) break;
          if (w.gates.some((g) => Math.abs((p.x - g.at.x) * g.out.z - (p.z - g.at.z) * g.out.x) < halfGate && Math.abs((p.x - g.at.x) * g.out.x + (p.z - g.at.z) * g.out.z) < 2)) gate = true;
          if (ground.some((b) => inBox(b, p))) blocked = true;
        }
        expect(blocked || gate).toBe(true);
      }
    });

    it(`${n} 棟：驛馬車站在城門內側、不擋出城道路`, () => {
      const c = w.coach;
      expect(inBox(w.line, c.at)).toBe(true);
      expect(ground.some((b) => inBox(b, c.at))).toBe(false);
      expect(nearCoach(w, c.at)).toBe(true);
      expect(nearCoach(w, { x: c.at.x + COACH_R + 2, z: c.at.z })).toBe(false);
      const g = w.gates.find((q) => q.side === c.side)!;
      // 離出城道路中心線夠遠（路寬 2.2）
      expect(Math.abs((c.at.x - g.at.x) * g.out.z - (c.at.z - g.at.z) * g.out.x)).toBeGreaterThan(2.5);
    });

    it(`${n} 棟：新人村訓練所在北門內側、不壓城市、牆與出城道路（S247）`, () => {
      const { at, hall } = w.school;
      const overlap = (a: Box, b: Box) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
      expect(inBox(w.line, at)).toBe(true);
      expect(overlap(hall, city)).toBe(false);
      expect(ground.some((b) => overlap(b, hall) || inBox(b, at))).toBe(false);
      expect(nearSchool(w, at)).toBe(true);
      expect(nearSchool(w, { x: at.x + COACH_R + 2, z: at.z })).toBe(false);
      const g = w.gates.find((q) => q.side === 'n')!;
      expect(Math.abs(at.x - g.at.x)).toBeGreaterThan(2.5);
    });
  }

  it('城外緊貼的東西（住家）整個圈進牆裡、城門照樣在城市外緣正中間', () => {
    const city = { minX: -33, maxX: 33, minZ: -30, maxZ: 30 };
    const home = { minX: 18.5, maxX: 29.5, minZ: 31.5, maxZ: 36.4 };
    const w = titanWallFor(city, [home]);
    expect(w.line.maxZ).toBeGreaterThan(home.maxZ + ENCLOSE_PAD - 0.01);
    for (const b of wallBoxes(w, 0)) expect(b.maxX <= home.minX || b.minX >= home.maxX || b.maxZ <= home.minZ || b.minZ >= home.maxZ).toBe(true);
    expect(w.gates.find((g) => g.side === 's')!.at.x).toBe(0);
    expect(w.line.minZ).toBe(city.minZ - WALL_GAP); // 其他邊不受影響
  });

  it('外環推到森林外面', () => {
    const layout = layoutCity(Array.from({ length: 80 }, (_, i) => issue(i + 1)));
    const city = walkBounds(layout);
    const s = suburbsFor(layout, null, true, WALL_GAP + FOREST_DEPTH);
    expect(s.bounds.maxX).toBeGreaterThan(city.maxX + WALL_GAP + FOREST_DEPTH);
    // 預設沒給時照原本的距離
    const d = suburbsFor(layout, null, true);
    expect(d.bounds.maxX).toBeLessThan(s.bounds.maxX);
  });
});

import { describe, expect, it } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import { beachBoxes, beachY, sandOf } from './beach';
import { BENCH_REACH, bikewayOf, deckOn, nearBench, onBikeway, PATH_HALF, pathD } from './bikeway';
import { highwayFor } from './highway';
import { layoutCity } from './layout';
import { leisureFor } from './leisure';
import { portOf } from './port';
import { seaLayout } from './seaLayout';
import { addBeach, roadDist, siteBoxes, suburbsFor } from './suburbs';
import type { Box, Point } from './walk';

function issue(n: number): IssueSummary {
  return { key: `IINI-${n}`, type: 'story', status: 'todo', priority: 'medium', summary: '', parent_key: null, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null };
}
const inBox = (p: Point, b: Box, m = 0) => p.x > b.minX - m && p.x < b.maxX + m && p.z > b.minZ - m && p.z < b.maxZ + m;

describe('海邊自行車道（S158）', () => {
  for (const n of [20, 60, 129, 400, 840]) {
    it(`${n} 棟：車道沿沙灘內緣、不壓公路、園區、基地、軍港、碼頭；租車站與觀海平台位置合理`, () => {
      const city = layoutCity(Array.from({ length: n }, (_, i) => ({ ...issue(i + 1), parent_key: `E-${i % 12}` })));
      const hw = highwayFor(city);
      const s = suburbsFor(city, hw);
      const leisure = leisureFor(s.bounds, s.plazas.find((z) => z.kind === 'shrine'), hw?.airport?.side, s);
      addBeach(s, [leisure.mountain, ...leisure.sites.map((x) => x.box)]);
      const lay = seaLayout(s)!;
      const w = bikewayOf(lay)!;
      expect(w).not.toBeNull();
      const b = s.beach!;
      // 夠長（至少外環那段的一半）
      expect(w.u1 - w.u0).toBeGreaterThan((lay.ring[1] - lay.ring[0]) / 2);
      const blocks = [...siteBoxes(s, 0, 'drive'), ...(s.base ? [s.base.box] : []), ...(portOf(s) ? [portOf(s)!.box] : []), leisure.mountain, ...leisure.sites.map((x) => x.box)];
      // 中心線每點：在沙灘內緣陸地那側（草地上）、離所有公路、園區、基地、軍港夠遠
      for (const p of w.pts) {
        const d = p.x * b.out.x + p.z * b.out.z;
        expect(d + PATH_HALF).toBeLessThan(sandOf(b, p));
        expect(beachY(b, p)).toBeNull();
        for (const r of s.roads) expect(roadDist(r.pts, p)).toBeGreaterThan(r.w / 2 + PATH_HALF);
        for (const k of blocks) expect(inBox(p, k, PATH_HALF)).toBe(false);
        expect(onBikeway(w, b, p)).toBe(true);
      }
      // 車道兩旁不算
      const mid = w.pts[Math.floor(w.pts.length / 2)]!;
      expect(onBikeway(w, b, { x: mid.x + b.out.x * (PATH_HALF + 0.2), z: mid.z + b.out.z * (PATH_HALF + 0.2) })).toBe(false);
      // 租車站車位：在車道旁（不在車道上）、不壓東西、彼此不疊
      const slots = w.stations.flatMap((st) => st.slots);
      expect(slots.length).toBe(18); // 每站 4 台腳踏車＋2 台滑板車
      for (const p of slots) {
        expect(onBikeway(w, b, p)).toBe(false);
        for (const k of blocks) expect(inBox(p, k, 0.3)).toBe(false);
        for (const r of s.roads) expect(roadDist(r.pts, p)).toBeGreaterThan(r.w / 2 + 0.3);
      }
      for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) expect(Math.hypot(slots[i]!.x - slots[j]!.x, slots[i]!.z - slots[j]!.z)).toBeGreaterThan(0.4);
      // 觀海平台：三座，從車道邊伸到沙灘上，不壓碼頭、躺椅、救生員塔、軍港，彼此不疊
      expect(w.decks.length).toBe(3);
      const props = beachBoxes(b, 0, 'drive');
      for (const k of w.decks) {
        expect(k.d0).toBeCloseTo(pathD(b, k.u) + PATH_HALF);
        expect(Math.abs(k.u - lay.pier.u)).toBeGreaterThan(4);
        for (const q of props) expect(k.box.maxX < q.minX || k.box.minX > q.maxX || k.box.maxZ < q.minZ || k.box.minZ > q.maxZ).toBe(true);
        for (const q of blocks) expect(k.box.maxX < q.minX || k.box.minX > q.maxX || k.box.maxZ < q.minZ || k.box.minZ > q.maxZ).toBe(true);
        for (const st of w.stations) expect(Math.hypot(st.at.x - (k.box.minX + k.box.maxX) / 2, st.at.z - (k.box.minZ + k.box.maxZ) / 2)).toBeGreaterThan(3);
        const c = { x: (k.box.minX + k.box.maxX) / 2, z: (k.box.minZ + k.box.maxZ) / 2 };
        expect(deckOn(w, c)).toBe(k);
        // 長椅在平台上、面向海
        for (const bench of k.benches) {
          expect(deckOn(w, bench)).toBe(k);
          expect(Math.sin(bench.heading) * b.out.x + Math.cos(bench.heading) * b.out.z).toBeCloseTo(1);
        }
      }
      const [d0, d1, d2] = w.decks;
      expect(Math.abs(d0!.u - d1!.u)).toBeGreaterThan(5);
      expect(Math.abs(d1!.u - d2!.u)).toBeGreaterThan(5);
      // 長椅：靠近才坐得下，有人坐的不行
      const bench = w.decks[0]!.benches[0]!;
      expect(nearBench(w, bench)).toBe(bench);
      expect(nearBench(w, { x: bench.x + BENCH_REACH + 0.5, z: bench.z })).not.toBe(bench);
      expect(nearBench(w, bench, [bench])).not.toBe(bench);
    });
  }
  it('沒有海就沒有車道', () => {
    expect(bikewayOf(null)).toBeNull();
  });
});

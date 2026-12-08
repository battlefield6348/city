import { describe, expect, it } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import { layoutCity, type CityLayout } from './layout';
import { highwayFor, highwayHeight } from './highway';
import { mapRailRoute } from './mapRailRoute';
import { atRailExit, DWELL, nextRailStop, PLAT_IN, PLAT_OUT, PLATFORM_LEN, railArrival, railFor, railPose, RAIL_Y, suspendedBranch, TRAIN_LEN, trainOver, trainsAt, UNDER_Y } from './rail';

// 固定種子的亂數城市（同 highway.test）
function cities(count: number): CityLayout[] {
  let seed = 11;
  const rand = (max: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed % max;
  };
  return Array.from({ length: count }, () => {
    let n = 0;
    const issue = (type: IssueSummary['type'], parent: string | null): IssueSummary => {
      n++;
      return { key: `IINI-${n}`, type, status: 'done', priority: 'medium', summary: '', parent_key: parent, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: null, children_total: 0, children_done: 0, created_at: '', updated_at: '', deleted_at: null };
    };
    const list: IssueSummary[] = [];
    const epics = 3 + rand(10);
    for (let e = 0; e < epics; e++) list.push(issue('epic', null));
    for (let e = 0; e < epics; e++) for (let i = 0, k = 4 + rand(25); i < k; i++) list.push(issue('story', `IINI-${e + 1}`));
    return layoutCity(list);
  });
}

describe('railFor（環狀線）', () => {
  const rails = cities(10).flatMap((l) => {
    const hw = highwayFor(l);
    if (!hw) return [];
    const r = railFor(hw, (p) => highwayHeight(hw, p) === null);
    return r ? [{ hw, r }] : [];
  });

  it('有高架就有：四個站，機場站在地下、其他三站高架', () => {
    expect(rails.length).toBeGreaterThan(5);
    for (const { r } of rails) {
      expect(r.stations).toHaveLength(4);
      const under = r.stations.filter((s) => s.under);
      expect(under.map((s) => s.name)).toEqual(['機場站']);
      for (const st of r.stations) expect(railPose(r, st.s).y).toBeCloseTo(st.under ? UNDER_Y : RAIL_Y, 5);
    }
  });

  it('市區三站跨在外圍道路上、入口在城市邊外；跨過高架的地方比路面高 2 以上；坡度不超過 25%', () => {
    for (const { hw, r } of rails) {
      const c = hw.city;
      for (const st of r.stations.filter((x) => !x.under)) {
        const p = railPose(r, st.s);
        expect(p.x > c.minX && p.x < c.maxX && p.z > c.minZ && p.z < c.maxZ).toBe(true);
        expect(st.entry.x > c.minX && st.entry.x < c.maxX && st.entry.z > c.minZ && st.entry.z < c.maxZ).toBe(false);
        expect(Math.hypot(st.entry.x - p.x, st.entry.z - p.z)).toBeLessThan(10);
      }
      for (const p of r.pts) {
        const h = highwayHeight(hw, p);
        if (h !== null && !(p.x > c.minX && p.x < c.maxX && p.z > c.minZ && p.z < c.maxZ)) expect(p.y < -0.8 || p.y - h > 2).toBe(true);
      }
      for (let i = 0; i < r.pts.length; i++) {
        const a = r.pts[i]!;
        const b = r.pts[(i + 1) % r.pts.length]!;
        expect(Math.abs(b.y - a.y) / Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(0.25);
      }
    }
  });

  it('時刻表：位置連續、列車不會撞在一起、停站時整列停在月台', () => {
    for (const { r } of rails) {
      let prev = trainsAt(r, 0);
      for (let t = 0.1; t < r.period; t += 0.1) {
        const now = trainsAt(r, t);
        now.forEach((tr, k) => {
          const moved = (tr.s - prev[k]!.s + r.length) % r.length;
          expect(moved).toBeLessThan(1.5); // 最高速 8 × 0.1 秒
          if (tr.stop !== null) {
            const st = r.stations[tr.stop]!;
            expect((tr.s - st.s + r.length) % r.length).toBeCloseTo(TRAIN_LEN / 2, 5);
            expect(tr.left).toBeGreaterThan(0);
            expect(tr.left).toBeLessThanOrEqual(DWELL);
          }
          for (let j = 0; j < k; j++) {
            const gap = Math.abs(tr.s - now[j]!.s);
            expect(Math.min(gap, r.length - gap)).toBeGreaterThan(TRAIN_LEN);
          }
        });
        prev = now;
      }
    }
  });

  it('每一站都有列車停靠', () => {
    for (const { r } of rails) {
      const seen = new Set<number>();
      for (let t = 0; t < r.period; t += 1) for (const tr of trainsAt(r, t)) if (tr.stop !== null) seen.add(tr.stop);
      expect(seen.size).toBe(r.stations.length);
    }
  });

  it('trainOver：停站時列車蓋住月台中間、兩頭留空；開進站前軌道是空的、之後每一點都會被列車掃過', () => {
    for (const { r } of rails) {
      let t = 0;
      while (trainsAt(r, t)[0]!.stop !== 0) t += 0.5;
      const st = r.stations[0]!;
      expect(trainOver(r, st.s + 0, t, 0.12)).not.toBeNull();
      expect(trainOver(r, st.s + -TRAIN_LEN / 2 + 0.1, t, 0.12)).not.toBeNull();
      expect(trainOver(r, st.s + PLATFORM_LEN / 2 - 0.12, t, 0.12)).toBeNull(); // 車頭前面月台盡頭
      // 往回找到列車還沒進站、軌道空著的時刻，再往後一定有一刻被蓋住
      let s = t;
      while (trainOver(r, st.s + 0, s, 0.12)) s -= 0.5;
      let hit = false;
      for (let u = s; u <= t; u += 0.1) if (trainOver(r, st.s + 0, u, 0.12)) hit = true;
      expect(hit).toBe(true);
    }
  });
});

describe('AI 城懸吊線', () => {
  it('不同城市規模均可用既有環線轉乘，月台高度與車廂路徑相符', () => {
    for (const city of cities(8)) {
      const highway = highwayFor(city)!;
      const clear = (point: Parameters<typeof highwayHeight>[1]) => highwayHeight(highway, point) === null;
      const ring = railFor(highway, clear)!;
      const branch = suspendedBranch(ring, clear, () => true)!;
      expect(branch.guideway).toBe('suspended');
      expect(branch.stations.map((station) => station.name)).toContain('外環站');
      const transfer = branch.stations.find((station) => station.transfer === 'platform')!;
      expect(ring.stations.find((station) => station.name === transfer.name)?.transfer).toBe('stairs');
      expect(branch.pillars.length).toBeGreaterThan(0);
      for (const pillar of branch.pillars) {
        expect(Math.hypot(pillar.cx - pillar.x, pillar.cz - pillar.z)).toBeCloseTo(1.25);
      }
      for (const station of branch.stations) expect(railPose(branch, station.s).y).toBeCloseTo(RAIL_Y);
    }
  });

  it('沒有可用位置時不變更環線轉乘狀態', () => {
    const highway = highwayFor(cities(1)[0]!)!;
    const ring = railFor(highway, () => true)!;
    expect(suspendedBranch(ring, () => true, () => false)).toBeNull();
    expect(ring.stations.some((station) => station.transfer)).toBe(false);
  });
});

it('到站資訊循環，月台等待區不屬於出站口', () => {
  const highway = highwayFor(cities(1)[0]!)!;
  const route = railFor(highway, () => true)!;
  const station = route.stations[0]!;
  expect(atRailExit(station, 0, PLAT_IN)).toBe(false);
  expect(atRailExit(station, station.foot - 0.4, PLAT_OUT + 0.2)).toBe(true);
  expect(railArrival(route, 0, route.period - 4)).toBeCloseTo(4);
  expect(nextRailStop(route, trainsAt(route, 1)[0]!)?.name).toBe(route.stations[1]!.name);
  expect(nextRailStop(route, trainsAt(route, DWELL + 1)[0]!)?.name).toBe(route.stations[1]!.name);
});

it('maps forward travel over the loop seam and transfers onto the suspended line', () => {
  const highway = highwayFor(cities(1)[0]!)!;
  const clear = (point: Parameters<typeof highwayHeight>[1]) => highwayHeight(highway, point) === null;
  const ring = railFor(highway, clear)!;
  const branch = suspendedBranch(ring, clear, () => true)!;
  const from = ring.stations[ring.stations.length - 1]!;
  const to = ring.stations[0]!;
  const [wrapped] = mapRailRoute([ring], from.entry, to.entry);
  expect(wrapped?.points).toContainEqual(railPose(ring, 0));
  const branchEnd = branch.stations.find((station) => !station.transfer)!;
  const origin = ring.stations.find((station) => !station.transfer)!;
  const legs = mapRailRoute([ring, branch], origin.entry, branchEnd.entry);
  expect(legs.map((leg) => leg.line)).toEqual([0, 1]);
  expect(legs[0]?.to.transfer).toBe('stairs');
  expect(legs[1]?.from.transfer).toBe('platform');
});

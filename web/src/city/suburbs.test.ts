import { describe, expect, it } from 'vitest';

import { stepAir, type Air } from './airborne';
import { layoutCity } from './layout';
import { highwayFor } from './highway';
import { addBeach, hillY, groundUnder, inSea, inShallow, keepAshore, onSand, HILL, HILL_RUN, HILL_SKIRT, inCountry, inPolygon, PLAZA, suburbHeight, plantSpots, roadDist, SITE_GROUND, slopeY, suburbsFor, tooSteep } from './suburbs';
import { leisureFor } from './leisure';
import { shoreAt } from './beach';
import type { IssueSummary } from '@/api/issues';

function issue(n: number): IssueSummary {
  return { key: `IINI-${n}`, type: 'story', status: 'todo', priority: 'medium', summary: '', parent_key: null, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null };
}

describe('郊區腹地的植物', () => {
  const layout = layoutCity(Array.from({ length: 120 }, (_, i) => issue(i + 1)));
  const s = suburbsFor(layout, highwayFor(layout));

  it('五座各有自己的地面', () => {
    expect(new Set(s.plazas.map((z) => SITE_GROUND[z.kind])).size).toBe(5);
  });

  it('種在腹地裡、不壓平台與公路、彼此隔開，同種子同結果', () => {
    for (const z of s.plazas) {
      const spots = plantSpots(s, z, 40, 1.2, 7);
      expect(spots.length).toBeGreaterThan(0);
      for (const p of spots) {
        expect(inPolygon(z.area, p)).toBe(true);
        expect(p.x > z.box.minX - 1 && p.x < z.box.maxX + 1 && p.z > z.box.minZ - 1 && p.z < z.box.maxZ + 1).toBe(false);
        for (const r of s.roads) expect(roadDist(r.pts, p)).toBeGreaterThanOrEqual(r.w / 2 + 1);
      }
      spots.forEach((p, i) => spots.slice(i + 1).forEach((q) => expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(1.2)));
      expect(plantSpots(s, z, 40, 1.2, 7)).toEqual(spots);
    }
  });

  it('車輪底下的地面：腹地照聖地、平台與公路不算、其他草地是 field', () => {
    for (const z of s.plazas) {
      const p = plantSpots(s, z, 1, 1, 3)[0]!;
      expect(groundUnder(s, p)).toBe(SITE_GROUND[z.kind]);
      expect(groundUnder(s, z.center)).toBeNull();
    }
    const road = s.roads[0]!.pts[1]!;
    expect(groundUnder(s, road)).toBeNull();
    expect(groundUnder(s, { x: 0, z: 0 })).toBeNull();
  });

  it('郊區不跟機場（S40）重疊：公路繞開、機場不是草地、聖地不靠近（四種城市規模）', () => {
    for (const n of [60, 129, 400, 840]) {
      const city = layoutCity(Array.from({ length: n }, (_, i) => ({ ...issue(i + 1), parent_key: `E-${i % 12}` })));
      const sb = suburbsFor(city, highwayFor(city));
      const a = sb.airport;
      if (!a) continue;
      const inA = (p: { x: number; z: number }, m: number) => p.x > a.minX - m && p.x < a.maxX + m && p.z > a.minZ - m && p.z < a.maxZ + m;
      for (const r of sb.roads) for (const p of r.pts) expect(inA(p, -2), `${n} 棟：公路經過機場 ${p.x},${p.z}`).toBe(false);
      for (const z of sb.plazas) expect(inA(z.center, 12)).toBe(false);
      for (let x = a.minX; x < a.maxX; x += 3) for (let z = a.minZ; z < a.maxZ; z += 3) expect(inCountry(sb, { x, z })).toBe(false);
    }
  });

  it('外環＋園區：五座各一塊、互不重疊、都在外環外面、每座都有路從外環接進去（四種城市規模）', () => {
    const overlap = (a: { x: number; z: number }[], b: { x: number; z: number }[]) => {
      const box = (p: { x: number; z: number }[]) => ({ x0: Math.min(...p.map((q) => q.x)), x1: Math.max(...p.map((q) => q.x)), z0: Math.min(...p.map((q) => q.z)), z1: Math.max(...p.map((q) => q.z)) });
      const [p, q] = [box(a), box(b)];
      return p.x0 < q.x1 && q.x0 < p.x1 && p.z0 < q.z1 && q.z0 < p.z1;
    };
    for (const n of [20, 60, 129, 400, 840]) {
      const city = layoutCity(Array.from({ length: n }, (_, i) => ({ ...issue(i + 1), parent_key: `E-${i % 12}` })));
      const hw = highwayFor(city);
      const sb = suburbsFor(city, hw);
      expect(new Set(sb.plazas.map((z) => z.kind)).size, `${n} 棟`).toBe(5);
      const inner = hw ? hw.outer : sb.city;
      sb.plazas.forEach((z, i) => {
        sb.plazas.slice(i + 1).forEach((w) => expect(overlap(z.area, w.area), `${n} 棟：${z.kind} 跟 ${w.kind} 重疊`).toBe(false));
        expect(overlap(z.area, [{ x: inner.minX, z: inner.minZ }, { x: inner.maxX, z: inner.maxZ }]), `${n} 棟：${z.kind} 壓到高架或城市`).toBe(false);
        expect(sb.roads.some((r) => r.pts.some((p) => Math.hypot(p.x - z.center.x, p.z - z.center.z) < PLAZA)), `${n} 棟：${z.kind} 沒有路`).toBe(true);
      });
      // 賽道（S88）：媽祖廟兩旁汽車、機車各一條，不壓到園區、高架、城市、機場，在郊區範圍裡
      expect(sb.tracks.map((t) => t.kind), `${n} 棟`).toEqual(['car']); // S134 起只剩一條，汽車機車共用
      for (const t of sb.tracks) {
        sb.plazas.forEach((z) => expect(overlap(t.area, z.area), `${n} 棟：賽道壓到 ${z.kind}`).toBe(false));
        expect(overlap(t.area, [{ x: inner.minX, z: inner.minZ }, { x: inner.maxX, z: inner.maxZ }]), `${n} 棟：賽道壓到高架或城市`).toBe(false);
        if (sb.airport) expect(overlap(t.area, [{ x: sb.airport.minX, z: sb.airport.minZ }, { x: sb.airport.maxX, z: sb.airport.maxZ }]), `${n} 棟：賽道壓到機場`).toBe(false);
        for (const p of t.area) expect(p.x >= sb.bounds.minX && p.x <= sb.bounds.maxX && p.z >= sb.bounds.minZ && p.z <= sb.bounds.maxZ, `${n} 棟：賽道超出郊區`).toBe(true);
      }
      // 高級實驗室（S193）：有、不壓到別的東西、在郊區裡，接外環的路不穿過園區
      const lab = sb.lab!;
      expect(lab, `${n} 棟`).toBeTruthy();
      const boxPts = (b: { minX: number; maxX: number; minZ: number; maxZ: number }) => [{ x: b.minX, z: b.minZ }, { x: b.maxX, z: b.maxZ }];
      for (const [name, other] of [['高架或城市', boxPts(inner)], ...sb.plazas.map((z) => [z.kind, z.area] as const), ...sb.tracks.map((t) => ['賽道', t.area] as const), ['基地', sb.base?.area ?? []], ['好市多', sb.costco?.area ?? []], ['機場', sb.airport ? boxPts(sb.airport) : []]] as const) {
        if (other.length) expect(overlap(lab.area, [...other]), `${n} 棟：實驗室壓到${name}`).toBe(false);
      }
      for (const p of lab.area) expect(p.x >= sb.bounds.minX && p.x <= sb.bounds.maxX && p.z >= sb.bounds.minZ && p.z <= sb.bounds.maxZ, `${n} 棟：實驗室超出郊區`).toBe(true);
      const [r0, r1] = lab.road.pts;
      for (let k = 0; k <= 20; k++) {
        const q = { x: r0!.x + (r1!.x - r0!.x) * k / 20, z: r0!.z + (r1!.z - r0!.z) * k / 20 };
        sb.plazas.forEach((z) => expect(inPolygon(z.area, q), `${n} 棟：實驗室的路穿過 ${z.kind}`).toBe(false));
      }
    }
  });

  it('園區裡的進園道路有高度時，場景讀得到（金字塔沙丘、媽祖廟拱橋；S50 審查：原本園區裡一律回平台高度）', () => {
    const city = layoutCity(Array.from({ length: 129 }, (_, i) => ({ ...issue(i + 1), parent_key: `E-${i % 12}` })));
    const sb = suburbsFor(city, highwayFor(city));
    for (const kind of ['pyramid', 'mazu'] as const) {
      const z = sb.plazas.find((p) => p.kind === kind)!;
      const road = sb.roads.find((r) => r.pts.some((p) => p.y > 0.3 && inPolygon(z.area, p)))!;
      expect(road, kind).toBeDefined();
      const top = road.pts.reduce((a, b) => (b.y > a.y ? b : a));
      expect(suburbHeight(sb, top), kind).toBeCloseTo(top.y, 1);
    }
  });

  it('照場景的路面高度開過去：速度 6 在沙丘頂、拱橋會飛起來，速度 2 不會（S50）', () => {
    const city = layoutCity(Array.from({ length: 129 }, (_, i) => ({ ...issue(i + 1), parent_key: `E-${i % 12}` })));
    const sb = suburbsFor(city, highwayFor(city));
    // 沿著路每格前進 v / 60（照整條路的累積距離走，不是每段各自切格：每段切格時浮點誤差會讓格數進位、車速被減半）
    const drive = (pts: { x: number; z: number }[], v: number) => {
      let a: Air | null = null;
      let flew = false;
      let k = 0;
      let into = 0;
      for (;;) {
        into += v / 60;
        while (k + 1 < pts.length && into > Math.hypot(pts[k + 1]!.x - pts[k]!.x, pts[k + 1]!.z - pts[k]!.z)) {
          into -= Math.hypot(pts[k + 1]!.x - pts[k]!.x, pts[k + 1]!.z - pts[k]!.z);
          k++;
        }
        if (k + 1 >= pts.length) return flew;
        const p = pts[k]!, q = pts[k + 1]!;
        const t = into / (Math.hypot(q.x - p.x, q.z - p.z) || 1);
        a = stepAir(a, suburbHeight(sb, { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t }) ?? 0, 1 / 60).air;
        flew ||= a.air;
      }
    };
    for (const kind of ['pyramid', 'mazu'] as const) {
      const z = sb.plazas.find((p) => p.kind === kind)!;
      const road = sb.roads.find((r) => r.pts.some((p) => p.y > 0.3 && inPolygon(z.area, p)))!;
      expect(drive(road.pts, 6), `${kind} 速度 6`).toBe(true);
      expect(drive(road.pts, 2), `${kind} 速度 2`).toBe(false);
    }
  });
});

describe('山寺的路與山坡', () => {
  const layout = layoutCity(Array.from({ length: 120 }, (_, i) => issue(i + 1)));
  const s = suburbsFor(layout, highwayFor(layout));

  // 髮夾彎路面原本只照中心線高度、橫向是平的，路邊跟山坡差到 0.15，開出路邊被拋起來（使用者截圖）
  it('整面坡（含髮夾彎的路邊）高度連續，沒有落差', () => {
    const h = s.hill!;
    const u = { x: -h.up.z, z: h.up.x };
    const at = (a: number, b: number) => ({ x: h.origin.x + u.x * a + h.up.x * b, z: h.origin.z + u.z * a + h.up.z * b });
    let worst = 0;
    for (let a = -15.5; a <= 15.5; a += 0.5) // 外框（±16）外是山壁，本來就有落差
      for (let b = -4; b <= 32; b += 0.1) {
        const y = suburbHeight(s, at(a, b)) ?? 0;
        for (const q of [at(a + 0.1, b), at(a, b + 0.1)]) worst = Math.max(worst, Math.abs((suburbHeight(s, q) ?? 0) - y));
      }
    expect(worst).toBeLessThan(0.03);
  });
  // S125：四周的山壁改成 HILL_SKIRT 寬的緩坡（使用者回報垂直山壁像蛋糕）——從旁邊、後面都能一步步走上去
  it('整座山含四周緩坡高度連續，從側面走上去不會被當成牆', () => {
    const h = s.hill!;
    const u = { x: -h.up.z, z: h.up.x };
    const at = (a: number, b: number) => ({ x: h.origin.x + u.x * a + h.up.x * b, z: h.origin.z + u.z * a + h.up.z * b });
    const back = HILL_RUN + PLAZA + 8;
    let worst = 0;
    for (let a = -16 - HILL_SKIRT; a <= 16 + HILL_SKIRT; a += 0.5)
      for (let b = -4; b <= back + HILL_SKIRT; b += 0.5) {
        const y = suburbHeight(s, at(a, b)) ?? 0;
        for (const q of [at(a + 0.1, b), at(a, b + 0.1)]) worst = Math.max(worst, Math.abs((suburbHeight(s, q) ?? 0) - y));
      }
    expect(worst).toBeLessThan(0.05);
    let y = 0;
    for (let a = 16 + HILL_SKIRT + 1; a >= 0; a -= 0.1) {
      const p = at(a, HILL_RUN + 10);
      expect(tooSteep(s, p, y)).toBe(false);
      y = suburbHeight(s, p) ?? 0;
    }
    expect(y).toBeCloseTo(HILL, 5);
  });
});

describe('山寺的坡只在山上', () => {
  it('同一排的教堂進園道路是平的', () => {
    const layout = layoutCity(Array.from({ length: 120 }, (_, i) => issue(i + 1)));
    const s = suburbsFor(layout, highwayFor(layout));
    const church = s.plazas.find((z) => z.kind === 'church')!;
    const hill = s.hill!;
    expect(slopeY(hill, { x: church.center.x, z: church.center.z })).toBe(0);
    expect(slopeY(hill, { x: hill.origin.x + hill.up.x * hill.run * 2, z: hill.origin.z + hill.up.z * hill.run * 2 })).toBe(hill.y);
  });
});

describe('往上跨太高擋住（S88）', () => {
  it('從草地往賽道土堤側面一步是 true，沿著賽道走是 false', () => {
    const layout = layoutCity(Array.from({ length: 120 }, (_, i) => issue(i + 1)));
    const s = suburbsFor(layout, highwayFor(layout));
    const loop = s.tracks[0]!.loop;
    const k = loop.reduce((best, p, i) => (p.y > loop[best]!.y ? i : best), 0);
    const top = loop[k]!;
    expect(tooSteep(s, top, 0)).toBe(true);
    expect(tooSteep(s, loop[k + 1]!, top.y)).toBe(false);
    expect(tooSteep(s, { x: top.x + 30, z: top.z + 30 }, 0)).toBe(false);
  });
  it('沒有郊區地形的地方不擋：地下道坑道比地面低 0.9 也開得下去', () => {
    const layout = layoutCity(Array.from({ length: 120 }, (_, i) => issue(i + 1)));
    const s = suburbsFor(layout, highwayFor(layout));
    expect(tooSteep(s, { x: 0, z: 0 }, -0.9)).toBe(false);
  });
});

describe('沙灘與海（S132）', () => {
  const CW = { n: 'e', e: 's', s: 'w', w: 'n' } as const;
  const OUT = { n: { x: 0, z: -1 }, s: { x: 0, z: 1 }, e: { x: 1, z: 0 }, w: { x: -1, z: 0 } } as const;
  for (const n of [20, 60, 129, 400, 840]) {
    it(`${n} 棟：沙灘在機場順時針那一邊、所有東西都在沙灘內側；山寺、教堂在機場那一邊、互不重疊`, () => {
      const city = layoutCity(Array.from({ length: n }, (_, i) => ({ ...issue(i + 1), parent_key: `E-${i % 12}` })));
      const hw = highwayFor(city);
      const s = suburbsFor(city, hw);
      const air = hw?.airport?.side ?? 'e';
      const leisure = leisureFor(s.bounds, s.plazas.find((z) => z.kind === 'shrine'), hw?.airport?.side, s);
      const b = addBeach(s, [leisure.mountain, ...leisure.sites.map((x) => x.box)]);
      expect(b.side).toBe(CW[air]);
      const d = (p: { x: number; z: number }) => p.x * OUT[b.side].x + p.z * OUT[b.side].z;
      // 機場那一邊：山寺、教堂排在基地兩旁（往外看左右各一）
      const o = OUT[air];
      for (const k of ['sansa', 'church'] as const) {
        const z = s.plazas.find((q) => q.kind === k)!;
        expect(z.center.x * o.x + z.center.z * o.z, `${k} 不在機場那一邊`).toBeGreaterThan(0);
        expect(Math.abs(z.center.x * o.x + z.center.z * o.z)).toBeGreaterThan(Math.abs(z.center.x * o.z) + Math.abs(z.center.z * o.x) - 60);
      }
      // 山寺那座山的緩坡不蓋進軍事基地（審查抓到：原本只隔 6、緩坡伸 12，基地地面被抬高 1.5）
      if (s.base && s.hill) for (let x = s.base.box.minX; x <= s.base.box.maxX; x += 1) for (let z = s.base.box.minZ; z <= s.base.box.maxZ; z += 1) expect(hillY(s.hill, { x, z }), `${n} 棟：山坡伸進基地`).toBe(0);
      // 所有園區、賽道、基地、八卦山、外環都在沙灘內緣以內
      const pts = [...s.plazas.flatMap((z) => z.area), ...s.tracks.flatMap((t) => t.area), ...(s.base?.area ?? []), ...s.roads.flatMap((r) => r.pts)];
      for (const p of pts) expect(d(p), `${n} 棟：有東西伸進沙灘或海裡`).toBeLessThan(b.sand);
      for (const m of [leisure.mountain, ...leisure.sites.map((x) => x.box)]) for (const p of [{ x: m.minX, z: m.minZ }, { x: m.maxX, z: m.maxZ }]) expect(d(p)).toBeLessThan(b.sand);
      // 郊區範圍延伸到淺水區外緣
      const o2 = OUT[b.side];
      const sh = shoreAt(b, 0); // 沿岸 u = 0 那裡的海岸線（海岸線是彎的）
      const mid = { x: o2.x * (b.sand + sh) / 2, z: o2.z * (b.sand + sh) / 2 };
      expect(onSand(s, mid)).toBe(true);
      expect(groundUnder(s, mid)).toBe('sand');
      expect(inCountry(s, mid)).toBe(true);
      const wet = { x: o2.x * (sh + 2), z: o2.z * (sh + 2) };
      expect(inShallow(s, wet)).toBe(true);
      expect(inCountry(s, wet)).toBe(false); // 車開不進海
      const deep = { x: o2.x * (sh + 40), z: o2.z * (sh + 40) };
      expect(inSea(s, deep) && !inShallow(s, deep)).toBe(true);
      // 走路最多到淺水區外緣、開車到海岸線
      expect(d(keepAshore(s, deep, 0.2, true))).toBeCloseTo(sh + 5 - 0.2);
      expect(d(keepAshore(s, deep, 0.3, false))).toBeCloseTo(sh - 0.3);
      expect(keepAshore(s, mid, 0.3, false)).toEqual(mid);
    });
  }
});

import { describe, expect, it } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import { lampPosts, layoutCity, ROAD, type CityLayout } from './layout';
import { CORNER, DECK_WIDTH, HIGHWAY_HEIGHT as H, highwayFor, highwayHeight, keepOnRoad, MEDIAN, RAMP_WIDTH, ribbonHeights, ribbonNormal, ringOffset, TRUNK_HEIGHT, type Highway } from './highway';

// walkBounds 只看寬深（再加外圍道路）；沒有路，不蓋橫貫線
const city = (width: number, depth: number) => ({ width, depth, roads: [], districts: [], intersections: [] }) as unknown as CityLayout;

// 固定種子的亂數城市（同 traffic.test）
function cities(count: number): CityLayout[] {
  let seed = 7;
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
const ramps = (hw: Highway) => hw.ribbons.filter((r) => r.kind === 'ramp');
const crosses = (hw: Highway) => hw.ribbons.filter((r) => r.kind === 'cross');

describe('highwayFor（環城高架，S35）', () => {
  it('小城市不蓋；城市越大交流道越多（每邊至少一個；菱形：一條穿過高架下的道路、四條匝道）', () => {
    expect(highwayFor(city(10, 40))).toBeNull();
    const small = highwayFor(city(40, 40))!;
    const big = highwayFor(city(200, 120))!;
    expect(crosses(small)).toHaveLength(4);
    expect(ramps(small)).toHaveLength(16);
    expect(ramps(big).length).toBeGreaterThan(ramps(small).length);
  });

  it('高架是圓角：直線段中間在路面上，轉角的直角尖端不在', () => {
    const hw = highwayFor(city(40, 40))!;
    expect(highwayHeight(hw, { x: 0, z: -hw.hz + 1 })).toBe(H);
    expect(highwayHeight(hw, { x: hw.hx, z: -hw.hz })).toBeNull(); // 直角的尖端
    const c = Math.SQRT1_2 * CORNER;
    expect(highwayHeight(hw, { x: hw.hx - CORNER + c, z: -(hw.hz - CORNER + c) })).toBe(H); // 圓弧上
    expect(Math.abs(ringOffset(hw, { x: 0, z: -hw.hz }))).toBeLessThan(1e-9);
  });

  it('匝道：從交流道道路（地面）一路往上爬到橋面高度，最後一段貼著橋面、同高度', () => {
    const hw = highwayFor(city(40, 40))!;
    for (const r of ramps(hw)) {
      const hs = r.pts.slice(1, -1).map((p, k) => highwayHeight(hw, p, r.ys[k + 1]!));
      expect(hs.every((h) => h !== null)).toBe(true);
      expect(hs[0]!).toBeLessThan(0.1);
      for (let i = 1; i < hs.length; i++) expect(hs[i]!).toBeGreaterThanOrEqual(hs[i - 1]! - 1e-9);
      // 最後一段疊進橋面內緣或外緣（內側匝道接內側車道、外側接外側），沒有碰到分隔島
      const end = Math.abs(ringOffset(hw, r.pts[r.pts.length - 1]!));
      expect(end).toBeLessThan(DECK_WIDTH / 2 + RAMP_WIDTH / 2);
      expect(end - RAMP_WIDTH / 2).toBeGreaterThanOrEqual(MEDIAN / 2 - 1e-6);
    }
    expect(highwayHeight(hw, { x: hw.city.minX - 3, z: hw.city.minZ - 3 })).toBeNull();
  });

  it('沒有落差：匝道碰到橋面範圍的地方一定已經是橋面高度；從加減速車道橫移進橋面一路不被擋、高度不變', () => {
    const hw = highwayFor(city(40, 40))!;
    for (const r of ramps(hw)) {
      r.pts.forEach((p, k) => {
        const n = ribbonNormal(r.pts, k);
        for (const s of [-1, 1]) {
          const q = { x: p.x + n.x * s * RAMP_WIDTH * 0.5, z: p.z + n.z * s * RAMP_WIDTH * 0.5 };
          if (Math.abs(ringOffset(hw, q)) <= DECK_WIDTH / 2) expect(r.ys[k]).toBeCloseTo(H, 6);
        }
      });
      // 加減速車道一開始往橋面走過去，走到那個方向的車道中間
      const k = r.ys.findIndex((y) => y >= H - 1e-9) + 3; // 進加減速車道 1.5（剛貼上那一點後面還是彎出去的匝道邊）
      const p = r.pts[k]!;
      const n = ribbonNormal(r.pts, k);
      const s = Math.abs(ringOffset(hw, { x: p.x + n.x, z: p.z + n.z })) < Math.abs(ringOffset(hw, p)) ? 1 : -1;
      for (let d = 0; d <= RAMP_WIDTH; d += 0.05) {
        const q = { x: p.x + n.x * s * d, z: p.z + n.z * s * d };
        expect(keepOnRoad(hw, q, 0.3, H)).toEqual(q);
        expect(highwayHeight(hw, q, H)).toBeCloseTo(H, 6);
      }
    }
  });

  it('匝道斜斜併進橋面的地方沒有縫：匝道邊和橋面邊之間不會有掉到地面的點（使用者回報交流道上不去）', () => {
    let checked = 0;
    for (const lay of [city(40, 40), ...cities(2)]) {
      const hw = highwayFor(lay);
      if (!hw) continue;
      for (const r of ramps(hw)) {
        const near = (q: { x: number; z: number }) => {
          let best = { d: Infinity, y: 0 };
          for (let k = 0; k < r.pts.length - 1; k++) {
            const a = r.pts[k]!, b = r.pts[k + 1]!, dx = b.x - a.x, dz = b.z - a.z;
            const f = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
            const d = Math.hypot(q.x - a.x - dx * f, q.z - a.z - dz * f);
            if (d < best.d) best = { d, y: r.ys[k]! + (r.ys[k + 1]! - r.ys[k]!) * f };
          }
          return best;
        };
        for (let x = r.box.minX; x <= r.box.maxX; x += 0.02) {
          for (let z = r.box.minZ; z <= r.box.maxZ; z += 0.02) {
            const q = { x, z };
            const ring = Math.abs(ringOffset(hw, q));
            if (ring <= DECK_WIDTH / 2 || ring > DECK_WIDTH / 2 + 0.04) continue;
            const n = near(q);
            if (n.d <= r.width / 2 || n.d > r.width / 2 + 0.04 || n.y < 0.3) continue; // 夾在匝道邊和橋面邊中間、匝道已經架高
            checked++;
            expect(highwayHeight(hw, q, n.y)).not.toBeNull();
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('交流道道路從橋面下穿過：在地面照地面、在橋面照橋面，兩層互不相通', () => {
    const hw = highwayFor(city(40, 40))!;
    const c = crosses(hw).find((r) => r.pts[1]!.z < -hw.hz)!;
    const x = c.pts[0]!.x;
    const under = { x, z: -hw.hz - 0.8 }; // 外側車道正下方
    expect(highwayHeight(hw, under, 0)).toBe(0);
    expect(highwayHeight(hw, under, H)).toBe(H);
    expect(highwayHeight(hw, under)).toBe(H); // 從上面掉下來的東西落在橋面
    // 地面往旁邊走出交流道道路：橋面在頭上，推回道路
    const side = { x: x + RAMP_WIDTH / 2 + 0.2, z: under.z };
    const back = keepOnRoad(hw, side, 0.3, 0);
    expect(Math.abs(back.x - x)).toBeLessThanOrEqual(RAMP_WIDTH / 2 - 0.3 + 1e-6);
    // 橋面上走過交流道道路上方照走
    expect(keepOnRoad(hw, side, 0.3, H)).toEqual(side);
  });

  it('爬到一半的匝道不能橫著穿過擋牆跨上旁邊的橋面', () => {
    const hw = highwayFor(city(40, 40))!;
    for (const r of ramps(hw)) {
      const k = r.ys.findIndex((y) => y > 0.85);
      const p = r.pts[k]!;
      const n = ribbonNormal(r.pts, k);
      const s = Math.abs(ringOffset(hw, { x: p.x + n.x, z: p.z + n.z })) < Math.abs(ringOffset(hw, p)) ? 1 : -1;
      const q = { x: p.x + n.x * s * 1.5, z: p.z + n.z * s * 1.5 }; // 往橋面那邊 1.5
      expect(keepOnRoad(hw, q, 0.3, r.ys[k]!)).not.toEqual(q);
    }
  });

  it('推回剛才在的那塊路面：分隔島另一邊比較近也不會被推過去', () => {
    const hw = highwayFor(city(40, 40))!;
    // 內側車道緊貼分隔島的人往外衝出一大步，落在分隔島另一邊的外側車道上（ok），這個不擋；
    // 衝到半空中（分隔島正上方）時要推回原本的內側車道
    const prev = { x: 0, z: -hw.hz + MEDIAN / 2 + 0.31 };
    const p = keepOnRoad(hw, { x: 0, z: -hw.hz + 0.02 }, 0.3, H, prev);
    expect(ringOffset(hw, p)).toBeLessThan(0);
  });

  it('中央分隔島：從一邊的車道推不過去另一邊', () => {
    const hw = highwayFor(city(40, 40))!;
    const m = 0.3;
    const p = keepOnRoad(hw, { x: 0, z: -hw.hz + 0.05 }, m, H); // 內側車道往外撞進分隔島
    expect(ringOffset(hw, p)).toBeCloseTo(-(MEDIAN / 2 + m), 3);
    const q = keepOnRoad(hw, { x: 0, z: -hw.hz - 0.05 }, m, H);
    expect(ringOffset(hw, q)).toBeCloseTo(MEDIAN / 2 + m, 3);
  });

  it('keepOnRoad：路面上不動；空地推回最近的同一層路面', () => {
    const hw = highwayFor(city(40, 40))!;
    const m = 0.3;
    expect(keepOnRoad(hw, { x: 0, z: -hw.hz + 1 }, m, H)).toEqual({ x: 0, z: -hw.hz + 1 });
    expect(keepOnRoad(hw, { x: 0, z: 0 }, m, 0)).toEqual({ x: 0, z: 0 });
    // 高架外側一點點：推回外側車道內 m
    const p = keepOnRoad(hw, { x: 5, z: -hw.hz - DECK_WIDTH / 2 + 0.1 }, m, H);
    expect(Math.abs(ringOffset(hw, p))).toBeCloseTo(DECK_WIDTH / 2 - m, 3);
    // 城市外緣外面一點點的空地（不在交流道上）：推回城市
    const q = keepOnRoad(hw, { x: hw.city.maxX - 1, z: hw.city.maxZ + 0.2 }, m, 0);
    expect(q.z).toBeCloseTo(hw.city.maxZ - m, 5);
  });

  describe('橫貫線（S39）', () => {
    const built = cities(12)
      .map((l) => ({ l, hw: highwayFor(l) }))
      .filter((c) => c.hw?.trunk);

    it('夠大的城市會蓋，走在中間那條路正上方（整條路兩側沒有街區、不是外圍道路）', () => {
      expect(built.length).toBeGreaterThan(2);
      for (const { l, hw } of built) {
        const t = hw!.trunk!;
        expect(Math.abs(t.at)).toBeLessThan((t.axis === 'z' ? hw!.city.maxX : hw!.city.maxZ) - ROAD);
        for (const d of l.districts) {
          const [lo, hi] = t.axis === 'z' ? [d.x, d.x + d.width] : [d.z, d.z + d.depth];
          expect(hi <= t.at - ROAD / 2 || lo >= t.at + ROAD / 2).toBe(true);
        }
        // 城裡橫貫線正上方是橫貫線高度、底下是地面
        const p = t.axis === 'z' ? { x: t.at + 0.8, z: 0 } : { x: 0, z: t.at + 0.8 };
        expect(highwayHeight(hw!, p, TRUNK_HEIGHT)).toBe(TRUNK_HEIGHT);
        expect(highwayHeight(hw!, p, 0)).toBeNull();
      }
    });

    it('城裡的橋墩是門形：柱子立在兩側人行道、不在馬路上，避開路燈（S128 使用者：橋墩不該立在馬路中間）', () => {
      for (const { l, hw } of built) {
        const t = hw!.trunk!;
        expect(hw!.portals.length).toBeGreaterThan(0);
        const lamps = lampPosts(l);
        for (const p of hw!.pillars.filter((q) => q.city)) {
          expect(Math.abs((t.axis === 'z' ? p.x : p.z) - t.at)).toBeGreaterThanOrEqual(ROAD / 2);
          for (const lp of lamps) expect(Math.hypot(lp.x - p.x, lp.z - p.z)).toBeGreaterThan(0.5);
        }
      }
    });

    it('疊在一起的路面不是同一層（高度差很小、接起來的）就要差一整層，沒有半高不低的落差', () => {
      const probes = [-1, 0, 0.6, 1.2, 1.9, 2.6, 3.4, Infinity];
      for (const { hw } of built) {
        const o = hw!.outer;
        for (let x = o.minX; x <= o.maxX; x += 0.6)
          for (let z = o.minZ; z <= o.maxZ; z += 0.6) {
            const hs = [...new Set(probes.map((y) => highwayHeight(hw!, { x, z }, y) ?? 0))].sort((a, b) => a - b);
            for (let i = 1; i < hs.length; i++) {
              const d = hs[i]! - hs[i - 1]!;
              if (d > 0.06 && hs[i]! > 0.4) expect(d, `(${x.toFixed(1)}, ${z.toFixed(1)}) ${hs.join(',')}`).toBeGreaterThan(1);
            }
          }
      }
    }, 30000); // 整座城每 0.6 一點掃過去（比匝道寬 1.4 的一半小，掃得到每條），全部測試一起跑時會超過預設 5 秒

    it('每條路整個寬度上都是自己那個高度（環道尾巴從入口底下穿過時，入口旁邊不會被當成底下那層）', () => {
      for (const { hw } of built) {
        for (const r of hw!.ribbons) {
          r.pts.forEach((p, k) => {
            if (k === 0 || k === r.pts.length - 1) return;
            const n = ribbonNormal(r.pts, k);
            for (const s of [-1, 1]) {
              const q = { x: p.x + n.x * s * (r.width / 2 - 0.1), z: p.z + n.z * s * (r.width / 2 - 0.1) };
              const h = highwayHeight(hw!, q, r.ys[k]!) ?? 0;
              expect(Math.abs(h - r.ys[k]!), `${r.kind} ${k} (${q.x.toFixed(1)}, ${q.z.toFixed(1)})`).toBeLessThan(0.1);
            }
          });
        }
      }
    });

    it('每條匝道、系統交流道的頭尾都接在同高度的路面上（環線、橫貫線、交流道道路或城市）', () => {
      for (const { hw } of built) {
        for (const r of hw!.ribbons.filter((q) => q.kind !== 'cross')) {
          for (const [k, dir] of [[0, -1], [r.pts.length - 1, 1]] as const) {
            const p = r.pts[k]!;
            const o = r.pts[k - dir]!;
            const l = Math.hypot(p.x - o.x, p.z - o.z);
            const q = { x: p.x + ((p.x - o.x) / l) * 0.3, z: p.z + ((p.z - o.z) / l) * 0.3 };
            const y = r.ys[k]!;
            const h = highwayHeight(hw!, q, y) ?? 0;
            expect(Math.abs(h - y), `${r.kind} ${k} (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) ${y} → ${h}`).toBeLessThan(0.06);
          }
        }
      }
    });
  });

  describe('機場（S40）', () => {
    it('放在城市較長那邊、整座在高架與匝道外面（上面沒有別的路面）', () => {
      const hw = highwayFor(city(40, 60))!; // 南北較長 → 東邊
      const ap = hw.airport!;
      expect(ap.side).toBe('e');
      expect(highwayFor(city(60, 40))!.airport!.side).toBe('s');
      for (const b of ap.pads)
        for (let x = b.minX; x <= b.maxX; x += 1)
          for (let z = b.minZ; z <= b.maxZ; z += 1) {
            expect(highwayHeight(hw, { x, z }, 0)).toBe(0);
            expect(highwayHeight(hw, { x, z })).toBe(0); // 從上面看也是地面：沒有高架、匝道蓋在機場上
          }
      // 可以開的那台停在停機坪上
      expect(ap.pads.some((b) => ap.stand.x > b.minX && ap.stand.x < b.maxX && ap.stand.z > b.minZ && ap.stand.z < b.maxZ)).toBe(true);
    });

    it('城市越大機場越往外', () => {
      expect(highwayFor(city(60, 90))!.airport!.runway.a.x).toBeGreaterThan(highwayFor(city(40, 60))!.airport!.runway.a.x);
    });

    it('從城市外緣沿聯絡道一路開到機場，不會被推出去', () => {
      const hw = highwayFor(city(40, 60))!;
      const ap = hw.airport!;
      const road = hw.ribbons.find((r) => r.kind === 'cross' && r.pts[1]!.x === ap.entry.x && r.pts[1]!.z === ap.entry.z)!;
      const [a, b] = road.pts as [{ x: number; z: number }, { x: number; z: number }];
      for (let t = 0; t <= 1; t += 0.01) {
        const p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
        expect(keepOnRoad(hw, p, 0.3, 0)).toEqual(p);
      }
      // 再往前走進停機坪
      const apron = { x: ap.stand.x - 3, z: ap.stand.z };
      expect(keepOnRoad(hw, apron, 0.3, 0)).toEqual(apron);
    });
  });
});

// ribbonHeights 用格子索引只看附近路段（2026-11-24 效能）：結果要跟原本逐段掃兩遍一模一樣
describe('ribbonHeights 格子索引', () => {
  type R = Highway['ribbons'][number];
  const brute = (r: R, p: { x: number; z: number }, m: number) => {
    const hs: number[] = [];
    const last = r.pts.length - 2;
    const half = r.width / 2 - m;
    let n = { i: 0, f: 0, d: Infinity };
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const a = r.pts[i]!, b = r.pts[i + 1]!, dx = b.x - a.x, dz = b.z - a.z;
      const f = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      const d = Math.hypot(p.x - (a.x + dx * f), p.z - (a.z + dz * f));
      if (d < n.d) n = { i, f, d };
    }
    if (n.d <= half && !(n.i === 0 && n.f === 0) && !(n.i === last && n.f === 1)) hs.push(r.ys[n.i]! + (r.ys[n.i + 1]! - r.ys[n.i]!) * n.f);
    for (let i = 0; i <= last; i++) {
      if (Math.abs(i - n.i) <= 4) continue;
      const a = r.pts[i]!, b = r.pts[i + 1]!, dx = b.x - a.x, dz = b.z - a.z;
      const f = ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1);
      if (f < 0 || f > 1 || (i === 0 && f === 0) || (i === last && f === 1) || Math.hypot(p.x - a.x - dx * f, p.z - a.z - dz * f) > half) continue;
      const h = r.ys[i]! + (r.ys[i + 1]! - r.ys[i]!) * f;
      if (!hs.some((q) => Math.abs(q - h) < 0.3)) hs.push(h);
    }
    return hs;
  };
  it('3 座亂數城市、每條帶狀路面外框裡每 0.53 一點、四種 m：跟逐段掃一樣', () => {
    let hits = 0;
    for (const lay of cities(3)) {
      const hw = highwayFor(lay);
      if (!hw) continue;
      for (const r of hw.ribbons)
        for (let x = r.box.minX; x <= r.box.maxX; x += 0.53)
          for (let z = r.box.minZ; z <= r.box.maxZ; z += 0.53)
            for (const m of [-0.05, 0, 0.12, 0.3]) {
              const want = brute(r, { x, z }, m);
              expect(ribbonHeights(r, { x, z }, m)).toEqual(want);
              hits += want.length;
            }
    }
    expect(hits).toBeGreaterThan(1000);
  });
});

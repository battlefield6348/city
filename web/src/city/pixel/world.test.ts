import { describe, expect, it } from 'vitest';
import { layoutCity } from '../layout';
import { highwayFor } from '../highway';
import { addBeach, suburbsFor, SITE_GROUND } from '../suburbs';
import type { IssueSummary } from '@/api/issues';
import { CHUNK, GROUND_TILE, PLATFORM_TILE, chunkHasContent, chunkRect, chunksIn, coastOf, pondPolys, worldGround } from './world';
import type { MazuRoadDecor } from '../roadMazu';
import { TILE } from './grid';

function issue(n: number): IssueSummary {
  return { key: `IINI-${n}`, type: 'story', status: 'todo', priority: 'medium', summary: '', parent_key: `E-${n % 12}`, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null } as unknown as IssueSummary;
}

describe('2D 城外地面（郊區第 1 段）', () => {
  const layout = layoutCity(Array.from({ length: 300 }, (_, i) => issue(i + 1)));
  const hw = highwayFor(layout);
  const s = suburbsFor(layout, hw);
  const w = worldGround(s, hw);
  it('測試用的城市夠大，有高架與機場', () => {
    expect(hw?.airport).toBeTruthy();
  });

  it('區塊跟世界格線對齊：左上角是 CHUNK 的整數倍、相鄰兩塊剛好接上', () => {
    const a = chunkRect(-3, 2);
    expect(a.minX).toBe(-3 * CHUNK);
    expect(a.minZ).toBe(2 * CHUNK);
    expect(chunkRect(-2, 2).minX).toBe(a.maxX);
    expect(chunkRect(-3, 3).minZ).toBe(a.maxZ);
  });

  it('範圍蓋到的塊全部列出、沒有重複，畫面中間那塊排第一', () => {
    const view = { minX: -50, maxX: 70, minZ: -10, maxZ: 40 };
    const list = chunksIn(view, { x: 10, z: 15 });
    const keys = new Set(list.map((c) => `${c.cx},${c.cz}`));
    expect(keys.size).toBe(list.length);
    for (let x = view.minX; x < view.maxX; x += 5) for (let z = view.minZ; z < view.maxZ; z += 5) expect(keys.has(`${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`)).toBe(true);
    expect(list[0]).toEqual({ cx: 0, cz: 0 });
  });

  it('每座聖地的腹地照它的地面種類、平地的平台鋪石板（山寺在山頂，畫在山的像素地形上）；停車場、機場、賽道都有', () => {
    for (const z of s.plazas) {
      expect(w.fills.some((f) => f.poly === z.area && f.tile === GROUND_TILE[SITE_GROUND[z.kind]])).toBe(true);
      const platform = w.fills.find((f) => f.tile === PLATFORM_TILE && f.poly[0]!.x === z.box.minX && f.poly[0]!.z === z.box.minZ);
      if (z.y) expect(platform).toBeUndefined();
      else expect(platform).toBeTruthy();
    }
    const flat = s.plazas.filter((z) => !z.y).length;
    expect(flat).toBe(s.plazas.length - 1);
    expect(w.fills.filter((f) => f.tile === TILE.asphalt).length).toBe(flat + s.tracks.length);
    expect(w.strips.filter((r) => r.kind === 'race').length).toBeGreaterThan(0);
    expect(w.strips.filter((r) => r.kind === 'runway')).toHaveLength(hw?.airport ? 1 : 0);
  });

  it('高架只取貼地的道路，爬升的匝道、橋面不畫進地面', () => {
    const ground = hw!.ribbons.filter((r) => (r.kind === 'cross' || r.kind === 'link') && r.ys.every((y) => Math.abs(y) < 0.02));
    const fromHw = w.strips.filter((r) => hw!.ribbons.some((h) => h.pts === r.pts));
    expect(fromHw).toHaveLength(ground.length);
    expect(fromHw.length).toBeGreaterThan(0);
  });

  it('只有草地的塊判斷得出來（可以共用同一張）；有路經過的塊有內容', () => {
    const road = s.roads[0]!.pts[0]!;
    expect(chunkHasContent(w, Math.floor(road.x / CHUNK), Math.floor(road.z / CHUNK))).toBe(true);
    expect(chunkHasContent(w, 1000, 1000)).toBe(false);
  });

  it('郊外地面第 2 輪：平地平台照聖地換地磚（神社沿用石板）、金字塔腹地是沙地、媽祖廟拱橋兩側有水池', () => {
    for (const z of s.plazas.filter((p) => !p.y)) {
      const platform = w.fills.find((f) => f.tile === PLATFORM_TILE && f.poly[0]!.x === z.box.minX && f.poly[0]!.z === z.box.minZ)!;
      if (z.kind === 'shrine') expect(platform.surface).toBe('stone');
      else expect(platform.art).toBe(`pave-${z.kind}`);
    }
    const pyramid = s.plazas.find((p) => p.kind === 'pyramid')!;
    expect(w.fills.find((f) => f.poly === pyramid.area)!.art).toBe('sand');
    const mazu = s.plazas.find((p) => p.kind === 'mazu')!;
    const d = mazu.decor.mazu as MazuRoadDecor;
    const ponds = pondPolys(d);
    expect(ponds).toHaveLength(2);
    expect(w.fills.filter((f) => f.art === 'water')).toHaveLength(2);
    // 兩個水池在進香大道兩側（拱橋中心沿路兩邊各一個），不壓到路面
    const bridge = { x: d.origin.x + d.out.x * d.bridgeS, z: d.origin.z + d.out.z * d.bridgeS };
    const side = (p: { x: number; z: number }) => (p.x - bridge.x) * d.side.x + (p.z - bridge.z) * d.side.z;
    const [a, b] = ponds.map((poly) => poly.map(side));
    expect(Math.max(...a!)).toBeLessThan(-d.width / 2);
    expect(Math.min(...b!)).toBeGreaterThan(d.width / 2);
  });
});

describe('路寬收窄（山寺髮夾彎接直路）', () => {
  it('寬的路接到窄的路那頭收到窄路的寬度、中間維持原寬', async () => {
    const { taperStrips, stripWidthAt, TAPER } = await import('./world');
    const straight = { pts: [{ x: 0, z: 0 }, { x: 10, z: 0 }], w: 2.2, kind: 'road' as const };
    const hairpin = { pts: [{ x: 10, z: 0 }, { x: 13, z: 3 }, { x: 10, z: 6 }], w: 2.8, kind: 'road' as const };
    const [s, h] = taperStrips([straight, hairpin]);
    expect(s!.ends).toBeUndefined();
    expect(h!.ends).toEqual([2.2, 2.8]);
    const len = 2 * Math.hypot(3, 3);
    expect(stripWidthAt(h!, 0, len)).toBeCloseTo(2.2);
    expect(stripWidthAt(h!, TAPER, len)).toBeCloseTo(2.8);
    expect(stripWidthAt(h!, len, len)).toBeCloseTo(2.8);
  });
});


it('像素海面包住船能開到的外海，留有鏡頭餘量', () => {
  const layout = layoutCity(Array.from({ length: 300 }, (_, i) => issue(i + 1)));
  const s = suburbsFor(layout, highwayFor(layout));
  addBeach(s);
  const b = s.beach!;
  const coast = coastOf(s)!;
  const far = Math.max(...coast.sea.map(p => p.x * b.out.x + p.z * b.out.z));
  expect(far).toBeGreaterThan(b.shore + 150 + 100);
});

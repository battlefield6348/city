import { describe, expect, it } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import { layoutCity, lampPosts } from './layout';
import { CANDLE_BOB, CANDLE_MAX, FLAG_FLOORS, LANTERN_BOB, OWL_COUNT, TURRET_FLOORS, candleBob, candlesAt, lanternBob, lanternsAt, magicDecor, owlAt } from './magic';
import { CITY_THEMES } from './cityThemes';

const issue = (n: number, points: number, extra: Partial<IssueSummary> = {}): IssueSummary => ({
  key: `IINI-${n}`, type: 'story', status: 'done', priority: 'medium', summary: `單 ${n}`, parent_key: null, assignee_id: null, reporter_id: null,
  labels: [], due_date: null, sprint_id: null, story_points: points, created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-08T00:00:00Z', deleted_at: null, ...extra
});

describe('魔法學院城外觀（S229）', () => {
  const layout = layoutCity([issue(1, 1), issue(2, 6), issue(3, 12), issue(4, 3, { status: 'todo' })]);

  it('蓋好的大樓頂上有尖塔，五層以上加四座角樓、九層以上插旗', () => {
    const d = magicDecor(layout);
    const built = layout.buildings.filter((b) => b.builtFloors > 0);
    expect(d.spire.length + d.flag.length).toBeGreaterThanOrEqual(built.length);
    const tall = built.filter((b) => b.builtFloors >= TURRET_FLOORS).length;
    expect(d.turretRoof.length).toBe(tall * 4);
    for (const s of d.spire) expect(s.y).toBeGreaterThan(0);
    expect(built.some((b) => b.builtFloors >= FLAG_FLOORS)).toBe(true);
  });

  it('空地（To Do）不加任何零件', () => {
    const lot = layout.buildings.find((b) => b.builtFloors === 0)!;
    const d = magicDecor(layout);
    const near = (it: { x: number; z: number }) => Math.hypot(it.x - lot.x, it.z - lot.z) < 0.5;
    expect([...d.spire, ...d.turret, ...d.flag].some(near)).toBe(false);
  });

  it('浮空燈籠照路燈位置、上下飄不超過幅度', () => {
    const lamps = lampPosts(layout);
    const ls = lanternsAt(lamps);
    expect(ls).toHaveLength(lamps.length);
    for (const l of ls) for (const t of [0, 1.3, 7.7]) expect(Math.abs(lanternBob(l, t) - l.y)).toBeLessThanOrEqual(LANTERN_BOB + 1e-9);
  });

  it('主題：只留市區與機場、沒車流、固定 20:00、不下雨雪、用魔法外觀不用霓虹', () => {
    const m = CITY_THEMES.magic;
    expect(m).toMatchObject({ attractions: false, base: false, home: false, club: false, traffic: false, clock: 1200, rain: 0, noWeather: true, night: true, castle: true, neon: false });
    for (const t of [CITY_THEMES.default, CITY_THEMES.cyberpunk]) expect(t).toMatchObject({ base: true, home: true, club: true, traffic: true, castle: false, noWeather: false, wallTint: null, paving: null, decor: null });
    expect(m.paving).not.toBeNull();
    expect(m.decor).not.toBeNull();
  });

  it('浮空蠟燭（外觀第二輪）：城堡四周與街道上空、都在燈籠之上、上下浮不超過幅度、有上限', () => {
    const cs = candlesAt(layout);
    expect(cs.length).toBeGreaterThan(0);
    expect(cs.length).toBeLessThanOrEqual(CANDLE_MAX);
    for (const c of cs) {
      expect(c.y).toBeGreaterThan(2);
      for (const t of [0, 2.2, 9.9]) expect(Math.abs(candleBob(c, t) - c.y)).toBeLessThanOrEqual(CANDLE_BOB + 1e-9);
    }
    expect(candlesAt(layout)).toEqual(cs); // 每台電腦算出來一樣
  });

  it('貓頭鷹（外觀第二輪）：照時間連續飛、在天上、朝向順著飛的方向', () => {
    for (let i = 0; i < OWL_COUNT; i++) {
      const a = owlAt(i, 1000, layout);
      const b = owlAt(i, 1000.05, layout);
      expect(a.y).toBeGreaterThan(4); // 城堡那兩隻最低約 4.1（4.6 − 0.5），在最高的屋頂旗子以上;
      const step = Math.hypot(b.x - a.x, b.z - a.z);
      expect(step).toBeGreaterThan(0);
      expect(step).toBeLessThan(0.5);
      // yaw 0 朝 +z：(sin yaw, cos yaw) 跟實際移動方向同向
      expect(Math.sin(a.yaw) * (b.x - a.x) + Math.cos(a.yaw) * (b.z - a.z)).toBeGreaterThan(0);
    }
  });
});

it('掃帚保留騎乘定位，每把只畫木柄、枝條和金環三件', async () => {
  const { makeFlyingBroom } = await import('./magicModel');
  const { obj } = makeFlyingBroom();
  expect(obj.getObjectByName('broom-seat')?.position.toArray()).toEqual([0, 0.32, -0.15]);
  let meshes = 0;
  obj.traverse(part => { if (part.type === 'Mesh') meshes++; });
  expect(meshes).toBe(3);
});

it('路口浮空書合用一批且最多 24 本，黑洞收走後能復原並釋放', async () => {
  const THREE = await import('three');
  const { makeMagicCity } = await import('./magicModel');
  const layout = layoutCity([]);
  layout.intersections = Array.from({ length: 40 }, (_, i) => ({ x: i * 5, z: 0, arms: 4 }));
  const city = makeMagicCity(layout, { parts: new Map(), owl: null }, 0);
  const books = city.root.children.filter(o => o instanceof THREE.InstancedMesh);
  expect(books).toHaveLength(1);
  const batch = books[0]!;
  expect(batch.count).toBe(24);
  const m = new THREE.Matrix4();
  batch.getMatrixAt(0, m);
  const original = m.clone();
  city.applyMarks([{ kind: 'blackHole', x: 0, y: 0, z: 0, r: 2, at: 1, dir: 0 }]);
  city.update(1);
  batch.getMatrixAt(0, m);
  expect(m.determinant()).toBe(0);
  city.applyMarks([]);
  city.update(0);
  batch.getMatrixAt(0, m);
  expect(m).toEqual(original);
  let disposed = false;
  batch.geometry.addEventListener('dispose', () => { disposed = true; });
  city.dispose();
  expect(disposed).toBe(true);
});

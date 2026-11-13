import { describe, expect, it } from 'vitest';

import { CAFE, CAFE_D, CAFE_LOW, cafeAt, cafeFloor, cafeLocal, cafePath, cafeWorld, nearSeat, tierStart } from './cafe';
import { highwayFor } from './highway';
import { layoutCity } from './layout';
import { leisureFor } from './leisure';
import { mountainSurface } from './mountain';
import { suburbsFor } from './suburbs';
import type { IssueSummary } from '@/api/issues';

function issue(n: number): IssueSummary {
  return { key: `IINI-${n}`, type: 'story', status: 'todo', priority: 'medium', summary: '', parent_key: `E-${n % 12}`, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null };
}

describe('景觀咖啡廳（S133）', () => {
  const flat = cafeAt({ x: 0, z: 0 }, { x: 0, z: 1 }, () => 10);
  const at = (f: number, s: number) => cafeFloor(flat, cafeWorld(flat, f, s))!;
  it('門口跟外面地面一樣高；兩側座位 45 度一階一階往下（每階低 drop、深 tierD）', () => {
    expect(flat.base).toBeCloseTo(10.03);
    expect(at(0.5, 3)).toBe(flat.base);
    for (let k = 0; k < CAFE.tiers; k++) expect(at(tierStart(k) + CAFE.tierD / 2, 3)).toBeCloseTo(flat.base - (k + 1) * CAFE.drop);
    expect(CAFE.drop).toBe(CAFE.tierD); // 45 度
    expect(at(CAFE_D + CAFE.terrace / 2, 3)).toBeCloseTo(flat.base - CAFE_LOW); // 窗外平台跟最下面那階一樣高
  });
  it('中間走道照斜坡一路走得下去（一步不會差一整階）', () => {
    let prev = at(0, 0);
    for (let f = 0; f <= CAFE_D; f += 0.05) {
      const y = at(f, 0);
      expect(y).toBeLessThanOrEqual(prev + 1e-9);
      expect(prev - y).toBeLessThan(0.06);
      prev = y;
    }
    expect(prev).toBeCloseTo(flat.base - CAFE_LOW);
  });
  it('坐墊在每一階上、不在走道、面向海；有人坐就換旁邊的', () => {
    expect(flat.seats.length).toBeGreaterThan(40);
    for (const s of flat.seats) {
      const q = cafeLocal(flat, s);
      expect(Math.abs(q.s)).toBeGreaterThan(CAFE.aisle);
      expect(s.y).toBeCloseTo(cafeFloor(flat, s)!);
      expect(s.heading).toBeCloseTo(0);
    }
    const s = flat.seats[5]!;
    expect(nearSeat(flat, s)).toEqual(s);
    expect(nearSeat(flat, s, [s])).not.toEqual(s);
  });
  it('牆：後牆門口留開；面海玻璃與平台欄杆擋住', () => {
    const inWall = (p: { x: number; z: number }) => flat.walls.some((b) => p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ);
    expect(inWall(cafeWorld(flat, -0.04, 0))).toBe(false);
    expect(inWall(cafeWorld(flat, -0.04, CAFE.W / 2 - 0.5))).toBe(true);
    expect(inWall(cafeWorld(flat, CAFE_D + 0.04, 0))).toBe(true);
    expect(inWall(cafeWorld(flat, CAFE_D + CAFE.terrace + 0.04, 0))).toBe(true);
  });
  for (const n of [20, 72, 400]) {
    it(`${n} 棟：蓋在八卦山頂往海那側開始下坡的地方，門口跟地面接得上、嵌進坡裡，步道接到門口`, () => {
      const city = layoutCity(Array.from({ length: n }, (_, i) => issue(i + 1)));
      const hw = highwayFor(city);
      const s = suburbsFor(city, hw);
      const L = leisureFor(s.bounds, s.plazas.find((z) => z.kind === 'shrine'), hw?.airport?.side, s);
      const c = L.cafe;
      const ground = (f: number, b: number) => mountainSurface(L.hill, cafeWorld(c, f, b))!;
      expect(Math.abs(c.base - ground(-0.5, 0))).toBeLessThan(0.15); // 從山頂直接走進門
      expect(ground(CAFE_D, 0)).toBeLessThan(ground(0, 0) - 1); // 真的在坡上
      expect(ground(CAFE_D + CAFE.terrace, 0)).toBeLessThan(c.base - CAFE_LOW + 1.2); // 窗外平台不會被埋得看不到海
      // 兩側與前面的山坡削平（使用者要求）：靠玻璃那邊比最低那階還低，往外慢慢接回去、沒有斷崖；門口外面的地面不動
      for (const sx of [-1, 1]) expect(ground(CAFE_D - 0.5, sx * (CAFE.W / 2 + 1))).toBeLessThan(c.base - CAFE_LOW + 0.3);
      for (let f = 0; f < CAFE_D + 10; f += 1) for (let b = -(CAFE.W / 2 + 10); b <= CAFE.W / 2 + 10; b += 1) { // 建築四周削過的那一圈（再外面是原本的山，本來就有陡的地方）
        expect(Math.abs(ground(f + 1, b) - ground(f, b)), `${f},${b}`).toBeLessThan(1.05); // 最陡跟座位一樣 45 度，沒有斷崖
        expect(Math.abs(ground(f, b + 1) - ground(f, b)), `${f},${b}`).toBeLessThan(1.05); // 最陡跟座位一樣 45 度，沒有斷崖
      }
      const path = cafePath(c, L.hill.summit, { x: L.hill.summit.x - c.f.x * 7, z: L.hill.summit.z - c.f.z * 7 }, L.hill.summitSlots);
      expect(Math.abs(cafeLocal(c, path[path.length - 1]!).f)).toBeLessThan(0.1);
    });
  }
});

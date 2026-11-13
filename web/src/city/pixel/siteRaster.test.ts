import { describe, expect, it } from 'vitest';
import { SACRED_SPOTS, SITE_HALL } from '../sacredSpots';
import { siteToWorld, type Plaza } from '../suburbs';
import { OBLIQUE, PX } from './grid';
import { siteLocal } from './SitePixel';
import { ART_KINDS, siteArt } from './siteModels';
import { dirOf, opaqueAt, raster, Shape, turn } from './siteRaster';

const ROTS = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

describe('聖地像素圖的朝向與投影', () => {
  it('rotY 換成四個朝向（−π 與 π 同一個）', () => {
    expect(ROTS.map(dirOf)).toEqual([0, 1, 2, 3]);
    expect(dirOf(-Math.PI)).toBe(2);
  });

  for (const rotY of ROTS) {
    it(`朝向 ${rotY.toFixed(2)}：turn 跟 siteToWorld 同一個轉法、siteLocal 轉得回來`, () => {
      const site = { kind: 'church', center: { x: 40, z: -12 }, rotY, y: 0 } as Plaza;
      const c = siteToWorld(site, { x: 0, z: 0 });
      for (const p of [{ x: 1.5, z: 3 }, { x: -2, z: -0.5 }]) {
        const world = siteToWorld(site, p);
        const t = turn([p.x, 0, p.z], dirOf(rotY));
        expect(c.x + t[0]).toBeCloseTo(world.x);
        expect(c.z + t[2]).toBeCloseTo(world.z);
        const back = siteLocal(site, world);
        expect(back.x).toBeCloseTo(p.x);
        expect(back.z).toBeCloseTo(p.z);
      }
    });
  }

  it('方塊：頂面與朝南的牆畫得到、高度往北挪 OBLIQUE、東西向的牆看不到', () => {
    const r = raster(new Shape().box(-1, 1, 0, 1, -1, 1, '#808080'), 0);
    expect(r.front).toBeCloseTo(1);
    // 地面南緣內側、牆頂（往北挪 OBLIQUE）都有畫；占地往北超過牆高那段沒有
    expect(opaqueAt(r, 0, 0.95)).toBe(true);
    expect(opaqueAt(r, 0, 1 - OBLIQUE + 0.05)).toBe(true);
    expect(opaqueAt(r, 0, -1 - OBLIQUE + 0.05)).toBe(true);
    expect(opaqueAt(r, 0, -1 - OBLIQUE - 0.2)).toBe(false);
    expect(opaqueAt(r, 1.2, 0)).toBe(false);
    expect(r.w).toBeGreaterThanOrEqual(2 * PX);
  });

  it('同一座的四個朝向是各自畫的（不是同一張轉過去）：朝東時看到建築的西側那面，微斜再露出朝東的正面', () => {
    // 正面（+z）掛一片紅、西側（−x）掛一片藍：朝南看得到紅，朝東（rotY = π/2）時西側朝南、看得到藍
    const s = new Shape().box(-1, 1, 0, 1, -1, 1, '#808080').box(-0.3, 0.3, 0.2, 0.8, 1, 1.05, '#ff0000').box(-1.05, -1, 0.2, 0.8, -0.3, 0.3, '#0000ff');
    const has = (dir: number, ch: 0 | 2) => {
      const r = raster(s, dir);
      for (let i = 0; i < r.w * r.h; i++) if (r.rgba[i * 4 + ch]! > 150 && r.rgba[i * 4 + 2 - ch]! < 60) return true;
      return false;
    };
    expect(has(0, 0)).toBe(true);
    expect(has(0, 2)).toBe(false);
    expect(has(1, 2)).toBe(true);
    expect(has(1, 0)).toBe(true); // 微斜（SKEW）：朝東西的正門要看得到（使用者要求，同神社）
    expect(has(2, 0)).toBe(true); // 北向也以正面優先的局部投影露出正門
    expect(has(3, 0)).toBe(true);
  });
});

describe('四座聖地的像素描述沿用既有座標', () => {
  for (const kind of ART_KINDS) {
    const art = siteArt(kind);
    it(`${kind}：室內點位在室內、門外點位在外面`, () => {
      for (const spot of Object.values(SACRED_SPOTS[kind])) {
        const h = SITE_HALL[kind];
        const inHall = Math.abs(spot.x) < h.half && spot.z > h.back && spot.z < h.front;
        if (kind === 'pyramid') continue; // 金字塔的 SITE_HALL 是整座，室內只有通道與墓室，下面另外驗
        expect(art.inside(spot)).toBe(inHall);
      }
    });
    it(`${kind}：四個朝向都畫得出來，建築南緣不比占地的南緣還北`, () => {
      for (let dir = 0; dir < 4; dir++) {
        const r = raster(art.building, dir);
        expect(r.w * r.h).toBeGreaterThan(0);
        const h = SITE_HALL[kind];
        const south = dir === 0 ? h.front : dir === 2 ? -h.back : h.half;
        expect(r.front).toBeGreaterThanOrEqual(south - 1e-6);
      }
    });
  }
  it('金字塔：墓室、通道算室內，入口外、旁邊的牆不算', () => {
    const art = siteArt('pyramid');
    expect(art.inside(SACRED_SPOTS.pyramid.tomb!)).toBe(true);
    expect(art.inside(SACRED_SPOTS.pyramid.stele!)).toBe(true);
    expect(art.inside({ x: 0, z: 3.5 })).toBe(true);
    expect(art.inside(SACRED_SPOTS.pyramid.view!)).toBe(false);
    expect(art.inside({ x: 3.5, z: 0 })).toBe(false);
  });
});

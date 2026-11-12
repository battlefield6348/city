import { describe, expect, it } from 'vitest';
import { insideShrine, shrineLocal } from './ShrinePixel';
import { siteToWorld, type Plaza } from '../suburbs';
import { shrineParts, SHRINE } from '../shrine';
import { moveWithin } from '../walk';

const base = { kind: 'shrine', center: {x:30,z:-18}, rotY:0, y:0 } as Plaza;
describe('神社像素圖與既有玩法座標',()=>{
  for(const rotY of [0,Math.PI/2,Math.PI,-Math.PI/2]) {
    it(`朝向 ${rotY}：手水舍、繪馬與入口都沿用世界座標`,()=>{
      const site={...base,rotY};
      for(const point of [SHRINE.temizuya,SHRINE.ema,SHRINE.kuji,{x:0,z:SHRINE.hall.front}]) {
        const actual=shrineLocal(site,siteToWorld(site,point));
        expect(actual.x).toBeCloseTo(point.x);expect(actual.z).toBeCloseTo(point.z);
      }
      expect(insideShrine(site,siteToWorld(site,{x:0,z:0.35}))).toBe(true);
      expect(insideShrine(site,siteToWorld(site,{x:SHRINE.hall.x+0.2,z:0}))).toBe(false);
    });
  }
  it('正門可走進拜殿，但旁邊牆面仍阻擋，沒有因換圖改掉碰撞',()=>{
    const area={minX:-20,maxX:20,minZ:-20,maxZ:20};
    const boxes=shrineParts().walls;
    const entered=moveWithin({x:0,z:3.4},0,-1.2,boxes,area);
    expect(entered.z).toBeLessThan(SHRINE.hall.front);
    const blocked=moveWithin({x:2,z:3.4},0,-1.2,boxes,area);
    expect(blocked.z).toBeGreaterThanOrEqual(SHRINE.hall.front);
  });
});

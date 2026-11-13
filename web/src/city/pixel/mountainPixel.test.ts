import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { mountainFor, mountainGround, mountainMesh } from '../mountain';
import { markMountain, mountainMeshes, mountainRect, paintMountainTerrain, terraceColor } from './mountainPixel';

describe('八卦山像素地形', () => {
  it('四個方位的山頂、山路仍使用原本世界座標與高度，不量化物理', () => {
    for (const side of ['n','s','e','w'] as const) {
      const m = mountainFor({ minX:-40,maxX:40,minZ:-40,maxZ:40 }, side);
      const before = mountainMesh(m).pos.slice();
      const r = mountainRect(m), px = 1, width = r.maxX - r.minX;
      const data = new Uint8ClampedArray(width * (r.maxZ-r.minZ)*4);
      paintMountainTerrain(data,width,m,r,px);
      expect(mountainMesh(m).pos).toEqual(before);
      for (const p of m.road.pts.filter((_,i)=>i%15===0)) {
        expect(p.x).toBeGreaterThanOrEqual(r.minX); expect(p.x).toBeLessThanOrEqual(r.maxX);
        expect(p.z).toBeGreaterThanOrEqual(r.minZ); expect(p.z).toBeLessThanOrEqual(r.maxZ);
        expect(mountainGround(m,p)).not.toBeNull();
      }
      expect(data.some((v,i)=>i%4===3&&v===0)).toBe(true);
      expect(data.some((v,i)=>i%4===3&&v===255)).toBe(true);
      const colors=new Set<string>();
      for(let i=0;i<data.length;i+=4)if(data[i+3])colors.add(`${data[i]},${data[i+1]},${data[i+2]}`);
      expect(colors.size).toBeLessThanOrEqual(12);
    }
  });
  it('台面、草皮亮邊、岩壁有明確色階，平地透明', () => {
    expect(terraceColor(0,0,0,1,1)).toBeNull();
    const rock=terraceColor(3.3,3.5,3.1,1,1);
    const lip=terraceColor(3.75,3.9,3.6,1,1);
    const grass=terraceColor(4.5,4.5,4.5,1,1);
    expect(rock).not.toEqual(lip); expect(lip).not.toEqual(grass); expect(rock).not.toEqual(grass);
  });
  it('只收替換的山體與道路，不連同山頂人物或纜車藏掉', () => {
    const root=new THREE.Group(), terrain=markMountain(new THREE.Mesh()), people=new THREE.Group();
    root.add(terrain,people);expect(mountainMeshes(root)).toEqual([terrain]);expect(mountainMeshes(null)).toEqual([]);
  });
});

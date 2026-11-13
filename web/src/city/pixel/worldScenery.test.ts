import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { IssueSummary } from '@/api/issues';
import { layoutCity } from '../layout';
import { highwayFor } from '../highway';
import { suburbsFor } from '../suburbs';
import { leisureFor } from '../leisure';
import { gondolaFor } from '../gondola';
import { railFor } from '../rail';
import { baseScenery, campusScenery, leisureScenery, trackScenery } from './worldScenery';
import { gondolaScenery, stationScenery } from './transitScenery';
import { markScenery, sceneryMeshes } from './scenerySprites';
import { moverShape, type MoverKind } from './moverPixel';
import { raster } from './siteRaster';

const issues=Array.from({length:180},(_,i)=>({key:`I-${i}`,type:'story',status:'todo',priority:'medium',summary:'',parent_key:`E-${i%12}`,assignee_id:null,reporter_id:null,labels:[],due_date:null,sprint_id:null,story_points:3,created_at:'2026-10-01',updated_at:'2026-10-01',deleted_at:null})) as IssueSummary[];
const layout=layoutCity(issues),hw=highwayFor(layout)!,s=suburbsFor(layout,hw),l=leisureFor(s.bounds,s.plazas.find(p=>p.kind==='shrine'),hw.airport?.side,s);

describe('郊外像素替代保持原有通行與互動座標',()=>{
  it('基地保留實際大門與各建築中心，破壞編號對應原瞭望塔和建築',()=>{
    const base=s.base!,parts=baseScenery(base);
    const gate=parts.find(p=>p.key==='base-gate')!;
    expect(gate.at).toEqual(base.door);
    base.buildings.forEach((b,i)=>{
      const p=parts.find(p=>p.key===`base-building-${i}`)!;
      expect(p.at).toEqual({x:(b.box.minX+b.box.maxX)/2,z:(b.box.minZ+b.box.maxZ)/2});
      expect(p.destroy).toBe(`base:${base.towers.length+i}`);
      expect(parts.some(p=>p.key===`base-doorstep-${i}`)).toBe(true);
    });
  });
  it('每區的描述都有限、非空且 key 唯一；不建立偏離原世界的背景大圖',()=>{
    const g=gondolaFor(l,s.roads),rail=railFor(hw,()=>true)!;
    const parts=[...baseScenery(s.base!),...campusScenery(s),...leisureScenery(l),...trackScenery(s),...gondolaScenery(g),...stationScenery([rail])];
    expect(new Set(parts.map(p=>p.key)).size).toBe(parts.length);
    expect(parts.length).toBeGreaterThan(100);
    for(const p of parts){
      expect(Number.isFinite(p.at.x)&&Number.isFinite(p.at.z)).toBe(true);
      expect(p.shape.faces.length).toBeGreaterThan(0);
      for(const f of p.shape.faces) for(const point of f.pts) expect(point.every(Number.isFinite)).toBe(true);
    }
    expect(parts.some(p=>p.key==='spring-water')).toBe(true);
    expect(parts.some(p=>p.key==='gossip-board-0')).toBe(true);
    expect(parts.some(p=>p.key.includes(':entrance'))).toBe(true);
  });
  it('替代還沒就緒不隱藏原件；只收有對應 ready key 的物件',()=>{
    const root=new THREE.Group(),base=markScenery(new THREE.Group(),'base'),rail=markScenery(new THREE.Mesh(),'rail');
    root.add(base,rail,new THREE.Mesh());
    expect(sceneryMeshes(root,()=>false)).toEqual([]);
    expect(sceneryMeshes(root,k=>k==='base')).toEqual([base]);
    expect(base.visible).toBe(true);
  });
});

describe('動態像素物件',()=>{
  for(const kind of ['train','cabin','tank','missile','heli','jet','plane','soldier','host'] as Exclude<MoverKind,'ghost'>[]){
    it(`${kind} 在開關門與動作狀態下都有可見輪廓`,()=>{
      for(const open of [false,true]){
        const img=raster(moverShape(kind,open,1),0,false);
        expect(img.w).toBeGreaterThan(1);expect(img.h).toBeGreaterThan(1);
        expect(img.rgba.some((v,i)=>i%4===3&&v>0)).toBe(true);
      }
    });
  }
});

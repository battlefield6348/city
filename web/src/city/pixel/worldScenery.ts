// 郊外獨立物件的像素描述：共用既有佈局資料，不從 3D 模型截圖。
import type { Base } from '../base';
import { TOWER_H, WALL_H } from '../base';
import { GOSSIP_BOARDS, gossipBoardSpot, SPRING, type LeisureLayout } from '../leisure';
import { springEntrance } from '../leisurePlants';
import type { MazuRoadDecor } from '../roadMazu';
import type { PyramidDecor } from '../roadPyramid';
import { SUMMIT_Y } from '../mountain';
import { TRACK_ROAD_W } from '../raceTrack';
import type { Suburbs } from '../suburbs';
import type { Box, Point } from '../walk';
import type { SceneryPart } from './scenerySprites';
import { bricks, planks, Shape, slabs, type V3 } from './siteRaster';

export function rotateShape(shape: Shape, angle: number): Shape {
  const c = Math.cos(angle), s = Math.sin(angle);
  const turn = (p: V3): V3 => [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
  const out = new Shape();
  out.faces = shape.faces.map(f => ({ ...f, pts: f.pts.map(turn), n: turn(f.n) }));
  return out;
}
const middle = (b: Box) => ({ x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 });
function block(b: Box, h: number, color: string, y = 0) { const c = middle(b); return new Shape().box(b.minX - c.x, b.maxX - c.x, y, y + h, b.minZ - c.z, b.maxZ - c.z, color, bricks(0.18, 0.45)); }
function disc(radius: number, y: number, color: string, segments = 24) {
  return new Shape().decal(Array.from({ length: segments }, (_, i) => [Math.cos(i / segments * Math.PI * 2) * radius, y, Math.sin(i / segments * Math.PI * 2) * radius] as V3), [0, 1, 0], color, slabs());
}
function signShape(w = 0.8) { return new Shape().box(-0.04, 0.04, 0, 0.8, -0.04, 0.04, '#6d533d').box(-w/2,w/2,0.45,1.05,-0.08,0.08,'#765a3e').box(-w/2+0.06,w/2-0.06,0.51,0.98,0.08,0.1,'#e8dcae',planks(0.13)).gable(-w/2-0.08,w/2+0.08,-0.18,0.18,1.05,0.18,'#355647'); }

export function baseScenery(b: Base): SceneryPart[] {
  const out: SceneryPart[] = [], put = (key: string, shape: Shape, at: Point, ground = false, destroy?: string) => out.push({ key, shape, at, ground, destroy });
  put('base-ground', block(b.box,0.01,'#b0ad96'),middle(b.box),true);
  put('base-apron', block(b.inner,0.02,'#626c6b'),middle(b.inner),true);
  b.walls.forEach((w,i) => {
    const shape=block(w,WALL_H,'#9b9c87');
    const c=middle(w), along=w.maxX-w.minX>w.maxZ-w.minZ, length=along?w.maxX-w.minX:w.maxZ-w.minZ;
    for(let p=-length/2;p<=length/2;p+=2) shape.box(along?p-0.03:-0.03,along?p+0.03:0.03,WALL_H,WALL_H+0.3,along?-0.03:p-0.03,along?0.03:p+0.03,'#4b5950');
    put(`base-wall-${i}`,shape,c);
  });
  b.towers.forEach((q,i)=>{
    const s=new Shape();
    for(const x of [-0.45,0.45])for(const z of [-0.45,0.45])s.box(x-0.09,x+0.09,0,TOWER_H,z-0.09,z+0.09,'#6d7661');
    s.box(-0.75,0.75,TOWER_H-0.12,TOWER_H,-0.75,0.75,'#b5b69a').box(-0.7,0.7,TOWER_H,TOWER_H+0.5,-0.7,0.7,'#6f8066').box(-0.5,0.5,TOWER_H+0.5,TOWER_H+0.8,-0.5,0.5,'#496968').gable(-0.85,0.85,-0.85,0.85,TOWER_H+0.8,0.35,'#3d5548');
    put(`base-tower-${i}`,s,middle(q),false,`base:${i}`);
  });
  b.buildings.forEach((q,i)=>{
    const at=middle(q.box), ew=Math.abs(Math.sin(q.heading))>0.5;
    const w=(ew?q.box.maxZ-q.box.minZ:q.box.maxX-q.box.minX)/2, d=(ew?q.box.maxX-q.box.minX:q.box.maxZ-q.box.minZ)/2;
    const h=q.h, color=q.kind==='hq'?'#b8b398':q.kind==='booth'?'#d9d8c0':'#7f8d70';
    const s=new Shape().box(-w,w,0,h,-d,d,color,bricks());
    if(q.kind==='hangar')s.gable(-w-0.1,w+0.1,-d-0.1,d+0.1,h,0.4,'#69765f').box(-w*0.75,w*0.75,0,h*0.85,d,d+0.03,'#313f42',planks(0.3));
    else {
      s.box(-w-0.1,w+0.1,h,h+0.12,-d-0.1,d+0.1,q.kind==='booth'?'#b74836':'#465b4c');
      s.box(-0.3,0.3,0,h*0.78,d,d+0.03,'#384d48');
      for(let x=-w+0.6;x<w-0.3;x+=1.35) if(Math.abs(x)>0.5)s.box(x-0.23,x+0.23,h*0.45,h*0.75,d,d+0.04,'#9ac0b7');
    }
    put(`base-building-${i}`,rotateShape(s,q.heading),at,false,`base:${b.towers.length+i}`);
    // 實際正門前的淺色踏步，朝北也不把出入口搬到另一邊。
    const step=new Shape().box(-0.6,0.6,0,0.03,d,d+0.6,'#c4c3a6',slabs());
    put(`base-doorstep-${i}`,rotateShape(step,q.heading),at,true);
  });
  const c=middle(b.barrier), ew=b.barrier.maxX-b.barrier.minX>b.barrier.maxZ-b.barrier.minZ;
  const gate=new Shape();
  for(let i=0;i<10;i++){ const t=(i/10-0.5)*3;gate.box(ew?t:-0.04,ew?t+0.3:0.04,0.23,0.33,ew?-0.04:t,ew?0.04:t+0.3,i%2?'#e5e5c9':'#be493d'); }
  put('base-gate',gate,c);
  b.pads.forEach((p,i)=>{
    const s=disc(2,0.03,'#8d9585');
    for(const x of [-0.6,0.6])s.box(x-0.1,x+0.1,0.04,0.05,-0.9,0.9,'#e2dfb4');
    s.box(-0.6,0.6,0.04,0.05,-0.1,0.1,'#e2dfb4');put(`base-pad-${i}`,s,p,true);
  });
  put('base-warning',signShape(1.2),{x:b.door.x-b.out.x,z:b.door.z-b.out.z});
  return out;
}

export function campusScenery(s: Suburbs): SceneryPart[] {
  const out: SceneryPart[]=[];
  for(const p of s.plazas){
    const key=`campus:${p.kind}`;
    if(p.kind==='church'){
      const at=p.decor.churchFountain as Point|undefined;
      if(at){ const sh=disc(1.45,0.1,'#c6c7b4');sh.faces.push(...disc(1.2,0.15,'#6eaab3').faces);sh.box(-0.18,0.18,0.15,0.9,-0.18,0.18,'#d9d7bd').box(-0.04,0.04,0.9,1.3,-0.04,0.04,'#a0d4ca');out.push({key,shape:sh,at}); }
    }
    if(p.kind==='mazu'){
      const d=p.decor.mazu as MazuRoadDecor|undefined;if(!d)continue;
      const at=(u:number,t:number)=>({x:d.origin.x+d.side.x*u+d.out.x*t,z:d.origin.z+d.side.z*u+d.out.z*t});
      const angle=Math.atan2(d.out.x,d.out.z), column=d.width/2+0.675;
      const gate=new Shape();
      for(const x of [-column,column])gate.box(x-0.23,x+0.23,0,2.4,-0.28,0.28,'#b94734',bricks()).box(x-0.35,x+0.35,0,0.25,-0.4,0.4,'#c7bc9b');
      gate.box(-column-0.4,column+0.4,2.18,2.42,-0.35,0.35,'#d8ac51').hip(-column-0.8,column+0.8,-0.65,0.65,2.42,0.45,0.4,'#6d3e36');
      out.push({key,shape:rotateShape(gate,angle),at:at(0,d.gateS)});
      for(const t of d.lanterns)for(const sign of [-1,1]){
        const sh=new Shape().box(-0.05,0.05,0,1.6,-0.05,0.05,'#854e39').box(-0.25,0.25,1.55,1.62,-0.04,0.04,'#ceae5b').frustum(-0.22,0.22,-0.22,0.22,0.96,1.48,0.06,0.06,'#c7533a').box(-0.12,0.12,1.48,1.55,-0.12,0.12,'#dfb95d');
        out.push({key,shape:sh,at:at(sign*(d.width/2+1.2),t)});
      }
      // 拱橋欄杆與石柱；道路本身由帶狀像素路面畫，池面仍由 worldGround 畫。
      for(const sign of [-1,1])for(let k=-10;k<=10;k+=2){const y=d.bridgeHeight*(1-Math.abs(k)/10);out.push({key,at:at(sign*(d.width/2+0.12),d.bridgeS+d.bridgeHalf*k/10),y,shape:new Shape().box(-0.08,0.08,0,0.5,-0.08,0.08,'#d3c6a5').box(-0.12,0.12,0.5,0.56,-0.12,0.12,'#ba573e')});}
    }
    if(p.kind==='pyramid'){
      const d=p.decor as unknown as PyramidDecor;
      for(let i=8;i<d.path.length-8;i+=9){const a=d.path[i]!,b=d.path[i+1]!,len=Math.hypot(b.x-a.x,b.z-a.z)||1;
        for(const sign of [-1,1])out.push({key,at:{x:a.x-(b.z-a.z)/len*sign*(d.w/2+1.1),z:a.z+(b.x-a.x)/len*sign*(d.w/2+1.1)},shape:new Shape().frustum(-1.45,1.45,-1.55,1.55,0,a.y+0.5,1.1,1.1,'#cbb47f',slabs(0.4))});
      }
    }
  }
  return out.map((p,i)=>({...p,key:`${p.key}:${i}`}));
}

export function trackScenery(s: Suburbs): SceneryPart[] {
  const out:SceneryPart[]=[];
  s.tracks.forEach((t,i)=>{
    const key=`track:${i}`, half=TRACK_ROAD_W;
    const sh=new Shape();
    for(const x of [-half/2-0.45,half/2+0.45])sh.box(x-0.12,x+0.12,0,2.9,-0.12,0.12,'#d6d7c3');
    sh.box(-half/2-0.7,half/2+0.7,2.4,2.9,-0.12,0.12,'#b54836');
    out.push({key,shape:rotateShape(sh,t.finish.heading),at:t.finish});
    for(const b of t.props)out.push({key,at:middle(b),shape:new Shape().frustum(-0.5,0.5,-0.5,0.5,0,0.5,0.25,0.25,'#9d8059',bricks())});
    const finish=new Shape();
    for(let x=-half/2;x<half/2;x+=0.2)for(let z=-0.2;z<0.2;z+=0.2)finish.box(x,x+0.2,0,0.01,z,z+0.2,(Math.round(x/0.2)+Math.round(z/0.2))%2?'#e8e5d1':'#303b3c');
    out.push({key,shape:rotateShape(finish,t.finish.heading),at:t.finish,ground:true});
  });
  return out.map((p,i)=>({...p,key:`${p.key}:${i}`}));
}

export function leisureScenery(l: LeisureLayout): SceneryPart[] {
  const out:SceneryPart[]=[{key:'leisure-board',shape:rotateShape(signShape(0.8),l.board.heading),at:l.board}];
  if (l.link) {
    const { from, to, fromY, toY }=l.link, dx=to.x-from.x,dz=to.z-from.z,len=Math.hypot(dx,dz)||1;
    const points:V3[]=[[-dz/len,fromY,dx/len],[dz/len,fromY,-dx/len],[dx+dz/len,toY,dz-dx/len],[dx-dz/len,toY,dz+dx/len]];
    out.push({key:'spring-link',shape:new Shape().decal(points,[0,1,0],'#b4ac83',slabs()),at:from,ground:true});
  }
  for(const p of l.sites){
    if(p.kind==='gossip'){
      GOSSIP_BOARDS.forEach((b,i)=>out.push({key:`gossip-board-${i}`,shape:rotateShape(signShape(0.7),b.heading),at:gossipBoardSpot(p,i),y:SUMMIT_Y}));
      out.push({key:'gossip-platform',shape:disc(2.3,0.1,'#536959',8),at:p.center,y:SUMMIT_Y,ground:true});continue;
    }
    const water=disc(SPRING.pool,SPRING.water,'#73b9b0');
    // 稀疏整像素水紋，不使用光滑球體蒸氣與高光。
    for(let z=-4;z<=4;z+=1.4)for(let x=-3;x<=3;x+=2.5)water.box(x,x+0.6,SPRING.water+0.01,SPRING.water+0.02,z,z+0.06,'#b6ddd0');
    out.push({key:'spring-water',shape:water,at:p.center,ground:true});
    const angle=springEntrance(p);
    for(let i=0;i<22;i++){const a=i/22*Math.PI*2;if(Math.abs(Math.atan2(Math.sin(a-angle),Math.cos(a-angle)))<0.3)continue;
      out.push({key:`spring-rock-${i}`,shape:new Shape().frustum(-0.5,0.5,-0.38,0.38,0.1,0.8,0.18,0.12,'#919681',bricks(0.2,0.4)),at:{x:p.center.x+Math.cos(a)*6.2,z:p.center.z+Math.sin(a)*6.2}});
    }
    const deck=new Shape().box(-SPRING.gap,SPRING.gap,0,0.08,-2,2,'#ad946a',planks(0.2));
    out.push({key:'spring-deck',shape:rotateShape(deck,Math.PI/2-angle),at:{x:p.center.x+Math.cos(angle)*7.4,z:p.center.z+Math.sin(angle)*7.4},y:0.38,ground:true});
    for(const x of [-10,10])for(const z of [-10,10])out.push({key:`spring-lamp-${x}-${z}`,at:{x:p.center.x+x,z:p.center.z+z},shape:new Shape().box(-0.07,0.07,0,1.8,-0.07,0.07,'#625b43').box(-0.3,0.3,1.8,2.35,-0.3,0.3,'#efce83').gable(-0.4,0.4,-0.4,0.4,2.35,0.2,'#405d4d')});
  }
  return out;
}

import { ghostArt } from './crowdArt';
import * as THREE from 'three';
import type { Point } from '../walk';
import { PX } from './grid';
import { pixelTexture, sortOrder, tintNight, nightTone } from './PixelView';
import { Shape, raster } from './siteRaster';
import { rotateShape } from './worldScenery';

export type MoverKind = 'train'|'cabin'|'tank'|'missile'|'heli'|'jet'|'plane'|'soldier'|'ghost'|'host';
export interface PixelMover extends Point { id:string;kind:MoverKind;y:number;heading:number;open?:boolean;burnt?:boolean;air?:boolean;source?:THREE.Object3D;turret?:number }
export function moverShape(kind:Exclude<MoverKind,'ghost'>,open=false,phase=0,turret=0):Shape{
  const s=new Shape(), green='#637a50',dark='#324c43',glass='#a6c9bd',cream='#e1dfbf';
  const b=(x:number,y:number,z:number,w:number,h:number,d:number,c:string)=>s.box(x-w/2,x+w/2,y,y+h,z-d/2,z+d/2,c);
  if(kind==='train'||kind==='cabin'){
    const train=kind==='train',len=train?2.4:1.72,w=train?0.95:1.16;
    b(0,0,0,w,0.22,len,dark);b(0,0.22,0,w,0.16,len,cream);
    for(const side of [-1,1]){
      b(side*(w/2-0.03),0.38,0,0.06,0.32,len,glass);
      for(const z of [-len/2,0,len/2])b(side*w/2,0.38,z,0.04,0.36,0.06,cream);
      if(open)b(side*w/2,0.2,train?0.6:0.2,0.07,0.53,0.32,dark);
    }
    if(!open)b(0,0.72,0,w+0.1,0.1,len+0.1,green);
    else {b(-w/2,0.72,0,0.08,0.08,len,green);b(w/2,0.72,0,0.08,0.08,len,green);}
    if(!train)b(0,0.82,0,0.06,1.18,0.06,dark);
    return s;
  }
  if(kind==='host'){
    b(0,0.05,0,0.3,0.15,0.22,'#c3d3c0');b(0,0.2,0,0.34,0.12,0.22,'#d8b48a');
    b(0,0.32,0.06,0.24,0.2,0.23,'#dfba8c');b(0,0.52,0.04,0.26,0.08,0.24,'#e9ead8');
    b(-0.17,0.24,0.2,0.1,0.07,0.25,'#dfba8c');b(0.17,0.24,0.2,0.1,0.07,0.25,'#dfba8c');return s;
  }
  if(kind==='soldier'){
    b(0,0.22,0,0.25,0.3,0.18,green);b(0,0.52,0,0.2,0.15,0.2,'#ccad7e');b(0,0.66,0,0.26,0.09,0.23,dark);
    for(const side of [-1,1])b(side*0.08,0,phase?side*0.06:0,0.1,0.23,0.13,dark);
    b(0.17,0.37,0.16,0.05,0.06,0.35,'#404842');return s;
  }
  if(kind==='tank'||kind==='missile'){
    const missile=kind==='missile',len=missile?2.5:2.2;
    b(0,0.1,0,1.1,0.3,len,dark);b(0,0.35,0,0.95,0.25,len*0.9,green);
    for(const side of [-1,1])b(side*0.53,0.02,0,0.22,0.35,len,'#3f4944');
    if(missile){b(0,0.6,-0.3,0.75,0.28,1.5,'#435e4c');for(const x of [-0.24,0.24])b(x,0.9,-0.35,0.18,0.18,1.7,'#b4b69a');}
    else { b(0,0.6,0,0.65,0.28,0.8,'#859263'); s.faces.push(...rotateShape(new Shape().box(-0.06,0.06,0.69,0.8,0.1,1.6,'#445c43'),turret).faces); }
    return s;
  }
  if(kind==='heli'){
    s.frustum(-0.45,0.45,-0.6,0.6,0.1,0.8,0.14,0.12,green);b(0,0.3,0.51,0.65,0.3,0.16,glass);
    b(0,0.35,-1,0.16,0.15,1.1,dark);b(0,0.4,-1.55,0.07,0.45,0.3,green);
    for(const x of [-0.5,0.5])b(x,0,-0.05,0.07,0.07,1.2,dark);
    b(0,0.8,0,0.06,0.15,0.06,dark);b(0,0.93,0,phase?0.13:2.7,0.04,phase?2.7:0.13,'#526759');return s;
  }
  if(kind==='jet'||kind==='plane'){
    const jet=kind==='jet',color=jet?'#879485':'#e1d9b6';
    s.frustum(-0.24,0.24,-1.2,1.2,0.12,0.52,0.08,0.4,color);
    b(0,0.46,0.3,0.25,0.18,0.45,glass);
    s.solid([[[-1.4,0.25,-0.4],[1.4,0.25,-0.4],[0.35,0.25,0.5],[-0.35,0.25,0.5]]],color);
    b(0,0.5,-0.9,0.06,0.5,0.4,green);b(0,0.3,-0.9,1.1,0.06,0.3,green);
    if(!jet)b(0,0.3,1.2,1.2,0.06,0.08,dark);
    for(const x of [-0.3,0.3])b(x,0,-0.4,0.09,0.12,0.18,dark);return s;
  }
  return s;

}

interface Look{image:ReturnType<typeof raster>;geo:THREE.PlaneGeometry;tex:THREE.Texture}
export class PixelMovers{
  readonly root=new THREE.Group();
  private looks=new Map<string,Look>();
  private objects=new Map<string,THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>>();
  sources:THREE.Object3D[]=[];
  constructor(scene:THREE.Scene){scene.add(this.root);}
  frame(list:PixelMover[],night:number){
    const seen=new Set<string>();this.sources=[];
    for(const p of list){
      seen.add(p.id);if(p.source)this.sources.push(p.source);
      const direction=((Math.round(p.heading/(Math.PI/8))%16)+16)%16;
      const phase=p.kind==='heli'||p.kind==='soldier'?Math.floor(performance.now()/250)%2:0;
      const turret=Math.round((p.turret??0)/(Math.PI/8));
      const key=`${p.kind}:${direction}:${!!p.open}:${phase}:${turret}`;
      let look=this.looks.get(key);
      if(!look){
        const image=p.kind==='ghost'?ghostArt():raster(rotateShape(moverShape(p.kind,p.open,phase,turret*Math.PI/8),direction*Math.PI/8),0,false);
        const c=document.createElement('canvas');c.width=image.w;c.height=image.h;c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(image.rgba),image.w,image.h),0,0);
        look={image,geo:new THREE.PlaneGeometry(image.w/PX,image.h/PX).rotateX(-Math.PI/2),tex:pixelTexture(c)};this.looks.set(key,look);
      }
      let mesh=this.objects.get(p.id);
      if(!mesh){mesh=new THREE.Mesh(look.geo,new THREE.MeshBasicMaterial({map:look.tex,transparent:true,alphaTest:0.1,depthTest:false,depthWrite:false}));this.objects.set(p.id,mesh);this.root.add(mesh);}
      mesh.geometry=look.geo;mesh.material.map=look.tex;
      mesh.position.set(p.x+look.image.x0+look.image.w/PX/2,p.y+0.05,p.z+look.image.z0+look.image.h/PX/2);
      mesh.renderOrder=p.air?2_500_000:sortOrder(p.z+look.image.front);
      if(p.burnt)mesh.material.color.setHex(0x465047);else tintNight(mesh.material,nightTone(night));
    }
    for(const [id,mesh]of this.objects)if(!seen.has(id)){mesh.material.dispose();mesh.removeFromParent();this.objects.delete(id);}
  }
  dispose(){for(const m of this.objects.values())m.material.dispose();for(const l of this.looks.values()){l.geo.dispose();l.tex.dispose();}this.objects.clear();this.looks.clear();this.sources=[];this.root.removeFromParent();}
}

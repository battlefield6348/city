import * as THREE from 'three';
import type { SubRoad, Suburbs } from '../suburbs';
import { slopeY } from '../suburbs';
import { ribbonNormal } from '../highway';
import { PX } from './grid';
import { nightTone, pixelTexture, tintNight } from './PixelView';

/** 郊外道路保留真實坡度，貼原生像素柏油與邊線；不把高架賽道或拱橋壓到 y=0。 */
export class PixelRoads {
  readonly root = new THREE.Group();
  ready = false;
  private of: Suburbs | null = null;
  private mats: THREE.MeshBasicMaterial[] = [];
  sync(s: Suburbs | null) {
    if (s === this.of) return;
    this.clear(); this.of = s;
    for (const road of s?.roads ?? []) this.road(road,s!);
    this.ready = !!s;
  }
  private road(road: SubRoad, s: Suburbs) {
    const c=document.createElement('canvas'); c.width=Math.round(road.w*PX); c.height=32;
    const g=c.getContext('2d')!; g.fillStyle=road.race?'#797a6a':'#64717a';g.fillRect(0,0,c.width,c.height);
    g.fillStyle='#475b60';for(let y=0;y<32;y+=8)for(let x=(y/8%2)*4;x<c.width;x+=8)g.fillRect(x,y,2,1);
    g.fillStyle='#d8dece';g.fillRect(1,0,1,32);g.fillRect(c.width-2,0,1,32);
    if(!road.race)g.fillRect(Math.floor(c.width/2),3,1,13);
    const tex=pixelTexture(c);tex.wrapT=THREE.RepeatWrapping;
    const mat=new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide});this.mats.push(mat);
    const pos:number[]=[],uv:number[]=[],idx:number[]=[];let length=0;
    road.pts.forEach((p,i)=>{
      if(i)length+=Math.hypot(p.x-road.pts[i-1]!.x,p.z-road.pts[i-1]!.z);
      const n=ribbonNormal(road.pts,i);
      for(const sign of [-1,1]){
        const x=p.x+n.x*road.w/2*sign,z=p.z+n.z*road.w/2*sign;
        const y=s.hill&&slopeY(s.hill,{x,z})>0?slopeY(s.hill,{x,z}):p.y;
        pos.push(x,y+0.025,z);uv.push(sign<0?0:1,length/2);
      }
      if(i){const k=i*2;idx.push(k-2,k-1,k,k-1,k+1,k);}
    });
    const geo=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(pos,3)).setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);
    this.root.add(new THREE.Mesh(geo,mat));
    // 路肩實心側壁：架高／跳台有可辨識的像素土層。
    for(const sign of [-1,1]){
      const walls:number[]=[],indices:number[]=[];
      road.pts.forEach((p,i)=>{const n=ribbonNormal(road.pts,i),x=p.x+n.x*road.w/2*sign,z=p.z+n.z*road.w/2*sign;walls.push(x,Math.max(0,p.y),z,x,0,z);if(i){const k=i*2;indices.push(k-2,k-1,k,k-1,k+1,k);}});
      const wallMat=new THREE.MeshBasicMaterial({color:'#8d8265',side:THREE.DoubleSide});wallMat.userData.baseColor=wallMat.color.clone();this.mats.push(wallMat);
      const wallGeo=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(walls,3));wallGeo.setIndex(indices);this.root.add(new THREE.Mesh(wallGeo,wallMat));
    }
    for(const rail of road.rails??[]){
      const positions:number[]=[];
      rail.forEach(p=>positions.push(p.x,p.y+0.15,p.z));
      const geo=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      const railMat=new THREE.LineBasicMaterial({color:'#c9d2bb'});
      this.root.add(new THREE.Line(geo,railMat));
    }
  }
  frame(night:number){const tone=nightTone(night);for(const m of this.mats)if(m.userData.baseColor)m.color.copy(m.userData.baseColor as THREE.Color).multiplyScalar(tone);else tintNight(m,tone);}
  clear(){this.root.traverse(o=>{const m=o as THREE.Mesh;m.geometry?.dispose();const mats=Array.isArray(m.material)?m.material:[m.material];for(const a of mats)if(a){(a as THREE.MeshBasicMaterial).map?.dispose();a.dispose();}});this.root.clear();this.mats=[];this.ready=false;}
  dispose(){this.clear();this.of=null;this.root.removeFromParent();}
}

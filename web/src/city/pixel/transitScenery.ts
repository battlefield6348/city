import { cabinAt, cableAt, CABIN, GONDOLA_CABINS, GONDOLA_LANE, type Gondola } from '../gondola';
import { railPose, PLATFORM_LEN, PLAT_IN, PLAT_OUT, STAIR_OUT, type Rail } from '../rail';
import { Shape, planks, slabs, type V3 } from './siteRaster';
import { rotateShape } from './worldScenery';
import type { SceneryPart } from './scenerySprites';

export function stationScenery(rails:Rail[]):SceneryPart[]{
  const out:SceneryPart[]=[];
  rails.forEach((r,ri)=>r.stations.forEach((st,i)=>{
    const p=railPose(r,st.s),sign=Math.sign(st.side.x*Math.cos(p.heading)-st.side.z*Math.sin(p.heading))||1;
    const L=PLATFORM_LEN/2,shared=st.transfer==='platform';
    const shape=new Shape(),floor=st.floor;
    const b=(x0:number,x1:number,y0:number,y1:number,z0:number,z1:number,c:string)=>shape.box(Math.min(sign*x0,sign*x1),Math.max(sign*x0,sign*x1),y0,y1,z0,z1,c,slabs(0.4));
    b(PLAT_IN,PLAT_OUT,-0.25,0,-L,L,'#b6bda7');b(PLAT_IN+0.05,PLAT_IN+0.13,0.01,0.02,-L,L,'#ddc36c');
    if(!shared){
      b(PLAT_OUT,STAIR_OUT,-0.25,0,-L,st.top,'#c4c7b3');
      const n=Math.max(4,Math.round(Math.abs(floor)/0.12));
      for(let k=0;k<n;k++){
        const a=st.top+(st.foot-st.top)*k/n,bottom=-floor,top=-floor*(k+0.5)/n;
        b(PLAT_OUT,STAIR_OUT,Math.min(bottom,top)-0.08,Math.max(bottom,top),a,a+(st.foot-st.top)/n+0.02,k%2?'#a2ae9b':'#c6cbb3');
      }
    }
    out.push({key:`rail:${ri}:${i}:platform`,shape:rotateShape(shape,p.heading),at:p,y:floor,underground:st.under});
    const roof=new Shape(),roofOut=shared?PLAT_OUT:STAIR_OUT;
    if(st.under){
      const at={x:(r.opening.minX+r.opening.maxX)/2,z:(r.opening.minZ+r.opening.maxZ)/2};
      roof.box(-0.7,0.7,0.9,1,-1.1,1.1,'#3e7863');
      out.push({key:`rail:${ri}:${i}:entrance`,shape:roof,at});
    }else{
      for(const a of [-L+0.3,0,L-0.3])roof.box(sign*PLAT_OUT-0.05,sign*PLAT_OUT+0.05,0,1.35,a-0.05,a+0.05,'#718f7c');
      roof.box(Math.min(sign*-0.85,sign*roofOut)-0.1,Math.max(sign*-0.85,sign*roofOut)+0.1,1.35,1.5,-L-0.3,L+0.3,'#43806b',planks(0.18));
      out.push({key:`rail:${ri}:${i}:roof`,shape:rotateShape(roof,p.heading),at:p,y:floor});
    }
  }));return out;
}
export function gondolaScenery(g:Gondola):SceneryPart[]{
  const out:SceneryPart[]=[];
  g.stops.forEach((p,i)=>{
    const floor=new Shape().box(-3,3,0,0.12,-2.5,2.5,'#b9b28c',slabs());
    const roof=new Shape();for(const x of [-2.5,2.5])for(const z of [-2,2])roof.box(x-0.09,x+0.09,0.12,2.9,z-0.09,z+0.09,'#7f7658');
    roof.gable(-3.3,3.3,-2.8,2.8,2.9,0.55,'#4d7966',planks(0.25));
    out.push({key:`gondola:${i}:floor`,shape:rotateShape(floor,g.heading),at:p,y:p.y,ground:true},{key:`gondola:${i}:roof`,shape:rotateShape(roof,g.heading),at:p,y:p.y});
  });
  g.poles.slice(1,-1).forEach((p,i)=>{
    const height=p.y-p.ground,shape=new Shape().box(-0.12,0.12,0,height,-0.12,0.12,'#78917a').box(-1.15,1.15,height-0.18,height,-0.12,0.12,'#3d574b');
    out.push({key:`gondola:pole:${i}`,shape:rotateShape(shape,g.heading),at:p,y:p.ground});
  });
  for(const lane of [-GONDOLA_LANE,GONDOLA_LANE]){
    const c=Math.cos(g.heading),n=-Math.sin(g.heading);
    for(let i=0;i<80;i++){
      const a=cableAt(g,i/80),b=cableAt(g,(i+1)/80),at={x:(a.x+b.x)/2+c*lane,z:(a.z+b.z)/2+n*lane};
      const shape=new Shape().decal([[a.x-at.x+c*lane,a.y,a.z-at.z+n*lane],[b.x-at.x+c*lane,b.y,b.z-at.z+n*lane],[b.x-at.x+c*lane+0.06,b.y,b.z-at.z+n*lane],[a.x-at.x+c*lane+0.06,a.y,a.z-at.z+n*lane]],[0,1,0],'#40574a');
      out.push({key:`gondola:cable:${lane}:${i}`,shape,at});
    }
  }return out;
}

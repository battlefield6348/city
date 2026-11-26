import { ROAD, type CityLayout } from '../layout';
import type { Highway } from '../highway';
import type { Suburbs } from '../suburbs';
import type { LeisureLayout } from '../leisure';
import { TRENCH_LEN, underpassesFor, underpassHeight } from '../underpass';
import { buildGraph, projection, distance, type Position, type Road } from './roads';

/** Keep bends and grades; only remove redundant collinear samples. */
function simplify(points:Position[]) {
  const out:Position[]=[];
  for(const p of points) {
    while(out.length>=2) {
      const a=out[out.length-2]!,b=out[out.length-1]!,dx=p.x-a.x,dz=p.z-a.z,l=Math.hypot(dx,dz);
      if(!l||Math.abs((b.x-a.x)*dz-(b.z-a.z)*dx)/l>1e-5)break;
      const t=Math.hypot(b.x-a.x,b.z-a.z)/l;
      if(t>1||Math.abs(a.y+(p.y-a.y)*t-b.y)>1e-5)break;
      out.pop();
    }
    out.push(p);
  }
  return out;
}
export function cityRoads(layout:CityLayout,highway:Highway|null,suburbs:Suburbs|null,leisure:LeisureLayout|null):Road[] {
  const unders=underpassesFor(layout);
  const roads:Road[]=layout.roads.map((r,i)=>{
    const len=Math.hypot(r.x2-r.x1,r.z2-r.z1),dx=(r.x2-r.x1)/(len||1),dz=(r.z2-r.z1)/(len||1),axis=dx?'ew':'ns';
    const relevant=unders.filter(u=>u.axis===axis),cuts=[0,len];
    for(const u of relevant) {
      const s=(u.x-r.x1)*dx+(u.z-r.z1)*dz;
      if(Math.abs((u.x-r.x1)*dz-(u.z-r.z1)*dx)>0.01)continue;
      for(const d of [-ROAD/2-TRENCH_LEN,-ROAD/2,0,ROAD/2,ROAD/2+TRENCH_LEN])if(s+d>0&&s+d<len)cuts.push(s+d);
    }
    return {id:`city:${i}`,width:ROAD,speed:3.4,points:[...new Set(cuts)].sort((a,b)=>a-b).map(s=>{
      const p={x:r.x1+dx*s,z:r.z1+dz*s};return {...p,y:underpassHeight(relevant,p,true)??0};
    })};
  });
  highway?.ribbons.forEach((r,i)=>{
    // Existing ground links, not highway ramps or grade-separated flyovers.
    if(!['link','cross'].includes(r.kind)||r.ys.some(y=>Math.abs(y)>.1))return;
    roads.push({id:`link:${i}`,width:r.width,speed:4.2,points:simplify(r.pts.map((p,k)=>({...p,y:r.ys[k]??0})))});
  });
  suburbs?.roads.forEach((r,i)=>{if(!r.race)roads.push({id:`sub:${i}`,width:r.w,speed:4.2,points:simplify(r.pts)});});
  if(leisure)roads.push({id:'mountain',width:leisure.hill.road.w,speed:2.7,points:simplify(leisure.hill.road.pts)});
  // Rendered ground connectors terminate at the city road's outer edge,
  // rather than its centreline. Join through that existing paved half-width.
  const joins:Road[]=[];
  for(const r of roads)for(const p of [r.points[0]!,r.points[r.points.length-1]!]){
    let best:{q:Position;d:number}|null=null;
    for(const other of roads){if(other===r)continue;for(let i=1;i<other.points.length;i++){
      const q=projection(other.points[i-1]!,other.points[i]!,p),d=distance(p,q);
      if(d>.005&&d<=other.width/2+.01&&Math.abs(p.y-q.y)<.05&&(!best||d<best.d))best={q,d};
    }}
    if(best)joins.push({id:`seam:${joins.length}`,points:[p,best.q],width:Math.min(r.width,2.2),speed:1.2});
  }
  return [...roads,...joins];
}
export const roadGraph=(layout:CityLayout,highway:Highway|null,suburbs:Suburbs|null,leisure:LeisureLayout|null)=>buildGraph(cityRoads(layout,highway,suburbs,leisure));

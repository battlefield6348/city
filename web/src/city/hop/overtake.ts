import {distance,projection,pointOnRoute,type Graph,type Position,type Route} from './roads';
export const offsetPose=(p:Position&{heading:number},side:number)=>({...p,x:p.x-Math.cos(p.heading)*side,z:p.z+Math.sin(p.heading)*side});
type TrafficObstacle=Position&{radius:number;box?:{minX:number;maxX:number;minZ:number;maxZ:number}};
/** Aggressive gaps are allowed only on an actual straight paved corridor. */
export function passingSide(graph:Graph,plan:Route,travel:number,current:number,obstacles:TrafficObstacle[]){
 const p=pointOnRoute(plan,travel),fx=Math.sin(p.heading),fz=Math.cos(p.heading);
 const car=obstacles.some(o=>!o.box&&o.radius>=.4&&Math.abs(o.y-p.y)<.6&&((o.x-p.x)*fx+(o.z-p.z)*fz)>-2&&((o.x-p.x)*fx+(o.z-p.z)*fz)<7&&Math.abs((o.x-p.x)*fz-(o.z-p.z)*fx)<1.1);
 if(!car)return {side:0,flashing:false};
 const end=pointOnRoute(plan,travel+7);
 if(p.speed<3||Math.abs(Math.atan2(Math.sin(end.heading-p.heading),Math.cos(end.heading-p.heading)))>.18)return {side:0,flashing:true};
 const edges=graph.edges.filter(e=>distance(projection(e.a,e.b,p),p)<9);
 for(const side of [-.7,.45]){
  let free=true;
  for(let d=0;d<=7;d+=.5){
   const base=pointOnRoute(plan,Math.min(plan.length,travel+d)),q=offsetPose(base,current+(side-current)*Math.min(1,d/2));
   if(!edges.some(e=>{const v=projection(e.a,e.b,q);return Math.abs(v.y-q.y)<.25&&distance(v,q)<e.width/2-.32;})){free=false;break;}
   if(obstacles.some(o=>{
    if(Math.abs(o.y-q.y)>.6)return false;
    if(o.box)return q.x>o.box.minX-.35&&q.x<o.box.maxX+.35&&q.z>o.box.minZ-.65&&q.z<o.box.maxZ+.65;
    const dx=o.x-q.x,dz=o.z-q.z;return Math.abs(dx*fx+dz*fz)<.65+o.radius&&Math.abs(dx*fz-dz*fx)<.27+Math.min(o.radius,.27);
   })){free=false;break;}
  }
  if(free)return {side,flashing:true};
 }
 return {side:0,flashing:true};
}

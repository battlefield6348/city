import {distance,projection,pointOnRoute,type Graph,type Position,type Route} from './roads';
export const offsetPose=(p:Position&{heading:number},side:number)=>({...p,x:p.x-Math.cos(p.heading)*side,z:p.z+Math.sin(p.heading)*side});
type TrafficObstacle=Position&{radius:number;box?:{minX:number;maxX:number;minZ:number;maxZ:number}};
/** 超車的偏移選項：平常只在直路借一點道；被擋住（`eager`）時往兩邊越繞越寬。 */
export const PASSING_MAX_SIDE=1.5;
const SIDES=[-.7,.45],EAGER_SIDES=[-.7,.45,-1.1,.85,-1.5,1.25];
/**
 * Aggressive gaps are allowed only on an actual straight paved corridor —
 * 除非阿伯已經被擋住（`eager`）：那時不限直路與車速，旁邊鋪面有空檔就繞過去（不上人行道）。
 * 繞的整段都要避開其他車，不穿過去。
 */
export function passingSide(graph:Graph,plan:Route,travel:number,current:number,obstacles:TrafficObstacle[],opt:{eager?:boolean;lateralFirst?:boolean}={}){
 const p=pointOnRoute(plan,travel),fx=Math.sin(p.heading),fz=Math.cos(p.heading);
 const cars=obstacles.filter(o=>!o.box&&o.radius>=.4&&Math.abs(o.y-p.y)<.6&&((o.x-p.x)*fx+(o.z-p.z)*fz)>-2&&((o.x-p.x)*fx+(o.z-p.z)*fz)<7&&Math.abs((o.x-p.x)*fz-(o.z-p.z)*fx)<1.1);
 if(!cars.length)return {side:0,flashing:false};
 const end=pointOnRoute(plan,travel+7);
 if(!opt.eager&&(p.speed<3||Math.abs(Math.atan2(Math.sin(end.heading-p.heading),Math.cos(end.heading-p.heading)))>.18))return {side:0,flashing:true};
 const horizon=opt.eager?Math.min(7,Math.max(3,...cars.map(o=>(o.x-p.x)*fx+(o.z-p.z)*fz+1.5))):7;
 const edges=graph.edges.filter(e=>distance(projection(e.a,e.b,p),p)<9);
 const freeAt=(q:Position&{heading:number})=>edges.some(e=>{const v=projection(e.a,e.b,q);return Math.abs(v.y-q.y)<.25&&distance(v,q)<e.width/2-.32;})&&!obstacles.some(o=>{
  if(Math.abs(o.y-q.y)>.6)return false;
  if(o.box)return q.x>o.box.minX-.35&&q.x<o.box.maxX+.35&&q.z>o.box.minZ-.65&&q.z<o.box.maxZ+.65;
  const dx=o.x-q.x,dz=o.z-q.z,qx=Math.sin(q.heading),qz=Math.cos(q.heading);return Math.abs(dx*qx+dz*qz)<.58+o.radius&&Math.abs(dx*qz-dz*qx)<.28+Math.min(o.radius,.27);
 });
 for(const side of opt.eager?EAGER_SIDES:SIDES){
  let free=true;
  if(opt.lateralFirst){for(let k=0;k<=20;k++)if(!freeAt(offsetPose(p,current+(side-current)*k/20))){free=false;break;}if(!free)continue;}
  for(let d=0;d<=horizon+.25;d+=.25){
   const base=pointOnRoute(plan,Math.min(plan.length,travel+d)),q=offsetPose(base,opt.lateralFirst?side:current+(side-current)*Math.min(1,d/2));
   if(!freeAt(q)){free=false;break;}
  }
  if(free)return {side,flashing:true,...(opt.lateralFirst?{lateral:true}:{})};
 }
 return {side:0,flashing:true};
}

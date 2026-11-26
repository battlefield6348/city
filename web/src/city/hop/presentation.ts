import {pointOnRoute,type Position} from './roads';
import type {Ride} from './service';
export function driftTarget(r:Pick<Ride,'tier'|'crashed'|'flashing'|'speed'|'plan'|'travel'>){
 if(r.tier!=='uncle'||r.crashed||r.flashing||r.speed<1.5)return 0;
 const a=pointOnRoute(r.plan,r.travel-.4).heading,b=pointOnRoute(r.plan,r.travel+.8).heading;
 const turn=Math.atan2(Math.sin(b-a),Math.cos(b-a));
 return Math.sign(turn)*Math.min(.36,Math.max(0,Math.abs(turn)-.08)*.8)*Math.min(1,r.speed/3);
}
export function incidentFrame(points:Position[],heading:number,aspect:number,fov:number,passenger:Position){
 const x=(Math.min(...points.map(p=>p.x))+Math.max(...points.map(p=>p.x)))/2,z=(Math.min(...points.map(p=>p.z))+Math.max(...points.map(p=>p.z)))/2;
 const dx=x-passenger.x,dz=z-passenger.z,length=Math.hypot(dx,dz);
 const fx=length>.3?dx/length:Math.sin(heading),fz=length>.3?dz/length:Math.cos(heading);
 // 乘客肩後拉遠，保留角色前景；擴大視野，不為遠處救援車把鏡頭搬到城市另一側。
 const distance=2.8,lookDistance=Math.max(3,Math.min(8,length));
 return {look:{x:passenger.x+fx*lookDistance,y:passenger.y+.3,z:passenger.z+fz*lookDistance},camera:{x:passenger.x-fx*distance+fz*.35,y:passenger.y+.75,z:passenger.z-fz*distance-fx*.35},fov:Math.max(fov,aspect<1?95:85)};
}

import {passingSide,offsetPose} from './overtake';
import {hopOptions,isHopTier,optionRoute,crashChance,type HopTier,type HopWeather} from './options';
import { distance,nearestStop,route,pointOnRoute,routeSpeed,type Graph,type Position,type Stop,type Route } from './roads';
export type Phase='REQUESTED'|'PICKUP_EN_ROUTE'|'WAITING_PASSENGER'|'IN_TRANSIT'|'ARRIVED'|'COMPLETED'|'CANCELLED'|'FAILED';
export type Destination={id:string;name:string;entry:Position};
export type Member={user:number;connection:number;position:Position;available:boolean;alive?:boolean};
export type Command={nonce:string;action:'request'|'cancel'|'board'|'exit';ride?:string;destination?:string;tier?:HopTier};
export type Ride={id:string;user:number;connection:number;nonce:string;destination:string;tier:HopTier;crashRoll:number;crashAt:number;crashed:boolean;swerve:number;flashing:boolean;phase:Phase;pickup:Stop;dropoff:Stop;spawn:Stop;plan:Route;trip:Route;planFrom:Stop;planTo:Stop;travel:number;speed:number;wait:number;stuck:number;gone:number;age:number;pose:Position&{heading:number};reason:string;departing:boolean;revision:number};
export type Obstacle=Position&{radius:number;user?:number;box?:{minX:number;maxX:number;minZ:number;maxZ:number}};
export const active=(phase:Phase)=>!['COMPLETED','CANCELLED','FAILED'].includes(phase);
export type Quote={pickup:Stop;dropoff:Stop;trip:Route;walk:number};
export type HopWorld={graph:Graph;destinations:Destination[];safeWalk:(p:Position,from:Position)=>boolean;origin:(p:Position)=>Position;redLight:(p:Position,heading:number)=>boolean;weather?:()=>HopWeather};
export function quote(world:HopWorld,position:Position,destination:string):Quote|null {
  const origin=world.origin(position),target=world.destinations.find(d=>d.id===destination);
  if(!target||distance(origin,target.entry)<2)return null;
  const pickup=nearestStop(world.graph,origin,p=>p.y>=-.1&&world.safeWalk(p,origin),35,e=>world.graph.components[e.from]===world.graph.primary);
  const dropoff=nearestStop(world.graph,target.entry,p=>p.y>=-.1&&world.safeWalk(p,target.entry),35,e=>world.graph.components[e.from]===world.graph.primary);
  if(!pickup||!dropoff)return null;
  const trip=route(world.graph,pickup,dropoff);if(!trip||trip.length<1)return null;
  return {pickup,dropoff,trip,walk:distance(origin,pickup.walk)};
}
export class HopService {
  rides:Ride[]=[];
  sequence=0;
  elapsed=0;
  private requests=new Map<string,string>();
  constructor(public world:HopWorld,private random:()=>number=Math.random){}
  forUser(user:number){return this.rides.filter(r=>r.user===user).sort((a,b)=>b.revision-a.revision)[0]??null;}
  request(member:Member,command:Command,members:Member[]):string|null {
    const current=this.rides.find(r=>r.user===member.user&&active(r.phase));
    if(current)return null; // Retried requests never allocate another car.
    const requestKey=`${member.user}:${command.nonce}`;
    if(this.requests.has(requestKey)||this.rides.some(r=>r.user===member.user&&r.nonce===command.nonce))return null;
    if(!member.available)return '請先結束駕駛、賽車、料理或其他活動。';
    if(this.rides.length>=8)return '目前車輛都在服務中，請稍後再叫車。';
    const q=quote(this.world,member.position,command.destination??'');
    if(!q)return '找不到合法的接送路線，請移到其他路旁再試。';
    const chosen=this.assign(q,members);
    if(!chosen)return '附近沒有可沿道路前來的空車，請稍後再試。';
    const tier=command.tier??'standard';if(!isHopTier(tier))return '找不到這個搭車方案。';
    const trip=optionRoute(q.trip,tier),plan=optionRoute(chosen.plan,tier);
    const revision=++this.sequence,rideId=`hop-${member.user}-${revision}-${command.nonce.slice(0,20)}`;
    this.rides.push({id:rideId,user:member.user,connection:member.connection,nonce:command.nonce,destination:command.destination!,tier,crashRoll:1,crashAt:0,crashed:false,swerve:0,flashing:false,phase:'PICKUP_EN_ROUTE',pickup:q.pickup,dropoff:q.dropoff,spawn:chosen.spawn,plan,trip,planFrom:chosen.spawn,planTo:q.pickup,travel:0,speed:0,wait:0,stuck:0,gone:0,age:0,pose:{...chosen.spawn.car},reason:'',departing:false,revision});
    this.requests.set(requestKey,rideId);
    if(this.requests.size>64)this.requests.delete(this.requests.keys().next().value!);
    return null;
  }
  preview(member:Member,destination:string,members:Member[],tier:HopTier='standard') {
    const q=quote(this.world,member.position,destination);if(!q)return null;
    const car=this.assign(q,members);return car?{...q,trip:optionRoute(q.trip,tier),pickupSeconds:optionRoute(car.plan,tier).seconds}:null;
  }
  private assign(q:Quote,members:Member[]) {
    const candidates=this.world.graph.edges.filter(e=>e.length>3).map(e=>{
      const p={x:(e.a.x+e.b.x)/2,y:(e.a.y+e.b.y)/2,z:(e.a.z+e.b.z)/2};
      return {e,p,d:distance(p,q.pickup.car)};
    }).filter(c=>c.p.y>=-.1&&members.every(m=>distance(c.p,m.position)>28)&&this.rides.every(r=>distance(c.p,r.pose)>4)).sort((a,b)=>a.d-b.d).slice(0,24);
    let chosen:{spawn:Stop;plan:Route}|null=null;
    for(const c of candidates) {
      const spawn=nearestStop(this.world.graph,c.p,()=>true,3);if(!spawn)continue;
      const plan=route(this.world.graph,spawn,q.pickup);
      if(plan&&(!chosen||plan.seconds<chosen.plan.seconds))chosen={spawn,plan};
    }
    return chosen;
  }
  command(member:Member,command:Command,members:Member[]):string|null {
    if(command.action==='request')return this.request(member,command,members);
    const ride=this.rides.find(r=>r.id===command.ride&&r.user===member.user);
    if(!ride)return '找不到你的行程。';
    if(command.action==='cancel') {
      if(!['PICKUP_EN_ROUTE','WAITING_PASSENGER'].includes(ride.phase))return '目前無法取消；抵達後請按 E 下車。';
      this.finish(ride,'CANCELLED','行程已取消。');return null;
    }
    if(command.action==='board') {
      if(!member.available||ride.phase!=='WAITING_PASSENGER'||distance(member.position,ride.pose)>2||Math.abs(member.position.y-ride.pose.y)>1)return '請先走到自己的 Hop 車旁上車。';
      ride.crashRoll=ride.tier==='uncle'?this.random():1;ride.crashAt=ride.trip.length*(.35+this.random()*.4);
      ride.phase='IN_TRANSIT';ride.connection=member.connection;ride.plan=ride.trip;ride.planFrom=ride.pickup;ride.planTo=ride.dropoff;ride.travel=0;ride.wait=0;ride.speed=0;ride.revision=++this.sequence;return null;
    }
    if(command.action==='exit'&&ride.phase==='ARRIVED') {this.finish(ride,'COMPLETED','已抵達，謝謝搭乘 Hop。');return null;}
    return '請等車輛安全停妥後再操作。';
  }
  private finish(ride:Ride,phase:Phase,reason:string) {
    ride.phase=phase;ride.reason=reason;ride.flashing=false;ride.swerve=0;ride.speed=0;ride.wait=-1;ride.stuck=0;ride.revision=++this.sequence;
    const start=nearestStop(this.world.graph,ride.pose,()=>true,3);
    const plan=start?route(this.world.graph,{...start,car:{...ride.pose}},ride.spawn):null;
    if(plan&&start){ride.plan=optionRoute(plan,ride.tier);ride.planFrom={...start,car:{...ride.pose}};ride.planTo=ride.spawn;ride.travel=0;ride.departing=true;}
  }
  step(dt:number,members:Member[],obstacles:Obstacle[]) {
    this.elapsed+=dt;
    for(const ride of this.rides) {
      ride.age+=dt;
      const member=members.find(m=>m.user===ride.user);
      if(active(ride.phase)) {
        if(member){ride.gone=0;ride.connection=member.connection;}else ride.gone+=dt;
        if(member?.alive===false){this.finish(ride,'FAILED','乘客已無法搭乘，行程已停止。');continue;}
        if(ride.gone>30){this.finish(ride,'FAILED','連線中斷太久，行程已結束。');continue;}
        if(ride.gone>0){ride.speed=0;continue;}
      }
      if(['WAITING_PASSENGER','ARRIVED'].includes(ride.phase)) {
        ride.wait+=dt;
        if(ride.wait>150&&ride.phase==='WAITING_PASSENGER')this.finish(ride,'CANCELLED','等候上車逾時，車輛已離開。');
        continue;
      }
      if(!['PICKUP_EN_ROUTE','IN_TRANSIT'].includes(ride.phase)&&!ride.departing)continue;
      if(ride.phase==='IN_TRANSIT'&&ride.tier==='uncle'&&ride.travel>=ride.crashAt&&ride.crashRoll<crashChance(this.world.weather?.()??'clear')){
        ride.crashed=true;this.finish(ride,'FAILED','阿伯快車打滑擦撞，行程強制終止。');ride.wait=3;continue;
      }
      if(ride.crashed&&ride.departing&&ride.wait>0){ride.wait=Math.max(0,ride.wait-dt);ride.speed=0;continue;}
      const option=hopOptions[ride.tier];
      const maneuver=ride.tier==='uncle'&&!ride.crashed?passingSide(this.world.graph,ride.plan,ride.travel,ride.swerve,obstacles):{side:0,flashing:false};
      ride.flashing=maneuver.flashing;
      const nextSide=ride.swerve+(maneuver.side-ride.swerve)*Math.min(1,dt*3);
      const p=offsetPose(pointOnRoute(ride.plan,ride.travel),nextSide);
      let room=Infinity;
      const all:Obstacle[]=[...obstacles,...this.rides.filter(r=>r!==ride).map(r=>({...r.pose,radius:.55}))];
      // Probe the actual curved route with the vehicle footprint. Extending the
      // current heading through a turn incorrectly treats curb posts as blockers.
      for(let ahead=0;ahead<=Math.max(5,ride.speed*ride.speed/(2*option.braking)+1.2);ahead+=.2){
        const q=offsetPose(pointOnRoute(ride.plan,Math.min(ride.plan.length,ride.travel+ahead)),nextSide+(maneuver.side-nextSide)*Math.min(1,ahead/2)),fx=Math.sin(q.heading),fz=Math.cos(q.heading);
        const hit=all.some(o=>{
          if(o.user===ride.user&&ride.phase==='IN_TRANSIT'||Math.abs(o.y-q.y)>.6)return false;
          if(o.box){
            const b=o.box,cx=(b.minX+b.maxX)/2,cz=(b.minZ+b.maxZ)/2,hx=(b.maxX-b.minX)/2,hz=(b.maxZ-b.minZ)/2,dx=cx-q.x,dz=cz-q.z;
            return Math.abs(dx)<=hx+Math.abs(fx)*.58+Math.abs(fz)*.28&&Math.abs(dz)<=hz+Math.abs(fz)*.58+Math.abs(fx)*.28&&Math.abs(dx*fx+dz*fz)<=.58+hx*Math.abs(fx)+hz*Math.abs(fz)&&Math.abs(dx*fz-dz*fx)<=.28+hx*Math.abs(fz)+hz*Math.abs(fx);
          }
          const dx=o.x-q.x,dz=o.z-q.z;
          return Math.abs(dx*fx+dz*fz)<.58+o.radius&&Math.abs(dx*fz-dz*fx)<.28+(ride.tier==='uncle'?Math.min(o.radius,.27):o.radius);
        });
        if(hit){room=Math.max(0,ahead-.2);break;}
        if(ride.travel+ahead>=ride.plan.length)break;
      }
      if((ride.tier!=='uncle'||ride.crashed)&&this.world.redLight(p,p.heading))room=0;
      const want=Math.min(ride.crashed?1.5:Infinity,routeSpeed(ride.plan,ride.travel,option.braking),Math.sqrt(2*option.braking*room),Math.sqrt(2*option.braking*Math.max(0,ride.plan.length-ride.travel)));
      ride.speed=Math.max(0,ride.speed>want?Math.max(want,ride.speed-option.braking*dt):Math.min(want,ride.speed+option.acceleration*dt));
      const advance=Math.min(ride.speed*dt,room,ride.plan.length-ride.travel);
      ride.travel+=advance;if(advance>0)ride.swerve=nextSide;ride.pose=offsetPose(pointOnRoute(ride.plan,ride.travel),ride.swerve);
      if(advance<.001&&ride.plan.length-ride.travel>.1)ride.stuck+=dt;else ride.stuck=0;
      if(ride.stuck>75){if(ride.departing){ride.departing=false;ride.wait=-1;}else this.finish(ride,'FAILED','道路持續受阻，行程已停止，請重新叫車。');continue;}
      if(ride.plan.length-ride.travel<.02) {
        ride.pose=pointOnRoute(ride.plan,ride.plan.length);ride.swerve=0;ride.flashing=false;ride.speed=0;ride.wait=0;
        if(ride.departing){ride.departing=false;ride.wait=-1;}
        else {ride.phase=ride.phase==='PICKUP_EN_ROUTE'?'WAITING_PASSENGER':'ARRIVED';ride.revision=++this.sequence;}
      }
    }
    this.rides=this.rides.filter(r=>active(r.phase)||r.departing||r.wait!==-1||members.some(m=>distance(m.position,r.pose)<25));
  }
  snapshot(){return {signature:this.world.graph.signature,sequence:this.sequence,requests:[...this.requests],rides:this.rides.map(({plan,trip,...wire})=>wire)};}
  apply(data:unknown,authorityChanged=false) {
    if(!data||typeof data!=='object')return false;
    const d=data as ReturnType<HopService['snapshot']>;
    if(d.signature!==this.world.graph.signature||!Number.isSafeInteger(d.sequence)||(!authorityChanged&&d.sequence<this.sequence)||!Array.isArray(d.rides)||d.rides.length>16)return false;
    const finite=(p:Position)=>p&&[p.x,p.y,p.z].every(n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<100000);
    const stop=(s:Stop)=>s&&Number.isSafeInteger(s.edge)&&!!this.world.graph.edges[s.edge]&&Number.isFinite(s.along)&&s.along>=0&&s.along<=this.world.graph.edges[s.edge]!.length&&finite(s.walk)&&finite(s.car)&&Number.isFinite(s.car.heading);
    const phases:Phase[]=['REQUESTED','PICKUP_EN_ROUTE','WAITING_PASSENGER','IN_TRANSIT','ARRIVED','COMPLETED','CANCELLED','FAILED'];
    const requests=d.requests??[];
    if(!Array.isArray(requests)||requests.length>64||requests.some(v=>!Array.isArray(v)||v.length!==2||typeof v[0]!=='string'||v[0].length>100||typeof v[1]!=='string'||v[1].length>90))return false;
    const next:Ride[]=[];
    for(const raw of d.rides){
      const r={...raw,tier:raw.tier??'standard',crashRoll:raw.crashRoll??1,crashAt:raw.crashAt??0,crashed:raw.crashed??false,swerve:raw.swerve??0,flashing:raw.flashing??false};
      if(!Number.isFinite(r.swerve)||Math.abs(r.swerve)>1||typeof r.flashing!=='boolean'||!isHopTier(r.tier)||typeof r.crashed!=='boolean'||!Number.isFinite(r.crashRoll)||r.crashRoll<0||r.crashRoll>1||!Number.isFinite(r.crashAt)||r.crashAt<0)return false;
      if(!r||typeof r.departing!=='boolean'||typeof r.nonce!=='string'||r.nonce.length>80||typeof r.destination!=='string'||r.destination.length>100||typeof r.reason!=='string'||r.reason.length>200||next.some(p=>p.id===r.id||p.user===r.user&&active(p.phase)&&active(r.phase))||typeof r.id!=='string'||r.id.length>90||!Number.isSafeInteger(r.user)||!Number.isSafeInteger(r.connection)||!finite(r.pose)||!Number.isFinite(r.pose.heading)||!phases.includes(r.phase)||!Number.isFinite(r.travel)||r.travel<0||!Number.isFinite(r.speed)||r.speed<0||!Number.isSafeInteger(r.revision)||!['wait','stuck','gone','age'].every(k=>Number.isFinite(r[k as 'wait']))||!stop(r.pickup)||!stop(r.dropoff)||!stop(r.spawn)||!stop(r.planFrom)||!stop(r.planTo))return false;
      const prior=this.rides.find(p=>p.id===r.id&&p.revision===r.revision&&p.tier===r.tier);
      const restore=(from:Stop,to:Stop)=>{const base=route(this.world.graph,from,to);return base?optionRoute(base,r.tier):null;};
      const plan=prior?.plan??restore(r.planFrom,r.planTo),trip=prior?.trip??restore(r.pickup,r.dropoff);
      if(!plan||!trip||r.travel>plan.length+.1)return false;
      next.push({...JSON.parse(JSON.stringify(r)),plan,trip});
    }
    this.rides=next;this.sequence=d.sequence;this.requests=new Map(requests);return true;
  }
}

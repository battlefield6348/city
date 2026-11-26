import {passingSide,offsetPose,PASSING_MAX_SIDE} from './overtake';
import type {Offroad} from './shortcut';
import {hopOptions,isHopTier,optionRoute,crashChance,type HopTier,type HopWeather} from './options';
import { distance,projection,nearestStop,nearbyStops,route,pointOnRoute,routeSpeed,type Graph,type Position,type Stop,type Route } from './roads';
export type Phase='REQUESTED'|'PICKUP_EN_ROUTE'|'WAITING_PASSENGER'|'IN_TRANSIT'|'ARRIVED'|'COMPLETED'|'CANCELLED'|'FAILED';
export type Destination={id:string;name:string;entry:Position};
export type Member={user:number;connection:number;position:Position;available:boolean;alive?:boolean};
export type Command={nonce:string;action:'request'|'cancel'|'board'|'exit';ride?:string;destination?:string;tier?:HopTier};
export const HOP_CRASH_WAIT=8;
export const HOP_RESCUE_LIMIT=60; // 救援清場上限，包含紅燈等待。
export const HOP_TOW_DISTANCE=25; // 事故車被拖走這麼遠就整組收掉（效能：不讓車隊一路開回出發點）
const UNCLE_EAGER=1; // 阿伯被擋幾秒就開始找空檔繞過去（超車，不穿過車）
export type Ride={id:string;user:number;connection:number;nonce:string;destination:string;tier:HopTier;crashRoll:number;crashAt:number;crashed:boolean;swerve:number;flashing:boolean;backingLeft:number;backingAttempts:number;backingFrom:number;phase:Phase;pickup:Stop;dropoff:Stop;spawn:Stop;plan:Route;trip:Route;planFrom:Stop;planTo:Stop;travel:number;speed:number;wait:number;stuck:number;gone:number;age:number;pose:Position&{heading:number};reason:string;departing:boolean;revision:number};
export type Obstacle=Position&{radius:number;user?:number;box?:{minX:number;maxX:number;minZ:number;maxZ:number}};
export const active=(phase:Phase)=>!['COMPLETED','CANCELLED','FAILED'].includes(phase);
export type Quote={pickup:Stop;dropoff:Stop;trip:Route;walk:number};
export type HopWorld={graph:Graph;destinations:Destination[];safeWalk:(p:Position,from:Position)=>boolean;origin:(p:Position)=>Position;redLight:(p:Position,heading:number)=>boolean;weather?:()=>HopWeather;offroad?:Offroad;forceCrash?:()=>boolean};
export function quote(world:HopWorld,position:Position,destination:string):Quote|null {
  const origin=world.origin(position),target=world.destinations.find(d=>d.id===destination);
  if(!target||distance(origin,target.entry)<2)return null;
  const pickup=nearestStop(world.graph,origin,p=>p.y>=-.1&&world.safeWalk(p,origin),35,e=>world.graph.components[e.from]===world.graph.primary);
  if(!pickup)return null;
  const stops=nearbyStops(world.graph,target.entry,p=>p.y>=-.1&&world.safeWalk(p,target.entry));
  let best:{dropoff:Stop;trip:Route;score:number}|null=null;
  for(const dropoff of stops){
    const trip=route(world.graph,pickup,dropoff);if(!trip||trip.length<1)continue;
    // Walking takes effort too; only nearby curbs qualify, but a few steps
    // can avoid a long one-way loop simply to reach the closest side.
    const score=trip.seconds+distance(dropoff.walk,target.entry)*3;
    if(!best||score<best.score)best={dropoff,trip,score};
  }
  return best?{pickup,dropoff:best.dropoff,trip:best.trip,walk:distance(origin,pickup.walk)}:null;
}
export type StallDiagnostic={ride:string;phase:Phase;position:Position;road:string|null;near:string|null;travel:number;stuck:number;blocker:null|{kind:'static'|'vehicle'|'person';position:Position};};
export class HopService {
  /** Local bounded diagnostics only; do not enlarge the multiplayer snapshot. */
  readonly stalls:StallDiagnostic[]=[];
  private recordStall(ride:Ride,blocker:Obstacle|undefined){
    const nearest=this.world.graph.edges.map(e=>({e,d:distance(projection(e.a,e.b,ride.pose),ride.pose)})).sort((a,b)=>a.d-b.d)[0];
    const near=[...this.world.destinations].sort((a,b)=>distance(a.entry,ride.pose)-distance(b.entry,ride.pose))[0];
    this.stalls.push({ride:ride.id,phase:ride.phase,position:{x:ride.pose.x,y:ride.pose.y,z:ride.pose.z},road:nearest?.e.road??null,near:near?.name??null,travel:ride.travel,stuck:ride.stuck,blocker:blocker?{kind:blocker.box?'static':blocker.radius>=.4?'vehicle':'person',position:{x:blocker.x,y:blocker.y,z:blocker.z}}:null});
    if(this.stalls.length>20)this.stalls.shift();
  }
  rides:Ride[]=[];
  sequence=0;
  elapsed=0;
  private requests=new Map<string,string>();
  constructor(public world:HopWorld,private random:()=>number=Math.random){}
  forUser(user:number){return this.rides.filter(r=>r.user===user).sort((a,b)=>b.revision-a.revision)[0]??null;}
  request(member:Member,command:Command,members:Member[]):string|null {
    const current=this.rides.find(r=>r.user===member.user&&active(r.phase));
    if(current)return null; // Retried requests never allocate another car.
    if(this.rides.some(r=>r.user===member.user&&r.crashed))return '事故救援處理中，叫車服務暫停；清場後請重新叫車。';
    const requestKey=`${member.user}:${command.nonce}`;
    if(this.requests.has(requestKey)||this.rides.some(r=>r.user===member.user&&r.nonce===command.nonce))return null;
    if(!member.available)return '請先結束駕駛、賽車、料理或其他活動。';
    if(this.rides.length>=8)return '目前車輛都在服務中，請稍後再叫車。';
    const q=quote(this.world,member.position,command.destination??'');
    if(!q)return '找不到合法的接送路線，請移到其他路旁再試。';
    const chosen=this.assign(q,members);
    if(!chosen)return '附近沒有可沿道路前來的空車，請稍後再試。';
    const tier=command.tier??'standard';if(!isHopTier(tier))return '找不到這個搭車方案。';
    const trip=this.tierRoute(q.pickup,q.dropoff,tier,q.trip)!,plan=this.tierRoute(chosen.spawn,q.pickup,tier,chosen.plan)!;
    const revision=++this.sequence,rideId=`hop-${member.user}-${revision}-${command.nonce.slice(0,20)}`;
    this.rides.push({id:rideId,user:member.user,connection:member.connection,nonce:command.nonce,destination:command.destination!,tier,crashRoll:1,crashAt:0,crashed:false,swerve:0,flashing:false,backingLeft:0,backingAttempts:0,backingFrom:0,phase:'PICKUP_EN_ROUTE',pickup:q.pickup,dropoff:q.dropoff,spawn:chosen.spawn,plan,trip,planFrom:chosen.spawn,planTo:q.pickup,travel:0,speed:0,wait:0,stuck:0,gone:0,age:0,pose:{...chosen.spawn.car},reason:'',departing:false,revision});
    this.requests.set(requestKey,rideId);
    if(this.requests.size>64)this.requests.delete(this.requests.keys().next().value!);
    return null;
  }
  preview(member:Member,destination:string,members:Member[],tier:HopTier='standard') {
    const q=quote(this.world,member.position,destination);if(!q)return null;
    const car=this.assign(q,members);return car?{...q,trip:this.tierRoute(q.pickup,q.dropoff,tier,q.trip)!,pickupSeconds:this.tierRoute(car.spawn,q.pickup,tier,car.plan)!.seconds}:null;
  }
  /** 方案的實際路線：阿伯只看距離，郊區再抄捷徑（`shortcut.ts`，城裡由 `offroad` 擋掉）；事故車離場照一般路線慢慢開。 */
  private tierRoute(from:Stop,to:Stop,tier:HopTier,base?:Route,crashed=false):Route|null {
    if(tier==='uncle'&&!crashed){const b=route(this.world.graph,from,to,true)??base;return b?optionRoute(b,tier,this.world.offroad):null;}
    const b=base??route(this.world.graph,from,to);return b?optionRoute(b,tier):null;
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
    ride.backingLeft=0;ride.backingAttempts=0;ride.backingFrom=0;ride.phase=phase;ride.reason=reason;ride.flashing=false;ride.swerve=0;ride.speed=0;ride.wait=-1;ride.stuck=0;ride.revision=++this.sequence;
    const start=nearestStop(this.world.graph,ride.pose,()=>true,ride.crashed?8:3);
    let plan=start?this.tierRoute({...start,car:{...ride.pose}},ride.spawn,ride.tier,undefined,ride.crashed):null;
    let destination=ride.spawn;
    if(!plan&&start&&ride.crashed){
      const from={...start,car:{...ride.pose}};
      const candidates=this.world.graph.edges.map(edge=>{const mid={x:(edge.a.x+edge.b.x)/2,y:(edge.a.y+edge.b.y)/2,z:(edge.a.z+edge.b.z)/2};return {mid,d:distance(mid,ride.pose)};}).filter(c=>c.d>=HOP_TOW_DISTANCE+2&&c.d<=80).sort((a,b)=>a.d-b.d).slice(0,16);
      for(const {mid} of candidates){
        const to=nearestStop(this.world.graph,mid,()=>true,3);if(!to)continue;
        const candidate=this.tierRoute(from,to,ride.tier,undefined,true);
        if(candidate&&candidate.length>HOP_TOW_DISTANCE){plan=candidate;destination=to;break;}
      }
    }
    if(plan&&start){ride.plan=plan;ride.planFrom={...start,car:{...ride.pose}};ride.planTo=destination;ride.travel=0;ride.departing=true;}
  }
  step(dt:number,members:Member[],obstacles:Obstacle[]) {
    this.elapsed+=dt;
    for(const ride of this.rides) {
      ride.age+=dt;
      if(ride.crashed&&ride.age>=HOP_RESCUE_LIMIT){ride.departing=false;ride.wait=-1;continue;}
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
      // 事故車先停 HOP_CRASH_WAIT 秒（救護車、拖吊車開過來，場景畫）；之後找得到路就低速開走，找不到路就當成被拖走移除。
      if(ride.crashed&&ride.wait>0){ride.wait=Math.max(0,ride.wait-dt);ride.speed=0;continue;}
      if(!['PICKUP_EN_ROUTE','IN_TRANSIT'].includes(ride.phase)&&!ride.departing)continue;
      if(ride.phase==='IN_TRANSIT'&&ride.tier==='uncle'&&ride.travel>=ride.crashAt&&(ride.crashRoll<crashChance(this.world.weather?.()??'clear')||this.world.forceCrash?.())){
        ride.crashed=true;this.finish(ride,'FAILED','阿伯出事了！打滑擦撞，行程強制終止。');ride.wait=HOP_CRASH_WAIT;ride.age=0;continue;
      }
      const option=hopOptions[ride.tier];
      const maneuver=ride.tier==='uncle'&&!ride.crashed?passingSide(this.world.graph,ride.plan,ride.travel,ride.swerve,obstacles,{eager:ride.stuck>UNCLE_EAGER||Math.abs(ride.swerve)>.05}):{side:0,flashing:false};
      ride.flashing=maneuver.flashing;
      const nextSide=ride.swerve+(maneuver.side-ride.swerve)*Math.min(1,dt*3);
      const p=offsetPose(pointOnRoute(ride.plan,ride.travel),nextSide);
      let room=Infinity,blocker:Obstacle|undefined;
      const all:Obstacle[]=[...obstacles,...this.rides.filter(r=>r!==ride).map(r=>({...r.pose,radius:.55}))];
      const hitAt=(q:Position&{heading:number})=>{const fx=Math.sin(q.heading),fz=Math.cos(q.heading);return all.find(o=>{
          if(o.user===ride.user&&ride.phase==='IN_TRANSIT'||Math.abs(o.y-q.y)>.6)return false;
          if(o.box){
            const b=o.box,cx=(b.minX+b.maxX)/2,cz=(b.minZ+b.maxZ)/2,hx=(b.maxX-b.minX)/2,hz=(b.maxZ-b.minZ)/2,dx=cx-q.x,dz=cz-q.z;
            return Math.abs(dx)<=hx+Math.abs(fx)*.58+Math.abs(fz)*.28&&Math.abs(dz)<=hz+Math.abs(fz)*.58+Math.abs(fx)*.28&&Math.abs(dx*fx+dz*fz)<=.58+hx*Math.abs(fx)+hz*Math.abs(fz)&&Math.abs(dx*fz-dz*fx)<=.28+hx*Math.abs(fz)+hz*Math.abs(fx);
          }
          const dx=o.x-q.x,dz=o.z-q.z;
          return Math.abs(dx*fx+dz*fz)<.58+o.radius&&Math.abs(dx*fz-dz*fx)<.28+(ride.tier==='uncle'?Math.min(o.radius,.27):o.radius);
        });};
      // Probe the actual curved route with the vehicle footprint. Extending the
      // current heading through a turn incorrectly treats curb posts as blockers.
      for(let ahead=0;ahead<=Math.max(5,ride.speed*ride.speed/(2*option.braking)+1.2);ahead+=.2){
        const q=offsetPose(pointOnRoute(ride.plan,Math.min(ride.plan.length,ride.travel+ahead)),nextSide+(maneuver.side-nextSide)*Math.min(1,ahead/2));
        const hit=hitAt(q);
        if(hit){blocker=hit;room=Math.max(0,ahead-.2);break;}
        if(ride.travel+ahead>=ride.plan.length)break;
      }
      // 等紅燈不算卡住：紅燈加黃燈約 8～10 秒，事故車 8 秒卡住就收掉，原本拖到路口常被當成拖不動提早消失
      const red=(ride.tier!=='uncle'||ride.crashed)&&this.world.redLight(p,p.heading);if(red)room=0;
      // A close bumper can leave no forward room to begin a lane change.
      // Back along the route already driven, checking the whole swept footprint;
      // at most two attempts until the car makes real forward progress.
      if(ride.tier==='uncle'&&!ride.crashed&&!ride.departing&&ride.stuck<75){
        if(ride.travel>ride.backingFrom+4){ride.backingAttempts=0;}
        const vehicle=blocker&&!blocker.box&&blocker.radius>=.4;
        if(ride.backingLeft<=0&&ride.stuck>UNCLE_EAGER&&room<.2&&vehicle&&ride.backingAttempts<2&&ride.travel>2.5){
          ride.backingLeft=2;ride.backingFrom=ride.travel;ride.backingAttempts++;
        }
        if(ride.backingLeft>0){
          const back=Math.min(.65*dt,ride.backingLeft,ride.travel),mid=offsetPose(pointOnRoute(ride.plan,ride.travel-back/2),ride.swerve),to=offsetPose(pointOnRoute(ride.plan,ride.travel-back),ride.swerve);
          if(back>.0001&&!hitAt(mid)&&!hitAt(to)){
            ride.travel-=back;ride.pose=to;ride.backingLeft=Math.max(0,ride.backingLeft-back);ride.speed=0;ride.stuck+=dt;continue;
          }
          ride.backingLeft=0; // Rear obstruction: wait, never reverse through it.
        }
      }
      // If both bumpers are boxed in, creep sideways into a verified paved gap.
      // This is swept low-speed movement, not an ignored collision or teleport.
      if(ride.tier==='uncle'&&!ride.crashed&&!ride.departing&&ride.stuck<75&&ride.stuck>UNCLE_EAGER&&room<.2&&blocker&&!blocker.box&&blocker.radius>=.4){
        const gap=passingSide(this.world.graph,ride.plan,ride.travel,ride.swerve,all,{eager:true,lateralFirst:true});
        const side=ride.swerve+Math.max(-.65*dt,Math.min(.65*dt,gap.side-ride.swerve));
        const mid=offsetPose(pointOnRoute(ride.plan,ride.travel),(side+ride.swerve)/2),to=offsetPose(pointOnRoute(ride.plan,ride.travel),side);
        if('lateral' in gap&&Math.abs(side-ride.swerve)>.0001&&!hitAt(mid)&&!hitAt(to)){
          ride.swerve=side;ride.pose=to;ride.speed=0;ride.flashing=true;ride.stuck+=dt;continue;
        }
      }
      const want=Math.min(ride.crashed?1.5:Infinity,routeSpeed(ride.plan,ride.travel,option.braking),Math.sqrt(2*option.braking*room),Math.sqrt(2*option.braking*Math.max(0,ride.plan.length-ride.travel)));
      ride.speed=Math.max(0,ride.speed>want?Math.max(want,ride.speed-option.braking*dt):Math.min(want,ride.speed+option.acceleration*dt));
      const advance=Math.min(ride.speed*dt,room,ride.plan.length-ride.travel);
      ride.travel+=advance;if(advance>0)ride.swerve=nextSide;ride.pose=offsetPose(pointOnRoute(ride.plan,ride.travel),ride.swerve);
      if(advance<.001&&ride.plan.length-ride.travel>.1&&!red)ride.stuck+=dt;else if(!red)ride.stuck=0;
      if(ride.crashed&&ride.departing&&ride.travel>HOP_TOW_DISTANCE){ride.departing=false;ride.wait=-1;continue;}
      if(ride.stuck>(ride.crashed?8:75)){this.recordStall(ride,blocker);if(ride.departing){ride.departing=false;ride.wait=-1;}else this.finish(ride,'FAILED','道路持續受阻，行程已停止，請重新叫車。');continue;}
      if(ride.plan.length-ride.travel<.02) {
        ride.pose=pointOnRoute(ride.plan,ride.plan.length);ride.swerve=0;ride.flashing=false;ride.speed=0;ride.wait=0;
        if(ride.departing){ride.departing=false;ride.wait=-1;}
        else {ride.phase=ride.phase==='PICKUP_EN_ROUTE'?'WAITING_PASSENGER':'ARRIVED';ride.revision=++this.sequence;}
      }
    }
    this.rides=this.rides.filter(r=>!(r.crashed&&!r.departing&&r.wait<=0)&&(active(r.phase)||r.departing||r.wait!==-1||members.some(m=>distance(m.position,r.pose)<25)));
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
      const r={...raw,tier:raw.tier??'standard',crashRoll:raw.crashRoll??1,crashAt:raw.crashAt??0,crashed:raw.crashed??false,swerve:raw.swerve??0,flashing:raw.flashing??false,backingLeft:raw.backingLeft??0,backingAttempts:raw.backingAttempts??0,backingFrom:raw.backingFrom??0};
      if(!Number.isFinite(r.backingLeft)||r.backingLeft<0||r.backingLeft>2||!Number.isSafeInteger(r.backingAttempts)||r.backingAttempts<0||r.backingAttempts>2||!Number.isFinite(r.backingFrom)||r.backingFrom<0)return false;
      if(!Number.isFinite(r.swerve)||Math.abs(r.swerve)>PASSING_MAX_SIDE||typeof r.flashing!=='boolean'||!isHopTier(r.tier)||typeof r.crashed!=='boolean'||!Number.isFinite(r.crashRoll)||r.crashRoll<0||r.crashRoll>1||!Number.isFinite(r.crashAt)||r.crashAt<0)return false;
      if(!r||typeof r.departing!=='boolean'||typeof r.nonce!=='string'||r.nonce.length>80||typeof r.destination!=='string'||r.destination.length>100||typeof r.reason!=='string'||r.reason.length>200||next.some(p=>p.id===r.id||p.user===r.user&&active(p.phase)&&active(r.phase))||typeof r.id!=='string'||r.id.length>90||!Number.isSafeInteger(r.user)||!Number.isSafeInteger(r.connection)||!finite(r.pose)||!Number.isFinite(r.pose.heading)||!phases.includes(r.phase)||!Number.isFinite(r.travel)||r.travel<0||!Number.isFinite(r.speed)||r.speed<0||!Number.isSafeInteger(r.revision)||!['wait','stuck','gone','age'].every(k=>Number.isFinite(r[k as 'wait']))||!stop(r.pickup)||!stop(r.dropoff)||!stop(r.spawn)||!stop(r.planFrom)||!stop(r.planTo))return false;
      const prior=this.rides.find(p=>p.id===r.id&&p.revision===r.revision&&p.tier===r.tier);
      const restore=(from:Stop,to:Stop)=>this.tierRoute(from,to,r.tier,undefined,r.crashed);
      const plan=prior?.plan??restore(r.planFrom,r.planTo),trip=prior?.trip??restore(r.pickup,r.dropoff);
      if(!plan||!trip||r.travel>plan.length+.1)return false;
      next.push({...JSON.parse(JSON.stringify(r)),plan,trip});
    }
    this.rides=next;this.sequence=d.sequence;this.requests=new Map(requests);return true;
  }
}

import type { SeaBody } from './swimCollision';
import { SeaSprites, type SeaSpritePose } from './pixel/seaSprites';
import { fitSeaModel } from './seaModel';
// 海軍／海怪場景層。車流主機掌管 NPC；各分頁只送召喚、命中請求並畫同一份快照。
import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { gltfLoader } from './gltfLoader';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Beach } from './beach';
import { BOATS, boatBounds, keepAfloat, stepBoat } from './boat';
import { portBoatBoxes, type Port } from './port';
import type { Pose } from './drive';
import type { Box, Point } from './walk';
import { SEA_Y } from './pier';
import { BAT_EVERY, BAT_EVERY_AIR, BAT_HP, BAT_MAX, damageSeaMonster, keepSea, MONSTER_REACH, shellAt, shellDelay, stepBats, type SeaBat, limbAt, navyFor, navyScatter, parseSeaPacket, pilotAttack, spawnPilotMonster, type SeaPilotPose, SEA_MONSTER_NAMES, seaAppearances, spawnSeaMonster, stepSeaMonster, type NavyBoat, type SeaEvent, type SeaHit, type SeaMonster, type SeaMonsterKind, type SeaPacket, type SeaTarget } from './seaEncounter';

type ModelKind=SeaMonsterKind|'tentacle'|'navy'|'heli'|'bat';
type ModelView={root:THREE.Group;mixers:THREE.AnimationMixer[]};
export class SeaLife {
  readonly root=new THREE.Group();
  private sprites = new SeaSprites();
  private templates=new Map<ModelKind,GLTF>();
  private monster:SeaMonster|null=null;
  private motion=new Map<number,{x:number;y:number;z:number;at:number;vx:number;vy:number;vz:number}>(); // 目標上一次的位置與速度（吐彈提前量）
  private navy:NavyBoat[]=[];
  private bats:SeaBat[]=[];
  private batTimer=0;
  private batSeq=0;
  private cutLocal=new Set<number>(); // 自己攔下的吐彈（主機還沒回報 cut 前就先不畫、不扣）
  private batViews=new Map<number,ModelView>();
  private events:SeaEvent[]=[];
  private remote=new Map<number,SeaPacket>();
  private seenRequest=new Map<number,number>();
  private seenHit=new Map<number,number>();
  private seenPilot=new Map<number,number>();
  private seenAttack=new Map<number,number>();
  // 自己變海怪（S145）：pilotData 是變身請求，steerData 有值 = 正在操控（沒值主機就收掉那隻），attackData 是左鍵
  private pilotData:[number,SeaMonsterKind]|undefined;
  private steerData:SeaPilotPose|undefined;
  private attackData:[number,number,number]|undefined;
  private processed:[number,number,number][]=[];
  private navyRespawn=new Map<number,number>();
  private hits:SeaHit[]=[];
  private requestData:[number,SeaMonsterKind]|undefined;
  private sequence=0;
  private eventSequence=0;
  private naturalDay=-1;
  private naturalSeen=new Set<number>();
  private isHost=false;
  private authority:number|null=null;
  private owner=0;
  private lastTick=performance.now();
  private disposed=false;
  private seenEvents=new Set<number>();
  private model:ModelView|null=null;
  private modelKind:SeaMonsterKind|null=null;
  private tentacles:ModelView[]=[];
  private navyViews=new Map<number,ModelView>();
  /** 海軍的船與直升機（場景畫貼地圓影用，S135）。 */
  /** 鎖定用：海軍船艦與直升機的位置（2026-11-17）。 */
  navyTargets(){return this.navy.map(n=>({id:n.id,x:n.x,z:n.z,air:!!n.air}));}
  navyRoots(){return[...this.navy].flatMap(n=>{const v=this.navyViews.get(n.id);return v?[{root:v.root,air:!!n.air}]:[];});}
  private shotViews=new Map<number,THREE.Mesh>();
  private pulseViews=new Map<number,THREE.Mesh>();
  private shadow=new THREE.Mesh(new THREE.CircleGeometry(6,32).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#061d33',transparent:true,opacity:0.5,depthWrite:false,side:THREE.DoubleSide}));
  private bubbles=new THREE.Group();
  private bubbleGeo=new THREE.SphereGeometry(0.13,6,4);
  private bubbleMat=new THREE.MeshBasicMaterial({color:'#b8ecfa',transparent:true,opacity:0.7,depthWrite:false});
  private lastNotice='';
  private hud=document.createElement('div');
  constructor(container:HTMLElement,private action:(event:SeaEvent)=>void,private defeated:(name:string,killer:number|null)=>void,private sound:(kind:'cannon'|'splash')=>void,private notice:(kind:'warning'|'roar',monster:SeaMonsterKind)=>void){
    this.root.add(this.sprites.root);
    this.shadow.position.y=SEA_Y+0.03;this.root.add(this.shadow,this.bubbles);this.shadow.visible=false;for(let i=0;i<8;i++)this.bubbles.add(new THREE.Mesh(this.bubbleGeo,this.bubbleMat));
    this.hud.dataset.testid='sea-life-hud';this.hud.style.cssText='display:none;position:absolute;top:112px;left:50%;transform:translateX(-50%);z-index:3;pointer-events:none;color:white;background:#102536e8;border:1px solid #77bac5;border-radius:8px;padding:10px 20px;text-align:center;font-size:15px;white-space:pre-line';container.append(this.hud);
    const loader=gltfLoader();
    for(const kind of ['kraken','leviathan','tentacle','navy','heli','bat'] as const){
      const file=kind==='heli'?'models/poly-pizza/helicopter.glb':`models/sea-monsters/${kind}.glb`;
      void loader.loadAsync(import.meta.env.BASE_URL+file).then(g=>{if(this.disposed){this.disposeTemplate(g);return;}this.templates.set(kind,g);}).catch(e=>console.error(`海上模型 ${kind} 載入失敗`,e));
    }
  }
  get warning(){return this.monster?.phase==='warning';}
  setAuthority(id:number|null){this.authority=id;}
  receive(id:number,raw:unknown){const p=parseSeaPacket(raw);if(p)this.remote.set(id,p);}
  forget(id:number){this.remote.delete(id);this.seenRequest.delete(id);this.seenHit.delete(id);}
  transform(kind:SeaMonsterKind,at:SeaPilotPose){this.pilotData=[++this.sequence,kind];this.steerData={...at};}
  steer(p:SeaPilotPose){if(this.steerData)this.steerData={...p};}
  attackAt(p:Point){this.attackData=[++this.sequence,p.x,p.z];}
  release(){this.steerData=undefined;}
  /** owner 正在操控的那隻（主機還沒處理變身請求時是 null）。 */
  piloted(owner:number){return this.monster?.pilot===owner?this.monster:null;}
  /** 有沒有人正在操控海怪（同時只能一個）。 */
  get pilotBusy(){return this.monster?.pilot!=null;}
  request(kind?:SeaMonsterKind){this.requestData=[++this.sequence,kind??(this.requestData?.[1]==='kraken'?'leviathan':'kraken')];}
  hit(p:Point,damage:number,radius:number){this.hits.push({...p,seq:++this.sequence,damage:Math.min(300,Math.max(0,damage)),radius:Math.min(6,Math.max(0,radius)),monster:this.monster?.id??null});this.hits=this.hits.slice(-8);}
  /** 防空用（2026-11-17）：還在天上飛、沒被攔下的海怪吐彈。 */
  airShells(){const now=Date.now()/1000;return this.events.flatMap(e=>{if(!e.monster||e.cut||this.cutLocal.has(e.id))return[];const p=shellAt(e,now,SEA_Y);return p?[{id:e.id,...p}]:[];});}
  /** 防空用：天上的怪蝠。 */
  /** 火箭、砲彈、飛彈飛進海怪（含觸手、怪蝠、海軍）的身體就在那裡炸（2026-11-17 使用者：戰鬥機、坦克的武器要打得到海怪）。 */
  inBody(p:{x:number;y:number;z:number}){return this.bodies().some(c=>Math.hypot(c.x-p.x,c.y-p.y,c.z-p.z)<c.r);}
  /** 浮出來的海怪身體中心（戰鬥機鎖定用），沒有回 null。 */
  monsterTarget(){const m=this.monster;return m&&m.phase==='surface'?{x:m.x,y:SEA_Y+(m.kind==='leviathan'?7:2),z:m.z}:null;}
  batTargets(){return this.bats.map(b=>({id:b.id,x:b.x,y:b.y,z:b.z}));}
  /** 攔下第 id 號吐彈：先自己不畫、不扣，再請主機標 cut 給大家。 */
  intercept(id:number){const e=this.events.find(v=>v.id===id);if(!e||this.cutLocal.has(id))return;this.cutLocal.add(id);if(this.cutLocal.size>64)this.cutLocal.delete(this.cutLocal.values().next().value!);this.hits.push({x:e.x,z:e.z,seq:++this.sequence,damage:0,radius:0,monster:null,cut:id});this.hits=this.hits.slice(-8);}
  colliders(){return this.navy.filter(n=>!n.air).map(n=>({...n,body:{len:1.8,w:0.65}}));}
  swimBodies(): SeaBody[] {
    const m=this.monster;
    const bodies: SeaBody[]=this.navy.filter(n=>!n.air).map(n=>({x:n.x,z:n.z,radius:1.3}));
    if(m?.phase==='surface') {
      bodies.push({x:m.x,z:m.z,radius:m.kind==='leviathan'?3.5:2.8});
      m.limbs.forEach((hp,i)=>{if(hp>0)bodies.push({...limbAt(m,i),radius:1.4});});
    }
    return bodies;
  }
  /** 主機的海怪事件（S147 軍艦照落點扣血用；只有主機的這份是完整的）。 */
  get recentEvents():readonly SeaEvent[]{return this.events;}
  wire():SeaPacket{return {v:1,pilot:this.pilotData,steer:this.steerData,attack:this.attackData,request:this.requestData,hits:this.hits,host:this.isHost,...(this.isHost?{bats:this.bats,monster:this.monster,navy:this.navy,events:this.events,natural:{day:this.naturalDay,used:[...this.naturalSeen]},respawns:[...this.navyRespawn],processed:[...new Set([...this.seenRequest.keys(),...this.seenHit.keys()])].map(id=>[id,this.seenRequest.get(id)??-1,this.seenHit.get(id)??-1] as [number,number,number])}:{})};}
  private event(kind:SeaEvent['kind'],p:Point,owner=-1,from:Point=p,delay=0,monster?:SeaMonsterKind){this.events.push({...p,id:Date.now()*100+(++this.eventSequence%100),kind,owner,fromX:from.x,fromZ:from.z,fromY:(from as {y?:number}).y??SEA_Y+((from as {air?:boolean}).air?9:1),at:Date.now()/1000+delay,monster});this.events=this.events.slice(-16);}
  private process(owner:number,p:SeaPacket,b:Beach,anchor:Point,targets:SeaTarget[]){
    // 自己變海怪：別人正在操控的時候不行；主機換人時同一個請求再收到一次，已經是他的就不重生
    if(p.pilot&&p.steer&&p.pilot[0]>(this.seenPilot.get(owner)??-1)){
      this.seenPilot.set(owner,p.pilot[0]);
      if(this.monster?.pilot==null){this.monster=spawnPilotMonster(p.pilot[1],Date.now(),p.steer,b,owner);this.sound('splash');}
    }
    const m=this.monster;
    if(m?.pilot===owner&&m.phase!=='dying'){
      if(!p.steer){this.monster=null;}
      else{
        Object.assign(m,keepSea(b,p.steer,12),{heading:p.steer.heading});
        if(p.attack&&p.attack[0]>(this.seenAttack.get(owner)??-1)){
          this.seenAttack.set(owner,p.attack[0]);
          const r=pilotAttack(m,{x:p.attack[1],z:p.attack[2]},targets);this.monster=r.monster;
          for(const e of r.actions)this.event(e.kind,e,e.owner,this.monster,e.kind==='shell'?shellDelay(e.monster):0,e.monster);
        }
      }
    }
    if(p.request&&p.request[0]>(this.seenRequest.get(owner)??-1)&&this.monster?.pilot!=null)this.seenRequest.set(owner,p.request[0]); // 有人變成海怪時不能另外叫
    if(p.request&&p.request[0]>(this.seenRequest.get(owner)??-1)){
      this.seenRequest.set(owner,p.request[0]);this.monster=spawnSeaMonster(p.request[1],Date.now(),anchor,b);this.sound('splash');
    }
    const last=this.seenHit.get(owner)??-1;
    for(const hit of p.hits.filter(h=>h.seq>last).sort((a,b)=>a.seq-b.seq)){
      this.seenHit.set(owner,hit.seq);
      if(hit.cut!==undefined){const e=this.events.find(v=>v.id===hit.cut&&v.kind==='shell'&&v.monster!==undefined&&!v.bat);if(e&&e.at>Date.now()/1000)e.cut=true;continue;}
      this.bats=this.bats.filter(b=>{if(Math.hypot(b.x-hit.x,b.y-(hit.y??SEA_Y),b.z-hit.z)<hit.radius+1.2)b.hp-=hit.damage;return b.hp>0;});
      if(this.monster){const old=this.monster;this.monster=damageSeaMonster(old,hit,owner);if(old.hp>0&&this.monster.hp===0)this.event('defeat',this.monster,owner,this.monster,0,this.monster.kind);}
      this.navy=this.navy.filter(n=>{if(Math.abs((hit.y??SEA_Y)-(SEA_Y+(n.air?9:1)))<hit.radius+2.5&&Math.hypot(n.x-hit.x,n.z-hit.z)<hit.radius+2.5){n.hp=Math.max(0,n.hp-hit.damage);if(n.hp===0){this.event('wave',n,-1);this.navyRespawn.set(n.id,Date.now()/1000+20);return false;}}return true;});
    }
  }
  tick(dt:number,host:boolean,owner:number,targets:SeaTarget[],b:Beach,area:Box,port:Port|null,day:number,minute:number,playing:boolean,pixel:boolean,piers:Box[],ships:Pose[],night=0){
    targets=targets.filter(t=>this.monster?.pilot==null||t.id!==this.monster.pilot); // 變成海怪的人不當目標（海軍、海怪都不打他本人）
    // 每個目標的移動速度（吐彈瞄提前量用，2026-11-17）：照真實時間量（dt 被夾在 0.05，低 FPS 時照 dt 會量太快），平滑一下；瞬移、太久沒看到歸零
    const now=performance.now()/1000;
    targets=targets.map(t=>{
      const y=t.y??SEA_Y,o=this.motion.get(t.id),gap=o?now-o.at:0;
      let v={vx:0,vy:0,vz:0};
      if(o&&gap>0.001&&gap<1&&Math.hypot(t.x-o.x,t.z-o.z)<60){const k=Math.min(1,gap*4);v={vx:o.vx+((t.x-o.x)/gap-o.vx)*k,vy:o.vy+((y-o.y)/gap-o.vy)*k,vz:o.vz+((t.z-o.z)/gap-o.vz)*k};}
      else if(o&&gap<=0.001)v={vx:o.vx,vy:o.vy,vz:o.vz};
      if(!o||gap>0.001)this.motion.set(t.id,{x:t.x,y,z:t.z,at:now,...v});
      return {...t,...v};
    });
    const nowTick=performance.now();dt=Math.min(1,Math.max(0,(nowTick-this.lastTick)/1000));this.lastTick=nowTick;
    const remoteHost=this.authority===null?undefined:this.remote.get(this.authority);
    if(!host&&remoteHost){this.bats=remoteHost.bats??[];this.monster=remoteHost.monster??null;this.navy=remoteHost.navy??[];this.events=remoteHost.events??[];this.processed=remoteHost.processed??[];this.navyRespawn=new Map(remoteHost.respawns??[]);if(remoteHost.natural){this.naturalDay=remoteHost.natural.day;this.naturalSeen=new Set(remoteHost.natural.used);}}
    // 主機換人時沿用最近的同步狀態，不重新刷怪或回血。
    if(host&&!this.isHost&&remoteHost){this.bats=(remoteHost.bats??this.bats).map(b=>({...b}));this.monster=remoteHost.monster??this.monster;this.navy=(remoteHost.navy??this.navy).map(n=>({...n}));}
    if(host&&!this.isHost)for(const[id,q,h]of this.processed){this.seenRequest.set(id,q);this.seenHit.set(id,h);}
    this.isHost=host;this.owner=owner;
    if(host){
      const local=targets.find(t=>t.id===owner);const anchor=local??targets.find(t=>t.atSea)??port?.ship??{x:0,z:0};
      this.process(owner,{v:1,pilot:this.pilotData,steer:this.steerData,attack:this.attackData,request:this.requestData,hits:this.hits},b,anchor,targets);
      for(const [id,p]of this.remote)this.process(id,p,b,targets.find(t=>t.id===id)??anchor,targets);
      // 操控的人斷線就收掉
      if(this.monster?.pilot!=null&&this.monster.pilot!==owner&&!this.remote.has(this.monster.pilot))this.monster=null;
      if(day!==this.naturalDay){this.naturalDay=day;this.naturalSeen.clear();}
      if(!this.monster&&targets.some(t=>t.atSea))for(const slot of seaAppearances(day))if(!this.naturalSeen.has(slot)&&minute>=slot&&minute<slot+15){this.naturalSeen.add(slot);this.monster=spawnSeaMonster(slot%2?'kraken':'leviathan',Date.now(),anchor,b);break;}
      if(this.monster){const result=stepSeaMonster(this.monster,dt,targets,b);this.monster=result.monster;for(const e of result.actions)this.event(e.kind,e,e.owner,this.monster??e,e.kind==='shell'?shellDelay(this.monster?.kind):0,this.monster?.kind);}
      // 怪蝠：浮出水面時每 BAT_EVERY 秒放一隻；撞上就是一則沒有弧線的吐彈（落點扣血同海怪吐彈）
      const m=this.monster;
      if(m?.phase==='surface'&&(this.batTimer-=dt)<=0&&this.bats.length<BAT_MAX){this.batTimer=targets.some(t=>t.air&&Math.hypot(t.x-m.x,t.z-m.z)<MONSTER_REACH)?BAT_EVERY_AIR:BAT_EVERY;this.bats.push({id:++this.batSeq,x:m.x,y:SEA_Y+3,z:m.z,hp:BAT_HP,target:-1,circle:4+Math.random()*3,heading:0});}
      const flock=stepBats(this.bats,m,targets,dt,SEA_Y);this.bats=flock.bats;
      for(const h of flock.impacts){this.event('shell',h,h.owner,h.from,0,m?.kind);this.events[this.events.length-1]!.bat=true;}
      for(let left=dt;left>0.00001;left-=0.05)this.stepNavy(Math.min(left,0.05),targets,b,area,port,piers,ships);
      this.events=this.events.filter(e=>Date.now()/1000-e.at<5);
      for(const[id,until]of this.navyRespawn)if(until<=Date.now()/1000)this.navyRespawn.delete(id);
    }
    // 自己操控的照本機的位置畫，不等主機轉一圈回來
    if(this.monster?.pilot===owner&&this.steerData&&this.monster.phase!=='dying')Object.assign(this.monster,{x:this.steerData.x,z:this.steerData.z,heading:this.steerData.heading});
    this.consumeEvents();
    this.render(dt,playing,pixel,night);
  }
  private stepNavy(dt:number,targets:SeaTarget[],b:Beach,area:Box,port:Port|null,piers:Box[],ships:Pose[]){
    this.navy=this.navy.filter(n=>targets.some(t=>t.id===n.owner&&t.stars>0&&(n.air?t.stars>=3:n.id%10<navyFor(t.stars).boats)));
    for(const t of targets.filter(t=>t.atSea&&t.stars>0)){
      const force=navyFor(t.stars);const wanted=force.boats+force.heli;
      for(let i=0;i<wanted;i++){
        const id=t.id*10+i;
        if(this.navy.some(n=>n.id===id)||(this.navyRespawn.get(id)??0)>Date.now()/1000)continue;
        if(this.navy.length>=16)break;
        const angle=i*Math.PI*2/3;const p=keepSea(b,{x:t.x+Math.sin(angle)*28,z:t.z+Math.cos(angle)*28},8);
        this.navy.push({...p,id,owner:t.id,heading:Math.atan2(t.x-p.x,t.z-p.z),hp:i===3?250:400,air:i===3,cooldown:3+i});
      }
    }
    for(const n of this.navy){
      const t=targets.find(t=>t.id===n.owner);if(!t)continue;
      const goal=keepSea(b,t,8),dx=goal.x-n.x,dz=goal.z-n.z,d=Math.hypot(dx,dz)||1,desired=Math.atan2(dx,dz),turn=Math.atan2(Math.sin(desired-n.heading),Math.cos(desired-n.heading));
      if(n.air){const speed=Math.min(11*dt,Math.max(0,d-14));n.x+=dx/d*speed;n.z+=dz/d*speed;n.heading=desired;}
      else{
        const handling={...BOATS.speedboat,top:8,accel:3,body:{len:1.8,w:0.65}};
        const others=[...ships,...this.navy.filter(o=>o!==n&&!o.air).map(o=>({...o,body:handling.body}))];
        const state=stepBoat({...n,speed:d>15?6:1,slip:0},{throttle:d>15?1:0,steer:Math.max(-1,Math.min(1,turn*2))},dt,handling,{boxes:[...piers,...(port?portBoatBoxes(port):[])],bounds:boatBounds(area,b),others,afloat:(p,h,body)=>keepAfloat(b,p,h,body)});
        Object.assign(n,{x:state.x,z:state.z,heading:state.heading});
      }
      // 玩家上岸後只在岸外等待；星數保留給陸警，不向陸地開砲。
      n.cooldown-=dt;
      if(t.atSea&&d<45&&n.cooldown<=0){n.cooldown=n.air?4:5;this.event('shell',navyScatter(t),t.id,n,1.6);}
    }
  }
  private consumeEvents(){
    const now=Date.now()/1000;
    for(const e of this.events){if(e.at>now||this.seenEvents.has(e.id))continue;this.seenEvents.add(e.id);if(this.seenEvents.size>200)this.seenEvents.delete(this.seenEvents.values().next().value!);
      if(e.kind!=='defeat'&&now-e.at>2)continue;
      if(e.cut||this.cutLocal.has(e.id))continue; // 被防空攔下：不落地
      if(e.kind==='defeat')this.defeated(SEA_MONSTER_NAMES[e.monster??'kraken'],e.owner<0?null:e.owner);
      else this.action(e);
      if(e.kind==='shell'||e.kind==='wave'||e.kind==='sink')this.sound('splash');
    }
  }
  // 打得到的身體（球）：怪蝠、海軍、浮出來的海怪身體與還在的觸手
  private bodies(){return[...this.bats.map(b=>({x:b.x,z:b.z,y:b.y,r:0.8})),...this.navy.map(n=>({x:n.x,z:n.z,y:SEA_Y+(n.air?9:1),r:2})),...(this.monster&&this.monster.phase==='surface'?[{x:this.monster.x,z:this.monster.z,y:SEA_Y+(this.monster.kind==='leviathan'?7:2),r:this.monster.kind==='leviathan'?10:5},...this.monster.limbs.flatMap((hp,i)=>hp>0?[{...limbAt(this.monster!,i),y:SEA_Y+2,r:2}]:[])]:[])];}
  ray(origin:{x:number;y:number;z:number},dir:{x:number;y:number;z:number},range:number):number|null{
    const centers=this.bodies();
    let best=range;
    for(const c of centers){const dx=c.x-origin.x,dy=c.y-origin.y,dz=c.z-origin.z,t=dx*dir.x+dy*dir.y+dz*dir.z;const q=dx*dx+dy*dy+dz*dz-t*t;if(t>0&&q<c.r*c.r)best=Math.min(best,Math.max(0,t-Math.sqrt(c.r*c.r-q)));}
    return best<range?best:null;
  }
  private modelFor(kind:ModelKind,length:number):ModelView|null{
    const template=this.templates.get(kind);if(!template)return null;
    const object=clone(template.scene);object.updateMatrixWorld(true);
    const root=fitSeaModel(object,kind,length);
    const mixers:THREE.AnimationMixer[]=[];
    if(template.animations.length){const mixer=new THREE.AnimationMixer(object);mixer.clipAction(template.animations.find(a=>a.name.includes(kind==='bat'?'Flying':'Idle'))??template.animations[0]!).play();mixers.push(mixer);}
    this.root.add(root);return{root,mixers};
  }
  private dropModel(v:ModelView){v.root.removeFromParent();v.mixers.forEach(m=>m.stopAllAction());v.root.traverse(o=>{if(o instanceof THREE.SkinnedMesh)o.skeleton.dispose();});}
  private render(dt:number,playing:boolean,pixel:boolean,night:number){
    this.root.visible=playing;const m=this.monster;
    const notice=m?`${m.id}:${m.phase}`:'';if(playing&&m&&notice!==this.lastNotice){if(m.phase==='warning')this.notice('warning',m.kind);if(m.phase==='surface')this.notice('roar',m.kind);}this.lastNotice=notice;
    this.bubbles.visible=!!m&&m.phase==='warning';if(m)this.bubbles.children.forEach((o,i)=>{o.position.set(m.x+Math.sin(i*2.4)*4,SEA_Y+((m.age+i*0.31)%1)*0.9,m.z+Math.cos(i*2.4)*4);});
    if(this.model&&(!m||m.kind!==this.modelKind)){this.dropModel(this.model);this.model=null;this.tentacles.forEach(v=>this.dropModel(v));this.tentacles=[];}
    if(m&&!this.model){this.model=this.modelFor(m.kind,m.kind==='kraken'?16:20);this.modelKind=m.kind;}
    if(m?.kind==='kraken'&&this.tentacles.length<8&&this.templates.has('tentacle')){while(this.tentacles.length<8){const v=this.modelFor('tentacle',7);if(v)this.tentacles.push(v);else break;}}
    if(this.model&&m){this.model.root.position.set(m.x,SEA_Y+(m.phase==='dive'?-8:m.phase==='warning'?-6:m.phase==='dying'?3-(3-m.attack)*2:(m.kind==='leviathan'?3+Math.sin(m.age*1.3)*0.2:1)),m.z);this.model.root.rotation.y=m.heading;this.model.root.visible=m.phase!=='warning'&&m.phase!=='dive';this.model.mixers.forEach(a=>a.update(dt));}
    this.tentacles.forEach((v,i)=>{if(!m)return;const p=limbAt(m,i);v.root.position.set(p.x,SEA_Y+2+Math.sin(m.age*1.4+i)*0.5,p.z);v.root.rotation.y=m.heading+i*Math.PI/4;v.root.visible=m.phase==='surface'&&m.limbs[i]!>0;const pose=m.grabbed!==null?'Attack':'Idle';if(v.root.userData.pose!==pose){v.root.userData.pose=pose;const clip=this.templates.get('tentacle')?.animations.find(a=>a.name.includes(pose));if(clip)for(const mixer of v.mixers){mixer.stopAllAction();mixer.clipAction(clip).play();}}v.mixers.forEach(a=>a.update(dt));});
    this.shadow.visible=!!m&&(m.phase==='warning'||m.phase==='dive');if(m){this.shadow.position.set(m.x,SEA_Y+0.05,m.z);this.shadow.scale.setScalar(1+0.1*Math.sin(m.age*3));}
    this.hud.style.display=playing&&m?'block':'none';if(m)this.hud.textContent=m.phase==='warning'?`海面異常 · ${SEA_MONSTER_NAMES[m.kind]} 即將出現\n${Math.max(0,Math.ceil(10-m.age))} 秒 · 準備艦砲`:`${SEA_MONSTER_NAMES[m.kind]} · ${Math.ceil(m.hp)} / ${m.kind==='kraken'?1800:2400}${m.phase==='dive'?' · 潛水中，等待浮出':''}${m.kind==='kraken'?`\n觸手 ${m.limbs.filter(h=>h>0).length} / 8 · ${m.limbs.some(h=>h>0)?'先打斷觸手':'弱點已暴露'}`:''}${m.grabbed!==null?'\n觸手纏船！快打斷觸手':''}${m.pilot===this.owner?`\n你是${SEA_MONSTER_NAMES[m.kind]} · 剩 ${Math.max(0,Math.ceil(310-m.age))} 秒 · WASD 游 · 左鍵 ${m.kind==='kraken'?'纏船／拍浪':'噴水柱'}`:''}`;
    const ids=new Set(this.navy.map(n=>n.id));for(const[id,v]of this.navyViews)if(!ids.has(id)){this.dropModel(v);this.navyViews.delete(id);}
    for(const n of this.navy){let v=this.navyViews.get(n.id);if(!v){const made=this.modelFor(n.air?'heli':'navy',n.air?4:4.5);if(!made)continue;v=made;this.navyViews.set(n.id,v);}v.root.position.set(n.x,SEA_Y+(n.air?9:0.5),n.z);v.root.rotation.y=n.heading;}
    const batIds=new Set(this.bats.map(b=>b.id));for(const[id,v]of this.batViews)if(!batIds.has(id)){this.dropModel(v);this.batViews.delete(id);}
    for(const b of this.bats){let v=this.batViews.get(b.id);if(!v){const made=this.modelFor('bat',1.4);if(!made)continue;v=made;v.root.position.set(b.x,b.y,b.z);this.batViews.set(b.id,v);}v.root.position.lerp(new THREE.Vector3(b.x,b.y,b.z),Math.min(1,dt*10));v.root.rotation.y=b.heading;v.mixers.forEach(a=>a.update(dt));} // 主機每 0.1 秒才送一次，平滑跟上
    const now=Date.now()/1000;const idsEvent=new Set<number>();
    for(const e of this.events){const at=e.cut||this.cutLocal.has(e.id)?null:shellAt(e,now,SEA_Y);if(!at)continue;idsEvent.add(e.id);let mesh=this.shotViews.get(e.id);if(!mesh){mesh=new THREE.Mesh(new THREE.SphereGeometry(e.monster?0.35:0.14,8,6),new THREE.MeshBasicMaterial({color:e.monster?'#7dff6a':'#ffb64c'}));this.root.add(mesh);this.shotViews.set(e.id,mesh);}mesh.position.set(at.x,at.y,at.z);} // 海怪吐彈大一點、綠色（防空要看得到）
    for(const[id,v]of this.shotViews)if(!idsEvent.has(id)){v.removeFromParent();v.geometry.dispose();(v.material as THREE.Material).dispose();this.shotViews.delete(id);}
    const pulseIDs=new Set<number>();
    for(const e of this.events){const t=now-e.at;if(t<0||t>1.8||e.kind==='defeat'||e.cut||this.cutLocal.has(e.id))continue;pulseIDs.add(e.id);let mesh=this.pulseViews.get(e.id);if(!mesh){mesh=new THREE.Mesh(new THREE.RingGeometry(0.8,1,32).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:e.kind==='grab'?'#e15a8f':'#c8f5ff',transparent:true,side:THREE.DoubleSide,depthTest:false,depthWrite:false}));this.root.add(mesh);this.pulseViews.set(e.id,mesh);}mesh.position.set(e.x,SEA_Y+0.12,e.z);mesh.scale.setScalar(1+t*5);(mesh.material as THREE.MeshBasicMaterial).opacity=1-t/1.8;}
    for(const[id,v]of this.pulseViews)if(!pulseIDs.has(id)){v.removeFromParent();v.geometry.dispose();(v.material as THREE.Material).dispose();this.pulseViews.delete(id);}
    // Pixel sheets share the same normalized source models and world anchors.
    const poses: SeaSpritePose[] = [];
    const show = (id: string, kind: SeaSpritePose['kind'], view: ModelView, visible: boolean, baseY: number) => {
      const baked = pixel && this.sprites.has(kind);
      view.root.visible = visible && !baked;
      poses.push({ id, kind, x: view.root.position.x, z: view.root.position.z, y: baseY, heading: view.root.rotation.y, visible: visible && baked });
    };
    if (m && this.model) {
      const baseline = m.kind === 'leviathan' ? 3 : 1;
      show('monster', m.kind, this.model, m.phase !== 'warning' && m.phase !== 'dive', this.model.root.position.y - baseline);
      this.tentacles.forEach((v, i) => show(`tentacle-${i}`, 'tentacle', v, m.phase === 'surface' && m.limbs[i]! > 0, v.root.position.y - 2));
    }
    for (const n of this.navy) {
      const v = this.navyViews.get(n.id);
      if (v) show(`navy-${n.id}`, n.air ? 'heli' : 'navy', v, true, SEA_Y + (n.air ? 9 : 0));
    }
    this.sprites.root.visible = pixel;
    this.sprites.frame(poses, night, now);
    if(pixel)this.shadow.renderOrder=15;
  }
  private disposeTemplate(g:GLTF){const geo=new Set<THREE.BufferGeometry>(),mats=new Set<THREE.Material>(),maps=new Set<THREE.Texture>();g.scene.traverse(o=>{if(o instanceof THREE.Mesh){geo.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){mats.add(m);if(m.map)maps.add(m.map);}}});geo.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());maps.forEach(t=>t.dispose());}
  dispose(){this.disposed=true;this.sprites.dispose();this.hud.remove();this.root.removeFromParent();this.bubbleGeo.dispose();this.bubbleMat.dispose();if(this.model)this.dropModel(this.model);this.tentacles.forEach(v=>this.dropModel(v));this.navyViews.forEach(v=>this.dropModel(v));this.batViews.forEach(v=>this.dropModel(v));this.templates.forEach(g=>this.disposeTemplate(g));for(const m of [...this.shotViews.values(),...this.pulseViews.values(),this.shadow]){m.geometry.dispose();(m.material as THREE.Material).dispose();}}
}

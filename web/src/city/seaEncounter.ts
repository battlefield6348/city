// 海怪與海軍的共用純規則。所有 NPC 的移動、血量、攻擊事件由車流主機計算。
import { beachLat, beachWorld, shoreAt, type Beach } from './beach';
import type { Point } from './walk';
export type SeaMonsterKind = 'kraken' | 'leviathan';
export type SeaPhase = 'warning' | 'surface' | 'dive' | 'dying';
export const SEA_MONSTER_HP = {kraken:1800,leviathan:2400};
export const TENTACLE_HP = 150;
export const SEA_WARNING = 10;
export const NAVY_SCATTER = 6; // 海軍砲彈落點在目標周圍這個半徑內亂數散開（站著不動約三成打中，2026-11-16 使用者覺得太準）
export const NAVY_HIT = 3.5; // 落點離自己多近算打中
export const NAVY_DAMAGE = 50; // 打中扣的血（火箭的一半）；開船時兩發才沉
export function navyScatter(p:Point,random=Math.random):Point{const a=random()*Math.PI*2,r=Math.sqrt(random())*NAVY_SCATTER;return {x:p.x+Math.sin(a)*r,z:p.z+Math.cos(a)*r};}
export const navyFor = (stars:number) => ({boats:Math.max(0,Math.min(3,Math.floor(stars))),heli:stars>=3?1:0});
export const SEA_MONSTER_NAMES = {kraken:'北海巨妖',leviathan:'利維坦'};
export interface SeaMonster extends Point {
  id:number; kind:SeaMonsterKind; heading:number; hp:number; limbs:number[]; age:number; phase:SeaPhase; attack:number; grabbed:number|null; grabTime:number; killer:number|null;
  pilot?:number|null; // 玩家自己變的（S145，海上按上上下下左左右右）：誰在操控；電腦控制的沒有
}
export interface SeaTarget extends Point { id:number; stars:number; atSea:boolean; boat:boolean; y?:number; air?:boolean; vx?:number; vy?:number; vz?:number } // v：每秒移動（主機照前後位置量），吐彈照它瞄提前量 // y：腳底（載具底）的世界高度，陸上、空中的吐彈照它落
// 海怪打得到海上以外的人（2026-11-17 使用者：路上、空中的也打，不只打船）：離海怪這麼近的陸上、空中玩家也是目標，只吐彈（拍浪、纏住照舊只對海上）
export const MONSTER_REACH = 45;
const inReach = (m: Point, t: SeaTarget) => t.atSea || Math.hypot(t.x - m.x, t.z - m.z) < MONSTER_REACH;
export const MAX_LEAD = 90; // 提前量最多瞄多遠（量歪的速度不會把吐彈丟到天邊）
/** 陸上、空中的目標：瞄吐彈飛到時它會在的地方（2026-11-17 使用者：戰鬥機、直升機飛得快，瞄現在的位置一定落空）。 */
export function leadAim(t: SeaTarget): Point & { y?: number } {
  const fly = MONSTER_SHELL_FLY, vx = t.vx ?? 0, vz = t.vz ?? 0;
  const k = Math.min(1, MAX_LEAD / (Math.hypot(vx, vz) * fly || 1));
  return { x: t.x + vx * fly * k, z: t.z + vz * fly * k, ...(t.y === undefined ? {} : { y: t.y + (t.vy ?? 0) * fly * k }) };
}
export interface NavyBoat extends Point {id:number;owner:number;heading:number;hp:number;air:boolean;cooldown:number}
export interface SeaEvent extends Point {id:number;kind:'shell'|'wave'|'grab'|'sink'|'defeat';owner:number;fromX:number;fromZ:number;fromY?:number;at:number;monster?:SeaMonsterKind;cut?:boolean;bat?:boolean;y?:number} // y：落點高度（陸上、空中的目標；沒有是海面）；cut：吐彈被防空攔下（不落地、不扣血）；bat：怪蝠撞上來（沒有飛行的弧線）
export interface SeaHit extends Point {y?:number;seq:number;damage:number;radius:number;monster:number|null;cut?:number} // cut：攔下第幾號吐彈事件（這則不算傷害）
export interface SeaPilotPose extends Point {heading:number}
export interface SeaPacket {bats?:SeaBat[];v:1;pilot?:[number,SeaMonsterKind];steer?:SeaPilotPose;attack?:[number,number,number];request?:[number,SeaMonsterKind];hits:SeaHit[];monster?:SeaMonster|null;navy?:NavyBoat[];events?:SeaEvent[];host?:boolean;processed?:[number,number,number][];respawns?:[number,number][];natural?:{day:number;used:number[]}}
const limit=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export function keepSea(b:Beach,p:Point,pad=10):Point {
  const lat=beachLat(b),u=p.x*lat.x+p.z*lat.z;
  const d=limit(p.x*b.out.x+p.z*b.out.z,shoreAt(b,u)+pad,b.shore+145);
  return beachWorld(b,u,d);
}
export function spawnSeaMonster(kind:SeaMonsterKind,id:number,p:Point,b:Beach):SeaMonster {
  const at=keepSea(b,{x:p.x+b.out.x*30,z:p.z+b.out.z*30},25);
  return {...at,id,kind,heading:0,hp:SEA_MONSTER_HP[kind],limbs:kind==='kraken'?Array(8).fill(TENTACLE_HP):[],age:0,phase:'warning',attack:7,grabbed:null,grabTime:0,killer:null};
}
export const PILOT_SPEED = {kraken:7,leviathan:10}; // 自己變的海怪每秒游多快
export const PILOT_REACH = {kraken:16,leviathan:30}; // 左鍵攻擊打得到多遠
export const PILOT_COOLDOWN = 3;
/** 自己變海怪：就地浮出（不預警），剩 300 秒（同陸地變身）。 */
export function spawnPilotMonster(kind:SeaMonsterKind,id:number,p:Point,b:Beach,pilot:number):SeaMonster {
  return {...spawnSeaMonster(kind,id,p,b),...keepSea(b,p,12),phase:'surface',age:SEA_WARNING,attack:0,pilot};
}
type SeaAction=Omit<SeaEvent,'id'|'at'|'fromX'|'fromZ'>;
/** 操控的人按左鍵打 at：巨妖打得到船就纏住、不然拍浪；利維坦朝落點噴水柱（打中附近的人，傷害同火箭）。 */
export function pilotAttack(m:SeaMonster,at:Point,targets:SeaTarget[]):{monster:SeaMonster;actions:SeaAction[]} {
  if(m.phase!=='surface'||m.attack>0)return {monster:m,actions:[]};
  const reach=PILOT_REACH[m.kind],dx=at.x-m.x,dz=at.z-m.z,d=Math.hypot(dx,dz);
  const p=d>reach?{x:m.x+dx/d*reach,z:m.z+dz/d*reach}:{x:at.x,z:at.z};
  const n={...m,attack:PILOT_COOLDOWN,heading:Math.atan2(dx,dz)};
  const near=targets.filter(t=>t.atSea&&t.id!==m.pilot&&Math.hypot(t.x-p.x,t.z-p.z)<6);
  if(m.kind==='kraken'){
    const boat=near.find(t=>t.boat);
    if(boat&&m.limbs.some(h=>h>0)&&n.grabbed===null){n.grabbed=boat.id;n.grabTime=4;return {monster:n,actions:[{kind:'grab',owner:boat.id,x:boat.x,z:boat.z}]};}
    return {monster:n,actions:[{kind:'wave',owner:-1,...p}]};
  }
  const actions:SeaAction[]=near.map(t=>({kind:'shell',owner:t.id,x:t.x,z:t.z,monster:m.kind}));
  return {monster:n,actions:actions.length?actions:[{kind:'shell',owner:-1,...p,monster:m.kind}]};
}
export function limbAt(m:SeaMonster,i:number):Point {const a=i*Math.PI/4+m.heading;return {x:m.x+Math.sin(a)*8,z:m.z+Math.cos(a)*8};}
export function damageSeaMonster(m:SeaMonster,hit:SeaHit,by:number):SeaMonster {
  if(m.phase==='warning'||m.phase==='dive'||m.phase==='dying'||(hit.monster!==null&&hit.monster!==m.id))return m;
  const limbs=[...m.limbs];
  if(m.kind==='kraken'&&limbs.some(h=>h>0)){
    let touched=false,broken=false;
    for(let i=0;i<8;i++){const p=limbAt(m,i);if(limbs[i]!>0&&Math.hypot(p.x-hit.x,p.z-hit.z)<=hit.radius+2){limbs[i]=Math.max(0,limbs[i]!-hit.damage);touched=true;if(limbs[i]===0)broken=true;}}
    return touched?{...m,limbs,...(broken?{grabbed:null,grabTime:0}:{})}:m;
  }
  if(Math.hypot(m.x-hit.x,m.z-hit.z)>hit.radius+5)return m;
  const hp=Math.max(0,m.hp-hit.damage);
  return {...m,hp,killer:hp===0?by:m.killer,phase:hp===0?'dying':m.phase,attack:hp===0?3:m.attack};
}
export function stepSeaMonster(m:SeaMonster,dt:number,targets:SeaTarget[],b:Beach):{monster:SeaMonster|null;actions:SeaAction[]} {
  const n={...m,age:m.age+dt,attack:m.attack-dt};
  const actions:SeaAction[]=[];
  if(n.phase==='dying')return {monster:n.attack<=0?null:n,actions};
  if(n.age>310)return {monster:null,actions};
  if(n.age<SEA_WARNING)return {monster:n,actions};
  const sea=targets.filter(t=>t.atSea);
  // 空中的交給怪蝠（自殺式追撞，2026-11-17 使用者）
  const target=targets.filter(t=>inReach(n,t)&&!t.air).reduce<SeaTarget|null>((best,t)=>!best||Math.hypot(t.x-n.x,t.z-n.z)<Math.hypot(best.x-n.x,best.z-n.z)?t:best,null);
  if(n.kind==='leviathan'){
    n.phase=(n.age-SEA_WARNING)%24<9?'dive':'surface';
    if(m.phase==='dive'&&n.phase==='surface')actions.push({kind:'wave',x:n.x,z:n.z,owner:-1});
  }else n.phase='surface';
  if(n.pilot!=null){
    n.phase='surface';
    if(n.grabbed!==null){
      const victim=sea.find(t=>t.id===n.grabbed);
      if(!victim||Math.hypot(victim.x-n.x,victim.z-n.z)>18)n.grabbed=null;
      else if((n.grabTime-=dt)<=0){actions.push({kind:'sink',owner:victim.id,x:victim.x,z:victim.z});n.grabbed=null;}
    }
    return {monster:n,actions};
  }
  if(target){
    const dx=target.x-n.x,dz=target.z-n.z,d=Math.hypot(dx,dz)||1;
    n.heading=Math.atan2(dx,dz);
    const orbit=n.kind==='leviathan'?1:0;
    const speed=n.kind==='kraken'?2.5:n.phase==='dive'?5:3.5;
    if(d>11||orbit){const step=speed*dt;const p=keepSea(b,{x:n.x+(dx/d*0.7+dz/d*orbit*0.7)*step,z:n.z+(dz/d*0.7-dx/d*orbit*0.7)*step},12);n.x=p.x;n.z=p.z;}
    if(n.grabbed!==null){
      const victim=sea.find(t=>t.id===n.grabbed);
      if(!victim||Math.hypot(victim.x-n.x,victim.z-n.z)>18)n.grabbed=null;
      else if((n.grabTime-=dt)<=0){actions.push({kind:'sink',owner:victim.id,x:victim.x,z:victim.z});n.grabbed=null;}
    }
    if(n.attack<=0&&n.phase==='surface'){
      n.attack=n.kind==='kraken'?8:6;
      if(n.kind==='kraken'&&n.limbs.some(h=>h>0)&&d<16&&target.boat){n.grabbed=target.id;n.grabTime=4;actions.push({kind:'grab',owner:target.id,x:target.x,z:target.z});}
      else if(target.atSea&&d<16)actions.push({kind:n.kind==='kraken'?'wave':'shell',owner:target.id,x:target.x,z:target.z});
      else if(!target.atSea&&d<MONSTER_REACH)actions.push({kind:'shell',owner:target.id,...leadAim(target)});
    }
  }
  return {monster:n,actions};
}
const hash=(n:number)=>{n=Math.imul(n^(n>>>16),0x45d9f3b);return (n^(n>>>16))>>>0;};
export function seaAppearances(day:number):number[]{const seed=hash(day+71831),count=seed%3;return Array.from({length:count},(_,i)=>240+(hash(seed+i*137)%1050)).sort((a,b)=>a-b);}
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<1e16;
const point=(p:unknown):p is Point=>!!p&&typeof p==='object'&&finite((p as Point).x)&&finite((p as Point).z)&&Math.abs((p as Point).x)<10000&&Math.abs((p as Point).z)<10000;
// ---- 防空參與（2026-11-17 使用者：海怪出來時防空也要有事做）----
// 吐彈：海怪的飛得久、弧線高（防空攔得到），海軍的照舊
export const MONSTER_SHELL_FLY = 2.6;
export const NAVY_SHELL_FLY = 1.6;
const shellFly = (e: Pick<SeaEvent, 'monster'>) => (e.monster ? MONSTER_SHELL_FLY : NAVY_SHELL_FLY);
/** 吐彈（kind shell）在 now 那一刻的位置；還沒出手、已經落地、怪蝠撞的（沒有弧線）是 null。 */
export function shellAt(e: SeaEvent, now: number, seaY: number): { x: number; y: number; z: number } | null {
  if (e.kind !== 'shell' || e.bat) return null;
  const fly = shellFly(e), t = (now - (e.at - fly)) / fly;
  if (t < 0 || t > 1) return null;
  return { x: e.fromX + (e.x - e.fromX) * t, y: (e.fromY ?? seaY + 1) * (1 - t) + ((e.y ?? seaY) + 0.3) * t + Math.sin(t * Math.PI) * (e.monster ? 10 : 6), z: e.fromZ + (e.z - e.fromZ) * t };
}
export const shellDelay = (monster?: SeaMonsterKind) => (monster ? MONSTER_SHELL_FLY : 1.5);

// 怪蝠：海怪浮出水面時每 BAT_EVERY 秒放一隻（最多 BAT_MAX），在目標上空繞 BAT_CIRCLE 秒後俯衝撞上去（落點同海怪吐彈扣血），血少、防空兩發打下來
export interface SeaBat extends Point { id: number; y: number; hp: number; target: number; circle: number; heading: number }
export const BAT_HP = 30;
export const BAT_MAX = 4;
export const BAT_EVERY = 6;
export const BAT_ALT = 9; // 繞圈高度（海面上）
const BAT_RADIUS = 9;
const BAT_SPEED = 9;
const BAT_DIVE = 15;
const BAT_IMPACT = 1.5;
// 空中目標（飛機、直升機、戰鬥機）：怪蝠不繞圈，像自殺蟲直接追上去撞（2026-11-17 使用者：吐彈打不到飛得快的）；比戰鬥機極速 30 快才追得上
export const BAT_CHASE = 36;
const BAT_HIT_AIR = 3; // 追空中目標時多近算撞上（目標一直在動、主機看別人的位置又慢一點）
export const BAT_EVERY_AIR = 3; // 範圍裡有空中目標時多快放一隻
export const BAT_LEASH = 150; // 已經追上的空中目標咬住不放：離海怪這麼遠以內都繼續追（飛出 MONSTER_REACH 也一樣）
/** 怪蝠飛一步（主機算）：回傳還在飛的與這步撞上的（owner 是被撞的人）。海怪不在或快死了全部散掉。 */
export function stepBats(bats: SeaBat[], m: SeaMonster | null, targets: SeaTarget[], dt: number, seaY: number): { bats: SeaBat[]; impacts: (Point & { owner: number; from: Point & { y: number } })[] } {
  if (!m || m.phase === 'dying') return { bats: [], impacts: [] };
  const impacts: (Point & { owner: number; from: Point & { y: number } })[] = [];
  const live: SeaBat[] = [];
  const atSea = targets.filter((t) => inReach(m, t));
  for (const b0 of bats) {
    const b = { ...b0 };
    let t = atSea.find((v) => v.id === b.target) ?? targets.find((v) => v.air && v.id === b.target && Math.hypot(v.x - m.x, v.z - m.z) < BAT_LEASH);
    // 範圍裡有空中目標就優先追它（自殺式），沒有才挑最近的
    const air = atSea.filter((v) => v.air);
    if (air.length && !t?.air) t = undefined;
    const pool = air.length ? air : atSea;
    if (!t && pool.length) {
      t = pool.reduce((a, v) => (Math.hypot(v.x - b.x, v.z - b.z) < Math.hypot(a.x - b.x, a.z - b.z) ? v : a));
      b.target = t.id;
    }
    const center = t ?? m;
    let goal: { x: number; y: number; z: number };
    let speed = BAT_SPEED;
    if (t?.air) {
      b.circle = 0;
      goal = { x: t.x, y: t.y ?? seaY, z: t.z };
      speed = BAT_CHASE;
    } else if (t && b.circle <= 0) {
      goal = { x: t.x, y: (t.y ?? seaY) + 1, z: t.z };
      speed = BAT_DIVE;
    } else {
      b.circle -= t ? dt : 0;
      const a = Math.atan2(b.x - center.x, b.z - center.z) + (dt * BAT_SPEED) / BAT_RADIUS;
      goal = { x: center.x + Math.sin(a) * BAT_RADIUS, y: seaY + BAT_ALT, z: center.z + Math.cos(a) * BAT_RADIUS };
    }
    const dx = goal.x - b.x, dy = goal.y - b.y, dz = goal.z - b.z, d = Math.hypot(dx, dy, dz) || 1;
    const step = Math.min(d, speed * dt);
    b.x += (dx / d) * step; b.y += (dy / d) * step; b.z += (dz / d) * step;
    if (Math.hypot(dx, dz) > 0.01) b.heading = Math.atan2(dx, dz);
    if (t && b.circle <= 0 && d - step < (t.air ? BAT_HIT_AIR : BAT_IMPACT)) impacts.push({ x: t.x, z: t.z, ...(t.atSea || t.y === undefined ? {} : { y: t.y }), owner: t.id, from: { x: b.x, y: b.y, z: b.z } });
    else live.push(b);
  }
  return { bats: live, impacts };
}

export function parseSeaPacket(raw:unknown):SeaPacket|null{
  if(!raw||typeof raw!=='object')return null;const p=raw as SeaPacket;if(p.v!==1||!Array.isArray(p.hits)||p.hits.length>8)return null;
  if(p.hits.some(h=>!point(h)||(h.y!==undefined&&!finite(h.y))||!finite(h.seq)||!Number.isInteger(h.seq)||!finite(h.damage)||h.damage<0||h.damage>300||!finite(h.radius)||h.radius<0||h.radius>6||!(h.monster===null||finite(h.monster))||(h.cut!==undefined&&!finite(h.cut))))return null;
  if(p.request&&(!Array.isArray(p.request)||p.request.length!==2||!finite(p.request[0])||!Number.isInteger(p.request[0])||!['kraken','leviathan'].includes(p.request[1])))return null;
  const m=p.monster;
  if(m&&(!point(m)||!finite(m.id)||!finite(m.heading)||!['kraken','leviathan'].includes(m.kind)||!['warning','surface','dive','dying'].includes(m.phase)||!finite(m.age)||!finite(m.hp)||m.hp<0||m.hp>SEA_MONSTER_HP[m.kind]||!Array.isArray(m.limbs)||m.limbs.length!==(m.kind==='kraken'?8:0)||m.limbs.some(h=>!finite(h)||h<0||h>TENTACLE_HP)||!finite(m.attack)||!finite(m.grabTime)||!(m.grabbed===null||finite(m.grabbed))||!(m.killer===null||finite(m.killer))||!(m.pilot===undefined||m.pilot===null||finite(m.pilot))))return null;
  if(p.pilot&&(!Array.isArray(p.pilot)||p.pilot.length!==2||!finite(p.pilot[0])||!Number.isInteger(p.pilot[0])||!['kraken','leviathan'].includes(p.pilot[1])))return null;
  if(p.steer&&(!point(p.steer)||!finite(p.steer.heading)))return null;
  if(p.attack&&(!Array.isArray(p.attack)||p.attack.length!==3||!p.attack.every(finite)||!Number.isInteger(p.attack[0])||Math.abs(p.attack[1])>10000||Math.abs(p.attack[2])>10000))return null;
  if(p.navy&&(!Array.isArray(p.navy)||p.navy.length>16||p.navy.some(n=>!point(n)||![n.id,n.owner,n.heading,n.hp,n.cooldown].every(finite)||n.hp<0||n.hp>400||typeof n.air!=='boolean')))return null;
  if(p.events&&(!Array.isArray(p.events)||p.events.length>16||p.events.some(e=>!point(e)||![e.id,e.owner,e.fromX,e.fromZ,e.at].every(finite)||(e.fromY!==undefined&&!finite(e.fromY))||!['shell','wave','grab','sink','defeat'].includes(e.kind)||(e.monster!==undefined&&!['kraken','leviathan'].includes(e.monster))||(e.cut!==undefined&&typeof e.cut!=='boolean')||(e.bat!==undefined&&typeof e.bat!=='boolean')||(e.y!==undefined&&!finite(e.y)))))return null;
  if(p.bats&&(!Array.isArray(p.bats)||p.bats.length>BAT_MAX*2||p.bats.some(b=>!point(b)||![b.id,b.y,b.hp,b.target,b.circle,b.heading].every(finite)||b.hp<0||b.hp>BAT_HP)))return null;
  if(p.processed&&(!Array.isArray(p.processed)||p.processed.length>128||p.processed.some(a=>!Array.isArray(a)||a.length!==3||!a.every(finite))))return null;
  if(p.respawns&&(!Array.isArray(p.respawns)||p.respawns.length>128||p.respawns.some(a=>!Array.isArray(a)||a.length!==2||!a.every(finite))))return null;
  if(p.natural&&(!finite(p.natural.day)||!Array.isArray(p.natural.used)||p.natural.used.length>2||!p.natural.used.every(finite)))return null;
  return {bats:p.bats,natural:p.natural,respawns:p.respawns,processed:p.processed,v:1,pilot:p.pilot,steer:p.steer,attack:p.attack,request:p.request,hits:p.hits,monster:p.monster,navy:p.navy,events:p.events,host:p.host===true};
}

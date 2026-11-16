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
export interface SeaTarget extends Point { id:number; stars:number; atSea:boolean; boat:boolean }
export interface NavyBoat extends Point {id:number;owner:number;heading:number;hp:number;air:boolean;cooldown:number}
export interface SeaEvent extends Point {id:number;kind:'shell'|'wave'|'grab'|'sink'|'defeat';owner:number;fromX:number;fromZ:number;fromY?:number;at:number;monster?:SeaMonsterKind}
export interface SeaHit extends Point {y?:number;seq:number;damage:number;radius:number;monster:number|null}
export interface SeaPilotPose extends Point {heading:number}
export interface SeaPacket {v:1;pilot?:[number,SeaMonsterKind];steer?:SeaPilotPose;attack?:[number,number,number];request?:[number,SeaMonsterKind];hits:SeaHit[];monster?:SeaMonster|null;navy?:NavyBoat[];events?:SeaEvent[];host?:boolean;processed?:[number,number,number][];respawns?:[number,number][];natural?:{day:number;used:number[]}}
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
  const target=sea.reduce<SeaTarget|null>((best,t)=>!best||Math.hypot(t.x-n.x,t.z-n.z)<Math.hypot(best.x-n.x,best.z-n.z)?t:best,null);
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
      else if(d<16)actions.push({kind:n.kind==='kraken'?'wave':'shell',owner:target.id,x:target.x,z:target.z});
    }
  }
  return {monster:n,actions};
}
const hash=(n:number)=>{n=Math.imul(n^(n>>>16),0x45d9f3b);return (n^(n>>>16))>>>0;};
export function seaAppearances(day:number):number[]{const seed=hash(day+71831),count=seed%3;return Array.from({length:count},(_,i)=>240+(hash(seed+i*137)%1050)).sort((a,b)=>a-b);}
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<1e16;
const point=(p:unknown):p is Point=>!!p&&typeof p==='object'&&finite((p as Point).x)&&finite((p as Point).z)&&Math.abs((p as Point).x)<10000&&Math.abs((p as Point).z)<10000;
export function parseSeaPacket(raw:unknown):SeaPacket|null{
  if(!raw||typeof raw!=='object')return null;const p=raw as SeaPacket;if(p.v!==1||!Array.isArray(p.hits)||p.hits.length>8)return null;
  if(p.hits.some(h=>!point(h)||(h.y!==undefined&&!finite(h.y))||!finite(h.seq)||!Number.isInteger(h.seq)||!finite(h.damage)||h.damage<0||h.damage>300||!finite(h.radius)||h.radius<0||h.radius>6||!(h.monster===null||finite(h.monster))))return null;
  if(p.request&&(!Array.isArray(p.request)||p.request.length!==2||!finite(p.request[0])||!Number.isInteger(p.request[0])||!['kraken','leviathan'].includes(p.request[1])))return null;
  const m=p.monster;
  if(m&&(!point(m)||!finite(m.id)||!finite(m.heading)||!['kraken','leviathan'].includes(m.kind)||!['warning','surface','dive','dying'].includes(m.phase)||!finite(m.age)||!finite(m.hp)||m.hp<0||m.hp>SEA_MONSTER_HP[m.kind]||!Array.isArray(m.limbs)||m.limbs.length!==(m.kind==='kraken'?8:0)||m.limbs.some(h=>!finite(h)||h<0||h>TENTACLE_HP)||!finite(m.attack)||!finite(m.grabTime)||!(m.grabbed===null||finite(m.grabbed))||!(m.killer===null||finite(m.killer))||!(m.pilot===undefined||m.pilot===null||finite(m.pilot))))return null;
  if(p.pilot&&(!Array.isArray(p.pilot)||p.pilot.length!==2||!finite(p.pilot[0])||!Number.isInteger(p.pilot[0])||!['kraken','leviathan'].includes(p.pilot[1])))return null;
  if(p.steer&&(!point(p.steer)||!finite(p.steer.heading)))return null;
  if(p.attack&&(!Array.isArray(p.attack)||p.attack.length!==3||!p.attack.every(finite)||!Number.isInteger(p.attack[0])||Math.abs(p.attack[1])>10000||Math.abs(p.attack[2])>10000))return null;
  if(p.navy&&(!Array.isArray(p.navy)||p.navy.length>16||p.navy.some(n=>!point(n)||![n.id,n.owner,n.heading,n.hp,n.cooldown].every(finite)||n.hp<0||n.hp>400||typeof n.air!=='boolean')))return null;
  if(p.events&&(!Array.isArray(p.events)||p.events.length>16||p.events.some(e=>!point(e)||![e.id,e.owner,e.fromX,e.fromZ,e.at].every(finite)||(e.fromY!==undefined&&!finite(e.fromY))||!['shell','wave','grab','sink','defeat'].includes(e.kind)||(e.monster!==undefined&&!['kraken','leviathan'].includes(e.monster)))))return null;
  if(p.processed&&(!Array.isArray(p.processed)||p.processed.length>128||p.processed.some(a=>!Array.isArray(a)||a.length!==3||!a.every(finite))))return null;
  if(p.respawns&&(!Array.isArray(p.respawns)||p.respawns.length>128||p.respawns.some(a=>!Array.isArray(a)||a.length!==2||!a.every(finite))))return null;
  if(p.natural&&(!finite(p.natural.day)||!Array.isArray(p.natural.used)||p.natural.used.length>2||!p.natural.used.every(finite)))return null;
  return {natural:p.natural,respawns:p.respawns,processed:p.processed,v:1,pilot:p.pilot,steer:p.steer,attack:p.attack,request:p.request,hits:p.hits,monster:p.monster,navy:p.navy,events:p.events,host:p.host===true};
}

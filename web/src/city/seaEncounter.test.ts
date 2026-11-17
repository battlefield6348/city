import {describe,it,expect} from 'vitest';
import {type Beach,sandAt,shoreAt} from './beach';
import {damageSeaMonster,keepSea,limbAt,NAVY_HIT,NAVY_SCATTER,navyFor,navyScatter,parseSeaPacket,pilotAttack,spawnPilotMonster,PILOT_REACH,seaAppearances,spawnSeaMonster,stepSeaMonster} from './seaEncounter';
const beach={out:{x:0,z:1},sand:0,shore:12} as Beach;
describe('海軍與海怪規則',()=>{
  it('海軍依共用星數配置，三星另有一架直升機',()=>{expect(navyFor(0)).toEqual({boats:0,heli:0});expect(navyFor(1)).toEqual({boats:1,heli:0});expect(navyFor(3)).toEqual({boats:3,heli:1});});
  it('每天確定性產生0～2次自然出現，分頁一致',()=>{for(let d=0;d<100;d++){const a=seaAppearances(d);expect(a).toEqual(seaAppearances(d));expect(a.length).toBeLessThanOrEqual(2);for(const m of a)expect(m).toBeGreaterThanOrEqual(240);}});
  it('四個海岸方向都把海怪留在海上',()=>{for(const out of [{x:0,z:1},{x:0,z:-1},{x:1,z:0},{x:-1,z:0}]){const b={...beach,out};const p=keepSea(b,{x:-out.x*100,z:-out.z*100});const u=-p.x*out.z+p.z*out.x;expect(p.x*out.x+p.z*out.z).toBeGreaterThan(shoreAt(b,u)+9.9);expect(p.x*out.x+p.z*out.z).toBeGreaterThan(sandAt(b,u));}});
  it('10秒預警不可受傷，且不攻擊陸地目標',()=>{const m=spawnSeaMonster('kraken',123,{x:0,z:30},beach);expect(damageSeaMonster(m,{seq:1,x:m.x,z:m.z,damage:300,radius:6,monster:m.id},1)).toBe(m);const r=stepSeaMonster(m,9,[{id:1,x:0,z:0,atSea:false,boat:false,stars:0}],beach);expect(r.monster?.phase).toBe('warning');expect(r.actions).toEqual([]);});
  it('巨妖須打斷全部8隻觸手才可傷到本體',()=>{let m=spawnSeaMonster('kraken',123,{x:0,z:30},beach);m={...m,phase:'surface',age:11};const hit={seq:1,x:m.x,z:m.z,damage:300,radius:0.3,monster:m.id};expect(damageSeaMonster(m,hit,1).hp).toBe(m.hp);for(let i=0;i<8;i++)m=damageSeaMonster(m,{...hit,...limbAt(m,i)},1);expect(m.limbs.every(h=>h===0)).toBe(true);const after=damageSeaMonster(m,hit,1);expect(after.hp).toBe(m.hp-300);});
  it('打斷觸手可解除纏船，利維坦潛水免傷、浮出可傷',()=>{let m=spawnSeaMonster('kraken',1,{x:0,z:30},beach);m={...m,phase:'surface',grabbed:7,grabTime:3};expect(damageSeaMonster(m,{seq:1,...limbAt(m,0),damage:1,radius:1,monster:1},7).grabbed).toBe(7);expect(damageSeaMonster(m,{seq:1,...limbAt(m,0),damage:300,radius:1,monster:1},7).grabbed).toBe(null);const l={...spawnSeaMonster('leviathan',2,{x:0,z:30},beach),phase:'dive' as const};const hit={seq:2,x:l.x,z:l.z,damage:300,radius:5,monster:2};expect(damageSeaMonster(l,hit,7)).toBe(l);expect(damageSeaMonster({...l,phase:'surface'},hit,7).hp).toBe(l.hp-300);});
  it('利維坦浮出會產生大浪，海怪不追陸上目標',()=>{const l={...spawnSeaMonster('leviathan',2,{x:0,z:30},beach),phase:'dive' as const,age:18.9};const r=stepSeaMonster(l,0.2,[],beach);expect(r.monster?.phase).toBe('surface');expect(r.actions[0]?.kind).toBe('wave');expect(r.monster?.x).toBe(l.x);});
  it('同步接受真實時間戳，拒收壞血量、過量事件和不合法請求',()=>{const m=spawnSeaMonster('kraken',Date.now(),{x:0,z:30},beach);const p={v:1,host:true,monster:m,hits:[],navy:[],events:[],processed:[[1,2,3]]};expect(parseSeaPacket(p)?.monster?.id).toBe(m.id);expect(parseSeaPacket({...p,monster:{...m,hp:1e8}})).toBeNull();expect(parseSeaPacket({...p,request:[1,'godzilla']})).toBeNull();expect(parseSeaPacket({...p,hits:Array(9).fill({})})).toBeNull();});
  it('海軍砲彈落點在半徑內散開，站著不動約三成打中',()=>{let hit=0;let seed=1;const random=()=>((seed=seed*16807%2147483647)-1)/2147483646;for(let i=0;i<4000;i++){const p=navyScatter({x:5,z:5},random);const d=Math.hypot(p.x-5,p.z-5);expect(d).toBeLessThanOrEqual(NAVY_SCATTER+1e-9);if(d<NAVY_HIT)hit++;}expect(hit/4000).toBeGreaterThan(0.25);expect(hit/4000).toBeLessThan(0.45);});
  it('自己變的海怪就地浮出、不預警、不自己追人',()=>{const m=spawnPilotMonster('kraken',5,{x:3,z:40},beach,9);expect(m.phase).toBe('surface');expect(m.pilot).toBe(9);const r=stepSeaMonster(m,1,[{id:1,x:3,z:60,atSea:true,boat:true,stars:0}],beach);expect(r.monster?.x).toBe(m.x);expect(r.monster?.z).toBe(m.z);expect(r.actions).toEqual([]);});
  it('操控的人左鍵：巨妖纏住附近的船、利維坦對附近的人噴水柱，有冷卻、打不超過攻擊距離',()=>{const t={id:1,x:3,z:50,atSea:true,boat:true,stars:0};const k=spawnPilotMonster('kraken',5,{x:3,z:40},beach,9);const r=pilotAttack(k,{x:3,z:50},[t]);expect(r.actions).toEqual([{kind:'grab',owner:1,x:3,z:50}]);expect(pilotAttack(r.monster,{x:3,z:50},[t]).actions).toEqual([]);const l=spawnPilotMonster('leviathan',6,{x:3,z:40},beach,9);expect(pilotAttack(l,{x:3,z:50},[t]).actions[0]).toMatchObject({kind:'shell',owner:1});const far=pilotAttack(l,{x:3,z:400},[]).actions[0]!;expect(Math.hypot(far.x-l.x,far.z-l.z)).toBeCloseTo(PILOT_REACH.leviathan,5);});
  it('同步驗證操控欄位',()=>{const ok={v:1,hits:[],pilot:[1,'kraken'],steer:{x:1,z:2,heading:0},attack:[2,1,2]};expect(parseSeaPacket(ok)?.steer).toEqual({x:1,z:2,heading:0});expect(parseSeaPacket({...ok,pilot:[1,'godzilla']})).toBeNull();expect(parseSeaPacket({...ok,steer:{x:1,z:2,heading:NaN}})).toBeNull();expect(parseSeaPacket({...ok,attack:[1.5,1,2]})).toBeNull();});
});
import {BAT_ALT,BAT_HP,leadAim,MAX_LEAD,MONSTER_REACH,MONSTER_SHELL_FLY,shellAt,stepBats,type SeaBat,type SeaEvent} from './seaEncounter';
describe('防空參與（吐彈、怪蝠）',()=>{
  const ev=(o:Partial<SeaEvent>):SeaEvent=>({id:1,kind:'shell',owner:1,x:20,z:0,fromX:0,fromZ:0,fromY:0,at:10,monster:'leviathan',...o});
  it('海怪吐彈飛 MONSTER_SHELL_FLY 秒、中間最高；出手前與落地後沒有位置；怪蝠撞的沒有弧線',()=>{
    const e=ev({});expect(shellAt(e,10-MONSTER_SHELL_FLY-0.01,0)).toBeNull();expect(shellAt(e,10.01,0)).toBeNull();
    const mid=shellAt(e,10-MONSTER_SHELL_FLY/2,0)!;expect(mid.x).toBeCloseTo(10);expect(mid.y).toBeGreaterThan(9);
    expect(shellAt(ev({bat:true}),9.9,0)).toBeNull();expect(shellAt(ev({kind:'wave'}),9,0)).toBeNull();
  });
  it('怪蝠先在目標上空繞，繞完俯衝撞上；海怪不在就散掉',()=>{
    const m={...spawnSeaMonster('kraken',1,{x:0,z:30},beach),phase:'surface' as const};
    const t=[{id:7,x:0,z:60,atSea:true,boat:true,stars:0}];
    let bats:SeaBat[]=[{id:1,x:m.x,y:3,z:m.z,hp:BAT_HP,target:-1,circle:2,heading:0}];
    let hits=0,top=0;
    for(let i=0;i<200&&bats.length;i++){const r=stepBats(bats,m,t,0.05,0);bats=r.bats;hits+=r.impacts.length;if(bats[0])top=Math.max(top,bats[0].y);if(r.impacts[0])expect(r.impacts[0].owner).toBe(7);}
    expect(hits).toBe(1);expect(top).toBeGreaterThan(BAT_ALT-1);
    expect(stepBats([{id:2,x:0,y:9,z:0,hp:BAT_HP,target:-1,circle:5,heading:0}],null,t,0.05,0).bats).toEqual([]);
  });
  it('封包：怪蝠、cut 驗證',()=>{
    const ok={v:1,hits:[{x:0,z:0,seq:1,damage:0,radius:0,monster:null,cut:5}],bats:[{id:1,x:0,y:9,z:0,hp:30,target:2,circle:1,heading:0}]};
    expect(parseSeaPacket(ok)?.bats?.length).toBe(1);
    expect(parseSeaPacket({...ok,bats:[{...ok.bats[0],hp:999}]})).toBeNull();
    expect(parseSeaPacket({...ok,hits:[{...ok.hits[0],cut:'x'}]})).toBeNull();
  });
});
describe('海怪打陸上、空中的人（2026-11-17）',()=>{
  it('範圍內的陸上、空中目標吐彈並帶落點高度，太遠的不打',()=>{
    const m={...spawnSeaMonster('kraken',8,{x:0,z:30},beach),phase:'surface' as const,age:20,attack:0};
    const near=stepSeaMonster(m,0.1,[{id:4,x:m.x+30,z:m.z,atSea:false,boat:false,stars:0,y:20}],beach);
    expect(near.actions).toEqual([{kind:'shell',owner:4,x:m.x+30,z:m.z,y:20}]);
    const far=stepSeaMonster(m,0.1,[{id:4,x:m.x+MONSTER_REACH+5,z:m.z,atSea:false,boat:false,stars:0,y:0}],beach);
    expect(far.actions).toEqual([]);
  });
  it('怪蝠俯衝到空中目標的高度',()=>{
    const m={...spawnSeaMonster('kraken',8,{x:0,z:30},beach),phase:'surface' as const};
    let bats:SeaBat[]=[{id:1,x:m.x,y:9,z:m.z,hp:BAT_HP,target:-1,circle:0,heading:0}],hit=null;
    for(let i=0;i<400&&!hit;i++){const r=stepBats(bats,m,[{id:3,x:m.x+20,z:m.z,atSea:false,boat:false,stars:0,y:15}],0.05,0);bats=r.bats;hit=r.impacts[0]??null;}
    expect(hit).toMatchObject({owner:3,y:15});
  });
});
describe('吐彈瞄提前量（2026-11-17）',()=>{
  it('照速度瞄飛到時的位置，太快的照 MAX_LEAD 截',()=>{
    const t={id:1,x:0,z:0,y:20,atSea:false,boat:false,stars:0,vx:10,vy:-1,vz:0};
    expect(leadAim(t)).toEqual({x:10*MONSTER_SHELL_FLY,z:0,y:20-MONSTER_SHELL_FLY});
    const fast=leadAim({...t,vx:1000});
    expect(Math.hypot(fast.x,fast.z)).toBeCloseTo(MAX_LEAD,5);
    expect(leadAim({...t,vx:undefined,vy:undefined,vz:undefined})).toEqual({x:0,z:0,y:20});
  });
});
describe('怪蝠自殺式追撞空中目標（2026-11-17）',()=>{
  it('不繞圈直接追，追得上極速 30 的戰鬥機；海怪不對空中目標吐彈',()=>{
    const m={...spawnSeaMonster('kraken',8,{x:0,z:30},beach),phase:'surface' as const,age:20,attack:0};
    let bats:SeaBat[]=[{id:1,x:m.x,y:3,z:m.z,hp:BAT_HP,target:-1,circle:6,heading:0}],hit=null,x=m.x+10;
    for(let i=0;i<200&&!hit;i++){x+=30*0.05;const r=stepBats(bats,m,[{id:5,x,z:m.z,y:25,air:true,atSea:false,boat:false,stars:0}],0.05,0);bats=r.bats;hit=r.impacts[0]??null;}
    expect(hit).toMatchObject({owner:5,y:25});
    expect(stepSeaMonster(m,0.1,[{id:5,x:m.x+20,z:m.z,y:25,air:true,atSea:false,boat:false,stars:0}],beach).actions).toEqual([]);
  });
  it('有空中目標時優先追它',()=>{
    const m={...spawnSeaMonster('kraken',8,{x:0,z:30},beach),phase:'surface' as const};
    const r=stepBats([{id:1,x:m.x,y:9,z:m.z,hp:BAT_HP,target:-1,circle:3,heading:0}],m,[{id:2,x:m.x+3,z:m.z,atSea:true,boat:true,stars:0},{id:6,x:m.x+30,z:m.z,y:20,air:true,atSea:false,boat:false,stars:0}],0.05,0);
    expect(r.bats[0]?.target).toBe(6);
  });
});

import {describe,it,expect} from 'vitest';
import {offsetPose} from './overtake';
import {buildGraph,pointOnRoute,type Road} from './roads';
import {HopService,quote,type Member,type HopWorld} from './service';
const point=(x:number,z:number)=>({x,y:0,z});
const road=(id:string,x:number,z:number,a:number,b:number):Road=>({id,points:[point(x,z),point(a,b)],width:2.4,speed:3});
function setup(){const graph=buildGraph([road('n',0,0,80,0),road('e',80,0,80,80),road('s',80,80,0,80),road('w',0,80,0,0)]);const world:HopWorld={graph,destinations:[{id:'home',name:'住家',entry:point(76,70)},{id:'office',name:'OFFICE',entry:point(4,65)}],origin:p=>p,safeWalk:()=>true,redLight:()=>false};return new HopService(world);}
const member=(user=1):Member=>({user,connection:user,position:point(12,2),available:true});
describe('Hop authority and journey',()=>{
 it('allocates one ride for retries and rejects boarding another user’s car',()=>{
  const s=setup(),m=member();expect(s.command(m,{nonce:'a',action:'request',destination:'home'},[m])).toBeNull();
  s.command(m,{nonce:'a',action:'request',destination:'home'},[m]);s.command(m,{nonce:'b',action:'request',destination:'home'},[m]);expect(s.rides).toHaveLength(1);
  expect(s.command(member(2),{nonce:'c',action:'board',ride:s.rides[0]!.id},[m])).toBeTruthy();
 });
 it('actually drives to pickup, waits for boarding, drives to destination and only then allows exit',()=>{
  const s=setup(),m=member();s.command(m,{nonce:'a',action:'request',destination:'home'},[m]);const r=s.rides[0]!;
  for(let i=0;i<3000&&r.phase==='PICKUP_EN_ROUTE';i++){const prior={...r.pose};s.step(.1,[m],[]);expect(Math.hypot(r.pose.x-prior.x,r.pose.z-prior.z)).toBeLessThan(.36);}
  expect(r.phase).toBe('WAITING_PASSENGER');const p={...r.pose};s.step(1,[m],[]);expect(r.pose).toEqual(p);
  m.position={...r.pickup.walk};expect(s.command(m,{nonce:'b',action:'board',ride:r.id},[m])).toBeNull();
  expect(s.command(m,{nonce:'c',action:'exit',ride:r.id},[m])).toBeTruthy();
  for(let i=0;i<3000&&r.phase==='IN_TRANSIT';i++)s.step(.1,[m],[]);
  expect(r.phase).toBe('ARRIVED');expect(s.command(m,{nonce:'d',action:'exit',ride:r.id},[m])).toBeNull();expect(r.phase).toBe('COMPLETED');
 });
 it('has independent rides and transfers simulation to the next authority using compact snapshots',()=>{
  const s=setup(),a=member(),b={...member(2),position:point(2,65)};
  expect(s.command(a,{nonce:'a',action:'request',destination:'home'},[a,b])).toBeNull();
  expect(s.command(b,{nonce:'b',action:'request',destination:'home'},[a,b])).toBeNull();expect(s.rides).toHaveLength(2);
  s.step(2,[a,b],[]);const wire=s.snapshot();expect(JSON.stringify(wire).length).toBeLessThan(16000);
  const next=setup();expect(next.apply(wire)).toBe(true);expect(next.rides.map(r=>r.id)).toEqual(s.rides.map(r=>r.id));
  const prior=next.rides[0]!.travel;next.step(.1,[a,b],[]);expect(next.rides[0]!.travel).toBeGreaterThanOrEqual(prior);
  expect(next.apply({signature:wire.signature,sequence:100,rides:[{id:'bad',pose:{x:NaN}}]})).toBe(false);
 });
 it('cleans wait timeouts, preserves reconnected identity, and stops for real obstacles',()=>{
  const s=setup(),m=member();s.command(m,{nonce:'a',action:'request',destination:'home'},[m]);const r=s.rides[0]!;
  const pos={...r.pose};s.world.redLight=()=>true;s.step(2,[m],[]);expect(r.pose.x).toBeCloseTo(pos.x);expect(r.pose.z).toBeCloseTo(pos.z);
  s.world.redLight=()=>false;for(let i=0;i<3000&&r.phase==='PICKUP_EN_ROUTE';i++)s.step(.1,[m],[]);
  expect(r.phase).toBe('WAITING_PASSENGER');s.step(5,[],[]);s.step(.1,[{...m,connection:42}],[]);expect(r.connection).toBe(42);
  s.step(151,[m],[]);expect(r.phase).toBe('CANCELLED');
 });
 it('returns no quote for nonexistent destinations and blocks mutually exclusive activities',()=>{
  const s=setup(),m=member();expect(quote(s.world,m.position,'missing')).toBeNull();
  expect(s.command({...m,available:false},{nonce:'a',action:'request',destination:'home'},[m])).toContain('先結束');expect(s.rides).toHaveLength(0);
 });
 it('does not mistake a curb post beside the actual turn-in path for a blockage',()=>{
  const s=setup(),m=member();s.command(m,{nonce:'a',action:'request',destination:'home'},[m]);const r=s.rides[0]!;
  const post={x:r.pickup.car.x-.4,y:0,z:r.pickup.car.z+.45,radius:0,box:{minX:r.pickup.car.x-.44,maxX:r.pickup.car.x-.36,minZ:r.pickup.car.z+.41,maxZ:r.pickup.car.z+.49}};
  for(let i=0;i<5000&&r.phase==='PICKUP_EN_ROUTE';i++)s.step(.1,[m],[post]);
  expect(r.phase).toBe('WAITING_PASSENGER');
 });
 it('fails a blocked road and releases an absent passenger after the reconnect grace period',()=>{
  const s=setup(),m=member();s.command(m,{nonce:'a',action:'request',destination:'home'},[m]);const r=s.rides[0]!;
  s.step(31,[],[]);expect(r.phase).toBe('FAILED');expect(r.reason).toContain('連線中斷');
  const t=setup();t.command(m,{nonce:'b',action:'request',destination:'home'},[m]);const car=t.rides[0]!;
  const obstacle={...car.pose,radius:1};for(let i=0;i<770;i++)t.step(.1,[m],[obstacle]);
  expect(car.phase).toBe('FAILED');expect(car.reason).toContain('道路持續受阻');
 });

 it('accepts a newly elected authority with an older revision once, while rejecting old packets from the same authority',()=>{
  const source=setup(),m=member();source.command(m,{nonce:'a',action:'request',destination:'home'},[m]);const wire=source.snapshot();
  const client=setup();client.sequence=wire.sequence+2;
  expect(client.apply(wire)).toBe(false);expect(client.apply(wire,true)).toBe(true);
  expect(client.forUser(m.user)?.id).toBe(source.forUser(m.user)?.id);
  expect(client.apply({...wire,sequence:wire.sequence-1})).toBe(false);
 });

 it('retains request idempotency after a vehicle has returned to the pool and through host transfer',()=>{
  const s=setup(),m=member();s.command(m,{nonce:'a',action:'request',destination:'home'},[m]);
  s.rides=[];const next=setup();expect(next.apply(s.snapshot())).toBe(true);
  next.command(m,{nonce:'a',action:'request',destination:'home'},[m]);expect(next.rides).toHaveLength(0);
 });

 it('ends a retained ride when the passenger dies rather than leaving a locked seat',()=>{
  const s=setup(),m=member();s.command(m,{nonce:'a',action:'request',destination:'home'},[m]);
  s.step(.1,[{...m,alive:false}],[]);expect(s.rides[0]!.phase).toBe('FAILED');
 });

 it('preserves the chosen vehicle class and its faster real route through authority transfer',()=>{
  const s=setup(),m=member();const normal=s.preview(m,'home',[m])!;
  s.command(m,{nonce:'fast',action:'request',destination:'home',tier:'uncle'},[m]);
  expect(s.rides[0]!.tier).toBe('uncle');expect(s.rides[0]!.trip.seconds).toBeLessThan(normal.trip.seconds*.8);
  const next=setup();expect(next.apply(s.snapshot())).toBe(true);expect(next.rides[0]!.trip.seconds).toBeCloseTo(s.rides[0]!.trip.seconds);
 });
 it.each([['clear',false],['rain',true],['snow',true]] as const)('uses host weather %s for a single forced trip-ending crash', (weather,crashes)=>{
  const s=setup(),m=member();s.world.weather=()=>weather;
  s.command(m,{nonce:'fast',action:'request',destination:'home',tier:'uncle'},[m]);const r=s.rides[0]!;
  for(let i=0;i<4000&&r.phase==='PICKUP_EN_ROUTE';i++)s.step(.1,[m],[]);
  m.position=r.pickup.walk;s.command(m,{nonce:'board',action:'board',ride:r.id},[m]);
  r.crashRoll=.3;r.crashAt=r.trip.length*.4;
  for(let i=0;i<4000&&r.phase==='IN_TRANSIT';i++)s.step(.1,[m],[]);
  expect(r.crashed).toBe(crashes);expect(r.phase).toBe(crashes?'FAILED':'ARRIVED');
  if(crashes){const p={...r.pose};s.step(1,[m],[]);expect(r.pose).toEqual(p);expect(r.departing).toBe(true);s.step(3,[m],[]);for(let i=0;i<30;i++)s.step(.1,[m],[]);expect(r.travel).toBeGreaterThan(0);expect(r.speed).toBeLessThanOrEqual(1.5);}
 });

 it('does not apply overtaking offset twice when leaving after a crash',()=>{
  const s=setup(),m=member();s.command(m,{nonce:'swerve',action:'request',destination:'home',tier:'uncle'},[m]);const r=s.rides[0]!;
  for(let i=0;i<4000&&r.phase==='PICKUP_EN_ROUTE';i++)s.step(.1,[m],[]);
  m.position=r.pickup.walk;s.command(m,{nonce:'board',action:'board',ride:r.id},[m]);
  r.travel=10;r.swerve=-.7;r.pose=offsetPose(pointOnRoute(r.plan,10),r.swerve);r.crashAt=10;r.crashRoll=0;
  s.step(.1,[m],[]);expect(r.crashed).toBe(true);expect(r.swerve).toBe(0);
  s.step(3,[m],[]);const before={...r.pose};s.step(.1,[m],[]);
  expect(Math.hypot(r.pose.x-before.x,r.pose.z-before.z)).toBeLessThan(.16);
 });

});

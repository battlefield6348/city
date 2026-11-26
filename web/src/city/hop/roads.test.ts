import { describe,it,expect } from 'vitest';
import { buildGraph,nearestStop,route,pointOnRoute,routeSpeed,type Road } from './roads';
const road=(id:string,x1:number,z1:number,x2:number,z2:number,y=0):Road=>({id,width:2.4,speed:3,points:[{x:x1,z:z1,y},{x:x2,z:z2,y}]});
describe('Hop real road routing',()=>{
 it('splits a T junction in the middle of a road and follows the right-hand lane through it',()=>{
  const graph=buildGraph([road('street',0,0,30,0),road('branch',15,0,15,30)]);
  const a=nearestStop(graph,{x:4,y:0,z:2})!,b=nearestStop(graph,{x:17,y:0,z:25})!;
  const plan=route(graph,a,b)!;
  expect(plan).not.toBeNull();expect(plan.length).toBeGreaterThan(30);
  expect(pointOnRoute(plan,plan.length).x).toBeCloseTo(b.car.x);expect(pointOnRoute(plan,plan.length).z).toBeCloseTo(b.car.z);
  for(let s=0;s<plan.length;s+=.1){const p=pointOnRoute(plan,s);expect(Math.min(Math.abs(p.z),Math.abs(p.x-15))).toBeLessThan(1.21);}
 });
 it('does not connect a bridge and the street below it or invent a path across a gap',()=>{
  const graph=buildGraph([road('ground',0,0,30,0),road('bridge',15,-20,15,20,3)]);
  expect(route(graph,nearestStop(graph,{x:4,y:0,z:2})!,nearestStop(graph,{x:17,y:3,z:15})!)).toBeNull();
 });
 it('puts passengers on the curb and rejects unsafe or unreachable pickup places',()=>{
  const graph=buildGraph([road('street',0,0,30,0)]);
  expect(nearestStop(graph,{x:15,y:0,z:2})?.walk.z).toBeGreaterThan(1.2);
  expect(nearestStop(graph,{x:15,y:0,z:2},()=>false)).toBeNull();
  expect(nearestStop(graph,{x:15,y:0,z:100})).toBeNull();
 });
 it('supports coincident road endpoints without creating zero-length edges',()=>{
  const graph=buildGraph([road('a',0,0,10,0),road('b',10,0,20,0)]);
  expect(graph.edges.every(e=>e.length>0)).toBe(true);
  expect(route(graph,nearestStop(graph,{x:3,y:0,z:2})!,nearestStop(graph,{x:17,y:0,z:2})!)).not.toBeNull();
 });
 it('does not make an immediate U-turn at a multi-arm intersection',()=>{
  const g=buildGraph([road('street',0,0,30,0),road('branch',15,0,15,30)]);
  const a=nearestStop(g,{x:4,y:0,z:2})!,b=nearestStop(g,{x:4,y:0,z:-2})!,plan=route(g,a,b)!;
  expect(plan).not.toBeNull();expect(plan.points.some(p=>p.x>20||p.z>20)).toBe(true);
 });

 it('keeps long straights at cruise speed and turns continuously across sample joins',()=>{
  const g=buildGraph([road('straight',0,0,60,0),road('turn',60,0,60,60)]),plan=route(g,nearestStop(g,{x:5,y:0,z:2})!,nearestStop(g,{x:58,y:0,z:50})!)!;
  expect(pointOnRoute(plan,20).speed).toBe(3);expect(routeSpeed(plan,20)).toBe(3);
  let before=pointOnRoute(plan,1).heading,max=0;
  for(let s=1.01;s<plan.length-.1;s+=.01){const h=pointOnRoute(plan,s).heading;max=Math.max(max,Math.abs(Math.atan2(Math.sin(h-before),Math.cos(h-before))));before=h;}
  expect(max).toBeLessThan(.08);
 });

});

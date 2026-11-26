import {describe,it,expect} from 'vitest';
import {driftTarget,incidentFrame} from './presentation';
import {buildGraph,nearestStop,route} from './roads';
import type {Ride} from './service';
const g=buildGraph([{id:'a',width:3,speed:4,points:[{x:0,y:0,z:0},{x:30,y:0,z:0}]},{id:'b',width:3,speed:4,points:[{x:30,y:0,z:0},{x:30,y:0,z:30}]}]);
const plan=route(g,nearestStop(g,{x:4,y:0,z:2})!,nearestStop(g,{x:28,y:0,z:25})!)!;
const state={tier:'uncle',crashed:false,flashing:false,speed:3,plan,travel:5} satisfies Pick<Ride,'tier'|'crashed'|'flashing'|'speed'|'plan'|'travel'>;
describe('Hop incident and drift presentation',()=>{
 it('drifts only on an actual turn, not on a straight, normal ride or crashed car',()=>{
  expect(driftTarget(state)).toBeCloseTo(0);let largest=0,at=0;
  for(let s=3;s<plan.length-3;s+=.1){const a=Math.abs(driftTarget({...state,travel:s}));if(a>largest){largest=a;at=s;}}
  expect(largest).toBeGreaterThan(.2);expect(largest).toBeLessThanOrEqual(.36);
  expect(driftTarget({...state,travel:at,tier:'standard'})).toBe(0);expect(driftTarget({...state,travel:at,crashed:true})).toBe(0);
 });
 it('keeps the passenger in the foreground with a wider shoulder view',()=>{
  const passenger={x:0,y:0,z:-3},crew=[{x:0,y:0,z:0},{x:0,y:0,z:-16},{x:0,y:0,z:14}];
  const wide=incidentFrame(crew,0,1.6,70,passenger),narrow=incidentFrame(crew,0,.5,70,passenger);
  expect(Math.hypot(wide.camera.x-passenger.x,wide.camera.z-passenger.z)).toBeCloseTo(Math.hypot(2.8,.35));
  expect(wide.camera.z).toBeLessThan(passenger.z);expect(wide.look.z).toBeGreaterThan(passenger.z);
  expect(wide.camera.y).toBe(.75);expect(wide.fov).toBe(85);expect(narrow.fov).toBe(95);
 });
});

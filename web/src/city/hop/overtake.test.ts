import {it,expect} from 'vitest';
import {buildGraph,nearestStop,route,pointOnRoute} from './roads';
import {passingSide} from './overtake';
const graph=buildGraph([{id:'street',width:3,speed:3.4,points:[{x:0,y:0,z:0},{x:80,y:0,z:0}]}]);
const plan=route(graph,nearestStop(graph,{x:2,y:0,z:2})!,nearestStop(graph,{x:75,y:0,z:2})!)!;
it('flashes and takes a paved gap around a slower car',()=>{
 const p=pointOnRoute(plan,10),car={x:p.x+4,y:0,z:p.z,radius:.55};
 expect(passingSide(graph,plan,10,0,[car])).toEqual({side:-.7,flashing:true});
});
it('waits with flashing lamps when the gap is occupied',()=>{
 const p=pointOnRoute(plan,10),car={x:p.x+4,y:0,z:p.z,radius:.55};
 expect(passingSide(graph,plan,10,0,[car,{...car,z:car.z-.7}])).toEqual({side:0,flashing:true});
});
it('blocked uncle goes around on the paved road but never through cars',()=>{
 const p=pointOnRoute(plan,10),car={x:p.x+4,y:0,z:p.z,radius:.55},both=[car,{...car,z:car.z-.7},{...car,z:car.z+.7}];
 expect(passingSide(graph,plan,10,0,both).side).toBe(0);
 expect(Math.abs(passingSide(graph,plan,10,0,both,{eager:true}).side)).toBeGreaterThan(1);
 const wall=[-1.5,-1.1,-.7,0,.45,.85,1.25].map(k=>({x:car.x,y:0,z:car.z+k,radius:.55}));
 expect(passingSide(graph,plan,10,0,wall,{eager:true}).side).toBe(0);
});

it('finds a swept lateral gap when there is no room to begin a forward merge',()=>{
 const p=pointOnRoute(plan,10),cars=[-1.2,1.2].map(d=>({x:p.x+d,y:0,z:p.z,radius:.55}));
 expect(passingSide(graph,plan,10,0,cars,{eager:true}).side).toBe(0);
 expect(passingSide(graph,plan,10,0,cars,{eager:true,lateralFirst:true})).toEqual({side:-.7,flashing:true,lateral:true});
 const boxed=[...cars,{x:p.x,y:0,z:p.z-.7,radius:.55},{x:p.x,y:0,z:p.z+.7,radius:.55}];
 expect(passingSide(graph,plan,10,0,boxed,{eager:true,lateralFirst:true}).side).toBe(0);
});

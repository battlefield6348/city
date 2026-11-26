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

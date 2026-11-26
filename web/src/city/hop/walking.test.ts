import {describe,it,expect} from 'vitest';
import {walkReachable} from './walking';
describe('Hop walking access',()=>{
 it('cannot cross a thin wall between grid samples or stop inside a post',()=>{
  expect(walkReachable({x:-1,z:0},{x:1,z:0},[{minX:0,maxX:.4,minZ:-100,maxZ:100}])).toBe(false);
  expect(walkReachable({x:0,z:0},{x:2,z:0},[{minX:1.9,maxX:2.1,minZ:-.1,maxZ:.1}])).toBe(false);
 });
 it('can go around a short obstacle and rejects excessive walks',()=>{
  expect(walkReachable({x:-2,z:0},{x:2,z:0},[{minX:0,maxX:.4,minZ:-1,maxZ:1}])).toBe(true);
  expect(walkReachable({x:0,z:0},{x:41,z:0},[])).toBe(false);
 });
});

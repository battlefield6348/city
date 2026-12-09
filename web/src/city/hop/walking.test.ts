import {describe,it,expect} from 'vitest';
import {walkingPath, walkReachable} from './walking';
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

it('returns the bounded detour for drawing on the map', () => {
  const start = { x: -2, z: 0 };
  const end = { x: 2, z: 0 };
  const fence = { minX: 0, maxX: 0.4, minZ: -1, maxZ: 1 };
  const bounds = { minX: -3, maxX: 3, minZ: -2, maxZ: 2 };
  const path = walkingPath(start, end, [fence], bounds);
  expect(path?.[0]).toEqual(start);
  expect(path?.[path.length - 1]).toEqual(end);
  expect(path?.every(({ x, z }) => x < 0 || x > 0.4 || Math.abs(z) > 1)).toBe(true);
  expect(walkingPath(start, end, [fence], { ...bounds, minZ: -1, maxZ: 1 })).toBeNull();
});

import { expect, it } from 'vitest';
import { slideSeaBodies } from './swimCollision';
it('cannot swim through a tentacle even in a large movement step', () => {
 const p=slideSeaBodies({x:-4,z:0},{x:4,z:0},[{x:0,z:0,radius:1.4}],0.1);
 expect(p.x).toBeLessThan(-1.49);
});
it('slides along the edge and ejects a swimmer when a monster overlaps them', () => {
 const bodies=[{x:0,z:0,radius:1.4}];
 const p=slideSeaBodies({x:-2,z:0},{x:0,z:1},bodies,0.1);
 expect(Math.hypot(p.x,p.z)).toBeGreaterThanOrEqual(1.5);
 expect(p.z).toBeGreaterThan(0.5);
 const pushed=slideSeaBodies({x:0,z:0},{x:0,z:0},bodies,0.1);
 expect(Math.hypot(pushed.x,pushed.z)).toBeGreaterThan(1.5);
 expect(slideSeaBodies({x:0,z:0},{x:2,z:1},[],0.1)).toEqual({x:2,z:1});
});

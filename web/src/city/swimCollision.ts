import type { Point } from './walk';
export interface SeaBody extends Point { radius: number }
/** Small swept steps prevent crossing a narrow tentacle between rendered frames. */
export function slideSeaBodies(from: Point, to: Point, bodies: readonly SeaBody[], radius: number): Point {
  if (!bodies.length) return to;
  const steps=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/0.15));
  const dx=(to.x-from.x)/steps, dz=(to.z-from.z)/steps;
  let p={...from};
  for(let i=0;i<steps;i++) {
    const previous=p; p={x:p.x+dx,z:p.z+dz};
    for(let pass=0;pass<4;pass++) for(const body of bodies) {
      const r=body.radius+radius;
      let x=p.x-body.x,z=p.z-body.z,d=Math.hypot(x,z);
      if(d>=r)continue;
      if(d<1e-8){x=previous.x-body.x;z=previous.z-body.z;d=Math.hypot(x,z);if(d<1e-8){x=0;z=1;d=1;}}
      p={x:body.x+x/d*(r+0.001),z:body.z+z/d*(r+0.001)};
    }
  }
  return p;
}

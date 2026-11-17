import { expect, it } from 'vitest';
import * as THREE from 'three';
import { BeachTrails } from './beachTrails';
it('bounds marks and fades wet footprints faster, without retaining expired geometry', () => {
  const trails = new BeachTrails();
  for(let i=0;i<120;i++) trails.footprint({x:i,z:0},0,0,true,new THREE.Vector3(0,1,0));
  expect(trails.count).toBe(96);
  trails.update(8,()=>0); expect(trails.count).toBe(0);
  trails.footprint({x:0,z:0},0,0,false,new THREE.Vector3(0,1,0));
  trails.update(8,()=>0); expect(trails.count).toBe(1);
  trails.ripple({x:0,z:0},0);trails.update(0.1,()=>0.3);
  expect(trails.root.children[1]!.position.y).toBeCloseTo(0.315);
  trails.dispose();expect(trails.root.children).toHaveLength(0);
});

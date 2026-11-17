import { expect, it } from 'vitest';
import * as THREE from 'three';
import { applySwimPose, clearSwimPose } from './swimPose';
import { setSwimRing } from './swimRing';
it('layers alternating arm strokes, then restores the land animation', () => {
  const root = new THREE.Group();
  for (const name of ['torso','arm-left','arm-right','leg-left','leg-right']) { const bone = new THREE.Object3D(); bone.name = name; root.add(bone); }
  applySwimPose(root,true,false,0.1);
  expect(root.getObjectByName('arm-left')!.rotation.x).not.toBeCloseTo(root.getObjectByName('arm-right')!.rotation.x);
  clearSwimPose(root);
  expect(root.getObjectByName('torso')!.rotation.x).toBeCloseTo(0);
});
it('places the ring at waist height regardless of source-model scale and deflates it', () => {
  const root = new THREE.Group(); root.scale.setScalar(2);
  setSwimRing(root,true);
  root.updateMatrixWorld(true);
  const ring = root.getObjectByName('swim-ring')!;
  expect(ring.getWorldPosition(new THREE.Vector3()).y).toBeCloseTo(0.13);
  setSwimRing(root,true,0,0.6);
  expect(ring.visible).toBe(true);
  setSwimRing(root,true,0,1.2);
  expect(ring.visible).toBe(false);
});

import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { swapHeld, type GunKit } from './cityHeldModel';

it('replaces the fallback after the scene kit loads and keeps the shared mesh for other held objects', () => {
  const scene = new THREE.Scene();
  const otherScene = new THREE.Scene();
  const kit: GunKit = {};
  const fallback = swapHeld(scene, null, 'pistol', false, kit)!;
  const otherFallback = swapHeld(otherScene, null, 'pistol', false, {})!;
  const source = new THREE.BoxGeometry();
  const disposeSource = vi.spyOn(source, 'dispose');
  kit.pistol = [{ geo: source, map: null, color: new THREE.Color('white'), opacity: 1 }];

  const held = swapHeld(scene, fallback, 'pistol', false, kit)!;
  expect(held.obj.userData.kit).toBe(true);
  expect(fallback.obj.parent).toBeNull();
  expect(swapHeld(scene, held, 'pistol', false, kit)).toBe(held);
  expect(swapHeld(otherScene, otherFallback, 'pistol', false, {})).toBe(otherFallback);
  expect(swapHeld(scene, held, null, false, kit)).toBeNull();
  expect(held.obj.parent).toBeNull();
  expect(disposeSource).not.toHaveBeenCalled();

  swapHeld(otherScene, otherFallback, null, false, {});
  source.dispose();
});

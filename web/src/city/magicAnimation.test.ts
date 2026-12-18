import * as THREE from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { CityScene } from './CityScene';
import { setCityTheme } from './cityRuntime';
import { CITY_THEMES } from './cityThemes';

function actor(z: number) {
  const root = new THREE.Group();
  root.position.z = z;
  return { root, mixer: { update: vi.fn() } };
}

function fixture() {
  setCityTheme(CITY_THEMES.magic);
  return Object.assign(Object.create(CityScene.prototype) as {
    stepActorMixer(rig: ReturnType<typeof actor>, dt: number, changed: boolean, id: number, seen?: boolean): void;
    flyerSeen(): (x: number, y: number, z: number) => boolean;
  }, {
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(70, 1, 0.1, 200),
    mode: 'walk', animLod: new WeakMap(), carProj: new THREE.Matrix4(),
    flyerFrustum: new THREE.Frustum(), cullSphere: new THREE.Sphere(),
  });
}

afterEach(() => setCityTheme(CITY_THEMES.default));

it('魔法城近戰逐幀更新，中遠距分散到不同幀並補回動畫時間', () => {
  const city = fixture();
  const near = actor(-10), mid = actor(-30), far = actor(-70), other = actor(-70);
  for (let i = 0; i < 6; i++) {
    city.stepActorMixer(near, 0.01, false, 1);
    city.stepActorMixer(mid, 0.01, false, 6);
    city.stepActorMixer(far, 0.01, false, 12);
    city.stepActorMixer(other, 0.01, false, 17);
    if (!i) {
      expect(other.mixer.update).toHaveBeenCalledOnce();
      expect(far.mixer.update).not.toHaveBeenCalled();
    }
  }
  expect(near.mixer.update).toHaveBeenCalledTimes(6);
  expect(mid.mixer.update).toHaveBeenCalledTimes(2);
  expect(mid.mixer.update).toHaveBeenCalledWith(0.03);
  expect(far.mixer.update).toHaveBeenCalledOnce();
  expect(far.mixer.update.mock.calls[0]![0]).toBeCloseTo(0.06);
});

it('鏡頭背後略過骨架運算，轉身立即補回，換動作不繼承舊時間', () => {
  const city = fixture(), peer = actor(80);
  const tick = (changed = false) => city.stepActorMixer(peer, 0.05, changed, 6, city.flyerSeen()(0, 0, 80));
  tick();
  expect(peer.mixer.update).not.toHaveBeenCalled();
  city.camera.rotation.y = Math.PI;
  city.camera.updateMatrixWorld();
  tick();
  expect(peer.mixer.update).toHaveBeenCalledWith(0.1);
  tick();
  tick(true);
  expect(peer.mixer.update).toHaveBeenCalledTimes(2);
  expect(peer.mixer.update).toHaveBeenLastCalledWith(0.05);
});

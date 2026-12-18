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
    watchSlow(now: number): void;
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

it('星光轟炸只命中最近的有效護盾，過期的清除', () => {
  const shield = (x: number, until = Infinity) => ({ until, r: 1, follow: () => new THREE.Vector3(x, 0, 0) });
  const city = Object.assign(Object.create(CityScene.prototype) as {
    shieldHit(a: THREE.Vector3Like, b: THREE.Vector3Like): { owner: number } | null;
  }, { peerShields: new Map([[1, shield(7)], [2, shield(4)], [3, shield(2, -1)]]) });
  const at = (x: number) => ({ x, y: 0.35, z: 0 });
  expect(city.shieldHit(at(0), at(10))?.owner).toBe(2);
  expect(city.peerShields.has(3)).toBe(false);
  city.peerShields.clear();
  expect(city.shieldHit(at(0), at(10))).toBeNull();
});

it('魔法城短暫掉幀不降解析度，持續低幀率才降，穩定後恢復並尊重手動設定', () => {
  const city = Object.assign(fixture(), {
    walkSince: 1, slowSecs: 0, fps: 25, resolutionSamples: 0, reducedResolution: false,
    renderer: { getPixelRatio: () => ratio, setPixelRatio: (value: number) => { ratio = value; } }
  });
  let ratio = 1, manual = false;
  vi.stubGlobal('window', { devicePixelRatio: 1 });
  vi.stubGlobal('document', { visibilityState: 'visible' });
  vi.stubGlobal('localStorage', { getItem: () => manual ? '1' : null });
  let now = 20000;
  const samples = (fps: number, n: number) => {
    city.fps = fps;
    for (let i = 0; i < n; i++) city.watchSlow(now += 1000);
  };
  try {
    samples(25, 3);
    expect(ratio).toBe(1);
    samples(25, 1);
    expect(ratio).toBe(0.8);
    samples(50, 11);
    expect(ratio).toBe(0.8);
    samples(50, 1);
    expect(ratio).toBe(1);
    manual = true;
    samples(15, 20);
    expect(ratio).toBe(1);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('轟炸鎖住落點範圍內的人、他跑開照追著打，滿五秒停止，旁觀者每發只重播一次', () => {
  setCityTheme(CITY_THEMES.magic);
  const clock = vi.spyOn(performance, 'now').mockReturnValue(0);
  const target = { shown: { x: 10, z: 0 }, lift: 0, state: { mode: 'walk', magic: 2, barragePower: 0.5, barrage: { n: 1, pts: [[10, 0, 0], [5, 0, 0]] } } };
  const city = Object.assign(Object.create(CityScene.prototype) as { updateMagic(dt: number): void }, {
    peers: new Map([[7, target]]), mode: 'walk', dead: null, spellChargeAt: null, mana: 100,
    barrage: { at: new THREE.Vector3(10, 0, 0), power: 1, next: 0, until: 5 },
    barrageSeq: 0, magicFeet: () => new THREE.Vector3(), missileWall: () => null, shieldHit: () => null,
    spellFx: { barrage: vi.fn(), barrageOrigin: () => new THREE.Vector3(0, 1, 0), pulse: vi.fn(), stopBarrage: vi.fn() }, peerBarrageAt: new Map(),
    world: { groundAt: () => 0 }, residentTargets: () => [], copTargets: () => [], peerCopTargets: () => [],
    barrageDue: new Map(), barrageFlushAt: 0, hits: [], markHit: vi.fn(), events: {},
  });
  try {
    city.updateMagic(0.016);
    expect(city.hits).toEqual([{ to: 7, w: 'grenade', k: 'spell-barrage', d: 2 }]);
    for (let ms = 10; ms <= 5000; ms += 10) {
      clock.mockReturnValue(ms);
      target.shown.x = ms < 1000 ? 16 : 10;
      city.updateMagic(0.01);
    }
    expect(city.barrage).toBeNull();
    expect(city.barrageSeq).toBe(50);
    expect(city.spellFx.pulse.mock.calls[0]![3]).toBe(5);
    expect(city.markHit).toHaveBeenCalledTimes(50); // 第一發鎖到他，跑到 6 外照追（2026-12-18 使用者：轟炸打不到人；原本定點只打到 41 發）
    expect(city.spellFx.pulse.mock.calls.filter(([owner]) => owner === 7)).toEqual([
      [7, new THREE.Vector3(0, 1, 0), new THREE.Vector3(5, 0, 0), 3.5],
    ]);
    city.peers.clear();
    city.updateMagic(0.016);
    expect(city.spellFx.stopBarrage).toHaveBeenCalledWith(7);
  } finally {
    clock.mockRestore();
  }
});

it('短光束沿射線取最近的遮擋物與護盾，沒遮擋才落在原目標', () => {
  const city = Object.assign(Object.create(CityScene.prototype) as {
    barrageImpact(a: THREE.Vector3, b: THREE.Vector3, bodies: THREE.Vector3[]): THREE.Vector3;
  }, { missileWall: vi.fn((): number | null => 6), shieldHit: vi.fn((): { at: THREE.Vector3 } | null => null), peers: new Map() });
  const from = new THREE.Vector3(0, 0.3, 0), target = new THREE.Vector3(10, 0.3, 0);
  expect(city.barrageImpact(from, target, []).x).toBe(6);
  expect(city.barrageImpact(from, target, [new THREE.Vector3(4, 0, 0)]).x).toBeCloseTo(3.88);
  city.shieldHit.mockReturnValueOnce({ at: new THREE.Vector3(2, 0.3, 0) });
  expect(city.barrageImpact(from, target, []).x).toBe(2);
  city.missileWall.mockReturnValue(null);
  expect(city.barrageImpact(from, target, [])).toEqual(target);
});

it('集火爆音與震動共用間隔，遠處不震，近處不蓋掉更大的震動', () => {
  const city = Object.assign(Object.create(CityScene.prototype) as {
    barrageBoom(at: THREE.Vector3, now: number): void;
  }, { eye: new THREE.Vector3(), shake: 0, barrageSoundAt: 0 });
  city.barrageBoom(new THREE.Vector3(0, 0, 21), 1);
  expect(city.shake).toBe(0);
  city.barrageBoom(city.eye, 1);
  expect(city.shake).toBeGreaterThan(0);
  city.shake = 0;
  city.barrageBoom(city.eye, 1.1);
  expect(city.shake).toBe(0);
  city.shake = 0.1;
  city.barrageBoom(city.eye, 1.4);
  expect(city.shake).toBe(0.1);
});

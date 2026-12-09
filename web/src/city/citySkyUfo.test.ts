import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CityScene } from './CityScene';
import { setCityTheme } from './cityRuntime';
import { CitySkyUfo } from './citySkyUfo';
import { CITY_THEMES } from './cityThemes';
import { createWildlifeWorld } from './cityWildlife';
import { CityWorld, WorldGeometry } from './world/cityWorld';

function fixture() {
  const eye = new THREE.Vector3(3, 0.43, 5);
  const worldGeometry = new WorldGeometry();
  return Object.assign(Object.create(CityScene.prototype) as Pick<CityScene, 'wildlifeSnapshot' | 'applyWildlife'> & {
    updateSkyUfo(dt: number): void;
    updateWildlife(dt: number): void;
  }, {
    scene: new THREE.Scene(),
    skyUfo: new CitySkyUfo(),
    eye,
    feet: () => eye.y - 0.43,
    worldGeometry,
    world: new CityWorld(worldGeometry, new Set()),
    mode: 'walk',
    dead: null,
    jumpY: 1,
    jumpV: 1,
    peers: new Map(),
    pigInfected: new Set<number>(),
    voidJunkyard: { active: false },
    laborFactory: null as { inmateMode: boolean } | null,
    events: { pigReact: vi.fn(), ufoAbductToAiCity: vi.fn() },
    enterVoidMode: vi.fn(),
    enterLaborFactory: vi.fn(),
    wildlife: createWildlifeWorld(),
    wildlifeViews: new Map(),
    trafficHost: true
  });
}

describe('城市野生 UFO 更新', () => {
  let onModelLoaded: ((gltf: GLTF) => void) | undefined;

  beforeEach(() => {
    onModelLoaded = undefined;
    vi.spyOn(GLTFLoader.prototype, 'load').mockImplementation((_url, onLoad) => { onModelLoaded = onLoad; });
  });

  afterEach(() => {
    setCityTheme(CITY_THEMES.default);
    vi.restoreAllMocks();
  });

  it.each([
    { theme: 'default', roll: 0.1, destination: 'void' },
    { theme: 'default', roll: 0.5, destination: 'transfer-labor' },
    { theme: 'default', roll: 0.9, destination: 'transfer-city' },
    { theme: 'cyberpunk', roll: 0.5, destination: 'local-labor' }
  ] as const)('吸取結束只觸發一次轉場 ($destination)', ({ theme, roll, destination }) => {
    setCityTheme(CITY_THEMES[theme]);
    const city = fixture();
    city.laborFactory = theme === 'cyberpunk' ? { inmateMode: false } : null;
    vi.spyOn(Math, 'random').mockImplementation(() => city.events.pigReact.mock.calls.length ? roll : 0);

    for (let i = 0; i < 300; i++) city.updateSkyUfo(0.1);

    expect(city.eye.y).toBeGreaterThan(1);
    expect(city.jumpY).toBe(0);
    expect(city.jumpV).toBe(0);
    expect(city.events.pigReact).toHaveBeenCalledOnce();
    expect(city.enterVoidMode.mock.calls).toEqual(destination === 'void' ? [[true]] : []);
    expect(city.enterLaborFactory.mock.calls).toEqual(destination === 'local-labor' ? [[true]] : []);
    const outgoing = destination === 'transfer-labor' ? [['labor']] : destination === 'transfer-city' ? [['city']] : [];
    expect(city.events.ufoAbductToAiCity.mock.calls).toEqual(outgoing);
    city.skyUfo.dispose();
  });

  it.each(['俯瞰', 'AI 城收容中'])('%s 會解除已鎖定玩家的光束', (mode) => {
    setCityTheme(CITY_THEMES[mode === '俯瞰' ? 'default' : 'cyberpunk']);
    const city = fixture();
    vi.spyOn(Math, 'random').mockReturnValue(0);
    for (let i = 0; i < 200 && city.eye.y <= 1; i++) city.updateSkyUfo(0.1);
    expect(city.eye.y).toBeGreaterThan(1);
    const liftedY = city.eye.y;
    if (mode === '俯瞰') city.mode = 'orbit';
    else city.laborFactory = { inmateMode: true };
    for (let i = 0; i < 100; i++) city.updateSkyUfo(0.1);
    expect(city.eye.y).toBe(liftedY);
    expect(city.events.pigReact).toHaveBeenCalledOnce();
    expect(city.enterVoidMode).not.toHaveBeenCalled();
    expect(city.enterLaborFactory).not.toHaveBeenCalled();
    expect(city.events.ufoAbductToAiCity).not.toHaveBeenCalled();
    city.skyUfo.dispose();
  });

  it('換場後移除原 UFO，遲到的模型資源也會釋放', () => {
    const oldCity = fixture();
    const nextCity = fixture();
    oldCity.updateSkyUfo(0.1);
    const root = oldCity.scene.children[0]!;
    const finishLoad = onModelLoaded!;
    oldCity.skyUfo.dispose();
    nextCity.updateSkyUfo(0.1);

    const model = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map: new THREE.Texture() }));
    model.add(mesh);
    const geometryDispose = vi.spyOn(mesh.geometry, 'dispose');
    const materialDispose = vi.spyOn(mesh.material, 'dispose');
    const textureDispose = vi.spyOn(mesh.material.map!, 'dispose');
    finishLoad({ scene: model } as GLTF);

    expect(root.parent).toBeNull();
    expect(oldCity.scene.children).toHaveLength(0);
    expect(nextCity.scene.children).toHaveLength(1);
    expect(nextCity.scene.children[0]).not.toBe(root);
    expect(geometryDispose).toHaveBeenCalledOnce();
    expect(materialDispose).toHaveBeenCalledOnce();
    expect(textureDispose).toHaveBeenCalledOnce();
    nextCity.skyUfo.dispose();
  });

  it('主機鳥群快照在非主機端接收，與本機 UFO 更新並行', () => {
    const host = fixture();
    const guest = fixture();
    guest.trafficHost = false;
    host.wildlife.animals.push({
      id: 10, species: 'bird_small_fly', x: 4, y: 3, z: 8, heading: 0, state: 'fly',
      target: { x: 5, z: 9 }, targetY: 2, perchOrigin: null,
      age: 0, life: 20, stateTimer: 1, followConn: null, followLeft: 0
    });
    const view = { root: new THREE.Group(), update: vi.fn() };
    guest.wildlifeViews.set(10, view);
    guest.applyWildlife(host.wildlifeSnapshot());
    guest.updateSkyUfo(0.1);
    guest.updateWildlife(0.1);

    expect(guest.wildlifeSnapshot()).toBeNull();
    expect(guest.scene.children).toHaveLength(1);
    expect(view.root.position.x).toBeCloseTo(3.2);
    expect(view.root.position.y).toBeCloseTo(2.4);
    expect(view.root.position.z).toBeCloseTo(6.4);
    expect(view.update).toHaveBeenCalledWith('fly', 0.1);
    guest.skyUfo.dispose();
  });
});

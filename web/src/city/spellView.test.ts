import { existsSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { SHIELD_CENTER_Y } from './spells/wandSpell';
import pixelFx from './spells/pixelFx.json';
import { SpellFx, pixelUv, type PixelName } from './spellView';

it('像素特效：圖檔都在、格子放得下，UV 從左上往右往下走', () => {
  for (const [name, s] of Object.entries(pixelFx.sheets)) {
    expect(existsSync(`public/textures/pixelfx/${name}.png`)).toBe(true);
    expect(s.frames).toBeLessThanOrEqual(s.cols * s.rows);
    const first = pixelUv(name as PixelName, 0);
    expect([first[6], first[7]]).toEqual([0, 1]); // 左上角
    const below = pixelUv(name as PixelName, s.cols);
    expect(below[0]).toBe(0);
    expect(below[7]).toBeCloseTo(1 - 1 / s.rows);
  }
});

it('神羅天征以施法者身體為球心，三軸等速擴散並移除', () => {
  const load = vi.spyOn(THREE.TextureLoader.prototype, 'load').mockReturnValue(new THREE.Texture());
  try {
    const scene = new THREE.Scene();
    const fx = new SpellFx(scene, new THREE.Texture());
    fx.shock({x:3,y:5,z:7}, 50, '#fff0c2', true);
    const sphere = scene.children.find(o => o instanceof THREE.Mesh && o.geometry instanceof THREE.SphereGeometry)!;
    expect(sphere.position.toArray()).toEqual([3, 5 + SHIELD_CENTER_Y, 7]);
    fx.update(1);
    expect(sphere.scale.toArray()).toEqual([25,25,25]);
    fx.update(1);
    expect(sphere.parent).toBeNull();
    fx.dispose();
  } finally {
    load.mockRestore();
  }
});

it('多人同時施法依混色合批，粒子獨立淡出、吸入與回收', () => {
  const load = vi.spyOn(THREE.TextureLoader.prototype, 'load').mockReturnValue(new THREE.Texture());
  const scene = new THREE.Scene();
  const fx = new SpellFx(scene, new THREE.Texture());
  try {
    const at = { x: 2, y: 3, z: 4 };
    for (let i = 0; i < 200; i++) fx.spark(at, '#fff', 6, 0, { life: 1 });
    fx.spark(at, '#fff', 1, 0, { life: 2, grow: 2, size: 0.1 });
    fx.spark(at, '#000', 1, 0, { life: 1, dark: true, origins: [{ ...at, x: 4 }] });
    fx.update(0.5);
    const clouds = scene.children.filter(o => o instanceof THREE.Points);
    expect(clouds).toHaveLength(2);
    const light = clouds[0]!.geometry, smoke = clouds[1]!.geometry;
    expect(light.drawRange.count).toBe(1201);
    expect(light.getAttribute('color').getW(0)).toBeCloseTo(0.5);
    expect(smoke.getAttribute('position').getX(0)).toBeCloseTo(2 + Math.cos(2.5));
    fx.update(0.5);
    expect(light.drawRange.count).toBe(1);
    expect(light.getAttribute('sparkSize').getX(0)).toBeCloseTo(0.15);
    expect(clouds[1]!.visible).toBe(false);
    fx.update(1);
    expect(clouds[0]!.visible).toBe(false);
    fx.spark(at, '#fff', 10000);
    fx.update(0.01);
    expect(light.drawRange.count).toBe(8192);
  } finally {
    fx.dispose();
    load.mockRestore();
  }
  expect(scene.children).toHaveLength(0);
});

it('多人轟炸共用幾何，各自固定在落點，五秒後移除', () => {
  const load = vi.spyOn(THREE.TextureLoader.prototype, 'load').mockReturnValue(new THREE.Texture());
  const clock = vi.spyOn(performance, 'now').mockReturnValue(0);
  const scene = new THREE.Scene();
  const fx = new SpellFx(scene, new THREE.Texture());
  try {
    const at = new THREE.Vector3(1, 2, 3);
    fx.barrage(-1, at);
    clock.mockReturnValue(1000);
    fx.barrage(7, new THREE.Vector3());
    const [mine, peer] = scene.children as THREE.Mesh[];
    expect(mine!.geometry).toBe(peer!.geometry);
    clock.mockReturnValue(4999);
    fx.update(0.016);
    expect(mine!.position).toEqual(at);
    expect(scene.children).toHaveLength(2);
    clock.mockReturnValue(5000);
    fx.update(0.001);
    expect(scene.children).toEqual([peer]);
    fx.stopBarrage(7);
    expect(scene.children).toHaveLength(0);
  } finally {
    fx.dispose();
    clock.mockRestore();
    load.mockRestore();
  }
});

it('連續施放不同大小的斬擊會回收材質，保留仍在共用的光點', () => {
  const load = vi.spyOn(THREE.TextureLoader.prototype, 'load').mockReturnValue(new THREE.Texture());
  const scene = new THREE.Scene();
  const fx = new SpellFx(scene, new THREE.Texture());
  try {
    const cast = (id: number, size: number) => fx.cast('slash', [{ x: 0, y: 0 }, { x: 1, y: 1 }],
      { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, null, undefined, size, 1, id);
    cast(1, 1);
    cast(2, 1);
    const material = (scene.children[0]!.children[0]!.children[0] as THREE.Points).material as THREE.PointsMaterial;
    const dispose = vi.spyOn(material, 'dispose');
    for (let i = 3; i <= 100; i++) cast(i, i / 5);
    fx.stopBall(1);
    expect(dispose).not.toHaveBeenCalled();
    fx.update(1);
    expect(fx['mats'].size).toBeLessThanOrEqual(64);
  } finally {
    fx.dispose();
    load.mockRestore();
  }
});

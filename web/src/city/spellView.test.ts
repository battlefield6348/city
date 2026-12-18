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

it('轟炸光尾共用批次，擴容、過期補位、重用時保持起點與方向', () => {
  const load = vi.spyOn(THREE.TextureLoader.prototype, 'load').mockReturnValue(new THREE.Texture());
  const scene = new THREE.Scene();
  const fx = new SpellFx(scene, new THREE.Texture());
  const from = new THREE.Vector3(1, 2, 3), to = new THREE.Vector3(5, 2, 3);
  try {
    fx.beam(from, to);
    fx.update(0.15);
    const first = scene.children[0] as THREE.InstancedMesh;
    const release = vi.spyOn(first, 'dispose');
    for (let i = 0; i < 200; i++) fx.beam(to, from);
    fx.update(0.01);
    expect(release).toHaveBeenCalledOnce();
    expect(scene.children).toHaveLength(1);
    const batch = scene.children[0] as THREE.InstancedMesh;
    expect(batch.count).toBe(201);
    fx.update(0.07);
    expect(batch.count).toBe(200);
    const m = new THREE.Matrix4();
    batch.getMatrixAt(0, m);
    expect(new THREE.Vector3().setFromMatrixPosition(m)).toEqual(to);
    expect(new THREE.Vector3(0, 0, 1).applyMatrix4(m)).toEqual(from);
    fx.update(0.3);
    expect(batch.visible).toBe(false);
    fx.beam(from, new THREE.Vector3(1, 2, 4));
    fx.update(0.01);
    expect(batch.visible).toBe(true);
    expect(batch.count).toBe(1);
    batch.getMatrixAt(0, m);
    expect(new THREE.Vector3(0, 0, 1).applyMatrix4(m).z).toBeCloseTo(4);
  } finally {
    fx.dispose();
    load.mockRestore();
  }
  expect(scene.children).toHaveLength(0);
});

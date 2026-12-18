import { existsSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { SHIELD_CENTER_Y } from './spells/wandSpell';
import pixelFx from './spells/pixelFx.json';
import { FUNNELS, SpellFx, funnelDrift, pixelUv, type PixelName } from './spellView';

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

it('五陣跟隨施法者輪射，短光束落在撞點，五秒後移除', () => {
  const load = vi.spyOn(THREE.TextureLoader.prototype, 'load').mockReturnValue(new THREE.Texture());
  const clock = vi.spyOn(performance, 'now').mockReturnValue(0);
  const scene = new THREE.Scene();
  const fx = new SpellFx(scene, new THREE.Texture());
  try {
    const at = new THREE.Vector3(1, 2, 3);
    const feet = new THREE.Vector3();
    fx.barrage(-1, feet, at, '#007f32');
    const origins = Array.from({ length: 5 }, (_, i) => fx.barrageOrigin(-1, i));
    expect(new Set(origins.map(v => v.toArray().join()))).toHaveLength(5);
    expect(origins.every(v => v.distanceTo(feet) < 1.6)).toBe(true);
    const from = fx.barrageOrigin(-1, 5);
    expect(from).toEqual(origins[0]);
    expect(fx.pulse(-1, from, at, 2)).toBe(true);
    const blast = fx['barrages'].get(-1)!.blast;
    const initial = blast.scale.x;
    fx.barrage(8, feet, at, '#f903ab');
    expect(fx.pulse(8, from, at, 2)).toBe(false);
    expect(fx['barrages'].get(8)!.beam.visible).toBe(true);
    expect(fx['barrages'].get(8)!.blast.visible).toBe(false);
    fx.stopBarrage(8);
    const [mine, beam] = scene.children as THREE.Mesh[];
    expect(beam!.visible).toBe(true);
    expect(beam!.localToWorld(new THREE.Vector3(0, 0, 1)).distanceTo(at)).toBeLessThan(1e-5);
    clock.mockReturnValue(50);
    fx.update(0.05);
    expect(beam!.visible).toBe(false);
    expect(blast.scale.x).toBeGreaterThan(initial);
    clock.mockReturnValue(100);
    expect(fx.pulse(-1, from, at, 2)).toBe(false);
    clock.mockReturnValue(210);
    fx.update(0.11);
    expect(blast.scale.x).toBe(2);
    const width = beam!.scale.x;
    clock.mockReturnValue(350);
    fx.update(0.3);
    expect(blast.visible).toBe(false);
    clock.mockReturnValue(400);
    expect(fx.pulse(-1, from, at, 5)).toBe(true);
    clock.mockReturnValue(610);
    fx.update(0.21);
    expect(blast.scale.x).toBe(5);
    expect(beam!.scale.x).toBeCloseTo(width * 2.5);
    feet.x = 4;
    fx.barrage(-1, feet, at, '#007f32');
    expect(mine!.position).toEqual(feet);
    clock.mockReturnValue(1000);
    fx.barrage(7, feet, at, '#fe1960');
    const peer = fx['barrages'].get(7)!.mesh;
    expect(mine!.geometry).toBe(peer.geometry);
    const mat = fx['barrages'].get(-1)!.mat;
    expect(mat.color.getHexString()).toBe('007f32');
    expect(beam!.material).toBe(mat);
    expect(fx['barrages'].get(7)!.mat.color.getHexString()).toBe('fe1960');
    const dispose = vi.spyOn(mat, 'dispose');
    clock.mockReturnValue(5000);
    fx.update(0.001);
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(blast.parent).toBeNull();
    expect(mine!.parent).toBeNull();
    expect(beam!.parent).toBeNull();
    expect(peer.parent).toBe(scene);
    fx.stopBarrage(7);
    expect(peer.parent).toBeNull();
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

// 2026-12-18 使用者：護盾改成浮游盾，平常在身邊亂飄，有攻擊才飛到那個方向擋（規則照舊全擋）
it('浮游盾在護盾半徑內亂飄，擋下時最近的一片飛到攔截點、不另外彈小盾', () => {
  for (let i = 0; i < FUNNELS; i++) for (let t = 0; t < 20; t += 0.37) {
    const p = funnelDrift(i / FUNNELS, t, 1);
    expect(Math.hypot(p.x, p.z)).toBeLessThanOrEqual(0.951); // 水平 0.55～0.95 倍半徑、高低 ±0.45 倍
    expect(Math.hypot(p.x, p.z)).toBeGreaterThanOrEqual(0.549);
    expect(Math.abs(p.y)).toBeLessThanOrEqual(0.451);
  }
  const load = vi.spyOn(THREE.TextureLoader.prototype, 'load').mockReturnValue(new THREE.Texture());
  const scene = new THREE.Scene();
  const fx = new SpellFx(scene, new THREE.Texture());
  try {
    fx.aura(() => ({ x: 0, y: 0, z: 0 }), Infinity, 1);
    const root = scene.children[scene.children.length - 1]!;
    const funnels = root.children[1]!.children;
    expect(funnels).toHaveLength(FUNNELS);
    fx.update(0.016);
    const before = scene.children.length;
    const hit = { x: 1, y: SHIELD_CENTER_Y, z: 0 }; // 從 +x 打過來，擋在泡泡表面
    fx.ward(hit, { x: -1, y: 0, z: 0 });
    for (let i = 0; i < 20; i++) fx.update(0.016);
    const near = funnels.map((g) => g.position.distanceTo(new THREE.Vector3(1, 0, 0)));
    expect(Math.min(...near)).toBeLessThan(0.02); // 相對中心 (1, 0, 0)
    const guard = funnels[near.indexOf(Math.min(...near))]!;
    expect(new THREE.Vector3(0, 0, 1).applyQuaternion(guard.quaternion).x).toBeGreaterThan(0.95); // 盾面朝攻擊來的方向
    expect(scene.children.filter((o) => o.parent === scene).length).toBeLessThanOrEqual(before + 1); // 沒另外彈一面小盾（火花批次可能新加）
    fx.ward({ x: 20, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }); // 離浮游盾遠：照舊彈小盾
    expect(scene.children.length).toBeGreaterThan(before);
  } finally {
    fx.dispose();
    load.mockRestore();
  }
});

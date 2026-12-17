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

import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GEAR_UP_AT, stepGear } from './planeModel';

describe('stepGear', () => {
  it('離地就慢慢收起、藏起來，回到地面再放下', () => {
    const g = new THREE.Object3D();
    stepGear(g, GEAR_UP_AT + 1, 0.1);
    expect(g.scale.y).toBeGreaterThan(0.5);
    expect(g.visible).toBe(true);
    for (let i = 0; i < 20; i++) stepGear(g, GEAR_UP_AT + 1, 0.1);
    expect(g.visible).toBe(false);
    expect(g.scale.y).toBeGreaterThan(0); // 不縮成 0
    for (let i = 0; i < 20; i++) stepGear(g, 0, 0.1);
    expect(g.scale.y).toBe(1);
    expect(g.visible).toBe(true);
  });
  it('拼的小飛機沒有起落架也不出錯', () => {
    expect(() => stepGear(undefined, 5, 0.1)).not.toThrow();
  });
});

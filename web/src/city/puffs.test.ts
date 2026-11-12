import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PUFF_MAX, PuffCloud } from './puffs';

describe('PuffCloud', () => {
  it('一團煙變大、往上飄、淡掉，散完就拿掉；全部共用一個 InstancedMesh', () => {
    const c = new PuffCloud();
    c.add({ x: 1, y: 2, z: 3 }, 0.1, 1, '#ffffff');
    c.update(0.5);
    expect(c.mesh.count).toBe(1);
    const m = new THREE.Matrix4();
    c.mesh.getMatrixAt(0, m);
    const pos = new THREE.Vector3();
    const scale = new THREE.Vector3();
    m.decompose(pos, new THREE.Quaternion(), scale);
    expect(pos.y).toBeGreaterThan(2 - 0.03); // 往上飄 0.03（加上 ±0.025 的抖動）
    expect(scale.x).toBeGreaterThan(0.1); // 變大了
    expect((c.mesh.geometry.getAttribute('instanceAlpha') as THREE.BufferAttribute).getX(0)).toBeCloseTo(0.5);
    c.update(0.6);
    expect(c.mesh.count).toBe(0);
    c.dispose();
  });

  it('滿了丟最舊的，不會無限增加', () => {
    const c = new PuffCloud();
    for (let i = 0; i < PUFF_MAX + 10; i++) c.add({ x: i, y: 0, z: 0 }, 0.1, 5, '#888888');
    c.update(0);
    expect(c.mesh.count).toBe(PUFF_MAX);
    const m = new THREE.Matrix4();
    c.mesh.getMatrixAt(0, m);
    expect(new THREE.Vector3().setFromMatrixPosition(m).x).toBeGreaterThan(9); // 第 0～9 團被丟掉了
    c.dispose();
  });
});

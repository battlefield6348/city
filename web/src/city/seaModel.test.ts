import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { fitSeaModel } from './seaModel';

describe('sea model orientation', () => {
  it('raises the Z-up leviathan neck above its body before scaling', () => {
    const source = new THREE.Group();
    source.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 6)));
    const head = new THREE.Object3D(); head.position.set(0, 0, -3); source.add(head);
    const root = fitSeaModel(source, 'leviathan', 20);
    root.updateMatrixWorld(true);
    expect(head.getWorldPosition(new THREE.Vector3()).y).toBeCloseTo(10);
    const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
    expect(size.y).toBeCloseTo(20);
    expect(size.z).toBeCloseTo(20/3);
  });
  it('keeps navy boats upright and centers translated source models', () => {
    const source = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 8));
    source.geometry.translate(20, 5, -30);
    const root = fitSeaModel(source, 'navy', 4.5);
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    expect(box.getCenter(new THREE.Vector3()).length()).toBeLessThan(1e-6);
    expect(box.getSize(new THREE.Vector3()).z).toBeCloseTo(4.5);
  });
});

import * as THREE from 'three';
import { expect, it } from 'vitest';
import { applyTreeDamage, beamTouchesTree, markTreeInstances, treeKey, TreeDamage } from './treeDamage';
import type { TreeSpot } from './pixel/treesPixel';

it('山頂樹木被身體或吐息破壞，岩石保留，高空光束不誤傷地面樹', () => {
  const tree: TreeSpot = { x: 0, y: 27, z: 8, kind: 'tall' };
  expect(beamTouchesTree({ x: 0, y: 30, z: 0 }, { x: 0, y: 28, z: 20 }, tree)).toBe(true);
  expect(beamTouchesTree({ x: 0, y: 40, z: 0 }, { x: 0, y: 40, z: 20 }, tree)).toBe(false);
  const damage = new TreeDamage();
  damage.setTrees([tree, { ...tree, x: 2, kind: 'rock' }]);
  damage.body({ x: 0, y: 0, z: 8, heading: 0 });
  expect(damage.destroyed.size).toBe(0); // 山腳不會隔空踩掉山頂樹。
  damage.beam({ x: 0, y: 30, z: 0 }, { x: 0, y: 28, z: 20 });
  expect([...damage.destroyed]).toEqual([treeKey(tree)]);
  damage.clear();
  damage.body({ x: 0, y: 27, z: 8, heading: 0 });
  expect([...damage.destroyed]).toEqual([treeKey(tree)]);
});
it('3D 松樹各部位隨同一點消失，2D↔3D 切換保留破壞；結束後精確復原矩陣', () => {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 2);
  const a = new THREE.Matrix4().makeScale(1.2, 2, 1.2).setPosition(8, 27, 15), b = new THREE.Matrix4().makeTranslation(10, 27, 15);
  mesh.setMatrixAt(0, a); mesh.setMatrixAt(1, b);
  markTreeInstances(mesh, [{ x: 8, z: 15 }, { x: 10, z: 15 }]);
  const root = new THREE.Group(); root.add(mesh);
  const destroyed = new Set([treeKey({ x: 8, z: 15 })]);
  applyTreeDamage(root, destroyed);
  const result = new THREE.Matrix4(); mesh.getMatrixAt(0, result);
  expect(new THREE.Vector3().setFromMatrixScale(result).length()).toBe(0);
  mesh.getMatrixAt(1, result); expect(result.elements).toEqual(b.elements);
  applyTreeDamage(root, destroyed); applyTreeDamage(root, new Set());
  mesh.getMatrixAt(0, result);
  result.elements.forEach((v, i) => expect(v).toBeCloseTo(a.elements[i]!, 6));
  mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); mesh.dispose();
});

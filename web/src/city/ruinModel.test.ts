import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { CityScene } from './CityScene';
import { RuinView } from './ruinModel';
import { COLLAPSE_TOTAL } from './collapse';

function fixture() {
  const a = { key: 'a', x: 2, z: 0, size: 2, builtFloors: 4 };
  const b = { ...a, key: 'b', x: 8 };
  const layer = (owners: typeof a[]) => {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), owners.length);
    owners.forEach((o, i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(o.x, 2, 0)));
    return { mesh, owners, base: owners.map(() => new THREE.Color()) };
  };
  const layers = [layer([a, b]), layer([b, a])];
  const tower = { ...b, key: 'tower' };
  const prop = new THREE.Group();
  prop.userData.owner = a.key;
  const scene = new THREE.Scene();
  const city = Object.assign(Object.create(CityScene.prototype) as {
    updateCollapses(): void;
    placeRuins(): void;
    paint(): void;
  }, {
    scene, layout: { buildings: [a, b] }, layers, castle: [{ b: tower, mesh: layer([tower]).mesh, solids: [] }],
    props: [prop], dimmed: new Set<string>(), paintSky: new THREE.Color(), dimSky: new THREE.Color(),
    collapses: new Map(), leans: new Map(), landmarks: new Map(), ruins: new Map(),
    ruinMarks: [], renderer: {}, ruinView: new RuinView(scene),
  });
  return { city, prop, layers };
}

it('跨圖層與城堡只改受擊實例，停止後不重掃，重新上色不露出倒塌建築的旗子', () => {
  const { city, layers, prop } = fixture();
  const meshes = [...layers, ...city.castle].map(l => l.mesh);
  const before = meshes.map(m => m.instanceMatrix.array.slice());
  for (const key of ['a', 'tower']) city.collapses.set(key, { at: -100, style: 'fall', dir: 0 });
  city.updateCollapses();
  expect(meshes[0]!.instanceMatrix.array.slice(16)).toEqual(before[0]!.slice(16));
  expect(meshes[1]!.instanceMatrix.array.slice(0, 16)).toEqual(before[1]!.slice(0, 16));
  meshes.forEach((m, i) => expect(m.instanceMatrix.array).not.toEqual(before[i]));
  city.paint();
  expect(prop.visible).toBe(false);
  const read = vi.spyOn(layers[0]!.owners, 'forEach');
  city.updateCollapses();
  expect(read).not.toHaveBeenCalled();
  for (const key of city.collapses.keys()) city.collapses.set(key, { at: -COLLAPSE_TOTAL - 1, dir: 0 });
  city.updateCollapses();
  meshes.forEach((m, i) => expect(m.instanceMatrix.array).toEqual(before[i]));
  expect(prop.visible).toBe(true);
  city.dimmed.add('a');
  city.paint();
  expect(prop.visible).toBe(false);
  city.ruinView.dispose();
});

it('已經傾斜再斬擊時，兩個樓層都從原始矩陣建立，只建立一次', () => {
  const { city } = fixture();
  city.leans.set('a', { at: -100, style: 'lean', dir: 1 });
  city.updateCollapses();
  city.ruins.set('a', { style: 'cut', cut: [0, 1, 0, 1], at: 0, dir: 0 });
  city.placeRuins();
  city.placeRuins();
  const stumps = city.ruinView.stumps();
  expect(stumps).toHaveLength(2);
  for (const stump of stumps) {
    const m = new THREE.Matrix4();
    (stump as THREE.InstancedMesh).getMatrixAt(0, m);
    expect(m).toEqual(new THREE.Matrix4().makeTranslation(2, 2, 0));
  }
  const lower = stumps[0] as THREE.InstancedMesh;
  const upper = lower.parent!.parent!.children[1]!.children[0] as THREE.InstancedMesh;
  expect(upper.geometry).toBe(lower.geometry);
  expect(upper.material).not.toBe(lower.material);
  const dispose = vi.spyOn(lower.geometry, 'dispose');
  city.ruinView.dispose();
  expect(dispose).toHaveBeenCalledOnce();
});

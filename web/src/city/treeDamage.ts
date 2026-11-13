import * as THREE from 'three';
import { kaijuDistance } from './kaiju';
import type { TreeSpot } from './pixel/treesPixel';
type P = { x: number; y: number; z: number };
export const treeKey = (p: { x: number; z: number }) => `${p.x.toFixed(3)}:${p.z.toFixed(3)}`;
const heightOf = (t: TreeSpot) => (t.kind === 'tall' ? 4.2 : t.kind === 'slender' ? 2.8 : 2.2) * (t.scale ?? 1);

/** 有限線段與樹冠／樹幹的範圍相交；頭頂飛過的光束不會把整片山林清掉。 */
export function beamTouchesTree(from: P, to: P, tree: TreeSpot) {
  const radius = (tree.kind === 'slender' ? 0.4 : tree.kind === 'tall' ? 1.0 : 0.65) * (tree.scale ?? 1);
  let lo = 0, hi = 1;
  for (const [o, d, min, max] of [
    [from.x, to.x - from.x, tree.x - radius, tree.x + radius],
    [from.y, to.y - from.y, tree.y, tree.y + heightOf(tree)],
    [from.z, to.z - from.z, tree.z - radius, tree.z + radius]
  ]) {
    if (Math.abs(d!) < 1e-8) { if (o! < min! || o! > max!) return false; continue; }
    const a = (min! - o!) / d!, b = (max! - o!) / d!;
    lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b));
    if (lo > hi) return false;
  }
  return true;
}

export class TreeDamage {
  readonly destroyed = new Set<string>();
  private trees: TreeSpot[] = [];
  setTrees(trees: TreeSpot[]) { this.trees = trees.filter(t => t.kind !== 'rock'); this.clear(); }
  body(at: P & { heading: number }) {
    for (const t of this.trees) if (!this.destroyed.has(treeKey(t)) && kaijuDistance({ x: t.x, y: t.y + heightOf(t) / 2, z: t.z }, at) < 0.8) this.destroyed.add(treeKey(t));
  }
  beam(from: P, to: P) {
    for (const t of this.trees) if (!this.destroyed.has(treeKey(t)) && beamTouchesTree(from, to, t)) this.destroyed.add(treeKey(t));
  }
  clear() { this.destroyed.clear(); }
}

interface TreeInstances { keys: string[]; original: Float32Array; hidden: Set<number> }
const TAG = 'destructibleTrees';
/** 各部位（樹幹／樹冠）以同一個種植點對應；保存原矩陣，復原時不重新亂數。 */
export function markTreeInstances(mesh: THREE.InstancedMesh, spots: { x: number; z: number }[]) {
  mesh.userData[TAG] = { keys: spots.map(treeKey), original: new Float32Array(mesh.instanceMatrix.array), hidden: new Set<number>() } satisfies TreeInstances;
  return mesh;
}
export function applyTreeDamage(root: THREE.Object3D | null, destroyed: ReadonlySet<string>) {
  const matrix = new THREE.Matrix4(), zero = new THREE.Vector3(0, 0, 0);
  root?.traverse(o => {
    const data = o.userData[TAG] as TreeInstances | undefined;
    if (!data || !(o instanceof THREE.InstancedMesh)) return;
    let changed = false;
    data.keys.forEach((key, i) => {
      const hide = destroyed.has(key);
      if (hide === data.hidden.has(i)) return;
      matrix.fromArray(data.original, i * 16);
      if (hide) { matrix.scale(zero); data.hidden.add(i); } else data.hidden.delete(i);
      o.setMatrixAt(i, matrix); changed = true;
    });
    if (changed) o.instanceMatrix.needsUpdate = true;
  });
}

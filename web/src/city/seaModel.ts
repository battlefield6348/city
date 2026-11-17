import * as THREE from 'three';

export type SeaModelKind = 'leviathan' | 'kraken' | 'tentacle' | 'navy' | 'heli';

/** Source assets use different up axes. Normalize before measuring or centering. */
export function fitSeaModel(object: THREE.Object3D, kind: SeaModelKind | 'bat', length: number) {
  const root = new THREE.Group();
  root.add(object);
  // Plesiomonster was authored Z-up: its neck and face otherwise sit underwater.
  if (kind === 'leviathan') object.rotation.x = Math.PI / 2;
  if (kind === 'tentacle') {
    const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
    if (size.z > size.y) object.rotation.x -= Math.PI / 2;
  }
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  object.position.sub(box.getCenter(new THREE.Vector3()));
  root.scale.setScalar(length / Math.max(size.x, size.y, size.z));
  return root;
}

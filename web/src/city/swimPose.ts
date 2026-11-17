import * as THREE from 'three';
const names = ['root', 'torso', 'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right'];
const saved = new WeakMap<THREE.Object3D, { bone: THREE.Object3D; rotation: THREE.Quaternion; position: THREE.Vector3 }[]>();

/** Remove the additive water pose before the AnimationMixer writes the next pose. */
export function clearSwimPose(root: THREE.Object3D) {
  for (const { bone, rotation, position } of saved.get(root) ?? []) { bone.quaternion.copy(rotation); bone.position.copy(position); }
  saved.delete(root);
}

/** Kenney Mini Characters have no swim clip; layer paddling onto their idle rig. */
export function applySwimPose(root: THREE.Object3D, moving: boolean, struggling: boolean, seconds: number) {
  const bones = names.flatMap(name => { const bone = root.getObjectByName(name); return bone ? [{ bone, rotation: bone.quaternion.clone(), position: bone.position.clone() }] : []; });
  saved.set(root, bones);
  const phase = seconds * (struggling ? 8 : moving ? 5 : 3);
  const pose = (name: string, x: number, y = 0, z = 0) => {
    const bone = bones.find(b => b.bone.name === name)?.bone;
    if (bone) bone.rotation.set(x, y, z);
  };
  const lean = struggling ? 0 : moving ? 0.9 : 0.08;
  pose('root', lean);
  const hip = 0.13/root.scale.y;
  const base = bones.find(b => b.bone.name === 'root');
  if (base) { base.bone.position.y += hip*(1-Math.cos(lean)); base.bone.position.z -= hip*Math.sin(lean); }
  pose('torso', struggling ? -0.1 : 0.08);
  pose('head', moving ? -0.65 : 0.04*Math.sin(phase));
  for (const side of [-1, 1]) {
    const limb = side === 1 ? 'left' : 'right';
    const beat = Math.sin(phase + (side === 1 ? 0 : Math.PI));
    pose(`arm-${limb}`, struggling ? -2.4+beat*0.5 : moving ? -1.3+beat*0.9 : -0.45+beat*0.3, side*0.3*Math.cos(phase), side*(struggling ? 0.3 : moving ? 0.5 : 0.9));
    pose(`leg-${limb}`, 0.15+beat*0.3, 0, side*0.12);
  }
}

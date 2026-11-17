import { RING_BREAK_SECONDS, RING_HITS } from './swimming';
import * as THREE from 'three';

/** Wearable sized in world units even when the avatar model is scaled. */
export function setSwimRing(root: THREE.Object3D, swimming: boolean, hits = RING_HITS, breakAge = RING_BREAK_SECONDS) {
  let ring = root.getObjectByName('swim-ring');
  if (!ring && swimming && (hits > 0 || breakAge < RING_BREAK_SECONDS)) {
    const group = new THREE.Group();
    group.name = 'swim-ring';
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(
        new THREE.TorusGeometry(0.19, 0.055, 8, 6, Math.PI / 4),
        new THREE.MeshLambertMaterial({ color: i % 2 ? '#fff8e7' : '#ff7538' }),
      );
      mesh.rotation.set(Math.PI / 2, 0, i * Math.PI / 4);
      group.add(mesh);
    }
    group.scale.set(1 / root.scale.x, 1 / root.scale.y, 1 / root.scale.z);
    group.position.y = 0.13 / root.scale.y;
    root.add(group);
    ring = group;
  }
  if (ring) {
    root.updateMatrixWorld(true);
    const waist = root.getObjectByName('torso');
    if (waist) {
      const at = waist.getWorldPosition(new THREE.Vector3());
      ring.position.copy(root.worldToLocal(at));
      ring.position.y -= 0.05/root.scale.y;
    } else ring.position.y = 0.13 / root.scale.y;
    const burst = hits === 0;
    const t = Math.min(1, breakAge / RING_BREAK_SECONDS);
    ring.visible = swimming && (!burst || t < 1);
    ring.children.forEach((part, i) => {
      const mesh = part as THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
      const angle = i * Math.PI / 4;
      mesh.visible = burst || hits === 3 || i !== 2 && (hits === 2 || i !== 6);
      mesh.position.set(burst ? Math.cos(angle)*t*0.2 : 0, burst ? -t*0.18 : 0, burst ? Math.sin(angle)*t*0.2 : 0);
      mesh.scale.set(1, 1, burst ? Math.max(0.08, 1-t) : hits === 1 ? 0.65 : 1);
      mesh.material.color.set(i % 2 ? '#fff8e7' : hits === 1 ? '#e94932' : '#ff7538');
    });
  }
}

export function swimRingCanvas(hits = RING_HITS): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 20; canvas.height = 12;
  const ctx = canvas.getContext('2d')!;
  for (let y = 0; y < 12; y++) for (let x = 0; x < 20; x++) {
    const dx = (x - 9.5) / 9.5, dy = (y - 5.5) / 5.5;
    const r = dx * dx + dy * dy;
    if (r > 1 || r < 0.36) continue;
    if (hits < 3 && x > 12 && y < 5) continue;
    if (hits < 2 && x < 7 && y > 6) continue;
    ctx.fillStyle = (Math.abs(dx) < 0.28 || Math.abs(dy) < 0.28) ? '#fff8e7' : '#ff7538';
    ctx.fillRect(x, y, 1, 1);
  }
  return canvas;
}

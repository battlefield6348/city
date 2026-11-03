import * as THREE from 'three';
import type { SiteKind } from './suburbs';

const CLOTHES: Record<SiteKind, { shirt: string; pants: string }> = {
  mazu: { shirt: '#193b70', pants: '#171a20' },
  sansa: { shirt: '#777b7a', pants: '#777b7a' },
  church: { shirt: '#181a20', pants: '#181a20' },
  shrine: { shirt: '#f4f1e9', pants: '#bb2730' },
  pyramid: { shirt: '#e8dcc0', pants: '#e8dcc0' }
};

// Kenney 的 8×4 色票：衣服 (1,2)/(5,2)、褲子 (2,2)，頭髮 (0,3)。
function palette(src: THREE.Texture, kind: SiteKind, head: boolean): THREE.Texture {
  const img = src.image as CanvasImageSource & { width: number; height: number };
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const shirt = new THREE.Color(CLOTHES[kind].shirt);
  const pants = new THREE.Color(CLOTHES[kind].pants);
  const skin = new THREE.Color('#dd9f78');
  for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
    const col = Math.floor(x * 8 / canvas.width);
    const row = Math.floor(y * 4 / canvas.height);
    const color = head ? (kind === 'sansa' && col === 0 && row === 3 ? skin : null)
      : row === 2 && (col === 1 || col === 5) ? shirt : row === 2 && col === 2 ? pants : null;
    if (!color) continue;
    const i = (y * canvas.width + x) * 4;
    const lum = (data.data[i]! * 0.3 + data.data[i + 1]! * 0.59 + data.data[i + 2]! * 0.11) / 255;
    const shade = 0.65 + lum * 0.65;
    data.data[i] = Math.min(255, color.r * 255 * shade);
    data.data[i + 1] = Math.min(255, color.g * 255 * shade);
    data.data[i + 2] = Math.min(255, color.b * 255 * shade);
  }
  ctx.putImageData(data, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = src.flipY;
  tex.colorSpace = src.colorSpace;
  tex.magFilter = src.magFilter;
  tex.minFilter = src.minFilter;
  return tex;
}

function box(parent: THREE.Object3D, color: string, size: [number, number, number], at: [number, number, number]) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshLambertMaterial({ color }));
  mesh.position.set(...at);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

/** 複製後的 Kenney 骨架專用；材質與貼圖單獨複製，不改居民模板。 */
export function dressNpc(root: THREE.Object3D, kind: SiteKind) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || (!o.name.startsWith('body-mesh') && !o.name.startsWith('head-mesh'))) return;
    const material = (o.material as THREE.MeshStandardMaterial).clone();
    if (material.map) material.map = palette(material.map, kind, o.name.startsWith('head-mesh'));
    o.material = material;
    o.castShadow = true;
  });
  const torso = root.getObjectByName('torso') ?? root;
  const head = root.getObjectByName('head') ?? root;
  const hand = root.getObjectByName('arm-right') ?? root;
  if (kind === 'mazu') {
    box(torso, '#efc978', [0.19, 0.018, 0.018], [0, 0.09, 0.14]); // 唐裝盤扣
    for (let i = 0; i < 3; i++) box(hand, '#ad6641', [0.007, 0.22, 0.007], [-0.02 + i * 0.016, -0.13, 0.055]);
  } else if (kind === 'sansa') {
    const sash = box(torso, '#78583e', [0.11, 0.29, 0.035], [0.055, 0.045, 0.13]);
    sash.rotation.z = -0.5;
    for (let i = 0; i < 5; i++) box(hand, '#6c3f23', [0.025, 0.025, 0.025], [-0.045 + i * 0.023, -0.17, 0.06]);
  } else if (kind === 'church') {
    box(torso, '#f5f3e9', [0.075, 0.045, 0.015], [0, 0.15, 0.17]);
    box(torso, '#cfb358', [0.018, 0.1, 0.018], [0, 0.04, 0.18]);
    box(torso, '#cfb358', [0.07, 0.018, 0.018], [0, 0.06, 0.18]);
  } else if (kind === 'shrine') {
    box(torso, '#d43e3b', [0.025, 0.29, 0.025], [0, 0.04, 0.17]);
    box(hand, '#bd9b41', [0.018, 0.22, 0.018], [0, -0.14, 0.07]);
    for (let i = 0; i < 3; i++) box(hand, '#ebc65a', [0.055, 0.025, 0.025], [(i - 1) * 0.035, -0.25, 0.07]);
  } else {
    box(head, '#235287', [0.31, 0.09, 0.28], [0, 0.15, 0]);
    for (const x of [-0.11, -0.045, 0.045, 0.11]) box(head, '#d5ac51', [0.018, 0.09, 0.29], [x, 0.15, 0]);
    box(torso, '#d7b55e', [0.31, 0.055, 0.13], [0, 0.13, 0.095]);
  }
}

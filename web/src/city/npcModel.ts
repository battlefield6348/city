import * as THREE from 'three';
import type { SiteKind } from './suburbs';

// 'spring'（S122）：溫泉大姐泡在池裡只露頭肩，身上是米白浴巾色（水面下看不到褲子）
export type NpcOutfit = SiteKind | 'spring';
const CLOTHES: Record<NpcOutfit, { shirt: string; pants: string }> = {
  mazu: { shirt: '#193b70', pants: '#171a20' },
  sansa: { shirt: '#777b7a', pants: '#777b7a' },
  church: { shirt: '#181a20', pants: '#181a20' },
  shrine: { shirt: '#f4f1e9', pants: '#bb2730' },
  pyramid: { shirt: '#e8dcc0', pants: '#e8dcc0' },
  spring: { shirt: '#f1eadb', pants: '#f1eadb' }
};

// 服裝（S50 合併後第二次重寫，使用者截圖：衣服一條條橫紋、臉也被染色）：改色票的話，色票上相鄰的顏色很接近、換色會漏到臉，
// 所以頭部完全不動（保留原本的臉；角色挑髮型合適的，僧人用本來就是光頭的 male-b，見 CityScene 的 NPC_MODELS），
// 身體不用貼圖、每個頂點直接上服裝的顏色：胯（HIP）以上是上衣、以下是褲子，原本是膚色的（手）保留、最底下的鞋子保留原色
const HIP = 0.176; // 胯高（模型單位，同 riteModel 的 LEG）
const SHOE = 0.05; // 這以下是鞋子
const SKIN_NEAR = 45; // 跟臉的膚色差這麼多以內算膚色（手）

function pixels(tex: THREE.Texture) {
  const image = tex.image as CanvasImageSource & { width: number; height: number };
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return (u: number, v: number): [number, number, number] => {
    const x = Math.min(canvas.width - 1, Math.max(0, Math.floor(u * canvas.width)));
    const y = Math.min(canvas.height - 1, Math.max(0, Math.floor((tex.flipY ? 1 - v : v) * canvas.height)));
    const i = (y * canvas.width + x) * 4;
    return [data[i]!, data[i + 1]!, data[i + 2]!];
  };
}

// 臉的膚色：頭部網格用得最多的顏色
function skinOf(head: THREE.BufferGeometry, at: (u: number, v: number) => [number, number, number]) {
  const uv = head.getAttribute('uv');
  const count = new Map<string, number>();
  for (let k = 0; k < (uv?.count ?? 0); k++) {
    const key = at(uv!.getX(k), uv!.getY(k)).join(',');
    count.set(key, (count.get(key) ?? 0) + 1);
  }
  const best = [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  return best ? best.split(',').map(Number) : null;
}

function box(parent: THREE.Object3D, color: string, size: [number, number, number], at: [number, number, number]) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshLambertMaterial({ color }));
  mesh.position.set(...at);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

/** 複製後的 Kenney 骨架專用；材質與貼圖單獨複製，不改居民模板。 */
export function dressNpc(root: THREE.Object3D, kind: NpcOutfit) {
  let body: THREE.Mesh | null = null;
  let headMesh: THREE.Mesh | null = null;
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o.name.startsWith('body-mesh')) body = o;
    else if (o.name.startsWith('head-mesh')) headMesh = o;
  });
  const b = body as THREE.Mesh | null;
  const h = headMesh as THREE.Mesh | null;
  const map = (b?.material as THREE.MeshStandardMaterial | undefined)?.map;
  if (b && map) {
    const at = pixels(map);
    const skin = h ? skinOf(h.geometry, at) : null;
    const shirt = new THREE.Color(CLOTHES[kind].shirt);
    const pants = new THREE.Color(CLOTHES[kind].pants);
    const geo = b.geometry.clone(); // 骨架複製品的幾何是共用的，要自己一份才能加頂點顏色
    const uv = geo.getAttribute('uv');
    const pos = geo.getAttribute('position');
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let k = 0; k < pos.count; k++) {
      const px = at(uv.getX(k), uv.getY(k));
      const y = pos.getY(k);
      const isSkin = skin && Math.abs(px[0] - skin[0]!) + Math.abs(px[1] - skin[1]!) + Math.abs(px[2] - skin[2]!) <= SKIN_NEAR;
      if (isSkin || y < SHOE) c.setRGB(px[0] / 255, px[1] / 255, px[2] / 255, THREE.SRGBColorSpace);
      else c.copy(y >= HIP ? shirt : pants);
      colors.set([c.r, c.g, c.b], k * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    b.geometry = geo;
    const material = (b.material as THREE.MeshStandardMaterial).clone();
    material.map = null;
    material.vertexColors = true;
    material.color.set('#ffffff');
    b.material = material;
  }
  for (const m of [b, h]) if (m) m.castShadow = true;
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
  } else if (kind === 'pyramid') {
    // male-f 的頭頂在 head 節點局部 y 約 0.33；原本 y 0.15 的頭巾埋在頭髮裡。
    box(head, '#235287', [0.47, 0.09, 0.37], [0, 0.34, 0]);
    for (const x of [-0.17, -0.085, 0, 0.085, 0.17]) box(head, '#d5ac51', [0.018, 0.09, 0.38], [x, 0.34, 0]);
    for (const x of [-0.22, 0.22]) box(head, '#235287', [0.06, 0.28, 0.16], [x, 0.15, 0.04]);
    box(torso, '#d7b55e', [0.31, 0.055, 0.13], [0, 0.13, 0.095]);
  }
}

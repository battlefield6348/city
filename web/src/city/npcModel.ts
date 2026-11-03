import * as THREE from 'three';
import type { SiteKind } from './suburbs';

const CLOTHES: Record<SiteKind, { shirt: string; pants: string }> = {
  mazu: { shirt: '#193b70', pants: '#171a20' },
  sansa: { shirt: '#777b7a', pants: '#777b7a' },
  church: { shirt: '#181a20', pants: '#181a20' },
  shrine: { shirt: '#f4f1e9', pants: '#bb2730' },
  pyramid: { shirt: '#e8dcc0', pants: '#e8dcc0' }
};

// 服裝換色（S50 合併時重寫：原本假設色票是固定的 8×4 格、衣服褲子在固定幾格，實際的色票不是這樣排，截圖看到巫女還穿原本的衣服）：
// 從模型本身找——身體網格每個頂點照高度分上衣（胯以上）、褲子（胯以下），照它的貼圖座標找到色票上那一塊同色的區域整塊換掉；
// 頭部網格用到的顏色（膚色、頭髮）不換，手才不會被染色。僧人另外把頭部的頭髮換成膚色（光頭）
const HIP = 0.176; // 胯高（模型單位，同 riteModel 的 LEG）
const SAME = 18; // 色差在這以內算同一塊

type Img = { data: Uint8ClampedArray; w: number; h: number };
const px = (img: Img, x: number, y: number) => {
  const i = (Math.min(img.h - 1, Math.max(0, y)) * img.w + Math.min(img.w - 1, Math.max(0, x))) * 4;
  return [img.data[i]!, img.data[i + 1]!, img.data[i + 2]!] as const;
};
const near = (a: readonly number[], b: readonly number[]) => Math.abs(a[0]! - b[0]!) + Math.abs(a[1]! - b[1]!) + Math.abs(a[2]! - b[2]!) <= SAME;
const key = (c: readonly number[]) => c.join(',');

// 網格每個頂點在色票上的像素
function texels(geo: THREE.BufferGeometry, img: Img, flipY: boolean) {
  const uv = geo.getAttribute('uv');
  const pos = geo.getAttribute('position');
  const out: { x: number; y: number; vy: number }[] = [];
  if (!uv || !pos) return out;
  for (let k = 0; k < uv.count; k++) {
    const v = uv.getY(k);
    out.push({ x: Math.floor(uv.getX(k) * img.w), y: Math.floor((flipY ? 1 - v : v) * img.h), vy: pos.getY(k) });
  }
  return out;
}

// 從 (x, y) 開始把同色的那一塊換成 color（保留塊裡的相對明暗）
function fill(img: Img, x0: number, y0: number, color: THREE.Color, done: Set<number>) {
  const ref = px(img, x0, y0);
  const refLum = (ref[0] * 0.3 + ref[1] * 0.59 + ref[2] * 0.11) / 255;
  const stack = [[x0, y0]];
  while (stack.length) {
    const [x, y] = stack.pop()!;
    if (x! < 0 || y! < 0 || x! >= img.w || y! >= img.h) continue;
    const id = y! * img.w + x!;
    if (done.has(id) || !near(px(img, x!, y!), ref)) continue;
    done.add(id);
    const i = id * 4;
    const lum = (img.data[i]! * 0.3 + img.data[i + 1]! * 0.59 + img.data[i + 2]! * 0.11) / 255;
    const shade = 1 + (lum - refLum) * 0.6; // 只留這塊裡的相對明暗：原本是深色衣服的話整塊換成灰色也不會變成深灰（截圖看到僧袍偏黑）
    img.data[i] = Math.min(255, color.r * 255 * shade);
    img.data[i + 1] = Math.min(255, color.g * 255 * shade);
    img.data[i + 2] = Math.min(255, color.b * 255 * shade);
    stack.push([x! + 1, y!], [x! - 1, y!], [x!, y! + 1], [x!, y! - 1]);
  }
}

function recolor(src: THREE.Texture, body: THREE.BufferGeometry | null, head: THREE.BufferGeometry | null, kind: SiteKind): THREE.Texture {
  const image = src.image as CanvasImageSource & { width: number; height: number };
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(image, 0, 0);
  const raw = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const img: Img = { data: raw.data, w: canvas.width, h: canvas.height };
  const headTex = head ? texels(head, img, src.flipY) : [];
  // 膚色＝頭部用得最多的顏色（臉）；身體上同色的是手，不換。只認膚色、不是頭部用到的所有顏色——
  // 很多角色的帽子、頭髮跟衣服同色（警察的藍帽子、深色頭髮），全部跳過的話衣服就換不到（截圖看到神父還穿藍衣）
  const count = new Map<string, number>();
  for (const t of headTex) count.set(key(px(img, t.x, t.y)), (count.get(key(px(img, t.x, t.y))) ?? 0) + 1);
  const skinKey = [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const skinRgb = skinKey ? skinKey.split(',').map(Number) : null;
  const done = new Set<number>();
  const shirt = new THREE.Color(CLOTHES[kind].shirt);
  const pants = new THREE.Color(CLOTHES[kind].pants);
  if (body) {
    for (const t of texels(body, img, src.flipY)) {
      const c = px(img, t.x, t.y);
      if (skinRgb && near(skinRgb, c)) continue; // 手（膚色）
      fill(img, t.x, t.y, t.vy >= HIP ? shirt : pants, done);
    }
  }
  // 僧人光頭：頭部用到、但不是臉（最多的那個顏色當膚色）的顏色換成膚色
  if (kind === 'sansa' && skinKey) {
    const skin = new THREE.Color().setRGB(...(skinKey.split(',').map((n) => Number(n) / 255) as [number, number, number]));
    for (const t of headTex) if (t.vy > HIP * 2.6 && key(px(img, t.x, t.y)) !== skinKey) fill(img, t.x, t.y, skin, done);
  }
  ctx.putImageData(raw, 0, 0);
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
  // 身體、頭兩個網格共用同一張色票：照身體網格的頂點換上衣與褲子、照頭部網格保留膚色與頭髮，做成一張新的給兩個網格用
  let body: THREE.Mesh | null = null;
  let headMesh: THREE.Mesh | null = null;
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o.name.startsWith('body-mesh')) body = o;
    else if (o.name.startsWith('head-mesh')) headMesh = o;
  });
  const b = body as THREE.Mesh | null;
  const h = headMesh as THREE.Mesh | null;
  const map = ((b ?? h)?.material as THREE.MeshStandardMaterial | undefined)?.map;
  const tex = map ? recolor(map, b?.geometry ?? null, h?.geometry ?? null, kind) : null;
  for (const m of [b, h]) {
    if (!m) continue;
    const material = (m.material as THREE.MeshStandardMaterial).clone();
    if (tex) material.map = tex;
    m.material = material;
    m.castShadow = true;
  }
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

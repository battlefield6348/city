import * as THREE from 'three';
import { scoutCloak } from './scoutModel';
import type { SiteKind } from './suburbs';

// 'spring'（S122）：溫泉大姐泡在池裡只露頭肩；2026-11-12 起上身照臉的膚色（露肩），頭上包白毛巾（`towelWrap`）
// 'bouncer'／'bouncer-ear'（S195）：夜店門口保鏢的黑西裝、白襯衫、黑領帶、墨鏡；-ear 多一副耳麥
// 'scout'（S197）：巨人身邊的鉤索兵，棕色短外套、白褲、胸前皮帶，背上綠披風（scoutModel.ts）
const STREET_OUTFITS = {
  'street-tech': { shirt: '#36756f', pants: '#303741' },
  'street-audio': { shirt: '#dedcda', pants: '#333047' },
  'street-utility': { shirt: '#be7544', pants: '#464d56' },
  'street-commute': { shirt: '#4d5363', pants: '#292d37' },
  'street-graphic': { shirt: '#74559b', pants: '#42394e' },
  'street-sport': { shirt: '#587ca1', pants: '#34444d' },
};
type StreetOutfit = keyof typeof STREET_OUTFITS;
const STREET_KEYS = Object.keys(STREET_OUTFITS) as StreetOutfit[];

export function residentStreetOutfit(id: number): StreetOutfit | null {
  const pick = (Math.imul(id, 0x9e3779b1) >>> 0) % 8;
  return STREET_KEYS[pick] ?? null;
}
export type NpcOutfit = SiteKind | 'spring' | 'bouncer' | 'bouncer-ear' | 'scout' | 'cloud' | StreetOutfit;
const CLOTHES: Record<NpcOutfit, { shirt: string; pants: string }> = {
  ...STREET_OUTFITS,
  mazu: { shirt: '#193b70', pants: '#171a20' },
  sansa: { shirt: '#777b7a', pants: '#777b7a' },
  church: { shirt: '#181a20', pants: '#181a20' },
  shrine: { shirt: '#f4f1e9', pants: '#bb2730' },
  pyramid: { shirt: '#e8dcc0', pants: '#e8dcc0' },
  spring: { shirt: '#f1eadb', pants: '#f1eadb' },
  bouncer: { shirt: '#17181c', pants: '#121316' },
  'bouncer-ear': { shirt: '#17181c', pants: '#121316' },
  cloud: { shirt: '#191823', pants: '#181821' },
  scout: { shirt: '#6e4b2d', pants: '#ece6d6' }
};

// 服裝（S50 合併後第二次重寫，使用者截圖：衣服一條條橫紋、臉也被染色）：改色票的話，色票上相鄰的顏色很接近、換色會漏到臉，
// 所以頭部完全不動（保留原本的臉；角色挑髮型合適的，僧人用本來就是光頭的 male-b，見 CityScene 的 NPC_MODELS），
// 身體不用貼圖、每個頂點直接上服裝的顏色：胯（HIP）以上是上衣、以下是褲子，原本是膚色的（手）保留、最底下的鞋子保留原色
const HIP = 0.176; // 胯高（模型單位，同 riteModel 的 LEG）
const SHOE = 0.05; // 這以下是鞋子
const SKIN_NEAR = 45; // 跟臉的膚色差這麼多以內算膚色（手）

// 同一張圖只讀一次：getImageData 要從 GPU 讀回，軟體繪圖下一張約 0.5 秒，原本每次重建城市（進出走路）每個 NPC 都讀，卡 5 秒（2026-11-25 量到）
const pixelCache = new WeakMap<object, { data: Uint8ClampedArray; w: number; h: number }>();

function pixels(tex: THREE.Texture) {
  const image = tex.image as CanvasImageSource & { width: number; height: number };
  let px = pixelCache.get(image);
  if (!px) {
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    px = { data: ctx.getImageData(0, 0, canvas.width, canvas.height).data, w: canvas.width, h: canvas.height };
    pixelCache.set(image, px);
  }
  const { data, w, h } = px;
  return (u: number, v: number): [number, number, number] => {
    const x = Math.min(w - 1, Math.max(0, Math.floor(u * w)));
    const y = Math.min(h - 1, Math.max(0, Math.floor((tex.flipY ? 1 - v : v) * h)));
    const i = (y * w + x) * 4;
    return [data[i]!, data[i + 1]!, data[i + 2]!];
  };
}

// 臉的膚色：頭部最前面那層（臉）朝前（法線 +z）的三角面裡，面積最大的那個面中心點的貼圖色。
// 低多邊形的臉只有幾個大面：取頂點的 UV 會落在面的角上（眼睛、輪廓）；不限最前面會算到頭髮內側也朝前的面，頭髮總面積比臉大
function faceOf(head: THREE.BufferGeometry, at: (u: number, v: number) => [number, number, number]): [number, number, number] | null {
  const pos = head.getAttribute('position');
  const uv = head.getAttribute('uv');
  if (!pos || !uv) return null;
  head.computeBoundingBox();
  const { min, max } = head.boundingBox!;
  const front = max.z - (max.z - min.z) * 0.12;
  const idx = head.getIndex();
  const n = idx ? idx.count : pos.count;
  const v = (k: number) => (idx ? idx.getX(k) : k);
  const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  let best: { area: number; ks: number[] } | null = null;
  for (let t = 0; t + 2 < n; t += 3) {
    const ks = [v(t), v(t + 1), v(t + 2)];
    ks.forEach((k, i) => p[i]!.fromBufferAttribute(pos, k));
    const normal = e1.subVectors(p[1]!, p[0]!).cross(e2.subVectors(p[2]!, p[0]!));
    const area = normal.length();
    if (area === 0 || normal.z / area < 0.9 || (p[0]!.z + p[1]!.z + p[2]!.z) / 3 < front) continue;
    if (!best || area > best.area) best = { area, ks };
  }
  if (!best) return null;
  const [a, b, c] = best.ks as [number, number, number];
  return at((uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3, (uv.getY(a) + uv.getY(b) + uv.getY(c)) / 3);
}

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

// 頭上包成一團的白毛巾：一圈繞頭的布、頭頂鼓起來的一團、前上方的結。大小照頭的外框換到 head 節點座標後按比例算（同警帽；
// 頭模型、head 節點各自有位移縮放，照幾何的數字做會大一圈）。
// 2026-11-12 使用者同意例外用簡單幾何：Poly Pizza 只有掛著、摺好的毛巾，沒有包在頭上的
function towelWrap(root: THREE.Object3D, head: THREE.Object3D, headMesh: THREE.Mesh) {
  root.updateMatrixWorld(true);
  const world = new THREE.Box3().setFromObject(headMesh);
  const b = new THREE.Box3().setFromPoints([world.min, world.max].map((v) => head.worldToLocal(v.clone())));
  const size = b.getSize(new THREE.Vector3());
  const c = b.getCenter(new THREE.Vector3());
  const mat = new THREE.MeshLambertMaterial({ color: '#f7f5ef', flatShading: true });
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.16, 6, 16), mat); // 單位圓環，下面照頭的寬、深縮放
  band.rotation.x = Math.PI / 2;
  band.scale.set(size.x * 0.9, size.z * 0.9, size.y * 1.1);
  band.position.set(c.x, b.min.y + size.y * 0.74, c.z);
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), mat);
  crown.scale.set(size.x * 0.88, size.y * 0.85, size.z * 0.92);
  crown.position.set(c.x, b.max.y - size.y * 0.12, c.z - size.z * 0.04);
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), mat);
  knot.scale.set(size.x * 0.32, size.y * 0.2, size.z * 0.26);
  knot.position.set(c.x, b.max.y + size.y * 0.24, c.z + size.z * 0.1);
  for (const m of [band, crown, knot]) {
    m.castShadow = true;
    head.add(m);
  }
}

// 保鏢的墨鏡與耳麥（S195）：跟毛巾一樣照頭的外框換到 head 節點座標按比例擺（頭模型各自有位移縮放）。
// 同 S50 聖地 NPC 的唐裝盤扣、十字架，是掛在角色身上的小配件，不是另外拼一個人
function bouncerGear(root: THREE.Object3D, head: THREE.Object3D, headMesh: THREE.Mesh, ear: boolean) {
  root.updateMatrixWorld(true);
  const world = new THREE.Box3().setFromObject(headMesh);
  const b = new THREE.Box3().setFromPoints([world.min, world.max].map((v) => head.worldToLocal(v.clone())));
  const size = b.getSize(new THREE.Vector3());
  const c = b.getCenter(new THREE.Vector3());
  const black = new THREE.MeshLambertMaterial({ color: '#08090b' });
  const eyeY = b.min.y + size.y * 0.42;
  const front = b.max.z + size.z * 0.01;
  for (const s of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(size.x * 0.27, size.y * 0.13, size.z * 0.04), black);
    lens.position.set(c.x + s * size.x * 0.18, eyeY, front);
    head.add(lens);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(size.x * 0.02, size.y * 0.03, size.z * 0.55), black);
    arm.position.set(c.x + s * size.x * 0.505, eyeY + size.y * 0.03, front - size.z * 0.27);
    head.add(arm);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(size.x * 0.12, size.y * 0.025, size.z * 0.03), black);
  bridge.position.set(c.x, eyeY + size.y * 0.03, front);
  head.add(bridge);
  if (!ear) return;
  // 耳麥：右耳一顆、往下一條透明捲線（深灰細線代替）
  const bud = new THREE.Mesh(new THREE.BoxGeometry(size.x * 0.06, size.y * 0.08, size.z * 0.08), new THREE.MeshLambertMaterial({ color: '#2b2d33' }));
  bud.position.set(c.x - size.x * 0.52, eyeY - size.y * 0.08, c.z);
  head.add(bud);
  const wire = new THREE.Mesh(new THREE.BoxGeometry(size.x * 0.012, size.y * 0.32, size.z * 0.012), new THREE.MeshLambertMaterial({ color: '#c9ced6' }));
  wire.position.set(c.x - size.x * 0.52, eyeY - size.y * 0.3, c.z - size.z * 0.05);
  head.add(wire);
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
    // 溫泉大姐露肩：上身用臉正中央的顏色（水面下的褲子看不到，照舊）。不能用 skinOf：它取頭部最多的顏色，頭髮多的角色會拿到髮色
    const headMap = (h?.material as THREE.MeshStandardMaterial | undefined)?.map;
    const face = kind === 'spring' && h && headMap ? faceOf(h.geometry, headMap === map ? at : pixels(headMap)) : null; // 臉照頭自己的貼圖查
    const shirt = face ? new THREE.Color().setRGB(face[0] / 255, face[1] / 255, face[2] / 255, THREE.SRGBColorSpace) : new THREE.Color(CLOTHES[kind].shirt);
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
  } else if (kind === 'spring') {
    if (h) towelWrap(root, head, h);
  } else if (kind === 'bouncer' || kind === 'bouncer-ear') {
    box(torso, '#f3f2ee', [0.085, 0.15, 0.012], [0, 0.085, 0.171]); // 西裝外套中間露出的白襯衫
    box(torso, '#0b0c0f', [0.026, 0.13, 0.014], [0, 0.075, 0.18]); // 黑領帶
    if (h) bouncerGear(root, head, h, kind === 'bouncer-ear');
  } else if (kind === 'cloud') {
    scoutCloak(torso, true);
  } else if (kind === 'scout') {
    for (const x of [-0.06, 0.06]) box(torso, '#2b2017', [0.022, 0.26, 0.012], [x, 0.05, 0.172]); // 胸前兩條皮帶
    scoutCloak(torso);
  } else if (kind === 'street-tech') {
    box(torso, '#9ed5c5', [0.035, 0.21, 0.012], [-0.07, 0.06, 0.162]);
  } else if (kind === 'street-audio' && h) {
    bouncerGear(root, head, h, true);
  } else if (kind === 'street-utility') {
    box(torso, '#6c5442', [0.09, 0.072, 0.04], [0.085, -0.02, 0.135]);
  } else if (kind === 'street-commute') {
    box(torso, '#c1ccdc', [0.04, 0.055, 0.012], [0.08, 0.09, 0.165]);
  } else if (kind === 'street-graphic') {
    const graphic = box(torso, '#eed492', [0.11, 0.026, 0.012], [0, 0.065, 0.166]);
    graphic.rotation.z = 0.42;
  } else if (kind === 'street-sport') {
    for (const x of [-0.083, 0.083]) box(torso, '#c7d794', [0.02, 0.17, 0.01], [x, 0.07, 0.161]);
  } else if (kind === 'pyramid') {
    // male-f 的頭頂在 head 節點局部 y 約 0.33；原本 y 0.15 的頭巾埋在頭髮裡。
    box(head, '#235287', [0.47, 0.09, 0.37], [0, 0.34, 0]);
    for (const x of [-0.17, -0.085, 0, 0.085, 0.17]) box(head, '#d5ac51', [0.018, 0.09, 0.38], [x, 0.34, 0]);
    for (const x of [-0.22, 0.22]) box(head, '#235287', [0.06, 0.28, 0.16], [x, 0.15, 0.04]);
    box(torso, '#d7b55e', [0.31, 0.055, 0.13], [0, 0.13, 0.095]);
  }
}

/**
 * 暫時換裝（S197：有巨人時玩家換成鉤索兵的衣服）：照 dressNpc 換，回傳換回原樣的函式——
 * 身體放回原本的幾何與材質（換裝做的複本釋放掉）、加上去的配件（皮帶、披風）拿掉並釋放（徽章貼圖整頁共用，不放）。
 */
export function wearOutfit(root: THREE.Object3D, kind: NpcOutfit) {
  const before = new Map<THREE.Mesh, [THREE.BufferGeometry, THREE.Material | THREE.Material[]]>();
  const had = new Set<THREE.Object3D>();
  root.traverse((o) => {
    had.add(o);
    if (o instanceof THREE.Mesh) before.set(o, [o.geometry, o.material]);
  });
  dressNpc(root, kind);
  const added: THREE.Object3D[] = [];
  root.traverse((o) => { if (!had.has(o)) added.push(o); });
  const free = (m: THREE.Material | THREE.Material[]) => [m].flat().forEach((x) => x.dispose());
  return () => {
    for (const o of added) {
      o.parent?.remove(o);
      if (o instanceof THREE.Mesh) { o.geometry.dispose(); free(o.material); }
    }
    for (const [m, [geo, mat]] of before) {
      if (m.geometry !== geo) { m.geometry.dispose(); m.geometry = geo; }
      if (m.material !== mat) { free(m.material); m.material = mat; }
    }
  };
}

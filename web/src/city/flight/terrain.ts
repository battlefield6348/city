// 窗外的地面（S205）：富士山一帶是國土地理院的真實標高與航空照片（tools/fetch-fuji-terrain.cjs 拼好放 public/flight/fuji/），
// 外面用程式畫的丘陵補滿；出發／降落機場是方塊拼的跑道、航廈與停著的飛機；雲是 Sprite。
import * as THREE from 'three';
import { AIRPORT_Z, CLOUD_A, CLOUD_B, FUJI } from './route';

const TILE = 7979; // z12 圖磚在北緯 35.36 度的寬（公尺）
export const TERRAIN_SIZE = 10 * TILE;
const DEM = 640; // height.bin 每邊幾點（Uint16，0.1 公尺）
const GROUND_Y = -150; // 真實地形外面的程式地面在富士山附近壓多低（真實地形邊緣往這裡收）
const FADE = 4000; // 真實地形邊緣幾公尺內收到 GROUND_Y

const noise = (x: number, z: number) =>
  Math.sin(x * 0.00031 + 1.3) * Math.cos(z * 0.00027 - 0.4) + 0.5 * Math.sin(x * 0.0011 - z * 0.0009 + 2.1) + 0.25 * Math.sin(x * 0.0037 + z * 0.0029);
const smooth = (v: number) => { const c = Math.min(1, Math.max(0, v)); return c * c * (3 - 2 * c); };

/** 富士山一帶的真實地形：照片貼圖、標高；頂點另外帶「雪」的量（照高度與山溝），在著色器裡往白色混。 */
export async function fujiTerrain(): Promise<THREE.Mesh> {
  const base = `${import.meta.env.BASE_URL}flight/fuji/`;
  const [buf, map] = await Promise.all([
    fetch(`${base}height.bin`).then((r) => { if (!r.ok) throw new Error(`height.bin ${r.status}`); return r.arrayBuffer(); }),
    new THREE.TextureLoader().loadAsync(`${base}photo.jpg`)
  ]);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const h = new Uint16Array(buf);
  let top = 0;
  for (let i = 1; i < h.length; i++) if (h[i]! > h[top]!) top = i;
  const cell = TERRAIN_SIZE / DEM;
  // 最高點（劍峰）放在原點；平面中心相對它的位移
  const ox = TERRAIN_SIZE / 2 - ((top % DEM) + 0.5) * cell, oz = TERRAIN_SIZE / 2 - (Math.floor(top / DEM) + 0.5) * cell;
  const at = (fx: number, fy: number) => {
    const x0 = Math.min(DEM - 2, Math.max(0, Math.floor(fx))), y0 = Math.min(DEM - 2, Math.max(0, Math.floor(fy)));
    const tx = Math.min(1, Math.max(0, fx - x0)), ty = Math.min(1, Math.max(0, fy - y0));
    const v = (x: number, y: number) => h[y * DEM + x]! / 10;
    return (v(x0, y0) * (1 - tx) + v(x0 + 1, y0) * tx) * (1 - ty) + (v(x0, y0 + 1) * (1 - tx) + v(x0 + 1, y0 + 1) * tx) * ty;
  };
  const seg = 520;
  const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, seg, seg);
  geo.rotateX(-Math.PI / 2); // 圖片上方（北）在 -z、左邊（西）在 -x
  const p = geo.attributes.position!;
  const snow = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const hh = at((x + TERRAIN_SIZE / 2) / cell - 0.5, (z + TERRAIN_SIZE / 2) / cell - 0.5);
    const edge = Math.min(TERRAIN_SIZE / 2 - Math.abs(x), TERRAIN_SIZE / 2 - Math.abs(z));
    const k = smooth(edge / FADE);
    p.setY(i, hh * k + GROUND_Y * (1 - k));
    // 雪線約 2500 公尺，順著山溝往下拉長、山稜上露出岩石（照使用者給的冬季照片）
    const wx = x + ox - FUJI.x, wz = z + oz - FUJI.z, a = Math.atan2(wz, wx);
    const wob = Math.sin(a * 9 + Math.sin(a * 3) * 2) + 0.5 * Math.sin(a * 19 + 1.7);
    const line = 2750 - Math.max(0, wob) * 220 + Math.sin(a * 2 + 0.6) * 100;
    snow[i] = 0.85 * smooth((hh - line) / 420 + 0.5) * (Math.hypot(wx, wz) < 9000 ? 1 : 0); // 照片本身就有雪，這裡只把冬天的雪線往下補
  }
  geo.setAttribute('aSnow', new THREE.BufferAttribute(snow, 1));
  geo.translate(ox, 0, oz);
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ map });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSnow;\nvarying float vSnow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSnow = aSnow;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSnow;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb * 1.25, vec3(0.92, 0.94, 0.98), vSnow);');
  };
  return new THREE.Mesh(geo, mat);
}

/** 真實地形外面的大地：丘陵與田地，富士山一帶壓平到 GROUND_Y（給真實地形蓋住）、跑道附近壓平。 */
export function groundMesh() {
  const size = 300000, seg = 220;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, AIRPORT_Z / 2);
  const p = geo.attributes.position!;
  const col: number[] = [];
  const green = new THREE.Color('#6f8c5a'), brown = new THREE.Color('#9c9576'), town = new THREE.Color('#a3a39f'), c = new THREE.Color();
  const half = TERRAIN_SIZE / 2 + 2000;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const ra = Math.hypot(x, z - AIRPORT_Z);
    const out = Math.min(1, Math.max(0, (Math.max(Math.abs(x - FUJI.x), Math.abs(z - FUJI.z)) - half) / 6000));
    const hills = Math.max(0, noise(x, z)) * 900 * Math.min(1, ra / 15000);
    p.setY(i, GROUND_Y + (hills - 30 - GROUND_Y) * out);
    c.copy(green).lerp(brown, 0.5 + 0.5 * Math.sin(x * 0.0021 + z * 0.0017)).multiplyScalar(0.85 + 0.12 * noise(x * 5, z * 5));
    if (noise(x * 3.1, z * 2.7) > 1.1) c.lerp(town, 0.6);
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, map: fieldTexture() }));
}

/** 田地拼布紋理（每格約 1 公里重複），讓低空看下去不是一片平塗。 */
function fieldTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const tones = ['#c9d2b4', '#b7c39d', '#d6d0b0', '#aebc94', '#cfd8bd', '#bdb9a0'];
  g.fillStyle = '#c4cbb0';
  g.fillRect(0, 0, 256, 256);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < 256; ) {
    const hgt = 14 + rnd() * 30;
    for (let x = 0; x < 256; ) {
      const w = 18 + rnd() * 50;
      g.fillStyle = tones[Math.floor(rnd() * tones.length)]!;
      g.fillRect(x, y, w - 1.5, hgt - 1.5);
      x += w;
    }
    y += hgt;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(300, 300);
  t.anisotropy = 8;
  return t;
}

/** 出發／降落機場：跑道（中線、邊線、接地標線）、右側（+x）航廈、塔台與停著的飛機。 */
export function airportMeshes() {
  const g = new THREE.Group();
  const runway = new THREE.Mesh(new THREE.PlaneGeometry(60, 3400), new THREE.MeshLambertMaterial({ color: '#45484d' }));
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(0, 0.05, AIRPORT_Z - 1500);
  g.add(runway);
  const white = new THREE.MeshBasicMaterial({ color: '#f2f2f2' });
  const m = new THREE.Matrix4();
  const dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 30).rotateX(-Math.PI / 2), white, 56);
  for (let i = 0; i < 56; i++) dash.setMatrixAt(i, m.makeTranslation(0, 0.1, AIRPORT_Z + 150 - i * 60));
  const marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(3, 45).rotateX(-Math.PI / 2), white, 24); // 跑道頭斑馬紋與接地區
  for (let i = 0; i < 12; i++) marks.setMatrixAt(i, m.makeTranslation(-26 + i * 4.7, 0.1, AIRPORT_Z + 160));
  for (let i = 0; i < 12; i++) marks.setMatrixAt(12 + i, m.makeTranslation((i % 2 ? 1 : -1) * (8 + Math.floor(i / 2) % 2 * 5), 0.1, AIRPORT_Z - 150 - Math.floor(i / 4) * 150));
  const edge = new THREE.Mesh(new THREE.PlaneGeometry(1, 3400).rotateX(-Math.PI / 2), white);
  for (const x of [-28, 28]) { const e = edge.clone(); e.position.set(x, 0.1, AIRPORT_Z - 1500); g.add(e); }
  g.add(dash, marks);
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(260, 900).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#8d9096' }));
  apron.position.set(230, 0.04, AIRPORT_Z - 300);
  g.add(apron);
  const glass = new THREE.MeshLambertMaterial({ color: '#5b86b8' }), roof = new THREE.MeshLambertMaterial({ color: '#e5e7ea' });
  const hall = new THREE.Mesh(new THREE.BoxGeometry(60, 22, 700), glass);
  hall.position.set(360, 11, AIRPORT_Z - 300);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(70, 3, 720), roof);
  lid.position.set(360, 23, AIRPORT_Z - 300);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(5, 7, 70, 12), roof);
  tower.position.set(300, 35, AIRPORT_Z + 250);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(11, 9, 9, 12), glass);
  cab.position.set(300, 74, AIRPORT_Z + 250);
  g.add(hall, lid, tower, cab);
  const body = new THREE.MeshLambertMaterial({ color: '#f4f5f7' }), tail = new THREE.MeshLambertMaterial({ color: '#1f3f73' });
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Group();
    const f = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 45, 12).rotateX(Math.PI / 2), body);
    const w = new THREE.Mesh(new THREE.BoxGeometry(44, 0.8, 7), body);
    w.position.y = -1;
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.8, 9, 6), tail);
    t.position.set(0, 5, 20);
    p.add(f, w, t);
    p.rotation.y = -Math.PI / 2;
    p.position.set(285, 4, AIRPORT_Z - 600 + i * 140);
    g.add(p);
  }
  return g;
}

/** 雲的透明度貼圖（黑底白團，亮度＝不透明度）。不用帶透明的彩色貼圖：canvas 透明處存的是黑色，
 *  遠處縮小取樣時邊緣混進黑色，有顯示卡的機器上會閃黑邊、黑塊（使用者回報）。顏色由材質給純白。 */
export function cloudTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 128, 128);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) {
    const x = 30 + Math.random() * 68, y = 40 + Math.random() * 48, r = 18 + Math.random() * 28;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(150,150,150,1)');
    grad.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(c);
}

function clouds(tex: THREE.Texture, n: number, place: () => THREE.Vector3, size: [number, number]) {
  const g = new THREE.Group();
  const mats = [0.75, 0.9, 1].map((o) => new THREE.SpriteMaterial({ alphaMap: tex, color: '#ffffff', transparent: true, opacity: o, depthWrite: false }));
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(mats[i % mats.length]);
    s.position.copy(place());
    const k = size[0] + Math.random() * (size[1] - size[0]);
    s.scale.set(k * 1.6, k, 1);
    g.add(s);
  }
  return g;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
/** 機場上空的雲（起飛、降落穿過）。 */
export const airportClouds = (tex: THREE.Texture) =>
  clouds(tex, 520, () => new THREE.Vector3(rand(-6000, 6000), rand(CLOUD_A.base, CLOUD_A.top), rand(AIRPORT_Z - 9000, AIRPORT_Z + 6000)), [250, 700]);
/** 富士山周圍的雲海：只放在山腰以外，插進山坡會切出硬邊。 */
export const fujiClouds = (tex: THREE.Texture) =>
  clouds(tex, 1100, () => {
    const r = rand(7000, 32000), a = rand(0, Math.PI * 2);
    return new THREE.Vector3(FUJI.x + r * Math.cos(a), rand(CLOUD_B.base, CLOUD_B.top), FUJI.z + r * Math.sin(a));
  }, [500, 1800]);

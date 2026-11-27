// 窗外的地面（S205）：地標一帶是真實標高與航空照片（tools/fetch-flight-terrain.cjs 拼好放 public/flight/<航線>/），
// 外面用程式畫的丘陵補滿；雲是 Sprite。出發／降落機場在 airportScene.ts（起降平常畫城市本身）。
import * as THREE from 'three';
import { AIRPORT_Z, CLOUD_A, type FlightRoute } from './route';

/** public/flight/<航線>/meta.json：size 整張的邊長（公尺）、dem height.bin 每邊幾點（Uint16，0.1 公尺，北在上）、peak 山頂在照片上的 u, v（0～1，v 往下）。 */
export interface TerrainMeta { size: number; dem: number; peak: [number, number] }
export const terrainBase = (r: FlightRoute) => `${import.meta.env.BASE_URL}flight/${r.data}/`;
export const loadMeta = (r: FlightRoute): Promise<TerrainMeta> =>
  fetch(`${terrainBase(r)}meta.json`).then((res) => { if (!res.ok) throw new Error(`meta.json ${res.status}`); return res.json(); });
const GROUND_FLAT = 52000; // 程式地面在地標周圍這個範圍內壓到 GROUND_Y，給真實地形蓋住（圖資約 80～90 公里見方、山頂不一定在正中間）
const GROUND_Y = -150; // 真實地形外面的程式地面在富士山附近壓多低（真實地形邊緣往這裡收）
const FADE = 4000; // 真實地形邊緣幾公尺內收到 GROUND_Y

const noise = (x: number, z: number) =>
  Math.sin(x * 0.00031 + 1.3) * Math.cos(z * 0.00027 - 0.4) + 0.5 * Math.sin(x * 0.0011 - z * 0.0009 + 2.1) + 0.25 * Math.sin(x * 0.0037 + z * 0.0029);
const smooth = (v: number) => { const c = Math.min(1, Math.max(0, v)); return c * c * (3 - 2 * c); };

/** 地標一帶的真實地形：照片貼圖、標高，山頂放在原點；航線有 snow 時頂點另外帶「雪」的量（照高度與山溝），在著色器裡往白色混。 */
export async function landmarkTerrain(r: FlightRoute, meta: TerrainMeta): Promise<THREE.Mesh> {
  const base = terrainBase(r);
  const TERRAIN_SIZE = meta.size, DEM = meta.dem;
  const [buf, map] = await Promise.all([
    fetch(`${base}height.bin`).then((r) => { if (!r.ok) throw new Error(`height.bin ${r.status}`); return r.arrayBuffer(); }),
    new THREE.TextureLoader().loadAsync(`${base}photo.jpg`)
  ]);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const h = new Uint16Array(buf);
  const cell = TERRAIN_SIZE / DEM;
  // 山頂（meta.peak）放在原點；平面中心相對它的位移
  const ox = TERRAIN_SIZE / 2 - meta.peak[0] * TERRAIN_SIZE, oz = TERRAIN_SIZE / 2 - meta.peak[1] * TERRAIN_SIZE;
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
    if (!r.snow) continue;
    // 雪線順著山溝往下拉長、山稜上露出岩石（富士山照使用者給的冬季照片；照片本身就有一點雪，這裡只把雪線往下補）
    const wx = x + ox, wz = z + oz, a = Math.atan2(wz, wx);
    const wob = Math.sin(a * 9 + Math.sin(a * 3) * 2) + 0.5 * Math.sin(a * 19 + 1.7);
    const line = r.snow.line - Math.max(0, wob) * 220 + Math.sin(a * 2 + 0.6) * 100;
    snow[i] = 0.85 * smooth((hh - line) / 420 + 0.5) * (Math.hypot(wx, wz) < r.snow.radius ? 1 : 0);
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

/** 真實地形外面的大地：丘陵與田地，地標一帶壓平到 GROUND_Y（給真實地形蓋住）、跑道附近壓平。 */
export function groundMesh() {
  const size = 300000, seg = 220;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, AIRPORT_Z / 2);
  const p = geo.attributes.position!;
  const col: number[] = [];
  const green = new THREE.Color('#6f8c5a'), brown = new THREE.Color('#9c9576'), town = new THREE.Color('#a3a39f'), c = new THREE.Color();
  const half = GROUND_FLAT;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const ra = Math.hypot(x, z - AIRPORT_Z);
    const out = Math.min(1, Math.max(0, (Math.max(Math.abs(x), Math.abs(z)) - half) / 6000));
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

/** 雲：每種透明度一個 InstancedMesh（原本一朵一個 Sprite，上千朵就上千次繪製呼叫），頂點著色器把每朵轉向鏡頭（同 Sprite）。
 *  shortcut: 同一組裡不照遠近排序，雲重疊處偶爾前後不對；顏色都是白的，看不太出來。 */
function clouds(tex: THREE.Texture, n: number, place: () => THREE.Vector3, size: [number, number]) {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(1, 1);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  [0.75, 0.9, 1].forEach((opacity, k) => {
    const mat = new THREE.MeshBasicMaterial({ alphaMap: tex, color: '#ffffff', transparent: true, opacity, depthWrite: false });
    mat.onBeforeCompile = (sh) => {
      // 每朵雲的中心照 instanceMatrix 換到鏡頭座標，再沿鏡頭的 xy 攤開（大小照 instanceMatrix 的縮放）
      sh.vertexShader = sh.vertexShader.replace(
        '#include <project_vertex>',
        `vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        mvPosition.xy += position.xy * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
        gl_Position = projectionMatrix * mvPosition;`
      );
    };
    const count = Math.ceil((n - k) / 3);
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    for (let i = 0; i < count; i++) {
      const s = size[0] + Math.random() * (size[1] - size[0]);
      mesh.setMatrixAt(i, m.compose(place(), q, sc.set(s * 1.6, s, 1)));
    }
    mesh.frustumCulled = false; // 包圍球照單位平面算，雲散在幾十公里內
    g.add(mesh);
  });
  return g;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
/** 機場上空的雲（起飛、降落穿過）。 */
export const airportClouds = (tex: THREE.Texture) =>
  clouds(tex, 520, () => new THREE.Vector3(rand(-6000, 6000), rand(CLOUD_A.base, CLOUD_A.top), rand(AIRPORT_Z - 9000, AIRPORT_Z + 6000)), [250, 700]);
/** 地標周圍的雲海（高度照航線）：只放在山腰以外，插進山坡會切出硬邊。 */
export const landmarkClouds = (tex: THREE.Texture, r: FlightRoute) =>
  clouds(tex, 1100, () => {
    const d = rand(7000, 32000), a = rand(0, Math.PI * 2);
    return new THREE.Vector3(d * Math.cos(a), rand(r.cloud.base, r.cloud.top), d * Math.sin(a));
  }, [500, 1800]);

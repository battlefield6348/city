// 沙灘與海的樣子（S132）：沙灘一塊平面（過了海岸線往下斜成海床）、海一大片著色器平面（近岸淺綠到遠方深藍、浪花帶一波波往岸上推、
// 海水邊緣漫上沙灘再退回、退過的沙變深慢慢乾）。只用兩個網格，不做物理模擬。座標照 Beach 的 out（往海）與沿岸方向。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LOUNGER_HALF, SHALLOW_W, TOWER_HALF, type Beach } from './beach';
import { LIE_RECLINE } from './rites';
import type { Box } from './walk';

export const WAVE_PERIOD = 7; // 一波浪幾秒
export const WAVE_REACH = 2.5; // 浪最多漫上沙灘多遠（約 9 公尺）
const SEA_FAR = 2500; // 海往外鋪多遠（遠處被霧蓋掉）
const SEABED = 0.7; // 淺水區外海床往下多深
export const WATER_Y = 0.06; // 海面高（淺水區人腳在 0，水蓋過腳踝）

const SAND_DAY = '#e8d6a2';
const SAND_NIGHT = '#6a6047';

/**
 * 沿岸方向的單位向量與海岸線上一點：world(u, d) = 沿岸 u、離原點往海 d 的世界座標。
 */
export function beachFrame(b: Beach) {
  const lat = { x: -b.out.z, z: b.out.x };
  const world = (u: number, d: number) => ({ x: lat.x * u + b.out.x * d, z: lat.z * u + b.out.z * d });
  return { lat, world };
}

// 把 (u, d) 的長方形轉成平面幾何（頂點 y 由 height(d) 給），uSegs × dSegs 格
function strip(b: Beach, u0: number, u1: number, d0: number, d1: number, dSegs: number, height: (d: number) => number) {
  const { world } = beachFrame(b);
  const pos: number[] = [];
  const idx: number[] = [];
  const ds = Array.from({ length: dSegs + 1 }, (_, i) => d0 + ((d1 - d0) * i) / dSegs);
  for (const d of ds) for (const u of [u0, u1]) {
    const p = world(u, d);
    pos.push(p.x, height(d), p.z);
  }
  for (let i = 0; i < dSegs; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); // 兩面都畫（材質 DoubleSide），不用管繞的方向
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

const WATER_VERT = /* glsl */ `
  #include <fog_pars_vertex>
  varying vec3 vWorld;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;
const WATER_FRAG = /* glsl */ `
  #include <fog_pars_fragment>
  uniform float uTime;
  uniform float uNight;
  uniform vec2 uOut;
  uniform float uShore;
  uniform float uPeriod;
  uniform float uReach;
  uniform vec3 uSand;
  varying vec3 vWorld;
  void main() {
    vec2 p = vWorld.xz;
    float d = dot(p, uOut) - uShore; // 往海為正
    float u = dot(p, vec2(-uOut.y, uOut.x));
    float ph = fract(uTime / uPeriod + sin(u * 0.05) * 0.04);
    // 海水邊緣：浪打上來（ph 0.55～0.75 漫到 -reach），再慢慢退回海岸線
    float run = smoothstep(0.5, 0.72, ph) * (1.0 - smoothstep(0.72, 1.0, ph));
    float edge = -uReach * run + sin(u * 0.31 + uTime * 0.4) * 0.15;
    // 濕沙：浪退過的地方顏色變深，離最高點越久越淡（打上來前最乾）
    float since = fract(ph - 0.72 + 1.0); // 0 在最高點
    float wet = (d > -uReach * 1.05) ? (0.35 * (1.0 - since * 0.7)) * smoothstep(-uReach * 1.05, -uReach * 0.7, d) : 0.0;
    if (d < edge) {
      if (wet <= 0.01) discard;
      gl_FragColor = vec4(0.18, 0.14, 0.08, wet); // 濕沙：疊一層半透明深褐在有光照的沙上
      #include <colorspace_fragment>
      #include <fog_fragment>
      return;
    }
    // 水色：岸邊淺綠透明、往外深藍
    vec3 shallow = vec3(0.35, 0.72, 0.70);
    vec3 deep = vec3(0.05, 0.25, 0.45);
    vec3 col = mix(shallow, deep, smoothstep(0.0, 30.0, d));
    // 水面細紋
    float ripple = sin(p.x * 1.7 + uTime * 1.3) * sin(p.y * 1.3 - uTime * 1.1) * 0.5 + 0.5;
    col += vec3(0.05) * ripple * (1.0 - smoothstep(10.0, 80.0, d));
    // 浪花：一條白線從外面推到邊緣（ph 0～0.72），加上邊緣本身的白沫
    float front = mix(14.0, edge, smoothstep(0.0, 0.72, ph));
    float foam = smoothstep(1.0, 0.0, abs(d - front)) * smoothstep(0.0, 0.15, ph) * (0.6 + 0.4 * sin(u * 0.7 + uTime));
    foam = max(foam, smoothstep(0.6, 0.0, d - edge) * 0.9);
    col = mix(col, vec3(0.95, 0.97, 0.98), clamp(foam, 0.0, 1.0));
    col *= mix(1.0, 0.28, uNight);
    float alpha = mix(0.55, 0.95, smoothstep(0.0, 6.0, d));
    alpha = max(alpha, foam);
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

export interface BeachView {
  update(seconds: number, night: number): void;
}

/** 畫沙灘與海，`area` 是地圖範圍（沙灘沿岸鋪滿它再多 200）；回傳每格更新浪的函式。 */
export function drawBeach(g: THREE.Group, b: Beach, area: Box, night: boolean, tone: (hex: string) => string): BeachView {
  const { lat } = beachFrame(b);
  const us = [area.minX, area.maxX].flatMap((x) => [area.minZ, area.maxZ].map((z) => x * lat.x + z * lat.z));
  const u0 = Math.min(...us) - 200;
  const u1 = Math.max(...us) + 200;
  // 沙灘：沙灘內緣到淺水區外緣是平的（y −0.02，同草地），再往外斜到海床
  const sandColor = new THREE.Color(tone(night ? SAND_NIGHT : SAND_DAY));
  const sandMat = new THREE.MeshLambertMaterial({ color: sandColor, side: THREE.DoubleSide });
  const flat = b.shore + SHALLOW_W;
  const sand = new THREE.Mesh(strip(b, u0, u1, b.sand, flat + 40, 8, (d) => (d <= flat ? -0.02 : -0.02 - SEABED * Math.min(1, (d - flat) / 40))), sandMat);
  sand.receiveShadow = true;
  sand.userData.beach = 'sand';
  g.add(sand);
  // 海：從海岸線往陸地多 WAVE_REACH（浪漫上來、濕沙）一路鋪到遠方
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0 },
      uNight: { value: night ? 1 : 0 },
      uOut: { value: new THREE.Vector2(b.out.x, b.out.z) },
      uShore: { value: b.shore },
      uPeriod: { value: WAVE_PERIOD },
      uReach: { value: WAVE_REACH },
      uSand: { value: sandColor.clone() }
    }
  ]);
  const waterMat = new THREE.ShaderMaterial({ uniforms, vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, transparent: true, fog: true, depthWrite: false, side: THREE.DoubleSide });
  const water = new THREE.Mesh(strip(b, u0 - SEA_FAR, u1 + SEA_FAR, b.shore - WAVE_REACH - 0.5, b.shore + SEA_FAR, 1, () => WATER_Y), waterMat);
  water.renderOrder = 1;
  water.userData.beach = 'sea';
  g.add(water);
  drawProps(g, b, night);
  return {
    update(seconds, n) {
      uniforms.uTime!.value = seconds % 10000;
      uniforms.uNight!.value = n;
    }
  };
}

// 一組 instance：每個位置照 heading 轉、放在地上（y 0）
function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, at: { x: number; z: number; heading: number }[], colors?: THREE.Color[]) {
  const m = new THREE.InstancedMesh(geo, mat, at.length);
  const o = new THREE.Object3D();
  at.forEach((p, i) => {
    o.position.set(p.x, 0, p.z);
    o.rotation.set(0, p.heading, 0);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    if (colors) m.setColorAt(i, colors[i % colors.length]!);
  });
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) => {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (rx) geo.rotateX(rx);
  return geo.translate(x, y, z);
};

// 躺椅（S132）：原點在屁股、前 +z；椅面平的往前伸，椅背往後仰約 60 度（跟 rites.ts 的 lie 躺姿一致）
export const LOUNGE_SEAT_Y = 0.075;
const BACK_TILT = LIE_RECLINE;
function loungerGeometry() {
  const H = LOUNGER_HALF;
  const w = H.w * 2;
  const seatLen = H.front + 0.05;
  const backLen = 0.3;
  // 椅背：先平放往後，再繞屁股那條橫軸往上仰到跟躺姿的上半身一樣（離垂直 BACK_TILT）
  const back = box(w, 0.014, backLen, 0, 0, -backLen / 2).rotateX(Math.PI / 2 - BACK_TILT).translate(0, LOUNGE_SEAT_Y, 0);
  const parts = [box(w, 0.014, seatLen, 0, LOUNGE_SEAT_Y, seatLen / 2 - 0.05), back];
  for (const z of [-0.03, H.front - 0.03]) for (const x of [-H.w + 0.01, H.w - 0.01]) parts.push(box(0.012, LOUNGE_SEAT_Y, 0.012, x, LOUNGE_SEAT_Y / 2, z));
  const merged = mergeGeometries(parts.map((p) => p.toNonIndexed()))!;
  for (const p of parts) p.dispose();
  return merged;
}

function drawProps(g: THREE.Group, b: Beach, night: boolean) {
  const dim = (c: string) => new THREE.Color(c).multiplyScalar(night ? 0.45 : 1);
  if (b.loungers.length) g.add(instanced(loungerGeometry(), new THREE.MeshLambertMaterial({ color: '#ffffff' }), b.loungers, [dim('#f4f1ea'), dim('#2f7fd1')]));
  // 防曬傘：桿子加一頂八角錐，顏色每組輪流
  const ups = b.umbrellas.map((p) => ({ ...p, heading: 0 }));
  if (ups.length) {
    g.add(instanced(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 6).translate(0, 0.31, 0), new THREE.MeshLambertMaterial({ color: dim('#e9e4d8') }), ups));
    const canopy = new THREE.ConeGeometry(0.46, 0.14, 8, 1, true).translate(0, 0.62, 0);
    g.add(instanced(canopy, new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide }), ups, ['#e8503a', '#f2c230', '#2fa37a', '#3b6fd8'].map(dim)));
  }
  // 救生員塔：四根腳、平台、紅白小屋頂、往海的梯子
  const T = TOWER_HALF;
  const wood = new THREE.MeshLambertMaterial({ color: dim('#c9b48a') });
  const red = new THREE.MeshLambertMaterial({ color: dim('#d94335') });
  const white = new THREE.MeshLambertMaterial({ color: dim('#f3f1ea') });
  for (const t of b.towers) {
    const o = new THREE.Group();
    for (const x of [-T + 0.03, T - 0.03]) for (const z of [-T + 0.03, T - 0.03]) o.add(new THREE.Mesh(box(0.04, 0.55, 0.04, x, 0.275, z), wood));
    o.add(new THREE.Mesh(box(T * 2, 0.03, T * 2, 0, 0.56, 0), wood));
    o.add(new THREE.Mesh(box(T * 2, 0.12, 0.02, 0, 0.63, T - 0.01), white)); // 前面欄板
    o.add(new THREE.Mesh(box(T * 1.6, 0.2, T * 1.4, 0, 0.7, -0.05), white)); // 小屋
    o.add(new THREE.Mesh(new THREE.ConeGeometry(T * 1.35, 0.16, 4, 1).rotateY(Math.PI / 4).translate(0, 0.88, -0.05), red));
    o.add(new THREE.Mesh(box(0.2, 0.012, 0.5, 0, 0.28, T + 0.18, -1.0), wood)); // 梯子
    o.position.set(t.x, 0, t.z);
    o.rotation.y = t.heading;
    o.traverse((m) => { m.castShadow = true; m.receiveShadow = true; });
    g.add(o);
  }
}

import { SEA_SURFACE_Y, WAVE_PERIOD, WAVE_REACH } from './seaSurface';
export { WAVE_PERIOD, WAVE_REACH } from './seaSurface';
// 沙灘與海的樣子（S132）：沙灘一塊平面（過了海岸線往下斜成海床）、海一大片著色器平面（近岸淺綠到遠方深藍、浪花帶一波波往岸上推、
// 海水邊緣漫上沙灘再退回、退過的沙變深慢慢乾）。只用兩個網格，不做物理模擬。座標照 Beach 的 out（往海）與沿岸方向。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { beachY, LOUNGER_HALF, sandAt, SEA_DROP, shoreAt, SHALLOW_W, SHORE_WIGGLE, slopeAt, TOWER_HALF, type Beach } from './beach';
import { valueNoise } from './outskirts';
import { LIE_RECLINE } from './rites';
import type { Box } from './walk';



const SEA_FAR = 2500; // 海往外鋪多遠（遠處被霧蓋掉）
const SEA_CHUNK = 40; // 近岸細網格沿海岸每段多長（S135）
const SEABED = 1.5; // 淺水區外海床往下多深（要比湧浪最低的波谷深很多，不然波谷時沙子從海裡透出來，使用者截圖）
const SEABED_RUN = 6; // 從淺水區外緣斜到最深要多遠
export const WATER_Y = SEA_SURFACE_Y; // 海面高（淺水區的底是 −SEA_DROP，水蓋過腳踝）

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

// 照沿岸 us、往海 ds 的格點拼平面（頂點 y 由 height(d) 給）
function grid(b: Beach, us: number[], ds: number[], height: (d: number) => number) {
  const { world } = beachFrame(b);
  const pos: number[] = [];
  const idx: number[] = [];
  for (const d of ds) for (const u of us) {
    const p = world(u, d);
    pos.push(p.x, height(d), p.z);
  }
  const n = us.length;
  for (let i = 0; i + 1 < ds.length; i++)
    for (let j = 0; j + 1 < n; j++) {
      const a = i * n + j;
      idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); // 兩面都畫（材質 DoubleSide），不用管繞的方向
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
const steps = (a: number, b: number, step: number) => Array.from({ length: Math.ceil((b - a) / step) + 1 }, (_, i) => Math.min(b, a + i * step));

const FRINGE = 2.5; // 沙灘內緣往陸地多鋪幾單位草地色，漸變進沙
// 沙灘網格：每個沿岸位置一排頂點，從內緣外 FRINGE（草地色）、內緣、一路到淺水區外緣、海床；頂點色照雜訊、離內緣多遠混色
function sandMesh(b: Beach, us: number[], flat: number, sand: THREE.Color, grassAt: (x: number, z: number) => THREE.Color) {
  const { world } = beachFrame(b);
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const dry = sand.clone().offsetHSL(0, -0.05, 0.06);
  const damp = sand.clone().offsetHSL(0.01, 0.04, -0.07);
  const c = new THREE.Color();
  let rows = 0;
  for (const u of us) {
    const s0 = sandAt(b, u);
    const sh = shoreAt(b, u);
    // 坡（內緣到這裡的海岸線）切 10 段才貼得住 slopeAt 的曲線（走路的高度照它），再到淺水區外緣、海床
    const ds = [b.sand - FRINGE - 0.5, s0 - FRINGE, s0 - FRINGE / 3, // 第一排在每個沿岸位置都伸到草地邊（b.sand）外，接上平的草地
      ...Array.from({ length: 10 }, (_, k) => s0 + ((sh - s0) * (k + 1)) / 10), flat, ...steps(flat + 1, flat + SEABED_RUN, 1), flat + 60];
    rows = ds.length;
    for (const d of ds) {
      const p = world(u, d);
      const y = (d <= flat ? (slopeAt(b, u, d) ?? 0) : -SEA_DROP - SEABED * Math.min(1, (d - flat) / SEABED_RUN)) - 0.015;
      pos.push(p.x, y, p.z);
      // 沙的深淺：大片的乾濕斑塊加細一點的顆粒感；越靠海越潮（深）
      c.copy(dry).lerp(damp, Math.min(1, valueNoise(p.x, p.z, 9, 61) * 0.7 + Math.max(0, (d - (b.shore - 6)) / 8) * 0.5));
      c.multiplyScalar(0.94 + 0.12 * valueNoise(p.x, p.z, 1.7, 62));
      if (d < s0) c.lerp(grassAt(p.x, p.z), Math.min(1, (s0 - d) / FRINGE * 1.3 + valueNoise(p.x, p.z, 2.5, 63) * 0.3));
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i + 1 < us.length; i++)
    for (let j = 0; j + 1 < rows; j++) {
      const a = i * rows + j;
      idx.push(a, a + rows, a + 1, a + 1, a + rows, a + rows + 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  m.receiveShadow = true;
  m.userData.beach = 'sand';
  return m;
}

// 頂點、片段著色器共用：海岸線（同 beach.ts 的 shoreAt）、一波浪的相位、漫上沙灘的邊緣、浪峰在哪、海面高度
const WAVE_GLSL = /* glsl */ `
  uniform float uTime;
  uniform vec2 uOut;
  uniform float uShore;
  uniform float uPeriod;
  uniform float uReach;
  float shoreAt(float u) { return uShore + ${SHORE_WIGGLE.toFixed(1)} * (0.6 * sin(u * 0.045 + 0.7) + 0.4 * sin(u * 0.11 + 2.1)); }
  float phaseAt(float u) { return fract(uTime / uPeriod + sin(u * 0.05) * 0.04); }
  // 海水邊緣：浪打上來（ph 0.5～0.72 漫到 -reach），再慢慢退回海岸線
  float edgeAt(float u, float ph) {
    float run = smoothstep(0.5, 0.72, ph) * (1.0 - smoothstep(0.72, 1.0, ph));
    return -uReach * run + sin(u * 0.31 + uTime * 0.4) * 0.15;
  }
  // 浪峰：從外海 14 推到邊緣（ph 0～0.72）
  float frontAt(float ph, float edge) { return mix(14.0, edge, smoothstep(0.0, 0.72, ph)); }
  // 浪峰隆起多高（碎浪前最高，推到岸邊變平）
  float crestAt(float d, float ph, float front) {
    float k = (d - front) / 1.3;
    float rise = smoothstep(0.0, 0.12, ph) * (1.0 - smoothstep(0.5, 0.7, ph));
    return 0.3 * exp(-k * k) * (k < 0.0 ? 1.4 : 1.0) * rise * smoothstep(0.0, 4.0, d); // 靠岸那側陡一點
  }
  // 海面高度（離 WATER_Y）：外海湧浪三層往岸邊推，近岸變小；加上這一波的浪峰
  float waveAt(vec2 p, out float crest) {
    float u = dot(p, vec2(-uOut.y, uOut.x));
    float a = dot(p, uOut);
    float d = a - shoreAt(u);
    float ph = phaseAt(u);
    float front = frontAt(ph, edgeAt(u, ph));
    float swell = 0.1 * sin(0.42 * a + 1.5 * uTime + 0.12 * u)
      + 0.05 * sin(0.85 * a - 0.33 * u + 2.4 * uTime)
      + 0.022 * sin(1.9 * (p.x * 0.7 + p.y * 0.3) + 3.1 * uTime);
    // 淺水區海床是平的、只比水面低 0.08：那裡（含海岸線彎進去最多 2 × SHORE_WIGGLE）湧浪不起伏，只有往上隆起的浪峰
    float open = smoothstep(${(SHALLOW_W + 2 * SHORE_WIGGLE + 1).toFixed(1)}, ${(SHALLOW_W + 2 * SHORE_WIGGLE + 13).toFixed(1)}, d) * (1.0 - smoothstep(60.0, 90.0, d));
    crest = crestAt(d, ph, front);
    return swell * open + crest;
  }
`;

const WATER_VERT = /* glsl */ `
  #include <fog_pars_vertex>
  ${WAVE_GLSL}
  varying vec3 vWorld;
  varying float vCrest;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    float crest;
    wp.y += waveAt(wp.xz, crest);
    vWorld = wp.xyz;
    vCrest = crest;
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;
const WATER_FRAG = /* glsl */ `
  #include <fog_pars_fragment>
  ${WAVE_GLSL}
  uniform float uNight;
  uniform sampler2D uNormals;
  uniform vec3 uSunDir; // 看得到的太陽（真的仰角，可以在地平線下；S138）
  uniform vec3 uSunColor;
  uniform float uSunOn; // 陰天、雨雪時變弱（0～1）
  // 水面細紋（同 three.js Ocean 範例 Water.js 的 getNoise）：同一張法線貼圖兩種尺度、往兩個方向捲動疊起來。
  // 範例有四層，另外兩層是幾公里大的紋路，這裡的海看不出來；沒有顯示卡（軟體繪圖）每個像素少取兩次貼圖
  vec3 ripples(vec2 uv) {
    vec2 uv0 = uv / 103.0 + vec2(uTime / 17.0, uTime / 29.0);
    vec2 uv1 = uv / 107.0 - vec2(uTime / -19.0, uTime / 31.0);
    vec4 n = texture2D(uNormals, uv0) + texture2D(uNormals, uv1);
    n = n - 1.0; // 兩張相加 0～2 換成 −1～1
    return normalize(n.xzy * vec3(1.5, 1.0, 1.5));
  }
  varying vec3 vWorld;
  varying float vCrest;
  void main() {
    vec2 p = vWorld.xz;
    float u = dot(p, vec2(-uOut.y, uOut.x));
    float d = dot(p, uOut) - shoreAt(u); // 往海為正
    float ph = phaseAt(u);
    float edge = edgeAt(u, ph);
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
    // 起伏的明暗：照實際的面（螢幕導數）打光，加太陽反光與斜看時反射天空
    vec3 ng = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    if (ng.y < 0.0) ng = -ng;
    vec3 rn = ripples(p * 3.75); // Ocean 範例的單位是公尺、這裡 1 ≈ 3.75 公尺：紋路一樣約 100 公尺重複一次（太細的話縮小取樣把法線平均掉，整片變平）
    vec3 n = normalize(vec3(ng.x + rn.x, ng.y, ng.z + rn.z));
    vec3 v = normalize(cameraPosition - vWorld);
    vec3 l = normalize(vec3(0.35, 0.8, 0.3));
    vec3 shallow = vec3(0.22, 0.60, 0.58);
    vec3 deep = vec3(0.02, 0.16, 0.32);
    vec3 col = mix(shallow, deep, smoothstep(0.0, 18.0, d));
    col *= 0.55 + 0.6 * max(dot(n, l), 0.0);
    float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    vec3 skyRef = vec3(0.72, 0.84, 0.95) * mix(1.0, 0.25, uNight);
    #ifdef USE_FOG
      skyRef = mix(skyRef, fogColor, 0.5); // 斜看反射的天空跟著天色（黃昏偏橘、夜裡暗）
    #endif
    col = mix(col, skyRef, fres * 0.45);
    // 浪花：浪峰頂上、碎在邊緣的白沫
    float front = frontAt(ph, edge);
    float foam = smoothstep(0.1, 0.24, vCrest) * (0.7 + 0.3 * sin(u * 0.9 + uTime * 1.3));
    foam = max(foam, smoothstep(1.0, 0.0, abs(d - front)) * smoothstep(0.55, 0.75, ph) * 0.8); // 碎開往岸上推的那一條
    foam = max(foam, smoothstep(0.6, 0.0, d - edge) * 0.9);
    col = mix(col, vec3(0.95, 0.97, 0.98) * mix(1.0, 0.35, uNight), clamp(foam, 0.0, 1.0));
    col *= mix(1.0, 0.35, uNight);
    // 太陽反光（S138）：照真的太陽方向，不套投影子光源的仰角下限——太陽貼近海平面時，水面細紋把反光拉成一條往太陽的光帶。
    // 高掛時只有一點點高光（同 Water.js 的 shiny 100）；低的時候亮、偏橘金、多一層寬的暈；
    // 太陽剛落下（地平線下 15° 內）天邊的餘暉照樣在海上留一條暖色的帶子，所以光帶照「地平線上那一點」算
    vec3 sd = normalize(uSunDir);
    float low = 1.0 - smoothstep(0.08, 0.5, sd.y); // 1 貼近地平線、0 高掛
    float above = smoothstep(-0.03, 0.03, sd.y); // 太陽本身還在地平線上
    float dusk = smoothstep(-0.26, -0.02, sd.y) * (1.0 - smoothstep(0.2, 0.45, sd.y)); // 黃昏、黎明（含剛落下的餘暉）
    vec3 ls = normalize(vec3(sd.x, max(sd.y, 0.03), sd.z));
    float c = max(dot(reflect(-ls, n), v), 0.0);
    vec3 gold = mix(uSunColor, vec3(1.0, 0.55, 0.18), 0.45 + 0.45 * low);
    float glint = pow(c, 100.0) * mix(0.5, 3.0, low) * above + pow(c, 260.0) * 3.0 * dusk; // 點點閃光
    float sheen = pow(c, 10.0) * 0.9 * dusk; // 寬的暖色帶
    col += gold * (glint + sheen) * uSunOn;
    float alpha = max(mix(0.55, 0.95, smoothstep(0.0, 6.0, d)), foam);
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
    // 海上的霧比陸地淡（走路的霧 25～110 一開就把海洗成天空色）：從 3 倍起霧、2 倍處全白，都在鏡頭遠裁切面內，地平線自然融進天空
    #ifdef USE_FOG
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear * 3.0, fogFar * 2.0, vFogDepth));
    #endif
  }
`;

// 水面法線貼圖（three.js 範例的 waternormals.jpg，MIT，見 public/textures/License.txt）：整個頁面共用一張、不釋放（同 glowMap）
let normals: THREE.Texture | null = null;
function waterNormals() {
  if (!normals) {
    normals = new THREE.TextureLoader().load(import.meta.env.BASE_URL + 'textures/waternormals.jpg');
    normals.wrapS = normals.wrapT = THREE.RepeatWrapping;
  }
  return normals;
}

/** 海面反光照的太陽（S138）：方向是單位向量、真的仰角；`on` 陰天雨雪時變小。 */
export interface SeaSun {
  dir: THREE.Vector3;
  color: THREE.Color;
  on: number;
}

export interface BeachView {
  update(seconds: number, night: number, sun: SeaSun): void;
}

/** 畫沙灘與海，`area` 是地圖範圍（沙灘沿岸鋪滿它再多 200）；回傳每格更新浪的函式。 */
export function drawBeach(g: THREE.Group, b: Beach, area: Box, night: boolean, tone: (hex: string) => string, grassAt: (x: number, z: number) => THREE.Color): BeachView {
  const { lat } = beachFrame(b);
  const us = [area.minX, area.maxX].flatMap((x) => [area.minZ, area.maxZ].map((z) => x * lat.x + z * lat.z));
  const u0 = Math.min(...us) - 200;
  const u1 = Math.max(...us) + 200;
  // 沙灘：內緣照 sandAt 彎（草地只鋪到 b.sand，這裡第一排伸到它外面接上），內緣外 FRINGE 是草地顏色漸變成沙（不是一刀切）；
  // 沙子本身照雜訊有深淺斑塊；到最外面那段海岸線的淺水區外緣都是平的（y −0.015，略高於草地 −0.02），再陡降到海床
  const sandColor = new THREE.Color(tone(night ? SAND_NIGHT : SAND_DAY));
  const flat = b.shore + SHORE_WIGGLE + SHALLOW_W;
  g.add(sandMesh(b, steps(u0, u1, 2), flat, sandColor, grassAt));
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0 },
      uNight: { value: night ? 1 : 0 },
      uOut: { value: new THREE.Vector2(b.out.x, b.out.z) },
      uShore: { value: b.shore },
      uPeriod: { value: WAVE_PERIOD },
      uReach: { value: WAVE_REACH },
      uSunDir: { value: new THREE.Vector3(0.35, 0.8, 0.3).normalize() },
      uSunColor: { value: new THREE.Color(1, 0.95, 0.85) },
      uSunOn: { value: 1 }
    }
  ]);
  uniforms.uNormals = { value: waterNormals() }; // merge 會複製貼圖：每次重建多一張 1024² 留在 GPU 上，共用的那張放在 merge 外面
  const waterMat = new THREE.ShaderMaterial({ uniforms, vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, transparent: true, fog: true, depthWrite: false, side: THREE.DoubleSide });
  // 海：近岸（浪漫上來的地方到外海 90，起伏要細）每 0.5～2 一格，再往外到遠方是粗的一大塊（平的，霧蓋掉）
  const near0 = b.shore - SHORE_WIGGLE - WAVE_REACH - 0.5;
  const near1 = b.shore + SHORE_WIGGLE + 90;
  const ds = [...steps(near0, b.shore + SHORE_WIGGLE + 16, 0.5), ...steps(b.shore + SHORE_WIGGLE + 17, near1, 2)];
  // 近岸細網格沿海岸切成每段 SEA_CHUNK（S135 效能：原本一整片沿整條海岸、每格都畫，城市中心走路時是畫面裡最大的一塊）：
  // 視錐外的段落 three.js 自己略過，太遠的由場景的 fogCull 照海的霧（陸地的兩倍）略過；包圍球加大 1（頂點在著色器裡抬高）
  const near: THREE.Mesh[] = [];
  for (let ua = u0; ua < u1; ua += SEA_CHUNK) {
    const m = new THREE.Mesh(grid(b, steps(ua, Math.min(u1, ua + SEA_CHUNK), 1.5), ds, () => WATER_Y), waterMat);
    m.geometry.computeBoundingSphere();
    m.geometry.boundingSphere!.radius += 1;
    m.userData.beach = 'sea-near';
    near.push(m);
  }
  const far = new THREE.Mesh(grid(b, [u0 - SEA_FAR, u0, u1, u1 + SEA_FAR], [near1, near1 + SEA_FAR], () => WATER_Y), waterMat);
  const sides = [-1, 1].map((k) => new THREE.Mesh(grid(b, k < 0 ? [u0 - SEA_FAR, u0] : [u1, u1 + SEA_FAR], [near0 + SHORE_WIGGLE, near1], () => WATER_Y), waterMat));
  for (const w of [far, ...sides]) {
    w.frustumCulled = false; // 一大片平的，包圍球一定在畫面裡
    w.userData.beach = 'sea';
  }
  for (const w of [...near, far, ...sides]) {
    w.renderOrder = 1;
    g.add(w);
  }
  drawProps(g, b, night);
  return {
    update(seconds, n, sun) {
      uniforms.uTime!.value = seconds % 10000;
      uniforms.uNight!.value = n;
      (uniforms.uSunDir!.value as THREE.Vector3).copy(sun.dir);
      (uniforms.uSunColor!.value as THREE.Color).copy(sun.color);
      uniforms.uSunOn!.value = sun.on;
    }
  };
}

// 一組 instance：每個位置照 heading 轉、放在 y（沒給是 0）、順著坡往前低 pitch
function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, at: { x: number; z: number; heading: number; y?: number; pitch?: number }[], colors?: THREE.Color[]) {
  const m = new THREE.InstancedMesh(geo, mat, at.length);
  const o = new THREE.Object3D();
  at.forEach((p, i) => {
    o.position.set(p.x, p.y ?? 0, p.z);
    o.rotation.set(p.pitch ?? 0, p.heading, 0, 'YXZ');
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
  const ups = b.umbrellas.map((p) => ({ ...p, heading: 0, y: beachY(b, p) ?? 0 }));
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
    o.position.set(t.x, beachY(b, t) ?? 0, t.z);
    o.rotation.y = t.heading;
    o.traverse((m) => { m.castShadow = true; m.receiveShadow = true; });
    g.add(o);
  }
}

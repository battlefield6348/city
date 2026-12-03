import * as THREE from 'three';

/**
 * 車身的漆面、拉花與貼膜（S226，使用者 2026-12-02：烤漆之外要有金屬漆、珍珠漆、消光；雙色拉花；上膜）。
 * 車是一般的 Lambert 材質（沒有反光），所以在著色器裡補：每個 instance 帶 `instanceFinish`
 * （x 漆面或貼膜代碼、y 拉花代碼、z 這台有沒有烤漆）與 `instanceColor2`（拉花第二色，換算法同烤漆），
 * 環境反射照半球光的天空／地面色、高光照第一盞平行光（太陽），所以白天夜晚自動跟著變。只有車身那幾塊零件會補。
 * 拉花與花紋照車的模型座標（`uBoxMin`／`uBoxSize` 正規化到 0～1：x 往車的左邊、y 往上、z 往車頭）。
 * 一整塊的機車（S226）帶頂點屬性 `paintMask`（1 是車殼）：烤漆、拉花、漆面、貼膜只上在車殼，座墊、輪胎、引擎照原色。
 * 機車零件分區（S226 後續）：`paintMask` 2 是座墊、3 是車架／輪框，`instanceFinish.w` 的位元 1、2 表示座墊、車架有沒有換色，
 * 換成 `instanceSeat`／`instanceFrame`（直接取代頂點色）。
 */
export const FINISH_CODE = { stock: 0, gloss: 1, metallic: 2, pearl: 3, satin: 4, matte: 5 } as const;
export const WRAP_CODE = { none: 0, chrome: 6, chameleon: 7, carbon: 8, camo: 9 } as const;
export const LIVERY_CODE = { none: 0, twotone: 1, stripes: 2, side: 3, hood: 4 } as const;
export type Finish = keyof typeof FINISH_CODE;
export type Wrap = keyof typeof WRAP_CODE;
export type Livery = keyof typeof LIVERY_CODE;

const VERT_HEAD = `attribute vec4 instanceFinish;
attribute vec3 instanceColor2;
#ifdef PAINT_MASK
attribute float paintMask;
attribute vec3 instanceSeat;
attribute vec3 instanceFrame;
#endif
uniform vec3 uBoxMin;
uniform vec3 uBoxSize;
varying vec4 vFinish;
varying vec3 vFinishPos;
varying vec3 vFinishNrm;
varying vec3 vPaint2;
varying float vMask;
`;
const VERT_BODY = /* glsl */ `
vFinish = instanceFinish;
vFinishPos = (position - uBoxMin) / max(uBoxSize, vec3(1e-4));
vFinishNrm = normal;
vec3 finOwn = vec3(1.0);
#ifdef USE_COLOR
  finOwn *= color.rgb;
#endif
vMask = 1.0;
vPaint2 = finOwn * instanceColor2;
#ifdef PAINT_MASK
  float finShell = abs(paintMask - 1.0) < 0.5 ? 1.0 : 0.0;
  vMask = finShell;
  // 車殼：烤漆直接取代原本的頂點色（不是乘上去，紅色車殼噴藍色才不會變黑）
  vPaint2 = mix(finOwn * instanceColor2, instanceColor2, finShell);
  #ifdef USE_INSTANCING_COLOR
    if (instanceFinish.z > 0.5) vColor.rgb = mix(finOwn, instanceColor, finShell);
  #endif
  #ifdef USE_COLOR
    float finTrim = floor(instanceFinish.w + 0.5);
    if (abs(paintMask - 2.0) < 0.5 && mod(finTrim, 2.0) > 0.5) vColor.rgb = instanceSeat;
    if (abs(paintMask - 3.0) < 0.5 && finTrim > 1.5) vColor.rgb = instanceFrame;
  #endif
#endif
`;
const FRAG_HEAD = `uniform vec3 uBoxSize;
varying vec4 vFinish;
varying vec3 vFinishPos;
varying vec3 vFinishNrm;
varying vec3 vPaint2;
varying float vMask;
float finHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float finNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(finHash(i), finHash(i + vec3(1, 0, 0)), f.x), mix(finHash(i + vec3(0, 1, 0)), finHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(finHash(i + vec3(0, 0, 1)), finHash(i + vec3(1, 0, 1)), f.x), mix(finHash(i + vec3(0, 1, 1)), finHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`;
// 拉花：照正規化的模型座標決定這一點是不是第二色
const FRAG_LIVERY = /* glsl */ `
if (vFinish.y > 0.5 && vMask > 0.5) {
  int lv = int(vFinish.y + 0.5);
  vec3 lp = vFinishPos;
  bool on = false;
  if (lv == 1) on = lp.y < 0.42;
  else if (lv == 2) { float d = abs(lp.x - 0.5); on = d < 0.075 && d > 0.022; }
  else if (lv == 3) on = lp.y > 0.30 && lp.y < 0.39;
  else if (lv == 4) on = lp.z > 0.70;
  if (on) diffuseColor.rgb = finPre.rgb * vPaint2;
}
`;
const FRAG_BODY = /* glsl */ `
if (vFinish.x > 0.5 && vMask > 0.5) {
  int fk = int(vFinish.x + 0.5);
  vec3 fN = normalize(normal);
  vec3 fV = normalize(vViewPosition);
  float ndv = clamp(dot(fN, fV), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 5.0);
  vec3 fR = inverseTransformDirection(reflect(-fV, fN), viewMatrix);
  vec3 sky = vec3(0.6, 0.7, 0.8);
  vec3 gnd = vec3(0.25);
  #if NUM_HEMI_LIGHTS > 0
    sky = hemisphereLights[0].skyColor;
    gnd = hemisphereLights[0].groundColor;
  #endif
  vec3 env = mix(gnd, sky, smoothstep(-0.2, 0.4, fR.y));
  float sharp = 0.0;
  float soft = 0.0;
  vec3 sunC = vec3(0.0);
  #if NUM_DIR_LIGHTS > 0
    vec3 fL = directionalLights[0].direction;
    float nh = max(dot(fN, normalize(fL + fV)), 0.0);
    float lit = step(0.0, dot(fN, fL));
    sunC = directionalLights[0].color;
    sharp = pow(nh, 120.0) * lit;
    soft = pow(nh, 14.0) * lit;
  #endif
  vec3 base = diffuseColor.rgb;
  vec3 lw = vec3(0.299, 0.587, 0.114);
  float irr = dot(outgoingLight, lw) / max(dot(base, lw), 1e-3); // 這一點受了多少光（換底色的貼膜用）
  vec3 raw = vFinishPos * uBoxSize * (60.0 / max(uBoxSize.z, 1e-3)); // 花紋座標：照車長縮放，大車小車紋路一樣密
  if (fk == 1) { // 亮面清漆：一層透明的反光
    outgoingLight += env * (0.04 + 0.5 * fres) + sunC * sharp * 0.8;
  } else if (fk == 2) { // 金屬漆：反光帶車色、亮片在高光裡閃
    float flake = step(0.9, finHash(floor(vFinishPos * 90.0)));
    outgoingLight = outgoingLight * 0.7 + env * base * (0.35 + 0.4 * fres) + env * fres * 0.3 + sunC * (sharp * 0.9 + soft * base * 0.6 + flake * sqrt(soft) * 0.5);
  } else if (fk == 3) { // 珍珠漆：看的角度不同顏色微微偏移
    vec3 iri = 0.5 + 0.5 * cos(6.2832 * (ndv * 0.9 + vec3(0.0, 0.33, 0.67)));
    outgoingLight = outgoingLight * mix(vec3(1.0), 0.75 + 0.5 * iri, 0.35) + env * (0.05 + 0.45 * fres) + sunC * (sharp * 0.7 + soft * 0.15);
  } else if (fk == 4) { // 緞面：柔和的大片高光
    outgoingLight += env * 0.06 * (1.0 + fres) + sunC * soft * 0.18;
  } else if (fk == 5) { // 消光：不反光、顏色稍微灰一點
    outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, lw)), 0.12) * 0.9;
  } else if (fk == 6) { // 電鍍鏡面膜：幾乎全是反射；有烤漆就是那個顏色的電鍍
    vec3 tint = vFinish.z > 0.5 ? base / max(max(base.r, base.g), max(base.b, 1e-3)) : vec3(1.0);
    outgoingLight = env * mix(vec3(1.0), tint, 0.7) * 1.05 + base * irr * 0.05 + sunC * (sharp * 1.6 + soft * 0.2);
  } else if (fk == 7) { // 變色龍膜：照角度在紫、青、金之間換
    vec3 cham = 0.5 + 0.5 * cos(6.2832 * (ndv * 1.3 + vec3(0.62, 0.15, 0.85)));
    outgoingLight = cham * irr * 0.85 + env * (0.05 + 0.5 * fres) + sunC * (sharp * 0.9 + soft * 0.25);
  } else if (fk == 8) { // 碳纖維膜：照面朝哪個軸投影的斜紋編織
    vec3 an = abs(normalize(vFinishNrm));
    vec2 uv = an.x > an.y && an.x > an.z ? raw.zy : an.y > an.z ? raw.xz : raw.xy;
    vec2 cell = floor(uv);
    vec2 cf = fract(uv);
    float weave = mod(cell.x + cell.y, 2.0) < 1.0 ? cf.x : cf.y;
    vec3 carbon = vec3(0.035 + 0.045 * sin(weave * 3.1416));
    outgoingLight = carbon * irr + env * (0.04 + 0.45 * fres) + sunC * (sharp * 0.8 + soft * 0.12);
  } else if (fk == 9) { // 迷彩膜：叢林四色、消光
    float n = finNoise(raw * 0.12) * 0.65 + finNoise(raw * 0.31) * 0.35;
    vec3 camo = n < 0.38 ? vec3(0.17, 0.2, 0.09) : n < 0.52 ? vec3(0.3, 0.33, 0.13) : n < 0.64 ? vec3(0.36, 0.3, 0.2) : vec3(0.07, 0.07, 0.05);
    outgoingLight = camo * irr;
  }
}
`;

/**
 * 給一塊車身零件的 InstancedMesh 加上漆面：幾何多 instance 屬性、材質補著色器（之後的天氣補丁會接在後面）。
 * `box` 是整台車的模型座標外框（拉花、花紋照它正規化）。幾何有 `paintMask` 屬性就只上在車殼。
 */
export function addFinish(mesh: THREE.InstancedMesh, box: THREE.Box3) {
  const n = mesh.count;
  const geo = mesh.geometry;
  geo.setAttribute('instanceFinish', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
  geo.setAttribute('instanceColor2', new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3));
  const mask = !!geo.getAttribute('paintMask');
  const mat = mesh.material as THREE.Material;
  if (mask) {
    mat.defines = { ...mat.defines, PAINT_MASK: '' };
    geo.setAttribute('instanceSeat', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('instanceFrame', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3));
  }
  const uniforms = { uBoxMin: { value: box.min.clone() }, uBoxSize: { value: box.getSize(new THREE.Vector3()) } };
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey;
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = VERT_HEAD + shader.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>\n${VERT_BODY}`);
    shader.fragmentShader = FRAG_HEAD + shader.fragmentShader
      .replace('#include <color_fragment>', `vec4 finPre = diffuseColor;\n#include <color_fragment>\n${FRAG_LIVERY}`)
      .replace('#include <opaque_fragment>', `${FRAG_BODY}\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `${prevKey.call(mat)}|finish${mask ? 'm' : ''}`;
  mat.needsUpdate = true;
}

export interface FinishLook {
  surface: number; // FINISH_CODE 或 WRAP_CODE（貼膜蓋過漆面）
  livery: number; // LIVERY_CODE
  painted: boolean; // 這台有烤漆（車殼遮罩的機車才用得到）
  color2: THREE.Color | null; // 拉花第二色的 instance 顏色（已照烤漆換算），null 是白
  seat?: THREE.Color | null; // 機車座墊換的顏色（車殼遮罩的機車才用得到），null 是原色
  frame?: THREE.Color | null; // 機車車架／輪框換的顏色
}
export const NO_FINISH: FinishLook = { surface: 0, livery: 0, painted: false, color2: null };

/** 設第 i 台的漆面（沒有漆面屬性的零件不理）；回傳有沒有設。 */
export function setFinish(mesh: THREE.InstancedMesh, i: number, look: FinishLook) {
  const a = mesh.geometry.getAttribute('instanceFinish') as THREE.InstancedBufferAttribute | undefined;
  if (!a) return false;
  a.setXYZW(i, look.surface, look.livery, look.painted ? 1 : 0, (look.seat ? 1 : 0) + (look.frame ? 2 : 0));
  a.needsUpdate = true;
  for (const [name, c] of [['instanceSeat', look.seat], ['instanceFrame', look.frame]] as const) {
    const t = mesh.geometry.getAttribute(name) as THREE.InstancedBufferAttribute | undefined;
    if (!t || !c) continue;
    t.setXYZ(i, c.r, c.g, c.b);
    t.needsUpdate = true;
  }
  const c = mesh.geometry.getAttribute('instanceColor2') as THREE.InstancedBufferAttribute;
  const c2 = look.color2;
  c.setXYZ(i, c2?.r ?? 1, c2?.g ?? 1, c2?.b ?? 1);
  c.needsUpdate = true;
  return true;
}

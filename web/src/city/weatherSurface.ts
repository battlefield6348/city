import * as THREE from 'three';
import type { Box } from './walk';

// 地面積雪與雨天濕地（S196，2026-11-26 使用者給 Minecraft 雪地、雪路、雨天街景的參考圖；S182 那種一塊塊貼在地上的橢圓已拿掉）：
// 不加物件，直接在室外材質的著色器裡改顏色——朝上的面照雪量用雜訊一塊塊蓋白（側面不蓋），深色柏油變成灰色雪泥；
// 下雨時朝上的面變深、帶天空反光，平地上照雜訊出現更暗更亮的水坑。屋裡（`setWeatherSurface` 的 shelters）不積不濕。
// 不是整片變：雪與水坑都照雜訊一塊塊出現（2026-11-26 使用者：不要求全部地板都改變，至少某些地方呈現）；
// 效能：晴天整段跳過、鏡頭 REACH 外不算（遠處漸淡），沒有額外物件與繪製呼叫。

export const MAX_SHELTERS = 8;
const REACH = 70; // 地面：鏡頭多遠以內才算（效能：遠處的像素整段跳過，再外面交給霧）
const REACH_HIGH = 150; // 屋頂、樹冠（離地 HIGH 以上）：遠處也看得到白頂

/** 全部打過補丁的材質共用同一組 uniform（改值不用重編）。 */
const U = {
  wxSnow: { value: 0 },
  wxWet: { value: 0 },
  wxSky: { value: new THREE.Color('#9fb3c8') },
  wxBox: { value: Array.from({ length: MAX_SHELTERS }, () => new THREE.Vector4(0, 0, -1, -1)) },
  wxCut: { value: new Array<number>(MAX_SHELTERS).fill(0) },
  // 地面挖洞（2026-11-27 住家泳池往地下挖）：世界座標 minX, minZ, maxX, maxZ，範圍裡貼地（y −0.03～0.02：城市柏油 0、郊區草地 −0.02、住家草坪 0.015）、朝上的地面不畫
  wxHole: { value: new THREE.Vector4(0, 0, -1, -1) },
  wxHole2: { value: new THREE.Vector4(0, 0, -1, -1) }, // 第二個洞（S222 住家車庫的升降井）
  wxEven: { value: 0 }, // 1＝整片一樣濕、不分一塊塊水坑（AI 城走路模式，S228）
  wxPuddleCut: { value: 0.58 } // 水坑門檻（雜訊高於這個才積水；AI 城 S228 照設定調，一般城市不變）
};

/** 地面濕度統一 0～1（2026-12-03 使用者：走進城市地面濕度全部統一、不用一塊一塊） */
export function setGroundEven(even: number) {
  U.wxEven.value = even;
}

/** 水坑面積 0～1（S228 AI 城）：0.45 等於原本一般城市的面積 */
export function setPuddleCover(cover: number) {
  U.wxPuddleCut.value = 0.58 + (0.45 - Math.min(1, Math.max(0, cover))) * 0.5;
}

/** 住家泳池（往地下挖）上方那塊地面挖空；null 收掉。城市柏油地面（y 0）與郊區草地（y −0.02）都套了這組著色器。 */
export function setGroundHole(box: Box | null, slot: 0 | 1 = 0) {
  (slot ? U.wxHole2 : U.wxHole).value.set(box ? box.minX : 0, box ? box.minZ : 0, box ? box.maxX : -1, box ? box.maxZ : -1);
}

/** 每格（或天氣變了）由場景呼叫：雪量、濕度 0～1、目前天空色（水面反光）、遮蔽的範圍（方框裡、cut 以下不積不濕）。 */
export function setWeatherSurface(snow: number, wet: number, sky: THREE.Color, shelters: ReadonlyArray<{ box: Box; cut: number }>) {
  U.wxSnow.value = snow;
  U.wxWet.value = wet;
  U.wxSky.value.copy(sky);
  for (let i = 0; i < MAX_SHELTERS; i++) {
    const s = shelters[i];
    U.wxBox.value[i]!.set(s ? s.box.minX : 0, s ? s.box.minZ : 0, s ? s.box.maxX : -1, s ? s.box.maxZ : -1);
    U.wxCut.value[i] = s ? s.cut : 0;
  }
}

const HEAD = /* glsl */ `
uniform float wxSnow;
uniform float wxWet;
uniform vec3 wxSky;
uniform vec4 wxBox[${MAX_SHELTERS}];
uniform float wxCut[${MAX_SHELTERS}];
uniform vec4 wxHole;
uniform vec4 wxHole2;
uniform float wxPuddleCut;
uniform float wxEven;
float wxHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wxNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wxHash(i), wxHash(i + vec2(1.0, 0.0)), f.x), mix(wxHash(i + vec2(0.0, 1.0)), wxHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
`;

// 放在 normal_fragment_maps 之後：normal（視空間）已算好、光照還沒用 diffuseColor
const BODY = /* glsl */ `
float wxDist = length(vViewPosition);
if ((wxSnow > 0.001 || wxWet > 0.001) && wxDist < ${REACH_HIGH.toFixed(1)}) {
  vec3 wxP = (-vViewPosition - viewMatrix[3].xyz) * mat3(viewMatrix); // 視空間 → 世界座標
  // 屋頂、樹冠（離地高）蓋得比較完整、遠處也算；地面一塊塊、只算近處
  float wxHigh = smoothstep(0.3, 0.7, wxP.y);
  float wxReach = mix(${REACH.toFixed(1)}, ${REACH_HIGH.toFixed(1)}, wxHigh);
  float wxNear = 1.0 - smoothstep(wxReach * 0.7, wxReach, wxDist);
  vec3 wxN = normalize(normal * mat3(viewMatrix));
  float wxOpen = 1.0;
  for (int i = 0; i < ${MAX_SHELTERS}; i++) {
    vec4 b = wxBox[i];
    if (wxP.x > b.x && wxP.x < b.z && wxP.z > b.y && wxP.z < b.w && wxP.y < wxCut[i]) wxOpen = 0.0;
  }
  float wxLum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
  float wxSat = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
  // 樹葉（離地高、偏綠或秋天的橘黃）：樹冠多半是斜面，連斜面也積雪（2026-11-26 使用者：樹木不會積雪？原本只有最頂一小塊）
  float wxLeaf = wxHigh * smoothstep(0.02, 0.08, diffuseColor.g - diffuseColor.b) * step(diffuseColor.b, 0.5);
  float wxUp = smoothstep(mix(0.45, 0.0, wxLeaf), mix(0.85, 0.45, wxLeaf), wxN.y) * wxOpen * wxNear;
  float wxRoad = (1.0 - smoothstep(0.42, 0.58, wxLum)) * (1.0 - smoothstep(0.06, 0.16, wxSat)); // 地面上的灰色低彩度＝柏油（屋頂不算）
  wxRoad *= 1.0 - wxHigh;
  float wxN1 = wxNoise(wxP.xz * 1.3) * 0.65 + wxNoise(wxP.xz * 5.0) * 0.35;
  // 積雪：雪量越多門檻越低，雜訊高的地方先白；柏油上少一點、是灰色雪泥（車子壓過的路）
  float wxS = wxSnow * wxUp;
  // 門檻：雪越多越低；地面最多蓋約一半（一塊塊），屋頂、樹冠可以全白
  float wxT = 1.0 - wxSnow * (0.55 + 0.47 * wxHigh);
  float wxCover = wxS > 0.001 ? smoothstep(wxT - 0.06, wxT + 0.06, wxN1) * smoothstep(0.0, 0.3, wxS) : 0.0;
  wxCover *= mix(1.0, 0.45 + 0.4 * wxNoise(wxP.xz * 2.7 + 13.0), wxRoad);
  vec3 wxSnowCol = mix(vec3(0.94, 0.96, 1.0), vec3(0.63, 0.65, 0.69), wxRoad * 0.85);
  diffuseColor.rgb = mix(diffuseColor.rgb, wxSnowCol, wxCover);
  // 雨天：朝上的面變深、帶天空反光；平地上一塊塊水坑更暗更亮
  float wxW = wxWet * (1.0 - wxCover);
  float wxPuddle = wxW * smoothstep(0.92, 0.99, wxN.y) * wxOpen * wxNear * mix(smoothstep(wxPuddleCut, wxPuddleCut + 0.1, wxNoise(wxP.xz * 0.7 + 31.0)), 0.5, wxEven);
  diffuseColor.rgb *= 1.0 - wxW * (0.22 + 0.3 * wxUp) - wxPuddle * 0.5;
  float wxFres = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);
  // 反光只在斜看時明顯（低角度看過去像鏡面），從上往下看水坑是暗的——正面也加亮的話又變回一片片淺色斑（S182 被嫌的樣子）
  totalEmissiveRadiance += wxSky * (wxW * wxUp * 0.06 + wxPuddle * 0.55) * (0.03 + 0.97 * wxFres);
#ifdef LL_HEAD
  // AI 城局部光（S228，futureShaders.ts）：濕地倒影——附近真的有的燈、招牌、車燈才映在路上；水坑光澤高、濕柏油模糊
  if (llReflect > 0.001 && llCount > 0) {
    float wxGloss = wxW * wxUp * (1.0 - wxHigh);
    vec3 wxV = normalize(cameraPosition - wxP);
    vec3 wxSpec = llSpecular(wxP, wxN, wxV, max(2.0, mix(10.0, 60.0, clamp(wxPuddle / max(wxW, 0.001), 0.0, 1.0)) * llSharp));
    // 外圍柔光：很寬的反光瓣，讓燈的倒影往外暈開（S228 走路模式調）
    if (llSpread > 0.001) wxSpec = mix(wxSpec, llSpecular(wxP, wxN, wxV, 8.0), llSpread);
    vec3 wxRefl = wxSpec * (wxGloss * 0.35 + wxPuddle * 0.9) * llReflect * (0.25 + 0.75 * wxFres);
    if (llCool > 0.001) {
      float wxLum = dot(wxRefl, vec3(0.2126, 0.7152, 0.0722));
      wxRefl = mix(wxRefl, vec3(0.35, 0.3, 1.0) * (wxLum / 0.3612), llCool);
    }
    float wxPeak = max(wxRefl.r, max(wxRefl.g, wxRefl.b));
    if (llPeak > 0.001 && wxPeak > llPeak) wxRefl *= llPeak / wxPeak;
    totalEmissiveRadiance += wxRefl;
  }
#endif
}
`;

// 地面挖洞：只挖貼地、朝上的面（照螢幕導數算面的方向），池壁、池底、平台不受影響
const HOLE = /* glsl */ `
{
  vec3 hp = (-vViewPosition - viewMatrix[3].xyz) * mat3(viewMatrix);
  bool inHole = (wxHole.z > wxHole.x && hp.x > wxHole.x && hp.x < wxHole.z && hp.z > wxHole.y && hp.z < wxHole.w)
    || (wxHole2.z > wxHole2.x && hp.x > wxHole2.x && hp.x < wxHole2.z && hp.z > wxHole2.y && hp.z < wxHole2.w);
  if (inHole && hp.y > -0.03 && hp.y < 0.02) {
    vec3 fn = normalize(cross(dFdx(hp), dFdy(hp)));
    if (abs(fn.y) > 0.9) discard;
  }
}
`;

const patched = new WeakSet<THREE.Material>();

/** 給一個室外材質加上積雪與濕地（Lambert／Phong／Standard；其他種類、已補過的跳過）。保留原本的 onBeforeCompile 與快取鍵。 */
/** 補上積雪濕地；回傳這次有沒有真的改（改了要重編著色器）。 */
export function patchWeather(mat: THREE.Material): boolean {
  if (patched.has(mat)) return false;
  patched.add(mat);
  if (!(mat instanceof THREE.MeshLambertMaterial || mat instanceof THREE.MeshPhongMaterial || mat instanceof THREE.MeshStandardMaterial)) return false;
  if (mat.transparent && mat.opacity < 0.6) return false; // 玻璃、光暈不積雪
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey;
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    Object.assign(shader.uniforms, U);
    shader.fragmentShader = HEAD + shader.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${HOLE}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${BODY}`);
  };
  mat.customProgramCacheKey = () => `${prevKey.call(mat)}|wx`;
  mat.needsUpdate = true;
  return true;
}

/** 整個群組裡的網格材質都補上（新加的物件下次呼叫才補；已補過的不重做）；回傳這次新改了幾個。 */
export function patchWeatherTree(root: THREE.Object3D) {
  let n = 0;
  root.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh || o.userData.noWeather) return;
    const m = (o as THREE.Mesh).material;
    for (const mat of Array.isArray(m) ? m : m ? [m] : []) if (patchWeather(mat)) n++;
  });
  return n;
}

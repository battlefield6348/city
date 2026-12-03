import * as THREE from 'three';
import type { FutureLook } from './futureLook';

// AI 城夜間光影的著色器部分（S228）：只在 AI 城（THEME.neon）建場景前安裝一次，一般城市完全不經過這裡。
// 1. 霧：距離＋高度霧取代線性霧——近處清楚、中景漸層、遠景低對比青綠；低處較濃、高處留一點，很亮的窗與招牌透得過霧（不會變黑剪影）。
// 2. 發光增益：不受光的 MeshBasic（招牌、燈具、窗光）亮度乘 glowGain，泛光門檻才能只抓發光物、不抓被照亮的牆；不要的材質加 defines.NO_GLOW_GAIN。
// 3. 局部光：共用一組虛擬光源 uniform（位置、半徑、顏色、強度），受光材質在光照最後加漫射，雨天濕地再加拉長的鏡面倒影；
//    光源由場景每格挑鏡頭附近幾盞（futureLights.ts），不是每扇窗一盞 three 光源。
// 霧高度那幾個數值烤進著色器（改了要重新進城）；霧色、遠近與局部光、倒影強度是 uniform，開發面板即時生效。

let installed = false;
let original: { chunks: Record<string, string>; basic: string } | null = null;
const FOG_CHUNKS = ['fog_pars_vertex', 'fog_vertex', 'fog_pars_fragment', 'fog_fragment'] as const;

export function maxLocalLights(n: number) {
  return Math.max(1, Math.min(32, Math.round(n)));
}

/** 局部光共用 uniform；N 在安裝時決定（畫質分級），之後不變 */
export const LL = {
  llPos: { value: [] as THREE.Vector4[] }, // xyz 世界座標、w 半徑
  llCol: { value: [] as THREE.Vector4[] }, // rgb 線性色、a 強度
  llRef: { value: [] as number[] }, // 每盞光在濕地倒影裡的強度倍率（路燈弱、建築燈條與全息樹強）
  llCount: { value: 0 },
  llReflect: { value: 1 }, // 濕地倒影強度
  llSharp: { value: 1 }, // 倒影銳利度倍率
  llSpread: { value: 0 }, // 倒影外圍柔光比例
  llPeak: { value: 0 }, // 倒影最亮上限（0 不限）
  llWetLift: { value: 0 }, // 地面雨中額外的鏡面亮度（下雨時 = 雨量）
  llCool: { value: 0 } // 倒影色往藍紫偏的比例（亮度不變）
};
let llMax = 1;

const f = (v: number) => v.toFixed(4);

function fogChunks(look: FutureLook) {
  const pars_vertex = /* glsl */ `
#ifdef USE_FOG
	varying float vFogDepth;
	varying float vFogH;
#endif
`;
  const vertex = /* glsl */ `
#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
	vFogH = ( ( mvPosition.xyz - viewMatrix[ 3 ].xyz ) * mat3( viewMatrix ) ).y;
#endif
`;
  const pars_fragment = /* glsl */ `
#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	varying float vFogH;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif
`;
  const fragment = /* glsl */ `
#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
		gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
	#else
		float fogHk = exp( - max( vFogH - ${f(look.fogHeight)}, 0.0 ) * ${f(0.693 / Math.max(1, look.fogFalloff))} );
		float fogD = max( vFogDepth - fogNear, 0.0 ) / max( fogFar - fogNear, 1.0 ) * mix( ${f(look.fogHighFloor)}, 1.0, fogHk );
		float fogFactor = 1.0 - exp( -2.3 * fogD * sqrt( fogD ) );
		float fogLum = max( gl_FragColor.r, max( gl_FragColor.g, gl_FragColor.b ) );
		fogFactor *= 1.0 - ${f(look.fogGlowKeep)} * smoothstep( 0.9, 3.0, fogLum );
		gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor * mix( 0.85, 1.2, fogHk ), clamp( fogFactor, 0.0, 1.0 ) );
	#endif
#endif
`;
  return { pars_vertex, vertex, pars_fragment, fragment };
}

/** 建場景前呼叫一次（只限 AI 城）：換掉霧的 chunk、MeshBasic 加發光增益、決定局部光上限。重複呼叫不重裝。 */
export function installFutureShaders(look: FutureLook, lights: number) {
  if (installed) return;
  installed = true;
  const chunks = THREE.ShaderChunk as unknown as Record<string, string>;
  original = { chunks: Object.fromEntries(FOG_CHUNKS.map((k) => [k, chunks[k]!])), basic: THREE.ShaderLib.basic.fragmentShader };
  if (look.fog) {
    const c = fogChunks(look);
    THREE.ShaderChunk.fog_pars_vertex = c.pars_vertex;
    THREE.ShaderChunk.fog_vertex = c.vertex;
    THREE.ShaderChunk.fog_pars_fragment = c.pars_fragment;
    THREE.ShaderChunk.fog_fragment = c.fragment;
  }
  const basic = THREE.ShaderLib.basic;
  basic.fragmentShader = basic.fragmentShader.replace(
    '#include <opaque_fragment>',
    `#ifndef NO_GLOW_GAIN\n\toutgoingLight *= ${f(look.glowGain)};\n#endif\n#include <opaque_fragment>`
  );
  llMax = maxLocalLights(lights);
  LL.llPos.value = Array.from({ length: llMax }, () => new THREE.Vector4(0, -999, 0, 0));
  LL.llCol.value = Array.from({ length: llMax }, () => new THREE.Vector4());
  LL.llRef.value = new Array<number>(llMax).fill(1);
}

/** 一般城市建場景前呼叫：同一頁先進過 AI 城的話把全域 chunk 換回原樣（換城市平常整頁重載，這是保險） */
export function uninstallFutureShaders() {
  if (!installed || !original) return;
  Object.assign(THREE.ShaderChunk, original.chunks);
  THREE.ShaderLib.basic.fragmentShader = original.basic;
  installed = false;
  original = null;
}

/** 不吃發光增益的 MeshBasic（曳光彈、槍口火光這種本來就夠亮、再乘會刺眼的） */
export function noGlowGain<T extends THREE.Material>(mat: T): T {
  mat.defines = { ...mat.defines, NO_GLOW_GAIN: '' };
  return mat;
}

export function futureShadersInstalled() {
  return installed;
}

/** 局部光函式（加在受光材質最前面；用 LL_HEAD 防重複，天氣著色器的濕地倒影也用它判斷有沒有局部光） */
function head() {
  return /* glsl */ `
#ifndef LL_HEAD
#define LL_HEAD
#define LL_MAX ${llMax}
uniform vec4 llPos[LL_MAX];
uniform vec4 llCol[LL_MAX];
uniform float llRef[LL_MAX];
uniform int llCount;
uniform float llReflect;
uniform float llSharp;
uniform float llSpread;
uniform float llPeak;
uniform float llWetLift;
uniform float llCool;
vec3 llDiffuse(vec3 P, vec3 N) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < LL_MAX; i++) {
    if (i >= llCount) break;
    vec3 L = llPos[i].xyz - P;
    float d = length(L);
    float r = llPos[i].w;
    if (d >= r) continue;
    float a = 1.0 - d / r;
    a *= a;
    float nl = clamp(dot(N, L / max(d, 0.001)) * 0.8 + 0.2, 0.0, 1.0);
    sum += llCol[i].rgb * (llCol[i].a * a * nl);
  }
  return sum;
}
// 濕地倒影：Blinn-Phong 低光澤，斜看時自然拉成直條（像雨夜路面上招牌與路燈的倒影）
vec3 llSpecular(vec3 P, vec3 N, vec3 V, float shin) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < LL_MAX; i++) {
    if (i >= llCount) break;
    vec3 L = llPos[i].xyz - P;
    float d = length(L);
    float r = llPos[i].w * 2.2;
    if (d >= r) continue;
    vec3 Ld = L / max(d, 0.001);
    float a = 1.0 - d / r;
    float s = pow(max(dot(N, normalize(Ld + V)), 0.0), shin) * (shin + 2.0) * 0.08;
    sum += llCol[i].rgb * (llCol[i].a * llRef[i] * a * s * step(0.0, dot(N, Ld)));
  }
  return sum;
}
#endif
`;
}

const BODY = /* glsl */ `
{
  vec3 llP = (-vViewPosition - viewMatrix[3].xyz) * mat3(viewMatrix);
  vec3 llN = normalize(normal * mat3(viewMatrix));
  reflectedLight.directDiffuse += diffuseColor.rgb * llDiffuse(llP, llN);
}
`;

const patched = new WeakSet<THREE.Material>();

/** 受光材質（Lambert／Phong／Standard）接上局部光；回傳這次有沒有改 */
export function patchLocalLight(mat: THREE.Material): boolean {
  if (!installed || patched.has(mat)) return false;
  patched.add(mat);
  if (!(mat instanceof THREE.MeshLambertMaterial || mat instanceof THREE.MeshPhongMaterial || mat instanceof THREE.MeshStandardMaterial)) return false;
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey;
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    Object.assign(shader.uniforms, LL);
    shader.fragmentShader = head() + shader.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${BODY}`);
  };
  mat.customProgramCacheKey = () => `${prevKey.call(mat)}|ll`;
  mat.needsUpdate = true;
  return true;
}

/** 回傳這次材質有被改的物件（場景只預先編譯這些；整個場景 compileAsync 一次要幾十 ms，會一頓一頓） */
export function patchLocalLightTree(root: THREE.Object3D) {
  const changed: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh || o.userData.noLocalLight) return;
    const m = (o as THREE.Mesh).material;
    let hit = false;
    for (const mat of Array.isArray(m) ? m : m ? [m] : []) if (patchLocalLight(mat)) hit = true;
    if (hit) changed.push(o);
  });
  return changed;
}

// 走進城市才有的霓虹燈條（2026-12-03 使用者：市區房子的燈條不一定要用黃光、可以是霓虹；俯瞰維持原色）：
// 燈條的顏色是建模時烤在頂點色裡的，兩種模式共用材質，所以用一個共用 uniform 在著色器裡切換——走路時把偏黃的燈條換成霓虹色，每棟一色
export const FX = { fxWalk: { value: 0 }, fxStrip: { value: 1 } };

const NEON_GLSL = /* glsl */ `
uniform float fxWalk;
uniform float fxStrip;
vec3 fxNeon(float h) {
  // 2026-12-03 使用者：市區建築物光條比例更多藍紫色系、藍紫色比例再多一點、「70% 藍紫」——藍 35%、紫 35%、青 12%、洋紅 9%、冷白 6%、橘 3%
  return h < 0.35 ? vec3(0.30, 0.55, 1.0) : h < 0.70 ? vec3(0.62, 0.40, 1.0) : h < 0.82 ? vec3(0.33, 0.85, 0.83) : h < 0.91 ? vec3(0.91, 0.36, 0.51) : h < 0.97 ? vec3(0.84, 0.92, 1.0) : vec3(1.0, 0.55, 0.25);
}
float fxHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

/** 偏黃的顏色（r ≥ g > b、b 明顯小）在走路模式換成霓虹色；cell 是同一棟共用的雜湊格（世界座標） */
export function neonSwap(color: string, cell: string) {
  return `if (fxWalk > 0.5 && ${color}.r > 0.3 && ${color}.g > ${color}.b * 1.5 && ${color}.g <= ${color}.r * 1.05) ${color} = fxNeon(fxHash(${cell})) * max(${color}.r, ${color}.g);`;
}

/** 系列模組的燈條材質（MeshBasic、頂點色）接上走路霓虹；要在負責人色、篩選變淡的掛勾之後掛（插在它們前面，先換色再乘負責人色） */
export function neonStripHook(mat: THREE.Material) {
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, renderer) => {
    prev.call(mat, sh, renderer);
    Object.assign(sh.uniforms, FX);
    sh.vertexShader = 'varying vec3 vFxW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n\tvFxW = (mvPosition.xyz - viewMatrix[3].xyz) * mat3(viewMatrix);');
    sh.fragmentShader = NEON_GLSL + 'varying vec3 vFxW;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n\t${neonSwap('diffuseColor.rgb', 'floor(vFxW.xz / 3.0)')}\n\tif (fxWalk > 0.5) diffuseColor.rgb *= fxStrip;`);
  };
  mat.customProgramCacheKey = () => `${prevKey.call(mat)}|neon`;
  return mat;
}

/** 遠景巨塔著色器用的霓虹函式（字串，加在片段著色器最前面；uniform 要另外接 FX） */
export const NEON_HEAD = NEON_GLSL;

export interface LocalLight {
  x: number;
  y: number;
  z: number;
  range: number;
  color: THREE.Color; // 線性色
  intensity: number;
  reflect: number; // 濕地倒影強度倍率
  lamp?: boolean; // 路燈（倒影另外乘 look.lampReflect）
}

/** 場景每格把挑好的光源寫進 uniform（超過上限的截掉） */
export function setLocalLights(list: ReadonlyArray<LocalLight>, look: FutureLook, wet: number) {
  const n = look.localLights ? Math.min(list.length, llMax) : 0;
  for (let i = 0; i < n; i++) {
    const l = list[i]!;
    LL.llPos.value[i]!.set(l.x, l.y, l.z, l.range * look.localRange);
    LL.llCol.value[i]!.set(l.color.r, l.color.g, l.color.b, l.intensity * look.localIntensity);
    LL.llRef.value[i] = l.reflect * (l.lamp ? look.lampReflect : 1);
  }
  LL.llCount.value = n;
  LL.llReflect.value = look.wet ? look.reflection : 0;
  LL.llSharp.value = look.reflectionSharp;
  LL.llSpread.value = look.reflectionSpread;
  LL.llPeak.value = look.reflectionPeak;
  LL.llWetLift.value = look.wet ? wet : 0;
  LL.llCool.value = look.reflectionCool;
}

export function localLightMax() {
  return llMax;
}

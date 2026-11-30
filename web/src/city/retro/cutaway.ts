// Retro 2.5D 的遮擋（S210）：人前面（往鏡頭那邊）擋住的東西，在著色器裡把一圈像素用網點淡掉，看得到人。
// 建築、樹、高架、室內牆都一樣處理，不用一個一個判斷；只是畫面，碰撞、物理、遊戲狀態都不變（主規格「鏡頭與遮擋」）。
// 只套在城市與郊區群組的材質上（人、車、名牌不會被挖）；陰影圖用的深度材質不挖，影子照舊。
// 做法跟 holes.ts 一樣在 onBeforeCompile 裡接上，原本的 onBeforeCompile 照樣跑。
import * as THREE from 'three';
import type { Vec3 } from './camera';

/** 挖開的半徑（世界單位，垂直於視線量）；0 是關掉 */
export const CUT_RADIUS = 1.6;
/** 離人往鏡頭方向這麼近的不挖（人腳邊的地面、身旁的牆） */
const CUT_NEAR = 0.6;
/** 遮擋中心（胸口）在腳上方多高；比腳再低 0.1 以下的不挖（中心由 CityScene 設在腳上方 0.35） */
const FEET_BELOW_CENTER = 0.25;

const uniforms = {
  retroCutCenter: { value: new THREE.Vector3() },
  retroCutDir: { value: new THREE.Vector3(0, 1, 0) },
  retroCutRadius: { value: 0 }
};

/** 每格設定：人的位置（胸口）、往鏡頭的方向、半徑（0 關掉）。 */
export function setCutaway(center: Vec3, toward: Vec3, radius: number) {
  uniforms.retroCutCenter.value.set(center.x, center.y, center.z);
  uniforms.retroCutDir.value.set(toward.x, toward.y, toward.z).normalize();
  uniforms.retroCutRadius.value = radius;
}

export function cutawayOff() {
  uniforms.retroCutRadius.value = 0;
}

/** 讓這個材質會被挖開（一個材質只改一次）。回傳有沒有改（改了要重新編譯）。 */
export function patchCutaway(m: THREE.Material): boolean {
  if (m.userData.retroCut || !('isMeshLambertMaterial' in m || 'isMeshStandardMaterial' in m || 'isMeshBasicMaterial' in m || 'isMeshPhongMaterial' in m)) return false;
  m.userData.retroCut = true;
  const prev = m.onBeforeCompile;
  const prevKey = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (shader, renderer) => {
    prev.call(m, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRetroWorld;').replace(
      '#include <project_vertex>',
      `#include <project_vertex>
#ifdef USE_INSTANCING
vRetroWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
vRetroWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif`
    );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRetroWorld;\nuniform vec3 retroCutCenter;\nuniform vec3 retroCutDir;\nuniform float retroCutRadius;')
      .replace(
        'void main() {',
        `void main() {
  // 比腳低的（地面、路面、人行道）不挖：俯角低時人前面的地面也在視線半徑內
  if (retroCutRadius > 0.0 && vRetroWorld.y > retroCutCenter.y - ${FEET_BELOW_CENTER.toFixed(2)}) {
    vec3 rd = vRetroWorld - retroCutCenter;
    float along = dot(rd, retroCutDir);
    float side = length(rd - along * retroCutDir);
    // 邊緣網點漸變（4×4 Bayer），不是一刀切：越靠中間挖越多
    float cut = smoothstep(retroCutRadius, retroCutRadius * 0.6, side) * smoothstep(${CUT_NEAR.toFixed(2)}, ${(CUT_NEAR + 0.8).toFixed(2)}, along);
    vec2 fc = floor(gl_FragCoord.xy);
    vec2 h = floor(fc * 0.5);
    float bayer = fract(dot(h, vec2(0.5, h.y * 0.75))) * 0.25 + fract(dot(fc, vec2(0.5, fc.y * 0.75)));
    if (cut > bayer + 0.03) discard;
  }`
      );
  };
  m.customProgramCacheKey = () => `${prevKey()}|retroCut`;
  m.needsUpdate = true;
  return true;
}

/** 整個群組底下的網格材質都挖得開（新加進來的下次再補，回傳這次改了幾個）。 */
export function patchCutawayTree(root: THREE.Object3D): number {
  let n = 0;
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || o.userData.noCutaway) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) if (m && patchCutaway(m)) n++;
  });
  return n;
}

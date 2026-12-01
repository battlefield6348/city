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
  retroCutRadius: { value: 0 },
  // 房間模式（S218）：範圍 (minX, minZ, maxX, maxZ)、高度 (地板, 天花板)、靠鏡頭要剖開的牆 (西, 東, 北, 南)、開不開
  retroRoomBox: { value: new THREE.Vector4() },
  retroRoomY: { value: new THREE.Vector3() },
  retroRoomSides: { value: new THREE.Vector4() },
  retroRoomOn: { value: 0 }
};

/** 剖開的牆留多高的牆腳（從地板算） */
const WALL_STUB = 0.12;
/** 牆多厚以內算牆（貼著房間邊緣這麼近的才剖） */
const WALL_BAND = 0.2;
/** 房間範圍往外多留一點（外牆本身） */
const ROOM_PAD = 0.3;

/** `base`：往下畫到哪（沒給是地板下 0.5）；靠鏡頭的牆腳也從它算——住家二樓設一樓地面，挑空處看得到一樓（S219） */
export type RetroRoom = { box: { minX: number; maxX: number; minZ: number; maxZ: number }; floor: number; ceil: number; base?: number };

/**
 * 房間模式（S218，使用者：室內要像冒險者公會那樣是整個場景）：房間範圍外、天花板以上、地板以下都不畫，
 * 靠鏡頭那側的牆（toward 的水平方向指向的兩面）只留牆腳，看得到整個房間。null 關掉。
 */
export function setRoom(room: RetroRoom | null, toward: { x: number; z: number }) {
  if (!room) {
    uniforms.retroRoomOn.value = 0;
    return;
  }
  const b = room.box;
  uniforms.retroRoomBox.value.set(b.minX, b.minZ, b.maxX, b.maxZ);
  uniforms.retroRoomY.value.set(room.floor, room.ceil, room.base ?? room.floor);
  uniforms.retroRoomSides.value.set(toward.x < -0.1 ? 1 : 0, toward.x > 0.1 ? 1 : 0, toward.z < -0.1 ? 1 : 0, toward.z > 0.1 ? 1 : 0);
  uniforms.retroRoomOn.value = 1;
}

/** 每格設定：人的位置（胸口）、往鏡頭的方向、半徑（0 關掉）。 */
export function setCutaway(center: Vec3, toward: Vec3, radius: number) {
  uniforms.retroCutCenter.value.set(center.x, center.y, center.z);
  uniforms.retroCutDir.value.set(toward.x, toward.y, toward.z).normalize();
  uniforms.retroCutRadius.value = radius;
}

export function cutawayOff() {
  uniforms.retroCutRadius.value = 0;
  uniforms.retroRoomOn.value = 0;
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
      .replace('#include <common>', '#include <common>\nvarying vec3 vRetroWorld;\nuniform vec3 retroCutCenter;\nuniform vec3 retroCutDir;\nuniform float retroCutRadius;\nuniform vec4 retroRoomBox;\nuniform vec3 retroRoomY;\nuniform vec4 retroRoomSides;\nuniform float retroRoomOn;')
      .replace(
        'void main() {',
        `void main() {
  if (retroRoomOn > 0.5) {
    vec3 rw = vRetroWorld;
    vec4 rb = retroRoomBox;
    if (rw.x < rb.x - ${ROOM_PAD.toFixed(2)} || rw.x > rb.z + ${ROOM_PAD.toFixed(2)} || rw.z < rb.y - ${ROOM_PAD.toFixed(2)} || rw.z > rb.w + ${ROOM_PAD.toFixed(2)} || rw.y > retroRoomY.y || rw.y < retroRoomY.z - 0.5) discard;
    if (rw.y > retroRoomY.z + ${WALL_STUB.toFixed(2)} && (
      (retroRoomSides.x > 0.5 && rw.x < rb.x + ${WALL_BAND.toFixed(2)}) || (retroRoomSides.y > 0.5 && rw.x > rb.z - ${WALL_BAND.toFixed(2)}) ||
      (retroRoomSides.z > 0.5 && rw.z < rb.y + ${WALL_BAND.toFixed(2)}) || (retroRoomSides.w > 0.5 && rw.z > rb.w - ${WALL_BAND.toFixed(2)}))) discard;
  }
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

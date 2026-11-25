// 怪獸打壞的橋梁、軌道、車站（S126）：高架、環狀線都是整條合併的大網格，拆不了單一段，
// 改在著色器裡把「破洞」範圍（垂直圓柱，只算離地 HOLE_FLOOR 以上，地面不會破）的像素丟掉，場景另外丟碎塊下去。
// 城裡沒有怪獸了 clearHoles 全部補回來。
// shortcut: 只是畫面，車、人、列車照樣走得過破洞（碰撞、路面高度沒改）；要掉下去再改 highwayHeight／stationFloor
import * as THREE from 'three';

export const MAX_HOLES = 64; // 巨人一次爆炸用兩個（S188），32 個幾次就把變身的大洞蓋掉
const HOLE_FLOOR = 0.3; // 離地這麼高以下不挖（地面、路面）
const HOLE_DEPTH = 3; // 破洞往上下各挖多高

// 每個破洞是 (x, y, z, 半徑)，半徑 0 是沒用到
const holes = { value: Array.from({ length: MAX_HOLES }, () => new THREE.Vector4(0, 0, 0, 0)) };
let next = 0;

/** 開一個破洞（環狀覆寫，最多 MAX_HOLES 個）。 */
export function addHole(at: { x: number; y: number; z: number }, r: number) {
  holes.value[next++ % MAX_HOLES]!.set(at.x, at.y, at.z, r);
}

export function clearHoles() {
  for (const v of holes.value) v.set(0, 0, 0, 0);
  next = 0;
}

export function holeCount() {
  return Math.min(next, MAX_HOLES);
}

/** 讓這個材質會被挖洞（一個材質只改一次；原本的 onBeforeCompile 照樣跑）。 */
export function patchHoles(m: THREE.Material) {
  if (m.userData.holes) return;
  m.userData.holes = true;
  const prev = m.onBeforeCompile;
  const prevKey = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (shader, renderer) => {
    prev.call(m, shader, renderer);
    shader.uniforms.kaijuHoles = holes;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKaijuWorld;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
#ifdef USE_INSTANCING
vKaijuWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
vKaijuWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vKaijuWorld;\nuniform vec4 kaijuHoles[${MAX_HOLES}];`)
      .replace(
        'void main() {',
        `void main() {
  if (vKaijuWorld.y > ${HOLE_FLOOR.toFixed(2)}) {
    for (int i = 0; i < ${MAX_HOLES}; i++) {
      vec4 h = kaijuHoles[i];
      if (h.w > 0.0 && abs(vKaijuWorld.y - h.y) < ${HOLE_DEPTH.toFixed(1)} && distance(vKaijuWorld.xz, h.xz) < h.w) discard;
    }
  }`
      );
  };
  m.customProgramCacheKey = () => prevKey() + '|kaijuHoles';
  m.needsUpdate = true;
}

// 變身巨人（S188，Three.js）：秘技變身時有 TITAN_CHANCE 的機率變成人形巨人，不是怪獸。
// 模型是市民（Kenney Mini Characters 光頭的 male-b）放大到 KAIJU_HEIGHT，材質換成解剖肌肉模型那種外觀（使用者給的參考圖）。
// 外型刻意不照任何作品的角色做
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { KAIJU_HEIGHT, TITAN_RUN, TITAN_WALK } from './kaiju';
import type { KaijuKit, KaijuRig } from './kaijuModel';

// 比例（2026-11-25 使用者：不太像肌肉人）：Mini Characters 是大頭短腿的 Q 版，照骨頭改成長腿、寬胸、粗手、小頭。
// 模型的動畫每格都會寫骨頭的縮放（全是 1），所以模板把動畫的 .scale 軌拿掉，這裡設的才留得住
const TORSO = new THREE.Vector3(1.3, 1.25, 1.25);
const BONE_SCALE: Record<string, THREE.Vector3> = {
  'leg-left': new THREE.Vector3(1.25, 1.9, 1.25),
  'leg-right': new THREE.Vector3(1.25, 1.9, 1.25),
  torso: TORSO,
  'arm-left': new THREE.Vector3(1.35, 1.2, 1.2), // 手臂沿 x 長
  'arm-right': new THREE.Vector3(1.35, 1.2, 1.2),
  head: new THREE.Vector3(0.5 / TORSO.x, 0.5 / TORSO.y, 0.5 / TORSO.z) // 掛在軀幹底下，扣掉軀幹的縮放
};
const STRIDE_DAMP = 0.4; // 走、跑動作的擺幅縮到幾成（原本腿前後擺 ±60°／±90°，巨人大步慢走看起來要小一點）
const IDLE_SLOW = 0.45; // 站著的呼吸晃動放慢
const STEAM_GLOW = '#ff5a2a'; // 蒸氣爆發蓄力時全身發紅

// 肌肉材質：每隻一份（蓄力時各自發紅）。vObj 是模型原本的座標（蒙皮前、縮放前：腳底 y = 0、腿到 0.176、軀幹到 0.343、
// 手臂往兩側 x ±0.1～0.38、頭 0.343～0.67），照它分區畫：肌肉纖維、胸肌下緣與股四頭肌的溝、腹肌格與白線、
// 膝蓋手肘腳踝手腕的淡色肌腱、頭頂的腱膜；頭部照原貼圖留下深色的眼睛眉毛
function muscleMaterial(map: THREE.Texture | null): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color: '#ffffff', map, emissive: STEAM_GLOW, emissiveIntensity: 0 });
  m.name = 'titan-muscle';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;\nfloat line(float d, float w) { return 1.0 - smoothstep(w * 0.5, w, abs(d)); }')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        vec3 muscle = vec3(0.72, 0.22, 0.15);
        vec3 deep = vec3(0.45, 0.10, 0.07);
        vec3 tendon = vec3(0.93, 0.86, 0.72);
        float x = vObj.x, y = vObj.y, z = vObj.z, ax = abs(x);
        bool head = y > 0.36;
        bool leg = y < 0.176 && ax < 0.13;
        bool arm = !head && !leg && ax > 0.105;
        bool front = z > 0.02;
        // 纖維：四肢順著長的方向，軀幹斜的，對比低一點，看起來是紋理不是條紋
        float along = arm ? ax : y;
        float across = arm ? y + z : x * 0.8 + z + (leg ? 0.0 : y * 0.5);
        float fiber = 0.5 + 0.5 * sin(across * 900.0 + sin(along * 80.0) * 2.0);
        vec3 c = mix(deep, muscle, 0.55 + 0.45 * fiber);
        float pale = 0.0, groove = 0.0;
        if (leg) {
          pale = max(line(y - 0.012, 0.02), front ? line(length(vec2((ax - 0.0836) * 1.4, y - 0.085)), 0.03) : 0.0); // 腳踝、膝蓋骨
          groove = front && y > 0.1 ? line(ax - 0.0836, 0.008) : 0.0; // 大腿正面中間的溝
        } else if (arm) {
          pale = max(line(ax - 0.25, 0.014), smoothstep(0.32, 0.345, ax)); // 手肘、手腕到手
          groove = line(ax - 0.14, 0.01); // 三角肌下緣
        } else if (!head) {
          if (front && ax < 0.06 && y < 0.27) {
            pale = max(line(x, 0.007), max(line(y - 0.2, 0.006), max(line(y - 0.225, 0.006), line(y - 0.25, 0.006)))); // 白線、腹肌格
            pale = max(pale, line(y - 0.18, 0.01)); // 腰
          }
          if (front) groove = line(y - (0.272 + 3.0 * x * x), 0.009) * step(ax, 0.1); // 胸肌下緣
        } else {
          pale = smoothstep(0.56, 0.62, y) * 0.8; // 頭頂腱膜
        }
        c = mix(c, deep * 0.6, groove);
        c = mix(c, tendon, clamp(pale, 0.0, 1.0));
        if (head && lum < 0.18) c = diffuseColor.rgb; // 眼睛、眉毛
        diffuseColor.rgb = c;`
      );
  };
  return m;
}

/** 市民模型整理成巨人模板：改比例、放大、腳底貼地、換肌肉材質；動畫拿掉縮放軌。 */
export function titanTemplate(gltf: { scene: THREE.Object3D; animations: THREE.AnimationClip[] }): KaijuKit {
  const src = gltf.scene;
  for (const [name, v] of Object.entries(BONE_SCALE)) src.getObjectByName(name)?.scale.copy(v);
  src.updateMatrixWorld(true);
  src.scale.multiplyScalar(KAIJU_HEIGHT / new THREE.Box3().setFromObject(src, true).getSize(new THREE.Vector3()).y);
  src.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(src, true);
  src.position.y -= b.min.y;
  const wrap = new THREE.Group();
  wrap.add(src);
  let map: THREE.Texture | null = null;
  src.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.castShadow = true;
    o.frustumCulled = false; // 骨架動畫會讓包圍盒失準
    map ??= (o.material as THREE.MeshStandardMaterial).map;
    (o.material as THREE.Material).dispose();
  });
  const mat = muscleMaterial(map);
  src.traverse((o) => {
    if (o instanceof THREE.Mesh) o.material = mat;
  });
  const clips = gltf.animations.map((c) => new THREE.AnimationClip(c.name, c.duration, c.tracks.filter((t) => !t.name.endsWith('.scale'))));
  // 步伐對上移動（2026-11-25 使用者：動作跟行走對不起來）：走、跑的轉動往原姿勢收 STRIDE_DAMP，再照腿長與擺幅算原速一秒走多遠，
  // makeTitan 把動畫速度設成「實際速度 ÷ 這個」，腳才不會在地上滑。一步跨 2·腿長·sin(擺幅)，一個循環兩步
  wrap.updateMatrixWorld(true);
  const leg = src.getObjectByName('leg-left');
  const legLen = leg ? leg.getWorldPosition(new THREE.Vector3()).y : KAIJU_HEIGHT * 0.45;
  const stride: Record<string, number> = {};
  for (const c of clips) {
    if (c.name !== 'walk' && c.name !== 'sprint') continue;
    let swing = 0;
    for (const t of c.tracks) {
      if (!t.name.endsWith('.quaternion')) continue;
      const bone = src.getObjectByName(t.name.slice(0, -'.quaternion'.length));
      if (!bone) continue;
      const rest = bone.quaternion.clone();
      const q = new THREE.Quaternion();
      for (let i = 0; i < t.values.length; i += 4) {
        q.fromArray(t.values, i);
        rest.clone().slerp(q, STRIDE_DAMP).toArray(t.values, i);
        if (bone === leg) swing = Math.max(swing, rest.angleTo(q.fromArray(t.values, i)));
      }
    }
    stride[c.name] = (4 * legLen * Math.sin(swing)) / c.duration;
  }
  wrap.userData.stride = stride; // 原速播放時一秒走幾單位
  return { scene: wrap, clips };
}

/** 複製一隻巨人；骨架、材質各自一份，幾何跟模板共用。動作對應：吼叫是雙手舉高、跑是衝刺。 */
export function makeTitan(kit: KaijuKit): KaijuRig {
  const root = cloneSkinned(kit.scene) as THREE.Group;
  let glow: THREE.MeshLambertMaterial | null = null;
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.material = glow ??= muscleMaterial((o.material as THREE.MeshLambertMaterial).map);
  });
  const mixer = new THREE.AnimationMixer(root);
  const clip = (n: string) => mixer.clipAction(THREE.AnimationClip.findByName(kit.clips, n) ?? kit.clips[0]!);
  const actions = { idle: clip('idle'), walk: clip('walk'), run: clip('sprint'), roar: clip('holding-both'), death: clip('die') };
  const stride = kit.scene.userData.stride as Record<string, number>;
  actions.walk.timeScale = stride.walk ? TITAN_WALK / stride.walk : IDLE_SLOW;
  actions.run.timeScale = stride.sprint ? TITAN_RUN / stride.sprint : IDLE_SLOW;
  actions.idle.timeScale = IDLE_SLOW;
  for (const a of [actions.roar, actions.death]) {
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
  }
  actions.idle.play();
  return { root, mixer, actions, pose: 'idle', head: root.getObjectByName('head') ?? root, glow: glow!, titan: true };
}

// 落雷（變身時從天上劈下來）：幾段鋸齒的發光細柱，閃幾下就收；不加真的燈光（加光源會讓全場材質重新編譯）
export const BOLT_SECONDS = 1;
export function makeBolt(at: { x: number; y: number; z: number }, height = 120): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: '#e8f0ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const geo = new THREE.CylinderGeometry(1, 1, 1, 6, 1);
  geo.translate(0, 0.5, 0);
  const segs = 14;
  let from = new THREE.Vector3(at.x + (Math.random() - 0.5) * 20, at.y + height, at.z + (Math.random() - 0.5) * 20);
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const jit = i === segs ? 0 : 6 * (1 - t * 0.7);
    const to = new THREE.Vector3(at.x + (Math.random() - 0.5) * jit, at.y + height * (1 - t), at.z + (Math.random() - 0.5) * jit);
    const seg = new THREE.Mesh(geo, mat);
    seg.position.copy(from);
    seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    seg.scale.set(0.22, from.distanceTo(to), 0.22);
    g.add(seg);
    from = to;
  }
  // 落地那點的一團白光
  const flash = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), mat);
  flash.position.set(at.x, at.y, at.z);
  flash.scale.setScalar(3);
  g.add(flash);
  return g;
}

/** 落雷一閃一閃（age 秒）；回傳 false 就該收掉 */
export function stepBolt(g: THREE.Group, age: number): boolean {
  if (age >= BOLT_SECONDS) return false;
  g.visible = age < 0.3 || Math.sin(age * 60) > -0.3; // 先亮一段，之後閃
  const m = (g.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
  m.opacity = 1 - age / BOLT_SECONDS;
  return true;
}

export function disposeBolt(g: THREE.Group) {
  g.removeFromParent();
  const segs = g.children as THREE.Mesh[];
  segs[0]!.geometry.dispose();
  segs[segs.length - 1]!.geometry.dispose();
  (segs[0]!.material as THREE.Material).dispose();
}

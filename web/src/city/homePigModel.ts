import * as THREE from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { gltfLoader } from './gltfLoader';
import type { HomePig } from './homePig';

export interface HomePigView {
  root: THREE.Group;
  sync: (pig: HomePig) => void;
}

const TINT_NORMAL = new THREE.Color('#ffffff');
const TINT_ANGRY = new THREE.Color('#ff8a98');
const TINT_MUD = new THREE.Color('#6e4a2c'); // S202 滾過泥巴：照 mud 往深褐染
const FOAM_COUNT = 22;

/**
 * S194：住家一樓粉紅寵物豬「Zark」的 3D 遊戲角色模型（Poly by Google `models/home/pig.glb`，CC-BY 3.0）。
 * - 保留模型原本可愛彩繪貼圖，頭上不掛名牌。
 * - 依狀態驅動走路搖擺彈跳、吃飯低頭、趴下睡覺／陪看電視、開心蹦跳與生氣泛紅跺腳。
 */
export function makeHomePigView(): HomePigView {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  const tintMats: THREE.MeshStandardMaterial[] = [];
  let lastAnimTime = 0;
  let halfW = 0.06; // 豬身半寬（模型載好再量），側躺時要抬這麼高才不會陷進地板
  let side = 0; // 曬太陽側躺的程度 0～1（慢慢倒下、慢慢起來）
  // S202 肥皂泡：身上一圈白色小泡泡（照 foam 多少畫幾顆、大小）
  const foam = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 8, 6), new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.92 }), FOAM_COUNT);
  foam.count = 0;
  rig.add(foam);
  const foamAt = Array.from({ length: FOAM_COUNT }, (_, i) => {
    const a = i * 2.39;
    return new THREE.Vector3(Math.cos(a) * 0.07, 0.1 + ((i * 7) % 5) * 0.012, Math.sin(a) * 0.11);
  });
  const foamM = new THREE.Matrix4();
  // S202 頭上的泡泡：只在想出門、打滾、等洗澡與洗澡中、洗完說謝謝時顯示 pig.bubble（語氣比照 Zark 原本的提示）（樣式同玩家聊天泡泡 .city-bubble）
  const anchor = document.createElement('div');
  anchor.className = 'city-bubble-anchor pig-bubble'; // 場景重建住家時照 .pig-bubble 收掉舊的（CSS2D 的祖先被移掉時元素不會自己消失）
  const bubbleEl = document.createElement('div');
  bubbleEl.className = 'city-bubble';
  bubbleEl.hidden = true;
  anchor.append(bubbleEl);
  const bubble = new CSS2DObject(anchor);
  // 貼在頭上（2026-11-27 使用者：第一人稱看不太到泡泡）：原本 0.32 跟第一人稱眼睛一樣高，白泡泡疊在白牆、窗框那一帶看不出來
  bubble.position.set(0, 0.2, 0);
  root.add(bubble);
  const mudTint = new THREE.Color();

  if (typeof window !== 'undefined') {
    const loader = gltfLoader();
    void loader
      .loadAsync(`${import.meta.env.BASE_URL}models/home/pig.glb`)
      .then((gltf) => {
        const model = gltf.scene;
        model.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          o.castShadow = true;
          o.receiveShadow = true;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            if (m instanceof THREE.MeshStandardMaterial) {
              m.roughness = Math.max(0.55, m.roughness);
              tintMats.push(m);
            }
          }
        });

        // 等比縮放成可愛迷你寵物豬尺寸（長約 0.26 單位 ≈ 98cm）並讓四腳貼齊地板
        model.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxHoriz = Math.max(size.x, size.z, 0.001);
        const scale = 0.26 / maxHoriz;
        model.scale.multiplyScalar(scale);
        model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
        halfW = (Math.min(size.x, size.z) * scale) / 2;
        rig.add(model);
      })
      .catch(() => {
        /* 測試或離線環境略過模型載入 */
      });
  }

  const sync = (pig: HomePig) => {
    const t = pig.animTime;
    const dt = Math.max(0, Math.min(0.1, t - lastAnimTime));
    lastAnimTime = t;

    const isAngry = pig.state === 'angry';
    const isLying = pig.state === 'sleep' || ((pig.state === 'watch_tv' || pig.state === 'sunbathe') && !pig.moving); // 曬太陽也趴著
    const isEating = pig.state === 'eat' && !pig.moving;
    const isPlaying = pig.state === 'play' || pig.state === 'happy' || pig.state === 'washed' || pig.state === 'mud'; // 洗完開心蹦跳、在泥巴裡打滾

    // 地板表面高 y = 0.04
    root.position.set(pig.x, 0.04 + pig.lift, pig.z); // S202：後院平台、草地照場景給的地面高
    root.rotation.y = pig.heading;

    const say = pig.state === 'wantout' || pig.state === 'mud' || pig.state === 'yard' || pig.state === 'washed' || (pig.state === 'sunbathe' && !pig.moving) ? pig.bubble : ''; // 想出門、打滾、等洗與洗澡中、洗完
    if (bubbleEl.textContent !== say) bubbleEl.textContent = say;
    bubbleEl.hidden = !say || !pig.showBubble;
    const targetTint = isAngry ? TINT_ANGRY : mudTint.copy(TINT_NORMAL).lerp(TINT_MUD, pig.mud * 0.85);
    foam.count = Math.round(FOAM_COUNT * pig.foam);
    for (let i = 0; i < foam.count; i++) {
      const s = 0.6 + pig.foam * 0.8 + Math.sin(t * 3 + i) * 0.1;
      foamM.makeScale(s, s, s).setPosition(foamAt[i]!);
      foam.setMatrixAt(i, foamM);
    }
    foam.instanceMatrix.needsUpdate = true;
    for (const m of tintMats) m.color.lerp(targetTint, Math.min(1, dt * 8 + 0.12));

    // 曬太陽側躺（2026-11-27 使用者：趴著壓扁看起來不像躺著）：整隻繞身體前後軸倒向一邊、腳伸出去，抬起半個身寬貼地，肚子隨呼吸起伏
    side += ((pig.state === 'sunbathe' && !pig.moving ? 1 : 0) - side) * Math.min(1, dt * 3);
    if (side > 0.01) {
      const roll = 1.45 * side;
      rig.position.y = halfW * Math.sin(roll) - 0.004 * side;
      rig.rotation.set(0, 0, roll);
      rig.scale.set(1 + Math.sin(t * 1.8) * 0.02 * side, 1, 1);
    } else if (isLying) {
      rig.position.y = -0.02 + Math.sin(t * 2.2) * 0.0025;
      rig.rotation.set(pig.state === 'sleep' ? 0.06 : -0.05, 0, pig.state === 'sleep' ? 0.14 : 0);
      rig.scale.set(1.03, 0.86 + Math.sin(t * 2.2) * 0.015, 1.03);
    } else if (isEating) {
      rig.position.y = 0;
      rig.rotation.set(0.24 + Math.sin(t * 10) * 0.07, 0, 0);
      rig.scale.set(1, 1, 1);
    } else if (isPlaying) {
      rig.position.y = Math.abs(Math.sin(t * 8.5)) * 0.045;
      rig.rotation.set(-0.08, 0, Math.sin(t * 8.5) * 0.12);
      rig.scale.set(1, 1, 1);
    } else if (isAngry) {
      rig.position.y = Math.abs(Math.sin(t * 16)) * 0.03;
      rig.rotation.set(0.08, Math.sin(t * 22) * 0.1, Math.sin(t * 22) * 0.09);
      rig.scale.set(1.05, 1.05, 1.05);
    } else if (pig.moving) {
      // 可愛小碎步搖擺前進
      rig.position.y = Math.abs(Math.sin(t * 11)) * 0.014;
      rig.rotation.set(Math.sin(t * 11) * 0.04, 0, Math.sin(t * 11) * 0.085);
      rig.scale.set(1, 1, 1);
    } else {
      rig.position.y = Math.sin(t * 2.5) * 0.002;
      rig.rotation.set(0, Math.sin(t * 1.4) * 0.05, 0);
      rig.scale.set(1, 1, 1);
    }
  };

  return { root, sync };
}

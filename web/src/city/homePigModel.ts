import * as THREE from 'three';
import { gltfLoader } from './gltfLoader';
import type { HomePig } from './homePig';

export interface HomePigView {
  root: THREE.Group;
  sync: (pig: HomePig) => void;
}

const TINT_NORMAL = new THREE.Color('#ffffff');
const TINT_ANGRY = new THREE.Color('#ff8a98');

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
    const isLying = pig.state === 'sleep' || (pig.state === 'watch_tv' && !pig.moving);
    const isEating = pig.state === 'eat' && !pig.moving;
    const isPlaying = pig.state === 'play' || pig.state === 'happy';

    // 地板表面高 y = 0.04
    root.position.set(pig.x, 0.04, pig.z);
    root.rotation.y = pig.heading;

    const targetTint = isAngry ? TINT_ANGRY : TINT_NORMAL;
    for (const m of tintMats) m.color.lerp(targetTint, Math.min(1, dt * 8 + 0.12));

    if (isLying) {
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

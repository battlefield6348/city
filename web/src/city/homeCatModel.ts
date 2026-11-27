import * as THREE from 'three';
import { gltfLoader } from './gltfLoader';
import type { HomeCat } from './homeCat';

export interface HomeCatView {
  root: THREE.Group;
  sync: (cat: HomeCat) => void;
}

/**
 * S199：一樓沙發旁固定坐著的貓咪（Dingus / Maxwell `models/home/oiia-cat.glb`，CC-BY 3.0）。
 * 平常永遠淡定坐著；連點兩次觸發「OIIA CAT」迷因效果（浮空＋節奏高速自轉＋霓虹迷因光環）。
 */
export function makeHomeCatView(): HomeCatView {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  // 迷因光環（平常隱藏，OIIA 啟動時發光脈動）
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#22d3ee',
    transparent: true,
    opacity: 0.75,
    side: THREE.DoubleSide
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.24, 28), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.015;
  ring.visible = false;
  root.add(ring);

  const auraMat = new THREE.MeshBasicMaterial({
    color: '#f472b6',
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide
  });
  const aura = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.014, 8, 24), auraMat);
  aura.rotation.x = Math.PI / 2;
  aura.position.y = 0.14;
  aura.visible = false;
  root.add(aura);

  if (typeof window !== 'undefined') {
    const loader = gltfLoader();
    void loader
      .loadAsync(`${import.meta.env.BASE_URL}models/home/oiia-cat.glb`)
      .then((gltf) => {
        const model = gltf.scene;
        model.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          o.castShadow = true;
          o.receiveShadow = true;
        });
        model.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const scale = 0.28 / Math.max(size.x, size.z, 0.001);
        model.scale.multiplyScalar(scale);
        model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
        rig.add(model);
      })
      .catch(() => {
        /* 測試或離線環境略過模型載入 */
      });
  }

  let spinAngle = 0;
  let lastElapsed = 0;

  const sync = (cat: HomeCat) => {
    // 坐在咖啡色木紋地墊上（地墊頂面高 0.042 + 0.016 = 0.058）
    root.position.set(cat.x, 0.058, cat.z);

    if (cat.oiiaLeft > 0) {
      const dt = Math.max(0, Math.min(0.1, cat.oiiaElapsed - lastElapsed));
      lastElapsed = cat.oiiaElapsed;
      const t = cat.oiiaElapsed;
      // O-I-I-A-I 節奏：每 1.6 秒一輪，前段狂轉、中段微頓、後段極速暴轉
      const beat = t % 1.6;
      const burst = beat < 0.7 ? 24 : beat < 0.9 ? 5 : 34;
      spinAngle += dt * burst;

      rig.position.y = 0.075 + Math.sin(t * 14) * 0.028;
      rig.rotation.set(Math.sin(t * 16) * 0.08, cat.heading + spinAngle, Math.cos(t * 16) * 0.08);
      const pulse = 1 + Math.sin(t * 22) * 0.05;
      rig.scale.set(pulse, 2 - pulse, pulse);

      ring.visible = true;
      aura.visible = true;
      const hue = (t * 1.4) % 1;
      ringMat.color.setHSL(hue, 0.95, 0.6);
      auraMat.color.setHSL((hue + 0.5) % 1, 0.95, 0.65);
      const ringScale = 1 + Math.sin(t * 18) * 0.18;
      ring.scale.set(ringScale, ringScale, 1);
      aura.position.y = 0.12 + Math.sin(t * 14) * 0.04;
      aura.rotation.z = spinAngle * 0.5;
    } else {
      lastElapsed = 0;
      spinAngle = 0;
      rig.position.y = 0;
      rig.rotation.set(0, cat.heading, 0);
      rig.scale.set(1, 1, 1);
      ring.visible = false;
      aura.visible = false;
    }
  };

  return { root, sync };
}

import * as THREE from 'three';

// 鉤索兵（S197）的披風：綠色連帽披風掛在背上，背後一個雙翼盾徽（使用者 2026-11-26 給調查兵團披風的參考照片；
// 徽章是自己畫的雙翼盾形，不照官方徽章描）。座標是 Kenney 角色 torso 骨頭的局部單位（+z 是正面，胸口約 z 0.17，同 npcModel 的 box）
const CLOAK = '#2f5537';
let emblemTex: THREE.CanvasTexture | null = null;

// 盾形裡左白右藍兩片翅膀，每片照羽毛一根根畫（整頁共用一張，不釋放）
function emblem() {
  if (emblemTex) return emblemTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const shield = () => {
    g.beginPath();
    g.moveTo(18, 14); g.lineTo(110, 14); g.lineTo(110, 70);
    g.quadraticCurveTo(110, 104, 64, 120); g.quadraticCurveTo(18, 104, 18, 70);
    g.closePath();
  };
  shield();
  g.fillStyle = '#e9e7df'; g.fill();
  g.lineWidth = 5; g.strokeStyle = '#2a2f36'; g.stroke();
  const wing = (dir: number, color: string) => {
    for (let i = 0; i < 6; i++) {
      g.save();
      g.translate(64 - dir * 4, 92 - i * 2);
      g.rotate(dir * (-0.35 - i * 0.2));
      g.beginPath();
      g.ellipse(0, -26 - i * 1.5, 6, 28 - i * 1.5, 0, 0, Math.PI * 2);
      g.fillStyle = color; g.fill();
      g.lineWidth = 2; g.strokeStyle = '#1f2a3d'; g.stroke();
      g.restore();
    }
  };
  wing(1, '#f7f7f4');
  wing(-1, '#2d5fa8');
  emblemTex = new THREE.CanvasTexture(c);
  emblemTex.colorSpace = THREE.SRGBColorSpace;
  return emblemTex;
}

/** 掛在 torso 骨頭底下：披風（往後下襬微微張開）、垂在頸後的帽兜、背上的徽章。 */
export function scoutCloak(torso: THREE.Object3D) {
  const cloth = new THREE.MeshLambertMaterial({ color: CLOAK, side: THREE.DoubleSide });
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.46), cloth);
  cape.position.set(0, -0.02, -0.19);
  cape.rotation.x = 0.18; // 下襬往後張
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.11), cloth);
  hood.position.set(0, 0.2, -0.15);
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshLambertMaterial({ map: emblem(), transparent: true, alphaTest: 0.5 }));
  badge.position.set(0, 0.02, -0.006);
  badge.rotation.y = Math.PI; // 朝背後
  cape.add(badge);
  for (const m of [cape, hood]) { m.castShadow = true; torso.add(m); }
}

// 鉤索兵的繩子：深灰細圓柱（同玩家的鉤索），幾何材質整頁共用、不釋放；aimRope 從腰拉到釘點
const ropeMat = new THREE.MeshLambertMaterial({ color: '#3d4147' });
let ropeGeo: THREE.BufferGeometry | null = null;
export function scoutRope() {
  if (!ropeGeo) {
    ropeGeo = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true);
    ropeGeo.translate(0, 0.5, 0);
    ropeGeo.rotateX(Math.PI / 2); // 沿 +z 長，lookAt 對準釘點
  }
  return new THREE.Mesh(ropeGeo, ropeMat);
}
export function aimRope(rope: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, width = 0.022) {
  rope.position.copy(from);
  rope.lookAt(to);
  rope.scale.set(width, width, from.distanceTo(to));
}

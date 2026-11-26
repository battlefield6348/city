import * as THREE from 'three';

// 鉤索兵（S197）的披風：綠色連帽披風掛在背上，背後一個雙翼盾徽（使用者 2026-11-26 給調查兵團披風的參考照片；
// 徽章是自己畫的雙翼盾形，不照官方徽章描）。座標是 Kenney 角色 torso 骨頭的局部單位（+z 是正面，胸口約 z 0.17，同 npcModel 的 box）
const CLOAK = '#2f5537';
let emblemTex: THREE.CanvasTexture | null = null;

// 盾徽（2026-11-26 使用者給照片：盾左深右淺、中間一條線，藍白兩片翅膀往右上斜、藍的在後）：照構圖自己畫，不是官方圖檔描的
function drawEmblem(g: CanvasRenderingContext2D, S: number) {
  g.save(); g.scale(S / 256, S / 256);
  const shield = () => {
    g.beginPath();
    g.moveTo(52, 22); g.lineTo(204, 22); g.lineTo(204, 150);
    g.quadraticCurveTo(204, 205, 128, 236); g.quadraticCurveTo(52, 205, 52, 150);
    g.closePath();
  };
  // 盾：左深右淺兩色、中間一條直線
  shield(); g.fillStyle = '#d8cfbf'; g.fill();
  g.save(); shield(); g.clip();
  g.fillStyle = '#ece7dc'; g.fillRect(128, 0, 128, 256);
  g.fillStyle = '#b9ae9b'; g.fillRect(126, 0, 4, 256);
  // 一片翅膀：翼骨從下往右上，羽毛一根根朝右上方（越上面越長），從下往上疊
  const wing = (x0: number, fill: string, edge: string) => {
    const n = 7, ang = -0.6; // 羽毛方向：往右上約 35 度
    const dx = Math.cos(ang), dy = Math.sin(ang);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const bx = x0 + t * 34, by = 206 - t * 160;
      const len = 46 + t * 52, w = 9 + t * 3;
      const tx = bx + dx * len, ty = by + dy * len;
      const nx = -dy * w, ny = dx * w;
      g.beginPath();
      g.moveTo(bx, by);
      g.quadraticCurveTo(bx + dx * len * 0.5 - nx, by + dy * len * 0.5 - ny, tx, ty);
      g.quadraticCurveTo(bx + dx * len * 0.5 + nx * 1.4, by + dy * len * 0.5 + ny * 1.4, bx, by);
      g.closePath();
      g.fillStyle = fill; g.fill(); g.lineWidth = 3; g.strokeStyle = edge; g.stroke();
    }
    g.beginPath(); g.moveTo(x0 - 2, 214); g.quadraticCurveTo(x0 + 6, 120, x0 + 36, 40);
    g.lineWidth = 8; g.strokeStyle = edge; g.stroke();
    g.lineWidth = 3.5; g.strokeStyle = fill; g.stroke();
  };
  wing(74, '#2b4f8e', '#152440');
  wing(112, '#fbfaf6', '#3a3f48');
  g.restore();
  shield(); g.lineWidth = 7; g.strokeStyle = '#f4f1ea'; g.stroke();
  g.lineWidth = 2.5; g.strokeStyle = '#6d6455'; g.stroke();
  g.restore();
}

function emblem() {
  if (emblemTex) return emblemTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  drawEmblem(c.getContext('2d')!, 256);
  emblemTex = new THREE.CanvasTexture(c);
  emblemTex.colorSpace = THREE.SRGBColorSpace;
  return emblemTex;
}

/** 照片那種斗篷：torso 底下一圈往下張開的鐘形披風（包住背與兩側、前面開著）、背上的徽章；head 底下罩住後腦的帽兜（臉露出來）。 */
export function scoutCloak(torso: THREE.Object3D, head: THREE.Object3D) {
  const cloth = new THREE.MeshLambertMaterial({ color: CLOAK, side: THREE.DoubleSide });
  const [top, bottom, height] = [0.2, 0.34, 0.44];
  // CylinderGeometry 的角度：z = r·cos θ，背後（−z）在 θ = π；包住 π ± 1.8
  const cape = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, 18, 1, true, Math.PI - 1.8, 3.6), cloth);
  cape.position.set(0, -0.03, -0.02);
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), new THREE.MeshLambertMaterial({ map: emblem(), transparent: true, alphaTest: 0.5 }));
  const mid = (top + bottom) / 2 + 0.006;
  badge.position.set(0, 0.03, -mid);
  badge.rotation.set(Math.atan2(bottom - top, height), Math.PI, 0); // 朝背後、順著披風往外斜
  badge.userData.sharedMap = true; // 貼圖整頁共用：收掉時只放材質（CityScene 的 dropScoutView）
  cape.add(badge);
  // 帽兜：半個球殼罩在頭後半邊（SphereGeometry 的 z = r·sin φ·sin θ，背後是 φ 在 π～2π）
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10, Math.PI, Math.PI, 0, Math.PI * 0.62), cloth);
  hood.position.set(0, 0.12, -0.02);
  hood.scale.set(1, 1.05, 1);
  torso.add(cape);
  head.add(hood);
  for (const m of [cape, hood]) m.castShadow = true;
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

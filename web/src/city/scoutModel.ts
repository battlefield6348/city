import * as THREE from 'three';

// 鉤索兵（S197）的披風：綠色連帽披風掛在背上，背後一個雙翼盾徽（使用者 2026-11-26 給調查兵團披風的參考照片；
// 徽章是自己畫的雙翼盾形，不照官方徽章描）。座標是 Kenney 角色 torso 骨頭的局部單位（+z 是正面，胸口約 z 0.17，同 npcModel 的 box）
const CLOAK = '#2f5537';
let emblemTex: THREE.CanvasTexture | null = null;

// 盾徽（2026-11-26 使用者給照片與放大圖：盾左米色右灰、中間一條線，藍白兩片翅膀往右上、羽毛一排排幾乎水平、藍的在後偏左）：照構圖自己畫，不是官方圖檔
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
  g.fillStyle = '#c9c8c4'; g.fillRect(128, 0, 128, 256);
  g.fillStyle = '#b9ae9b'; g.fillRect(126, 0, 4, 256);
  // 一片翅膀：翼骨從左下斜到右上，羽毛一排排幾乎水平往右（微微往上）、尖頭，上面幾排比較長；8 排
  const wing = (x0: number, y0: number, fill: string, edge: string) => {
    const n = 8, ang = -0.32;
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const sx = 0.5, sy = -1; // 翼骨方向（往右上，偏直）
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const bx = x0 + sx * 160 * t, by = y0 + sy * 160 * t;
      const len = 58 + Math.sin(t * Math.PI * 0.85) * 30, w = 10.5;
      const tx = bx + dx * len, ty = by + dy * len;
      const nx = -dy * w, ny = dx * w;
      g.beginPath();
      g.moveTo(bx - nx, by - ny);
      g.lineTo(tx - nx * 0.4, ty - ny * 0.4);
      g.lineTo(tx + dx * 10, ty + dy * 10); // 尖頭
      g.lineTo(tx + nx * 0.6, ty + ny * 0.6);
      g.lineTo(bx + nx, by + ny);
      g.closePath();
      g.fillStyle = fill; g.fill(); g.lineWidth = 3; g.strokeStyle = edge; g.stroke();
    }
    g.beginPath(); g.moveTo(x0 - sx * 40, y0 + 40); g.lineTo(x0 + sx * 176, y0 - 176);
    g.lineWidth = 8; g.strokeStyle = edge; g.stroke();
    g.lineWidth = 3.5; g.strokeStyle = fill; g.stroke();
  };
  wing(46, 206, '#2b4f8e', '#152440');
  wing(104, 214, '#f6f5f0', '#41464f');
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

/** 照片那種斗篷：torso 底下一圈往下張開的鐘形披風（包住背與兩側、前面開著）、背上的徽章。不戴帽兜（2026-11-26 使用者：所有人不要戴頭套）。 */
export function scoutCloak(torso: THREE.Object3D) {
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
  torso.add(cape);
  cape.castShadow = true;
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

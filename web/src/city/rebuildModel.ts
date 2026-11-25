// 大樓擺盪重蓋（S189）的樣子：華麗版的尖塔、探照燈、紅毯、立牌，與遊戲中的吊鉤。方塊拼，沒有模型檔。
import * as THREE from 'three';

const GOLD = '#d9a520';

// 金色尖塔：底座、三段往上收的塔身、尖頂；原點在屋頂面
export function makeSpire(size: number): THREE.Group {
  const g = new THREE.Group();
  const gold = new THREE.MeshLambertMaterial({ color: GOLD, emissive: '#3a2a00' });
  const base = new THREE.Mesh(new THREE.BoxGeometry(size * 0.45, 0.12, size * 0.45), gold);
  base.position.y = 0.06;
  g.add(base);
  let y = 0.12;
  for (const [w, h] of [[0.32, 0.4], [0.22, 0.5], [0.12, 0.6]] as const) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(size * w, h, size * w), gold);
    m.position.y = y + h / 2;
    g.add(m);
    y += h;
  }
  const tip = new THREE.Mesh(new THREE.ConeGeometry(size * 0.06, 1.1, 8), gold);
  tip.position.y = y + 0.55;
  g.add(tip);
  return g;
}

// 兩道往天空的探照燈光柱（疊加、不受光、不擋），sweep(秒) 左右掃；visible 由呼叫的人照夜色設
// obj 是掛在場景的外層（篩選會改它的 visible），亮不亮要改 beams
export function makeSearchlights(): { obj: THREE.Group; beams: THREE.Group; sweep: (t: number) => void } {
  const obj = new THREE.Group();
  const beams = new THREE.Group();
  obj.add(beams);
  const geo = new THREE.CylinderGeometry(0.9, 0.06, 30, 16, 1, true);
  geo.translate(0, 15, 0); // 光柱從底部往上，轉軸在燈口
  const mat = new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const pivots = [0, 1].map((i) => {
    const pivot = new THREE.Group();
    pivot.position.x = i ? 0.3 : -0.3;
    pivot.add(new THREE.Mesh(geo, mat));
    beams.add(pivot);
    return pivot;
  });
  const sweep = (t: number) => {
    pivots.forEach((b, i) => {
      const s = t * 0.5 + i * Math.PI;
      b.rotation.set(0.35 * Math.sin(s * 0.7), 0, 0.45 * Math.sin(s));
    });
  };
  sweep(0);
  return { obj, beams, sweep };
}

// 門口紅毯：原點在門的牆面，往 +z 鋪出去
export function makeCarpet(): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.012, 1.4), new THREE.MeshLambertMaterial({ color: '#b3122a' }));
  m.position.set(0, 0.006, 0.7);
  m.receiveShadow = true;
  return m;
}

// 獎牌立牌：「完美重蓋 by 名字」，原點在地上，牌面朝 +z；canvas 貼圖跟著 userData.disposeMap 釋放
export function makePlaque(name: string): THREE.Group {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.35, 0.04), new THREE.MeshLambertMaterial({ color: '#555' }));
  post.position.y = 0.175;
  g.add(post);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#2b1d00';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 244, 116);
    ctx.fillStyle = GOLD;
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('🏅 完美重蓋', 128, 54);
    ctx.font = '26px sans-serif';
    ctx.fillText(`by ${name}`.slice(0, 16), 128, 98);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.03), new THREE.MeshBasicMaterial({ map: tex }));
  board.position.y = 0.45;
  board.userData.disposeMap = true;
  g.add(board);
  return g;
}

// 吊鉤：從上方垂下來的纜線加鉤子；原點在鉤子底（吊著的那層頂面），纜線往上 len
export function makeHook(len = 6): THREE.Group {
  const g = new THREE.Group();
  const steel = new THREE.MeshLambertMaterial({ color: '#333' });
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, len, 6), steel);
  cable.position.y = 0.3 + len / 2;
  const block = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.2, 0.15), new THREE.MeshLambertMaterial({ color: '#e0b000' }));
  block.position.y = 0.25;
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 6, 12, Math.PI * 1.4), steel);
  hook.position.y = 0.08;
  g.add(cable, block, hook);
  return g;
}

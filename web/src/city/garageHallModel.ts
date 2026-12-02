/**
 * 地下車庫展廳的樣子（S222）：深色亮面地磚、金屬格柵天花板、每個車位上方一排聚光燈與地上的光圈、
 * 北牆升降平台（黃黑警示邊）與天花板的井口、中間的轉盤展示台（邊緣一圈藍光）、牆上的海報與霓虹招牌。
 * 建築本身是房間（牆、地、天花板）照 OFFICE 用方塊拼；牆上的東西是貼圖（canvas 畫的），不拼道具。
 * 材質由場景給（matcap：地圖底下照不到太陽，見 CityScene.buildOffice），發光的另外用不受光的材質。
 */
import * as THREE from 'three';
import { HALL, HALL_LIFT, HALL_SLOTS, HALL_TURNTABLE, HALL_Y } from './garageHall';

type Mat = (color: THREE.Color | string, map?: THREE.Texture | null) => THREE.Material;

export interface HallView {
  root: THREE.Group;
  lift: THREE.Object3D; // 升降平台（場景照 liftAt 設 position.y）
  turntable: THREE.Object3D; // 轉盤（每格慢慢轉）
}

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  t.anisotropy = 4;
  return t;
}

// 地磚：深灰大塊磁磚、細縫，每塊明暗略有不同（看起來像打亮的石材）
const tiles = () =>
  canvasTexture(256, 256, (g) => {
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        const v = 92 + ((i * 7 + j * 13) % 3) * 6; // 2026-12-01 使用者：要更亮
        g.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
        g.fillRect(i * 128, j * 128, 128, 128);
        const grad = g.createLinearGradient(i * 128, j * 128, i * 128 + 128, j * 128 + 128);
        grad.addColorStop(0, 'rgba(255,255,255,0.07)');
        grad.addColorStop(0.5, 'rgba(255,255,255,0)');
        grad.addColorStop(1, 'rgba(255,255,255,0.04)');
        g.fillStyle = grad;
        g.fillRect(i * 128, j * 128, 128, 128);
      }
    g.strokeStyle = '#4a4d52';
    g.lineWidth = 3;
    for (const k of [0, 128, 256]) {
      g.beginPath();
      g.moveTo(k, 0);
      g.lineTo(k, 256);
      g.moveTo(0, k);
      g.lineTo(256, k);
      g.stroke();
    }
  }, [HALL.half.x, HALL.half.z]);

// 升降平台：花紋鋼板加一圈黃黑警示斜紋（地面車庫那座也用，2026-12-02 使用者：兩頭要同一個樣子）
export const hazard = () =>
  canvasTexture(128, 192, (g) => {
    g.fillStyle = '#5b6066';
    g.fillRect(0, 0, 128, 192);
    g.strokeStyle = '#7b8086';
    g.lineWidth = 2;
    for (let y = 18; y < 180; y += 12)
      for (let x = 18; x < 116; x += 12) {
        g.beginPath();
        g.moveTo(x - 3, y + (x % 24 ? 3 : -3));
        g.lineTo(x + 3, y + (x % 24 ? -3 : 3));
        g.stroke();
      }
    g.save();
    g.beginPath();
    g.rect(0, 0, 128, 192);
    g.rect(12, 12, 104, 168);
    g.clip('evenodd');
    g.fillStyle = '#f2c230';
    g.fillRect(0, 0, 128, 192);
    g.fillStyle = '#1b1b1b';
    for (let k = -192; k < 320; k += 24) {
      g.beginPath();
      g.moveTo(k, 0);
      g.lineTo(k + 12, 0);
      g.lineTo(k + 12 - 192, 192);
      g.lineTo(k - 192, 192);
      g.fill();
    }
    g.restore();
  });

// 地上的光圈（聚光燈打在地上）：中間亮、往外淡
const pool = () =>
  canvasTexture(128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,244,220,0.75)');
    grad.addColorStop(0.55, 'rgba(255,240,210,0.32)');
    grad.addColorStop(1, 'rgba(255,240,210,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });

// 霓虹招牌：深色底、發光字
const neonSign = (text: string, color: string) =>
  canvasTexture(1024, 256, (g) => {
    g.fillStyle = '#0d0f14';
    g.fillRect(0, 0, 1024, 256);
    g.font = 'bold 150px "Microsoft JhengHei", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = color;
    for (const blur of [60, 30, 12]) {
      g.shadowBlur = blur;
      g.fillStyle = color;
      g.fillText(text, 512, 134);
    }
    g.shadowBlur = 0;
    g.fillStyle = '#ffffff';
    g.fillText(text, 512, 134);
  });

// 海報（裝框）：幾種簡單的圖樣——方格旗、賽車號碼、夕陽公路、藍圖
type Poster = 'flag' | 'number' | 'sunset' | 'blueprint';
const poster = (kind: Poster) =>
  canvasTexture(256, 360, (g) => {
    g.fillStyle = '#f3f1ec';
    g.fillRect(0, 0, 256, 360);
    const x0 = 18, y0 = 18, w = 220, h = 324;
    g.save();
    g.beginPath();
    g.rect(x0, y0, w, h);
    g.clip();
    if (kind === 'flag') {
      g.fillStyle = '#16181c';
      g.fillRect(x0, y0, w, h);
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 6; j++) {
          if ((i + j) % 2) continue;
          g.fillStyle = '#f4f4f4';
          g.fillRect(x0 + 30 + j * 27 + Math.sin(i * 0.8) * 6, y0 + 40 + i * 27, 27, 27);
        }
      g.fillStyle = '#e53935';
      g.font = 'bold 34px sans-serif';
      g.fillText('GRAND PRIX', x0 + 14, y0 + h - 30);
    } else if (kind === 'number') {
      g.fillStyle = '#e8e2d2';
      g.fillRect(x0, y0, w, h);
      g.fillStyle = '#0f3e8c';
      g.fillRect(x0 + 70, y0, 30, h);
      g.fillStyle = '#d32f2f';
      g.fillRect(x0 + 108, y0, 16, h);
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(x0 + w / 2, y0 + 150, 70, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#111';
      g.font = 'bold 96px sans-serif';
      g.textAlign = 'center';
      g.fillText('86', x0 + w / 2, y0 + 184);
    } else if (kind === 'sunset') {
      const sky = g.createLinearGradient(0, y0, 0, y0 + h * 0.6);
      sky.addColorStop(0, '#2a1a5e');
      sky.addColorStop(1, '#ff6f61');
      g.fillStyle = sky;
      g.fillRect(x0, y0, w, h);
      g.fillStyle = '#ffd166';
      g.beginPath();
      g.arc(x0 + w / 2, y0 + h * 0.6, 60, Math.PI, 0);
      g.fill();
      g.fillStyle = '#1b1035';
      g.fillRect(x0, y0 + h * 0.6, w, h * 0.4);
      g.strokeStyle = '#ff4fd8';
      g.lineWidth = 2;
      for (let k = -6; k <= 6; k++) {
        g.beginPath();
        g.moveTo(x0 + w / 2, y0 + h * 0.6);
        g.lineTo(x0 + w / 2 + k * 40, y0 + h);
        g.stroke();
      }
      for (let k = 1; k < 7; k++) {
        const y = y0 + h * 0.6 + (k * k * h * 0.4) / 36;
        g.beginPath();
        g.moveTo(x0, y);
        g.lineTo(x0 + w, y);
        g.stroke();
      }
    } else {
      g.fillStyle = '#123a6b';
      g.fillRect(x0, y0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.15)';
      g.lineWidth = 1;
      for (let k = 0; k < w; k += 14) {
        g.beginPath();
        g.moveTo(x0 + k, y0);
        g.lineTo(x0 + k, y0 + h);
        g.stroke();
      }
      for (let k = 0; k < h; k += 14) {
        g.beginPath();
        g.moveTo(x0, y0 + k);
        g.lineTo(x0 + w, y0 + k);
        g.stroke();
      }
      // 跑車側面輪廓：一條車頂弧線、兩個輪子
      g.strokeStyle = '#e6f1ff';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x0 + 20, y0 + 200);
      g.quadraticCurveTo(x0 + 40, y0 + 170, x0 + 80, y0 + 165);
      g.quadraticCurveTo(x0 + 120, y0 + 130, x0 + 160, y0 + 160);
      g.lineTo(x0 + 205, y0 + 175);
      g.lineTo(x0 + 205, y0 + 200);
      g.closePath();
      g.stroke();
      for (const cx of [x0 + 60, x0 + 165]) {
        g.beginPath();
        g.arc(cx, y0 + 202, 18, 0, Math.PI * 2);
        g.stroke();
      }
      g.fillStyle = '#e6f1ff';
      g.font = '18px monospace';
      g.fillText('SPEC. 01', x0 + 14, y0 + h - 20);
    }
    g.restore();
  });

export function buildHall(mat: Mat): HallView {
  const root = new THREE.Group();
  root.name = 'garage-hall';
  root.position.set(HALL.center.x, HALL_Y, HALL.center.z);
  const hx = HALL.half.x, hz = HALL.half.z, H = HALL.h;
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = root) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const flat = (w: number, d: number, m: THREE.Material, x: number, y: number, z: number, up = true) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
    mesh.rotation.x = up ? -Math.PI / 2 : Math.PI / 2;
    mesh.position.set(x, y, z);
    root.add(mesh);
    return mesh;
  };
  const glow = (color: string, opacity = 1, map: THREE.Texture | null = null) =>
    new THREE.MeshBasicMaterial({ color, map, transparent: opacity < 1 || !!map, opacity, depthWrite: !(opacity < 1 || map), blending: map ? THREE.AdditiveBlending : THREE.NormalBlending });

  // 地板、牆、天花板底（深灰），北牆的升降井口留開
  flat(hx * 2, hz * 2, mat('#ffffff', tiles()), 0, 0, 0);
  const wall = mat('#d5d8dc');
  const T = 0.12;
  box(hx * 2 + T * 2, H, T, wall, 0, 0, -hz - T / 2);
  box(hx * 2 + T * 2, H, T, wall, 0, 0, hz + T / 2);
  box(T, H, hz * 2, wall, -hx - T / 2, 0, 0);
  box(T, H, hz * 2, wall, hx + T / 2, 0, 0);
  // 牆腳一圈暗色踢腳板與發光燈條
  const base = mat('#2c2f34');
  box(hx * 2, 0.05, 0.02, base, 0, 0, -hz + 0.01);
  box(hx * 2, 0.05, 0.02, base, 0, 0, hz - 0.01);
  box(0.02, 0.05, hz * 2, base, -hx + 0.01, 0, 0);
  box(0.02, 0.05, hz * 2, base, hx - 0.01, 0, 0);
  const strip = glow('#7fd3ff');
  box(hx * 2, 0.008, 0.01, strip, 0, 0.052, -hz + 0.022);
  box(hx * 2, 0.008, 0.01, strip, 0, 0.052, hz - 0.022);
  box(0.01, 0.008, hz * 2, strip, -hx + 0.022, 0.052, 0);
  box(0.01, 0.008, hz * 2, strip, hx - 0.022, 0.052, 0);

  // 天花板：深色底板挖掉升降井口，下面一整排東西向的金屬格柵（經過井口的斷開）
  const ceilMat = mat('#3c3f45');
  const L = HALL_LIFT;
  const lcx = (L.minX + L.maxX) / 2, lcz = (L.minZ + L.maxZ) / 2;
  const pad = 0.08;
  flat(hx * 2, L.minZ - pad + hz, ceilMat, 0, H, (-hz + L.minZ - pad) / 2, false);
  flat(hx * 2, hz - L.maxZ - pad, ceilMat, 0, H, (L.maxZ + pad + hz) / 2, false);
  flat(hx + L.minX - pad, L.maxZ - L.minZ + pad * 2, ceilMat, (-hx + L.minX - pad) / 2, H, lcz, false);
  flat(hx - L.maxX - pad, L.maxZ - L.minZ + pad * 2, ceilMat, (L.maxX + pad + hx) / 2, H, lcz, false);
  // 井：四面暗牆往上（從展廳往上看是一個黑洞）
  const shaft = mat('#101114');
  box(L.maxX - L.minX + pad * 2, 0.9, 0.02, shaft, lcx, H, L.minZ - pad);
  box(L.maxX - L.minX + pad * 2, 0.9, 0.02, shaft, lcx, H, L.maxZ + pad);
  box(0.02, 0.9, L.maxZ - L.minZ + pad * 2, shaft, L.minX - pad, H, lcz);
  box(0.02, 0.9, L.maxZ - L.minZ + pad * 2, shaft, L.maxX + pad, H, lcz);
  {
    const SLAT = 0.13;
    const segs: { x0: number; x1: number; z: number }[] = [];
    for (let z = -hz + SLAT / 2; z < hz; z += SLAT) {
      if (z > L.minZ - pad && z < L.maxZ + pad) {
        segs.push({ x0: -hx, x1: L.minX - pad, z }, { x0: L.maxX + pad, x1: hx, z });
      } else segs.push({ x0: -hx, x1: hx, z });
    }
    const slats = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.05, 0.035), mat('#b8a487'), segs.length);
    const m = new THREE.Matrix4();
    segs.forEach((s, i) => slats.setMatrixAt(i, m.compose(new THREE.Vector3((s.x0 + s.x1) / 2, H - 0.045, s.z), new THREE.Quaternion(), new THREE.Vector3(s.x1 - s.x0, 1, 1))));
    root.add(slats);
  }

  // 聚光燈：每個車位、轉盤上方一盞（燈具發光的圓），地上一圈光、半透明光錐
  const poolTex = pool();
  const poolMat = glow('#ffffff', 1, poolTex);
  const lampMat = glow('#fff6dc');
  const coneMat = new THREE.MeshBasicMaterial({ color: '#fff3d6', transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const coneGeo = new THREE.CylinderGeometry(0.06, 0.75, H - 0.1, 24, 1, true).translate(0, (H - 0.1) / 2, 0);
  const lampGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.03, 16);
  const spots = [...HALL_SLOTS.filter((s) => !s.turntable).map((s) => ({ x: s.x, z: s.z, r: 0.85 })), { x: HALL_TURNTABLE.x, z: HALL_TURNTABLE.z, r: 1.3 }];
  for (const s of spots) {
    const lamp = new THREE.Mesh(lampGeo, lampMat);
    lamp.position.set(s.x, H - 0.1, s.z);
    root.add(lamp);
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(s.x, 0.003, s.z);
    root.add(cone);
    const p = flat(s.r * 2, s.r * 2, poolMat, s.x, 0.006, s.z);
    p.renderOrder = 1;
  }

  // 車位白線（車身外圍一圈 U 形，開口朝走道）
  const lineMat = mat('#d9dce0');
  for (const s of HALL_SLOTS) {
    if (s.turntable) continue;
    const dir = Math.cos(s.heading) > 0 ? 1 : -1; // 車頭朝 +z 的車位開口在南
    const back = s.z - dir * 0.75;
    box(0.02, 0.004, 1.5, lineMat, s.x - 0.55, 0, s.z);
    box(0.02, 0.004, 1.5, lineMat, s.x + 0.55, 0, s.z);
    box(1.12, 0.004, 0.02, lineMat, s.x, 0, back);
  }

  // 升降平台（會動）：花紋鋼板加警示邊；底下藏一塊深色側面，升起來時看得到平台厚度
  const lift = new THREE.Group();
  lift.name = 'hall-lift';
  root.add(lift);
  const lw = L.maxX - L.minX, ld = L.maxZ - L.minZ;
  const edge = mat('#3d4146');
  // BoxGeometry 的材質順序是 +x、−x、+y、−y、+z、−z：只有頂面貼花紋鋼板
  const plate = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.04, ld).translate(0, -0.015, 0), [edge, edge, mat('#ffffff', hazard()), edge, edge, edge]);
  plate.position.set(lcx, 0, lcz);
  lift.add(plate);
  // 平台兩側的導軌柱（從地板到天花板）
  const rail = mat('#4a4f56');
  for (const sx of [L.minX - 0.06, L.maxX + 0.06]) box(0.05, H, 0.05, rail, sx, 0, lcz);

  // 轉盤：深色金屬圓盤、邊緣一圈藍色光環（會一起轉；光環另外一圈不轉的地上光）
  const turntable = new THREE.Group();
  turntable.name = 'hall-turntable';
  turntable.position.set(HALL_TURNTABLE.x, 0, HALL_TURNTABLE.z);
  root.add(turntable);
  // 墊高一階（2026-12-01 使用者：看起來不像轉盤）：不轉的外圈底座加一圈燈，上面亮黑盤面
  const TT = HALL_TURNTABLE.top;
  const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(HALL_TURNTABLE.r + 0.1, HALL_TURNTABLE.r + 0.12, TT * 0.55, 64).translate(0, (TT * 0.55) / 2, 0), mat('#55595f'));
  baseRing.position.set(HALL_TURNTABLE.x, 0, HALL_TURNTABLE.z);
  root.add(baseRing);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(HALL_TURNTABLE.r, HALL_TURNTABLE.r, TT, 64).translate(0, TT / 2, 0), mat('#17191c'));
  turntable.add(disc);
  // 盤面放射紋（看得出在轉）
  const spoke = mat('#3a3e45');
  for (let k = 0; k < 12; k++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.004, HALL_TURNTABLE.r * 0.9), spoke);
    s.position.y = TT + 0.002;
    s.rotation.y = (k / 12) * Math.PI * 2;
    s.translateZ(HALL_TURNTABLE.r * 0.45);
    turntable.add(s);
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(HALL_TURNTABLE.r + 0.015, HALL_TURNTABLE.r + 0.06, 64), glow('#3ec8ff'));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(HALL_TURNTABLE.x, TT * 0.55 + 0.002, HALL_TURNTABLE.z);
  root.add(ring);

  // 牆面裝飾：南牆正中霓虹招牌，東西牆各兩幅裝框海報，北牆升降平台兩側各一幅
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), new THREE.MeshBasicMaterial({ map: neonSign('IINI MOTORS', '#ff4fd8') }));
  sign.position.set(0, H * 0.62, hz - 0.015);
  sign.rotation.y = Math.PI;
  root.add(sign);
  const frame = mat('#1d1f23');
  const hang = (kind: Poster, x: number, z: number, ry: number) => {
    const g = new THREE.Group();
    g.position.set(x, H * 0.55, z);
    g.rotation.y = ry;
    root.add(g);
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.68, 0.02), frame);
    g.add(f);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.64), mat('#ffffff', poster(kind)));
    art.position.z = 0.011;
    g.add(art);
  };
  hang('flag', -hx + 0.012, -1.4, Math.PI / 2);
  hang('sunset', -hx + 0.012, 1.4, Math.PI / 2);
  hang('number', hx - 0.012, -1.4, -Math.PI / 2);
  hang('blueprint', hx - 0.012, 1.4, -Math.PI / 2);
  hang('blueprint', -1.15, -hz + 0.012, 0);
  hang('flag', 1.15, -hz + 0.012, 0);

  return { root, lift, turntable };
}

/** 移出場景並釋放（幾何、材質、貼圖都是這間自己的）。 */
export function dropHall(scene: THREE.Scene, v: HallView) {
  scene.remove(v.root);
  const seen = new Set<THREE.Material>();
  v.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    for (const m of [o.material].flat() as THREE.MeshBasicMaterial[]) {
      if (seen.has(m)) continue;
      seen.add(m);
      m.map?.dispose();
      m.dispose();
    }
  });
}

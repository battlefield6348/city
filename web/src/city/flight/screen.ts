// 前座椅背的機上娛樂螢幕（S205）：動態航線地圖。真實航照當底圖、北朝上、跟著飛機平移；預定航線虛線、飛過的航跡實線；
// 上方航空公司／航班號／當地時間，下方高度、地速、外部溫度、飛行時間、剩餘時間與進度條。canvas 由場景每 0.5 秒重畫一次。
import * as THREE from 'three';
import { bPos, T_SWITCH, T_SWITCH2, T_TOUCH, type FlightRoute } from './route';
import { terrainBase, type TerrainMeta } from './terrain';

const W = 1024, H = 640;
const MAP = { top: 64, bottom: 500 }; // 地圖區（上方標題列、下方資訊列）
const M_PER_PX = 110; // 地圖比例：1 像素幾公尺
const headingOf = (dx: number, dz: number) => Math.atan2(-dx, -dz);
/** 預定航線（地圖座標：地標山頂為原點，x 東、z 南）：出發地 → 地標旁直飛 → 目的地。 */
function plan(r: FlightRoute) {
  const b0 = bPos(r, T_SWITCH), b1 = bPos(r, T_SWITCH2);
  return { b0, b1, pts: [[r.from.x, r.from.z], [b0.x, b0.z], [b1.x, b1.z], [r.to.x, r.to.z]] as [number, number][] };
}
/** 飛機在地圖上的位置：B 段照真實位置；A、C 段（起降，窗外是城市）照時間放在出發地→航線起點、往目的地最後 30 公里上（示意）。 */
function mapPose(r: FlightRoute, t: number, x: number, z: number, heading: number) {
  const { b0, b1 } = plan(r);
  if (t < T_SWITCH) {
    const s = t / T_SWITCH, dx = b0.x - r.from.x, dz = b0.z - r.from.z;
    return { x: r.from.x + dx * s, z: r.from.z + dz * s, heading: headingOf(dx, dz) };
  }
  if (t < T_SWITCH2) return { x, z, heading };
  const s = Math.min(1, (t - T_SWITCH2) / (T_TOUCH - T_SWITCH2)), dx = r.to.x - b1.x, dz = r.to.z - b1.z, len = Math.hypot(dx, dz);
  return { x: r.to.x - (dx / len) * 30000 * (1 - s), z: r.to.z - (dz / len) * 30000 * (1 - s), heading: headingOf(dx, dz) };
}

export interface ScreenInfo {
  x: number;
  z: number;
  heading: number;
  alt: number; // 公尺
  kmh: number;
  t: number;
  total: number;
  phase: string;
}

/** 機頭朝上、長寬約 2 的客機剪影路徑（呼叫前自己 scale）。 */
function plane(g: CanvasRenderingContext2D) {
  g.beginPath();
  g.moveTo(0, -1);
  g.quadraticCurveTo(0.09, -0.9, 0.09, -0.6);
  g.lineTo(0.09, -0.2);
  g.lineTo(0.85, 0.15);
  g.lineTo(0.85, 0.28);
  g.lineTo(0.09, 0.1);
  g.lineTo(0.07, 0.62);
  g.lineTo(0.32, 0.82);
  g.lineTo(0.32, 0.92);
  g.lineTo(0, 0.84);
  g.lineTo(-0.32, 0.92);
  g.lineTo(-0.32, 0.82);
  g.lineTo(-0.07, 0.62);
  g.lineTo(-0.09, 0.1);
  g.lineTo(-0.85, 0.28);
  g.lineTo(-0.85, 0.15);
  g.lineTo(-0.09, -0.2);
  g.lineTo(-0.09, -0.6);
  g.quadraticCurveTo(-0.09, -0.9, 0, -1);
  g.closePath();
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** 航線的椅背螢幕；meta 載好後呼叫 setMeta，航照底圖才放得到正確位置。 */
export function seatScreen(r: FlightRoute) {
  let meta: TerrainMeta | null = null;
  const PLAN = plan(r).pts;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const group = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.256, 0.16), new THREE.MeshBasicMaterial({ map: tex, fog: false }));
  glass.position.z = 0.0075; // 邊框前面在 +0.006，玻璃要在它前面（不然整片被邊框蓋住變黑）
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.185, 0.012), new THREE.MeshLambertMaterial({ color: '#1a1c21', emissive: '#1a1c21', emissiveIntensity: 0.4, fog: false }));
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.0025, 8), new THREE.MeshBasicMaterial({ color: '#3cff7a', fog: false })); // 電源燈
  led.position.set(0.125, -0.086, 0.0075);
  group.add(bezel, glass, led);
  const photo = new Image();
  photo.src = `${terrainBase(r)}photo.jpg`; // 跟窗外地形同一張，瀏覽器快取
  const trail: [number, number][] = [];
  const g = c.getContext('2d')!;

  const draw = (raw: ScreenInfo) => {
    const info = { ...raw, ...mapPose(r, raw.t, raw.x, raw.z, raw.heading) };
    const last = trail[trail.length - 1];
    if (!last || Math.hypot(last[0] - info.x, last[1] - info.z) > 400) trail.push([info.x, info.z]);
    const cx = W / 2, cy = (MAP.top + MAP.bottom) / 2 + 40;
    const toMap = (x: number, z: number): [number, number] => [cx + (x - info.x) / M_PER_PX, cy + (z - info.z) / M_PER_PX];

    // 地圖底：海與陸地，再疊真實航照
    g.fillStyle = '#16324f';
    g.fillRect(0, 0, W, H);
    g.save();
    g.beginPath();
    g.rect(0, MAP.top, W, MAP.bottom - MAP.top);
    g.clip();
    const land = g.createLinearGradient(0, MAP.top, 0, MAP.bottom);
    land.addColorStop(0, '#2c4a35');
    land.addColorStop(1, '#3a5a3e');
    g.fillStyle = land;
    g.fillRect(0, MAP.top, W, MAP.bottom - MAP.top);
    if (photo.complete && photo.naturalWidth) {
      const size = (meta?.size ?? 80000) / M_PER_PX;
      const [px, py] = toMap(0, 0);
      g.globalAlpha = 0.85;
      if (meta) g.drawImage(photo, px - meta.peak[0] * size, py - meta.peak[1] * size, size, size);
      g.globalAlpha = 1;
    }
    g.fillStyle = 'rgba(8, 20, 45, 0.28)'; // 壓暗一點，線和字才清楚
    g.fillRect(0, MAP.top, W, MAP.bottom - MAP.top);
    // 經緯格線
    g.strokeStyle = 'rgba(255,255,255,0.08)';
    g.lineWidth = 1;
    for (let k = -20; k <= 20; k++) {
      const gx = cx + (k * 10000 - (info.x % 10000)) / M_PER_PX, gy = cy + (k * 10000 - (info.z % 10000)) / M_PER_PX;
      g.beginPath(); g.moveTo(gx, MAP.top); g.lineTo(gx, MAP.bottom); g.stroke();
      g.beginPath(); g.moveTo(0, gy); g.lineTo(W, gy); g.stroke();
    }
    // 預定航線（虛線）與飛過的航跡（實線，換段跳過去的地方斷開）
    g.setLineDash([12, 10]);
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 3;
    g.beginPath();
    PLAN.forEach(([x, z], i) => { const [mx, my] = toMap(x, z); if (i) g.lineTo(mx, my); else g.moveTo(mx, my); });
    g.stroke();
    g.setLineDash([]);
    g.strokeStyle = '#ffd23f';
    g.lineWidth = 4;
    g.beginPath();
    trail.forEach(([x, z], i) => {
      const [mx, my] = toMap(x, z);
      const prev = trail[i - 1];
      if (!prev || Math.hypot(prev[0] - x, prev[1] - z) > 8000) g.moveTo(mx, my); else g.lineTo(mx, my);
    });
    const [nx, ny] = toMap(info.x, info.z);
    g.lineTo(nx, ny);
    g.stroke();
    // 地標
    const label = (text: string, x: number, y: number, font: string) => {
      g.font = font;
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(0,0,0,0.7)';
      g.strokeText(text, x, y);
      g.fillStyle = '#ffffff';
      g.fillText(text, x, y);
    };
    const [fx, fy] = toMap(0, 0);
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(fx, fy - 16); g.lineTo(fx + 15, fy + 10); g.lineTo(fx - 15, fy + 10); g.closePath(); g.fill();
    g.fillStyle = '#5b6b7f';
    g.beginPath(); g.moveTo(fx - 8, fy + 2); g.lineTo(fx, fy - 2); g.lineTo(fx + 8, fy + 2); g.lineTo(fx + 15, fy + 10); g.lineTo(fx - 15, fy + 10); g.closePath(); g.fill();
    label(r.name, fx + 20, fy - 2, 'bold 26px sans-serif');
    label(r.elev, fx + 20, fy + 24, '18px sans-serif');
    for (const p of [r.from, r.to]) {
      const name = p.name;
      const [ax, ay] = toMap(p.x, p.z);
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(ax, ay, 9, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#1f3f73';
      g.beginPath(); g.arc(ax, ay, 4, 0, Math.PI * 2); g.fill();
      label(name, ax + 14, ay + 7, 'bold 22px sans-serif');
    }
    // 飛機（照航向轉，北朝上：heading 0 朝 -z＝畫面上方）
    g.save();
    g.translate(nx, ny);
    g.rotate(-info.heading);
    g.shadowColor = 'rgba(0,0,0,0.6)';
    g.shadowBlur = 8;
    g.fillStyle = '#ffffff';
    g.scale(26, 26);
    plane(g);
    g.fill();
    g.restore();
    // 指北針與比例尺
    g.save();
    g.translate(W - 56, MAP.top + 50);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath(); g.arc(0, 0, 30, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ff5a4f';
    g.beginPath(); g.moveTo(0, -24); g.lineTo(8, 0); g.lineTo(-8, 0); g.closePath(); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(0, 24); g.lineTo(8, 0); g.lineTo(-8, 0); g.closePath(); g.fill();
    g.font = 'bold 16px sans-serif';
    g.fillText('N', -5, -32 + 4);
    g.restore();
    const bar = 10000 / M_PER_PX;
    g.strokeStyle = '#ffffff';
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(24, MAP.bottom - 20); g.lineTo(24 + bar, MAP.bottom - 20); g.moveTo(24, MAP.bottom - 27); g.lineTo(24, MAP.bottom - 13); g.moveTo(24 + bar, MAP.bottom - 27); g.lineTo(24 + bar, MAP.bottom - 13); g.stroke();
    label('10 km', 30, MAP.bottom - 30, '16px sans-serif');
    g.restore();

    // 上方標題列
    const head = g.createLinearGradient(0, 0, 0, MAP.top);
    head.addColorStop(0, '#0b1830');
    head.addColorStop(1, '#13284a');
    g.fillStyle = head;
    g.fillRect(0, 0, W, MAP.top);
    g.fillStyle = '#ffd23f';
    g.font = 'bold 28px sans-serif';
    g.fillText('✈ IINI Air', 22, 42);
    g.fillStyle = '#c8d6ee';
    g.font = '22px sans-serif';
    g.fillText(`IN 205 · ${r.from.name} → ${r.name} → ${r.to.name}`, 190, 41);
    const now = new Date();
    g.textAlign = 'right';
    g.fillStyle = '#ffffff';
    g.font = 'bold 24px sans-serif';
    g.fillText(`當地時間 ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, W - 22, 42);
    g.textAlign = 'left';
    // 階段提示（地圖左上角）
    g.font = 'bold 22px sans-serif';
    g.fillStyle = 'rgba(10, 24, 50, 0.78)';
    g.fillRect(18, MAP.top + 14, g.measureText(info.phase).width + 28, 38);
    g.fillStyle = '#ffffff';
    g.fillText(info.phase, 32, MAP.top + 41);

    // 下方資訊列
    g.fillStyle = '#0d1b33';
    g.fillRect(0, MAP.bottom, W, H - MAP.bottom);
    const temp = Math.round(15 - 6.5 * (info.alt / 1000));
    const cells: [string, string][] = [
      ['高度', `${Math.round(info.alt).toLocaleString()} m`],
      ['地速', `${Math.round(info.kmh)} km/h`],
      ['外部溫度', `${temp} °C`],
      ['飛行時間', mmss(info.t)],
      ['剩餘時間', mmss(Math.max(0, info.total - info.t))]
    ];
    const cw = W / cells.length;
    cells.forEach(([k, v], i) => {
      g.fillStyle = '#7f97bd';
      g.font = '19px sans-serif';
      g.fillText(k, i * cw + 24, MAP.bottom + 32);
      g.fillStyle = '#ffffff';
      g.font = 'bold 30px sans-serif';
      g.fillText(v, i * cw + 24, MAP.bottom + 70);
      if (i) { g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(i * cw, MAP.bottom + 14, 1, 64); }
    });
    // 進度條
    const u = Math.min(1, Math.max(0, info.t / info.total)), x0 = 120, x1 = W - 120, y = H - 34;
    g.fillStyle = '#9fb4d9';
    g.font = '18px sans-serif';
    g.fillText('出發', 40, y + 6);
    g.fillText('抵達', W - 98, y + 6);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(x0, y - 3, x1 - x0, 6);
    g.fillStyle = '#ffd23f';
    g.fillRect(x0, y - 3, (x1 - x0) * u, 6);
    g.save();
    g.translate(x0 + (x1 - x0) * u, y);
    g.rotate(Math.PI / 2);
    g.fillStyle = '#ffffff';
    g.scale(14, 14);
    plane(g);
    g.fill();
    g.restore();
    // 玻璃反光
    const gloss = g.createLinearGradient(0, 0, W * 0.6, H);
    gloss.addColorStop(0, 'rgba(255,255,255,0.10)');
    gloss.addColorStop(0.35, 'rgba(255,255,255,0.03)');
    gloss.addColorStop(0.36, 'rgba(255,255,255,0)');
    g.fillStyle = gloss;
    g.fillRect(0, 0, W, H);
    tex.needsUpdate = true;
  };
  return { obj: group, draw, setMeta: (m: TerrainMeta) => (meta = m) };
}

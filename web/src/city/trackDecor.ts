// 賽道的樣子（S88）：架高路段的側面、越野彎道外側的土堤、終點拱門、黑白格終點線、起跑格前緣白線；路面、護欄由場景照 SubRoad 畫。
import * as THREE from 'three';
import type { Tone } from './campusDecor';
import { TRACK_ROAD_W, type Track } from './raceTrack';

const EARTH = { day: '#9a7b55', night: '#4d3d2b' };
const LOT_ASPHALT = '#666b80'; // 同郊區公路、停車場的柏油（CityScene 的 KR.asphalt）
const ARCH_H = 2.4; // 拱門橫幅底下的高度（車鑽得過）

export function drawTrack(group: THREE.Group, t: Track, night: boolean, tone: Tone) {
  const lambert = (color: string) => new THREE.MeshLambertMaterial({ color });
  // 土堤側面：迴圈架高那段，兩側路緣直直往下到地面（路面本身場景畫）
  const w = TRACK_ROAD_W / 2;
  const pos: number[] = [];
  const pts = t.loop;
  for (let k = 0; k + 1 < pts.length; k++) {
    const [a, b] = [pts[k]!, pts[k + 1]!];
    if (a.y <= 0.02 && b.y <= 0.02) continue;
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const n = { x: -(b.z - a.z) / l, z: (b.x - a.x) / l };
    for (const side of [w, -w]) {
      const [ax, az, bx, bz] = [a.x + n.x * side, a.z + n.z * side, b.x + n.x * side, b.z + n.z * side];
      pos.push(ax, a.y + 0.02, az, ax, -0.02, az, bx, -0.02, bz, ax, a.y + 0.02, az, bx, -0.02, bz, bx, b.y + 0.02, bz);
    }
  }
  if (pos.length) {
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: tone(night ? EARTH.night : EARTH.day, 'ground'), side: THREE.DoubleSide }));
    m.receiveShadow = true;
    group.add(m);
  }
  // 越野賽道彎道外側的土堤：照擋車的方框，一塊塊圓頂土包
  if (t.props.length) {
    const geo = new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.9, 1);
    const mounds = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: tone(night ? EARTH.night : EARTH.day, 'ground') }), t.props.length);
    const m = new THREE.Matrix4();
    t.props.forEach((b, i) => mounds.setMatrixAt(i, m.makeTranslation((b.minX + b.maxX) / 2, 0, (b.minZ + b.maxZ) / 2)));
    mounds.receiveShadow = true;
    group.add(mounds);
  }
  // 入口旁的停車場：柏油地面、格線
  const lot = new THREE.Mesh(new THREE.BoxGeometry(t.lot.maxX - t.lot.minX, 0.02, t.lot.maxZ - t.lot.minZ), lambert(LOT_ASPHALT));
  lot.position.set((t.lot.minX + t.lot.maxX) / 2, 0.01, (t.lot.minZ + t.lot.maxZ) / 2);
  lot.receiveShadow = true;
  group.add(lot);
  for (const sl of t.slots) {
    // 格線：沿車身方向，格子左右各一條（相鄰兩格共用的那條疊在一起）
    for (const side of [-0.8, 0.8]) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.004, 1.6), lambert('#f4f4f4'));
      line.position.set(sl.x, 0.024, sl.z);
      line.rotation.y = sl.heading;
      line.translateX(side);
      group.add(line);
    }
  }
  // 終點線那一帶：局部座標 x 橫跨路面、z 往行進方向
  const f = new THREE.Group();
  f.position.set(t.finish.x, 0, t.finish.z);
  f.rotation.y = t.finish.heading;
  group.add(f);
  const box = (sx: number, sy: number, sz: number, color: string, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), lambert(color));
    m.position.set(x, y, z);
    m.castShadow = sy > 0.1;
    f.add(m);
  };
  // 黑白格終點線：兩排、每格 0.2
  const cells = Math.round(TRACK_ROAD_W / 0.2);
  for (let i = 0; i < cells; i++) for (let j = 0; j < 2; j++) box(0.2, 0.004, 0.2, (i + j) % 2 ? '#111111' : '#f4f4f4', -w + 0.1 + i * 0.2, 0.026, -0.1 + j * 0.2);
  // 拱門：兩根柱子、上面一條紅橫幅
  for (const side of [-1, 1]) box(0.24, ARCH_H + 0.5, 0.24, '#d9d9d9', side * (w + 0.45), (ARCH_H + 0.5) / 2, 0);
  box(TRACK_ROAD_W + 1.2, 0.5, 0.14, '#c62828', 0, ARCH_H + 0.25, 0);
  // 起跑格：每格車頭前一條白線（兩台並排，照 grid 的位置換到局部）
  const c = Math.cos(t.finish.heading);
  const s = Math.sin(t.finish.heading);
  for (const g of t.grid) {
    const dx = g.x - t.finish.x;
    const dz = g.z - t.finish.z;
    // 世界轉局部（rotation.y = heading 的反轉）：x = dx·cos − dz·sin，z = dx·sin + dz·cos
    box(0.9, 0.004, 0.06, '#f4f4f4', dx * c - dz * s, 0.026, dx * s + dz * c + 0.5);
  }
}

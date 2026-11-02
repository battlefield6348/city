// 神社（S38-4，幾何拼）：鳥居、參道與石燈籠、手水舍、拜殿（走得進去：裡面有賽錢箱、吊鈴、神前）、後面高床的本殿、繪馬架、御神籤架。
// 正面朝 +z，原點是 siteCenter 的地面；配置照 shrine.ts 的 SHRINE（擋人的牆也照它）。
import * as THREE from 'three';

import { box, gable, post } from './sacredModel';
import { EMA_SLOTS, KUJI_SLOTS, SHRINE } from './shrine';

const VERMILION = '#c7372f';
const WHITE = '#f3efe4';
const WOOD = '#6b4a30';
const ROOF = '#2b2b30';
const STONE = '#a7a297';

const COIN_SECONDS = 0.6;
const BELL_SECONDS = 2;

export interface ShrineModel {
  root: THREE.Group;
  ring(): void; // 搖鈴：鈴和鈴緒晃一陣子
  toss(): void; // 投賽錢：一枚銅板飛進賽錢箱
  setEma(n: number): void; // 繪馬架掛幾塊
  tie(): void; // 籤架多綁一張御神籤
  update(): void; // 每格（動畫用 performance.now）
}

function torii(g: THREE.Group, z: number) {
  const { x, r } = SHRINE.torii;
  for (const s of [-1, 1]) {
    post(g, r, 1.55, VERMILION, s * x, 0, z);
    post(g, r + 0.025, 0.12, '#1f1f22', s * x, 0, z); // 根卷
  }
  box(g, 2 * x + 0.4, 0.1, 0.1, VERMILION, 0, 1.25, z); // 貫
  box(g, 0.12, 0.25, 0.08, VERMILION, 0, 1.42, z); // 額束
  box(g, 2 * x + 0.7, 0.1, 0.14, VERMILION, 0, 1.55, z); // 島木
  box(g, 2 * x + 0.9, 0.1, 0.18, ROOF, 0, 1.65, z); // 笠木
  for (const s of [-1, 1]) {
    const tip = box(g, 0.4, 0.1, 0.18, ROOF, s * (x + 0.6), 1.69, z); // 笠木兩端往上翹
    tip.rotation.z = s * 0.25;
  }
}

function lantern(g: THREE.Group, x: number, z: number) {
  box(g, 0.3, 0.08, 0.3, STONE, x, 0.04, z);
  post(g, 0.05, 0.35, STONE, x, 0.08, z);
  box(g, 0.24, 0.06, 0.24, STONE, x, 0.46, z);
  const light = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.16), new THREE.MeshLambertMaterial({ color: '#efe2b0', emissive: '#6a5520' }));
  light.position.set(x, 0.56, z);
  g.add(light);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.14, 4).rotateY(Math.PI / 4), new THREE.MeshLambertMaterial({ color: STONE }));
  cap.position.set(x, 0.7, z);
  cap.castShadow = true;
  g.add(cap);
}

// 手水舍：四根柱子、小屋頂、石水盤、柄杓
function temizuya(g: THREE.Group) {
  const { x, z } = SHRINE.temizuya;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) post(g, 0.05, 0.9, WOOD, x + sx * 0.6, 0, z + sz * 0.4);
  box(g, 1.5, 0.06, 1.1, VERMILION, x, 0.92, z);
  gable(g, 1.6, 0.35, 1.2, ROOF, 0.95, z).position.x = x;
  box(g, 1.0, 0.3, 0.6, '#8d8a82', x, 0.15, z);
  box(g, 0.9, 0.01, 0.5, '#5a9ec2', x, 0.3, z);
  for (const k of [-1, 0, 1]) {
    const ladle = box(g, 0.02, 0.01, 0.5, '#d9c08a', x + k * 0.2, 0.32, z);
    ladle.rotation.y = 0.2 * k;
  }
}

/** 神社：拜殿正面中間開門（門寬照 SHRINE.hall.door），走進去是賽錢箱、上面吊著鈴，再後面是神前與本殿。 */
export function makeShrine(emaCount: number): ShrineModel {
  const g = new THREE.Group();
  const h = SHRINE.hall;
  const depth = h.front - h.back;
  const mid = (h.front + h.back) / 2;
  const t = h.wall;

  // 參道、石燈籠、鳥居
  box(g, 1.2, 0.02, SHRINE.torii.z + 0.4 - h.front, STONE, 0, 0.02, (SHRINE.torii.z + 0.4 + h.front) / 2);
  for (const s of [-1, 1]) lantern(g, s * SHRINE.lantern.x, SHRINE.lantern.z);
  torii(g, SHRINE.torii.z);
  temizuya(g);

  // 拜殿：石基、木地板、白牆朱柱、正面門口上方欄間、天花板、黑屋頂
  box(g, 2 * h.x + 0.2, 0.02, depth + 0.2, '#9c968a', 0, 0.01, mid);
  box(g, 2 * h.x - 2 * t, 0.03, depth - 2 * t, '#8a6440', 0, 0.025, mid);
  box(g, 2 * h.x, h.h, t, WHITE, 0, h.h / 2, h.back + t / 2);
  for (const s of [-1, 1]) {
    box(g, t, h.h, depth, WHITE, s * (h.x - t / 2), h.h / 2, mid);
    const seg = h.x - h.door;
    box(g, seg, h.h, t, WHITE, s * (h.door + seg / 2), h.h / 2, h.front - t / 2);
  }
  box(g, 2 * h.door, h.h - h.doorH, t, WHITE, 0, (h.h + h.doorH) / 2, h.front - t / 2);
  box(g, 2 * h.door + 0.1, 0.06, t + 0.04, VERMILION, 0, h.doorH, h.front - t / 2); // 門楣
  for (const x of [-h.x, -h.door, h.door, h.x]) post(g, 0.08, h.h, VERMILION, x, 0, h.front);
  for (const x of [-h.x, h.x]) {
    post(g, 0.08, h.h, VERMILION, x, 0, h.back);
    post(g, 0.08, h.h, VERMILION, x, 0, mid);
  }
  box(g, 2 * h.x, 0.04, depth, '#5a3e28', 0, h.h - 0.02, mid); // 天花板
  box(g, 2 * h.x + 0.5, 0.08, depth + 0.6, VERMILION, 0, h.h + 0.04, mid);
  gable(g, 2 * h.x + 0.7, 0.95, depth + 0.9, ROOF, h.h + 0.08, mid);
  box(g, 2 * h.x + 0.4, 0.08, 0.12, '#d9a730', 0, h.h + 1.05, mid); // 屋脊
  // 注連繩與紙垂（門口上方）
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2 * h.door + 0.2, 8).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#d9c08a' }));
  rope.position.set(0, h.doorH - 0.06, h.front + 0.06);
  g.add(rope);
  for (const x of [-0.5, 0, 0.5]) box(g, 0.05, 0.16, 0.01, '#ffffff', x, h.doorH - 0.17, h.front + 0.08);

  // 拜殿裡：神前（台、白布、鏡、榊）、賽錢箱、吊鈴
  const a = SHRINE.altar;
  box(g, 2 * a.x, 0.35, a.z1 - a.z0, '#5e3f28', 0, 0.2, (a.z0 + a.z1) / 2);
  box(g, 2 * a.x - 0.1, 0.02, a.z1 - a.z0 - 0.05, '#ffffff', 0, 0.38, (a.z0 + a.z1) / 2);
  const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 20).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#e8d8a0', emissive: '#4a3a10' }));
  mirror.position.set(0, 0.6, (a.z0 + a.z1) / 2);
  g.add(mirror);
  box(g, 0.08, 0.12, 0.06, '#5e3f28', 0, 0.45, (a.z0 + a.z1) / 2);
  for (const s of [-1, 1]) {
    post(g, 0.04, 0.12, '#e8e0d0', s * 0.6, 0.39, (a.z0 + a.z1) / 2);
    const leaves = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshLambertMaterial({ color: '#2f6b3a' }));
    leaves.position.set(s * 0.6, 0.6, (a.z0 + a.z1) / 2);
    g.add(leaves);
  }
  const b = SHRINE.box;
  box(g, 2 * b.x, 0.3, b.z1 - b.z0, '#5e3f28', 0, 0.15, (b.z0 + b.z1) / 2);
  for (let k = 0; k < 5; k++) box(g, 2 * b.x - 0.06, 0.02, 0.03, '#3a2716', 0, 0.31, b.z0 + 0.05 + k * 0.065); // 賽錢箱上的格條
  const bellZ = b.z1 + 0.15;
  const pivot = new THREE.Group(); // 吊在天花板，搖鈴時繞 x 晃
  pivot.position.set(0, h.h - 0.04, bellZ);
  g.add(pivot);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshLambertMaterial({ color: '#d9a730', emissive: '#3a2a00' }));
  bell.position.y = -0.14;
  pivot.add(bell);
  for (const [len, y, color] of [[0.3, -0.38, '#ffffff'], [0.3, -0.68, VERMILION]] as const) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, len, 6), new THREE.MeshLambertMaterial({ color }));
    seg.position.y = y;
    pivot.add(seg);
  }
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.008, 12), new THREE.MeshLambertMaterial({ color: '#c8963a', emissive: '#4a3000' }));
  coin.visible = false;
  g.add(coin);
  const coinFrom = new THREE.Vector3(0.15, 0.5, b.z1 + 0.5);
  const coinTo = new THREE.Vector3(0, 0.3, (b.z0 + b.z1) / 2);

  // 本殿：高床、白牆朱柱、黑屋頂、千木與鰹木；跟拜殿之間一小段幣殿
  const hb = SHRINE.honden;
  const hd = h.back - hb.back - 0.4;
  const hz = hb.back + hd / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) post(g, 0.08, 0.35, '#5e3f28', sx * (hb.x - 0.15), 0, hz + sz * (hd / 2 - 0.15));
  box(g, 2 * hb.x, 0.1, hd, WOOD, 0, 0.4, hz);
  box(g, 2 * hb.x - 0.4, 0.8, hd - 0.4, WHITE, 0, 0.85, hz);
  for (const x of [-(hb.x - 0.2), hb.x - 0.2]) post(g, 0.07, 0.8, VERMILION, x, 0.45, hz + hd / 2 - 0.2);
  gable(g, 2 * hb.x + 0.3, 0.75, hd + 0.3, ROOF, 1.25, hz);
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) {
      const chigi = box(g, 0.06, 0.7, 0.1, ROOF, s * (hb.x + 0.1), 2.05, hz + k * 0.14);
      chigi.rotation.x = k * 0.45;
    }
  }
  for (const x of [-0.8, -0.27, 0.27, 0.8]) {
    const k = post(g, 0.07, 0.5, '#d9a730', 0, 0, 0);
    k.rotation.z = Math.PI / 2;
    k.position.set(x, 2.02, hz);
  }
  box(g, 1.0, 0.85, h.back - (hb.back + hd) + 0.1, WHITE, 0, 0.45, (h.back + hb.back + hd) / 2); // 幣殿

  // 繪馬架：兩根柱、兩條橫木、小屋頂；繪馬照 setEma 掛幾塊
  const e = SHRINE.ema;
  for (const s of [-1, 1]) post(g, 0.05, 0.8, WOOD, e.x + s * 0.7, 0, e.z);
  for (const y of [0.42, 0.62]) box(g, 1.5, 0.04, 0.04, WOOD, e.x, y, e.z);
  box(g, 1.7, 0.05, 0.36, ROOF, e.x, 0.82, e.z);
  const emas: THREE.Mesh[] = [];
  const plaque = new THREE.BoxGeometry(0.13, 0.09, 0.015);
  for (let i = 0; i < EMA_SLOTS; i++) {
    const m = new THREE.Mesh(i ? plaque.clone() : plaque, new THREE.MeshLambertMaterial({ color: i % 3 ? '#e2c48e' : '#ead2a2' }));
    m.position.set(e.x - 0.62 + (i % 8) * 0.175, (i < 8 ? 0.62 : 0.42) - 0.07, e.z + 0.04);
    m.rotation.z = ((i * 7) % 5 - 2) * 0.04;
    m.visible = false;
    g.add(m);
    emas.push(m);
  }
  const setEma = (n: number) => emas.forEach((m, i) => (m.visible = i < n));
  setEma(emaCount);

  // 御神籤架：兩根柱、兩條繩；綁上去的籤（只在自己畫面）
  const kj = SHRINE.kuji;
  for (const s of [-1, 1]) post(g, 0.05, 0.62, WOOD, kj.x + s * 0.6, 0, kj.z);
  for (const y of [0.42, 0.56]) box(g, 1.2, 0.015, 0.015, '#e8e0d0', kj.x, y, kj.z);
  const kujis: THREE.Mesh[] = [];
  for (let i = 0; i < KUJI_SLOTS; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.01), new THREE.MeshLambertMaterial({ color: '#ffffff' }));
    m.position.set(kj.x - 0.5 + (i % 6) * 0.2, (i < 6 ? 0.56 : 0.42) - 0.02, kj.z);
    m.visible = false;
    g.add(m);
    kujis.push(m);
  }
  let tied = 0;

  let coinAt = -Infinity;
  let bellAt = -Infinity;
  return {
    root: g,
    ring: () => (bellAt = performance.now() / 1000),
    toss: () => (coinAt = performance.now() / 1000),
    setEma,
    tie: () => {
      kujis[tied % KUJI_SLOTS]!.visible = true;
      tied++;
    },
    update() {
      const now = performance.now() / 1000;
      const ct = (now - coinAt) / COIN_SECONDS;
      coin.visible = ct >= 0 && ct < 1;
      if (coin.visible) {
        coin.position.lerpVectors(coinFrom, coinTo, ct);
        coin.position.y += Math.sin(ct * Math.PI) * 0.25;
        coin.rotation.x = ct * 12;
      }
      const bt = now - bellAt;
      pivot.rotation.x = bt >= 0 && bt < BELL_SECONDS ? 0.35 * Math.sin(bt * 14) * Math.exp(-bt * 2) : 0;
    }
  };
}

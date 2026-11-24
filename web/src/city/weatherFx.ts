import * as THREE from 'three';

import type { Box, Point } from './walk';
import type { Weather } from './season';

// 雨雪（S85）在跟著鏡頭的方盒中循環；落葉（S93）只從實際樹冠生成，保存世界座標落向地面。
// 強度（0～1）決定畫幾顆（`setDrawRange`）與雨的透明度；整組在 `scene` 裡（不在 city 群組，重建城市不動它）。

/** 方盒的大小（世界單位，1 單位約 3.75 公尺）：鏡頭在正中間，水平 ±`W/2`、高 `H`。 */
const W = 26;
const H = 16;

const SNOW_COUNT = 1400;
const RAIN_COUNT = 1600;
const LEAF_COUNT = 260;
const RAIN_LEN = 0.55;
const RAIN_SPEED = 14;
const SNOW_SPEED = 1.1;
const LEAF_SPEED = 0.3; // 輕緩飄落：2.5 高的樹冠約 8 秒落地
const LEAF_COLORS = ['#e0842a', '#c8452a', '#e6b83a', '#b8602a'];

// 固定種子：同一組粒子（不隨機到每次不同，測試與截圖才穩定）
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function softDot() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.7)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

function leafTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(13, 52);
  ctx.bezierCurveTo(4, 25, 25, 12, 53, 7);
  ctx.bezierCurveTo(54, 34, 38, 56, 13, 52); ctx.fill();
  ctx.strokeStyle = '#7c715a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(7, 59); ctx.lineTo(45, 17);
  ctx.moveTo(23, 41); ctx.lineTo(18, 28);
  ctx.moveTo(30, 33); ctx.lineTo(43, 35); ctx.stroke();
  return new THREE.CanvasTexture(canvas);
}

export interface LeafSource { x: number; z: number; ground: number; height: number; radius: number }

export type WeatherShelter = { box: Box; roof: number };

function sheltered(x: number, y: number, z: number, shelters: readonly WeatherShelter[], margin = 0) {
  return shelters.some(({ box, roof }) => y < roof && x > box.minX - margin && x < box.maxX + margin &&
    z > box.minZ - margin && z < box.maxZ + margin);
}

export class WeatherFx {
  private trees: LeafSource[] = [];
  private falling = Array.from({ length: LEAF_COUNT }, () => ({ active: false, x: 0, y: 0, z: 0, ground: 0, age: 0, cycle: 0 }));
  setLeafSources(trees: LeafSource[]) {
    this.trees = trees;
    for (const leaf of this.falling) leaf.active = false;
  }
  readonly group = new THREE.Group();
  private t = 0;
  private wetness = 0;
  private snowCover = 0;
  private deposits = new THREE.Group();
  // 積水是比柏油深、帶一點反光的濕地（2026-11-24 使用者回報原本淺藍灰、硬邊的圓滿地都是，看起來像一片片燈光）；邊緣用 dot 淡出
  private puddles = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14),
    new THREE.MeshStandardMaterial({ color: '#1c252d', transparent: true, opacity: 0, depthWrite: false, roughness: 0.18 }), 169);
  private snowBanks = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 18),
    new THREE.MeshStandardMaterial({ color: '#edf5fa', transparent: true, opacity: 0, depthWrite: false, roughness: 0.95 }), 169);
  private depositTransform = new THREE.Object3D();
  private depositCell = '';
  private depositRefresh = 0;

  private updateDeposits(dt: number, camera: THREE.Camera, weather: Weather, mix: number,
    shelters: readonly WeatherShelter[], outdoorGround?: (p: Point) => number | null) {
    this.wetness = THREE.MathUtils.clamp(this.wetness + dt * (weather.rain > 0.05 ? weather.rain / 28 : -1 / 75), 0, 1);
    this.snowCover = THREE.MathUtils.clamp(this.snowCover + dt * (weather.snow > 0.05 ? weather.snow / 55 : -1 / (weather.rain > 0.05 ? 40 : 150)), 0, 1);
    this.deposits.visible = !!outdoorGround && mix > 0 && (this.wetness > 0.01 || this.snowCover > 0.01);
    if (!this.deposits.visible || !outdoorGround) return;
    this.puddles.material.opacity = 0.5 * this.wetness * mix * (1 - this.snowCover);
    this.snowBanks.material.opacity = 0.94 * this.snowCover * mix;
    const gx = Math.floor(camera.position.x / 1.65);
    const gz = Math.floor(camera.position.z / 1.65);
    const cell = `${gx}:${gz}`;
    this.depositRefresh -= dt;
    if (cell === this.depositCell && this.depositRefresh > 0) return;
    this.depositCell = cell;
    this.depositRefresh = 0.75;
    let wet = 0;
    let white = 0;
    const transform = this.depositTransform;
    for (let i = gx - 6; i <= gx + 6; i++) for (let j = gz - 6; j <= gz + 6; j++) {
      const rnd = lcg(Math.imul(i, 73856093) ^ Math.imul(j, 19349663));
      const p = { x: (i + 0.2 + rnd() * 0.6) * 1.65, z: (j + 0.2 + rnd() * 0.6) * 1.65 };
      if (sheltered(p.x, -Infinity, p.z, shelters, 0.92)) continue;
      const y = outdoorGround(p);
      if (y === null) continue;
      const edge = outdoorGround({ x: p.x + 0.55, z: p.z + 0.55 });
      if (edge === null || Math.abs(edge - y) > 0.09) continue;
      transform.rotation.set(-Math.PI / 2, 0, rnd() * Math.PI);
      transform.position.set(p.x, y + 0.027, p.z);
      transform.scale.set(0.38 + rnd() * 0.45, 0.23 + rnd() * 0.22, 1);
      transform.updateMatrix();
      if (rnd() > 0.28) this.puddles.setMatrixAt(wet++, transform.matrix);
      transform.position.y += 0.009;
      transform.scale.multiplyScalar(1.28);
      transform.updateMatrix();
      this.snowBanks.setMatrixAt(white++, transform.matrix);
    }
    this.puddles.count = wet;
    this.snowBanks.count = white;
    this.puddles.instanceMatrix.needsUpdate = true;
    this.snowBanks.instanceMatrix.needsUpdate = true;
  }
  private dot = softDot();
  private leafMap = leafTexture();

  private snowSeed = new Float32Array(SNOW_COUNT * 4); // x、z、y 起點、飄動相位
  private snow: THREE.Points;
  private rainSeed = new Float32Array(RAIN_COUNT * 3);
  private rain: THREE.LineSegments;
  private leafSeed = new Float32Array(LEAF_COUNT * 4);
  private leaves: THREE.InstancedMesh;
  private leafTransform = new THREE.Object3D();

  constructor() {
    const rnd = lcg(20261104);
    for (let i = 0; i < SNOW_COUNT; i++) this.snowSeed.set([(rnd() - 0.5) * W, (rnd() - 0.5) * W, rnd() * H, rnd() * Math.PI * 2], i * 4);
    for (let i = 0; i < RAIN_COUNT; i++) this.rainSeed.set([(rnd() - 0.5) * W, (rnd() - 0.5) * W, rnd() * H], i * 3);
    for (let i = 0; i < LEAF_COUNT; i++) this.leafSeed.set([(rnd() - 0.5) * W, (rnd() - 0.5) * W, rnd() * H, rnd() * Math.PI * 2], i * 4);

    const pointsGeo = (count: number) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3));

    this.snow = new THREE.Points(
      pointsGeo(SNOW_COUNT),
      new THREE.PointsMaterial({ color: '#ffffff', size: 0.16, map: this.dot, transparent: true, opacity: 0.95, depthWrite: false, sizeAttenuation: true })
    );

    const rainGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(RAIN_COUNT * 6), 3));
    this.rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#c3d8ea', transparent: true, opacity: 0.45, depthWrite: false }));

    this.leaves = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshLambertMaterial({ map: this.leafMap, alphaTest: 0.25, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
      LEAF_COUNT
    );
    this.leaves.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const color = new THREE.Color();
    for (let i = 0; i < LEAF_COUNT; i++) this.leaves.setColorAt(i, color.set(LEAF_COLORS[i % LEAF_COLORS.length]!));

    for (const o of [this.snow, this.rain, this.leaves]) {
      o.frustumCulled = false; // 位置每格都在變，包圍球只在第一次算
      o.visible = false;
      this.group.add(o);
    }
    for (const mesh of [this.puddles, this.snowBanks]) {
      mesh.material.alphaMap = this.dot; // 邊緣漸層淡出（dot 在 dispose 統一放）
      mesh.count = 0;
      mesh.frustumCulled = false;
      this.deposits.add(mesh);
    }
    this.group.add(this.deposits);
    this.group.visible = false;
  }

  /** 每格：整組跟著鏡頭，照強度更新要畫的粒子。`mix` 是進出遊玩模式的漸變（0 就整組藏起來）。 */
  update(dt: number, camera: THREE.Camera, weather: Weather, mix: number,
    shelters: readonly WeatherShelter[] = [], outdoorGround?: (p: Point) => number | null) {
    this.updateDeposits(dt, camera, weather, mix, shelters, outdoorGround);
    const rain = weather.rain * mix;
    const snow = weather.snow * mix;
    const leaves = weather.leaves * mix;
    const any = rain > 0.01 || snow > 0.01 || leaves > 0.01 || this.deposits.visible;
    this.group.visible = any;
    if (!any) return;
    this.t += dt;
    // 方盒底在腳下附近：鏡頭高度（約眼高）往下 2、往上到 H − 2
    this.group.position.set(camera.position.x, camera.position.y - 2, camera.position.z);

    this.deposits.position.copy(this.group.position).negate();
    const covered = (x: number, y: number, z: number) => sheltered(
      x + this.group.position.x, y + this.group.position.y, z + this.group.position.z, shelters, 0.09);

    this.snow.visible = snow > 0.01;
    if (this.snow.visible) {
      const n = Math.floor(SNOW_COUNT * Math.min(1, snow));
      const p = this.snow.geometry.getAttribute('position') as THREE.BufferAttribute;
      let drawn = 0;
      for (let i = 0; i < n; i++) {
        const o = i * 4;
        const y = (((this.snowSeed[o + 2]! - this.t * SNOW_SPEED) % H) + H) % H;
        const sway = Math.sin(this.t * 0.8 + this.snowSeed[o + 3]!) * 0.5;
        const x = this.snowSeed[o]! + sway;
        const z = this.snowSeed[o + 1]! + Math.cos(this.t * 0.6 + this.snowSeed[o + 3]!) * 0.4;
        if (!covered(x, y, z)) p.setXYZ(drawn++, x, y, z);
      }
      p.needsUpdate = true;
      this.snow.geometry.setDrawRange(0, drawn);
    }

    this.rain.visible = rain > 0.01;
    if (this.rain.visible) {
      const n = Math.floor(RAIN_COUNT * Math.min(1, rain));
      const p = this.rain.geometry.getAttribute('position') as THREE.BufferAttribute;
      let drawn = 0;
      for (let i = 0; i < n; i++) {
        const o = i * 3;
        const y = (((this.rainSeed[o + 2]! - this.t * RAIN_SPEED) % H) + H) % H;
        const x = this.rainSeed[o]!;
        const z = this.rainSeed[o + 1]!;
        if (covered(x, y, z)) continue;
        p.setXYZ(drawn++, x, y, z);
        p.setXYZ(drawn++, x - 0.06, y + RAIN_LEN, z); // 雨絲微斜
      }
      p.needsUpdate = true;
      this.rain.geometry.setDrawRange(0, drawn);
      (this.rain.material as THREE.LineBasicMaterial).opacity = 0.25 + 0.3 * Math.min(1, rain);
    }

    const nearby = this.trees.filter(tree => Math.hypot(tree.x - camera.position.x, tree.z - camera.position.z) < W / 2);
    this.leaves.visible = leaves > 0.01;
    const activeEnd = this.falling.reduce((end, leaf, i) => leaf.active ? i + 1 : end, 0);
    const n = Math.min(Math.floor(LEAF_COUNT * Math.min(1, leaves)), Math.max(nearby.length * 6, activeEnd));
    const transform = this.leafTransform;
    for (let i = 0; i < LEAF_COUNT; i++) {
      const leaf = this.falling[i]!;
      if (i >= n) { leaf.active = false; continue; }
      const phase = this.leafSeed[i * 4 + 3]!;
      if (!leaf.active && nearby.length) {
        const source = nearby[i % nearby.length]!;
        leaf.cycle++;
        const angle = phase + i * 2.4 + leaf.cycle * 1.7;
        leaf.x = source.x + Math.cos(angle) * source.radius * 0.7;
        leaf.z = source.z + Math.sin(angle) * source.radius * 0.7;
        leaf.y = source.ground + source.height - (0.15 + 0.15 * Math.sin(angle));
        leaf.ground = source.ground;
        // 分散開始時間，避免整片樹冠同時灑下。
        leaf.age = -(0.5 + ((this.leafSeed[i * 4 + 2]! / H + leaf.cycle * 0.37) % 1) * 5);
        leaf.active = true;
      }
      if (leaf.active) {
        leaf.age += dt;
        if (leaf.age >= 0) {
          leaf.y -= dt * LEAF_SPEED * (0.8 + 0.35 * (0.5 + 0.5 * Math.sin(phase)));
          leaf.x += Math.sin(leaf.age * 1.2 + phase) * dt * 0.14;
          leaf.z += Math.cos(leaf.age * 0.9 + phase) * dt * 0.12;
          if (leaf.y <= leaf.ground) leaf.active = false;
        }
      }
      const visible = leaf.active && leaf.age >= 0;
      const size = 0.11 + (0.5 + Math.sin(phase) * 0.5) * 0.07;
      transform.position.set(leaf.x - this.group.position.x, leaf.y - this.group.position.y, leaf.z - this.group.position.z);
      transform.rotation.set(
        phase + leaf.age * 0.65 + Math.sin(leaf.age * 1.1 + phase) * 0.45,
        phase * 1.7 + leaf.age * (0.25 + Math.sin(phase) * 0.3),
        phase * 2 + Math.sin(leaf.age * 0.8 + phase) * 0.55
      );
      transform.scale.setScalar(visible ? size : 0);
      transform.updateMatrix();
      this.leaves.setMatrixAt(i, transform.matrix);
    }
    this.leaves.instanceMatrix.needsUpdate = true;
    this.leaves.count = n;
  }

  dispose() {
    for (const o of [this.snow, this.rain, this.leaves]) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
    for (const mesh of [this.puddles, this.snowBanks]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
    this.leaves.dispose();
    this.dot.dispose();
    this.leafMap.dispose();
  }
}

import * as THREE from 'three';

import type { Weather } from './season';

// 下雨、下雪、落葉（S85）：跟著鏡頭的一個方盒，裡面的粒子一直往下掉、掉到底從頂端重來，所以不用鋪滿整座城市。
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
const LEAF_SPEED = 0.85;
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

export class WeatherFx {
  readonly group = new THREE.Group();
  private t = 0;
  private dot = softDot();

  private snowSeed = new Float32Array(SNOW_COUNT * 4); // x、z、y 起點、飄動相位
  private snow: THREE.Points;
  private rainSeed = new Float32Array(RAIN_COUNT * 3);
  private rain: THREE.LineSegments;
  private leafSeed = new Float32Array(LEAF_COUNT * 4);
  private leaves: THREE.Points;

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

    const leafGeo = pointsGeo(LEAF_COUNT);
    const colors = new Float32Array(LEAF_COUNT * 3);
    const c = new THREE.Color();
    for (let i = 0; i < LEAF_COUNT; i++) {
      c.set(LEAF_COLORS[i % LEAF_COLORS.length]!);
      colors.set([c.r, c.g, c.b], i * 3);
    }
    leafGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    this.leaves = new THREE.Points(leafGeo, new THREE.PointsMaterial({ size: 0.22, vertexColors: true, map: this.dot, transparent: true, depthWrite: false, sizeAttenuation: true }));

    for (const o of [this.snow, this.rain, this.leaves]) {
      o.frustumCulled = false; // 位置每格都在變，包圍球只在第一次算
      o.visible = false;
      this.group.add(o);
    }
    this.group.visible = false;
  }

  /** 每格：整組跟著鏡頭，照強度更新要畫的粒子。`mix` 是進出遊玩模式的漸變（0 就整組藏起來）。 */
  update(dt: number, camera: THREE.Camera, weather: Weather, mix: number) {
    const rain = weather.rain * mix;
    const snow = weather.snow * mix;
    const leaves = weather.leaves * mix;
    const any = rain > 0.01 || snow > 0.01 || leaves > 0.01;
    this.group.visible = any;
    if (!any) return;
    this.t += dt;
    // 方盒底在腳下附近：鏡頭高度（約眼高）往下 2、往上到 H − 2
    this.group.position.set(camera.position.x, camera.position.y - 2, camera.position.z);

    this.snow.visible = snow > 0.01;
    if (this.snow.visible) {
      const n = Math.floor(SNOW_COUNT * Math.min(1, snow));
      const p = this.snow.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < n; i++) {
        const o = i * 4;
        const y = (((this.snowSeed[o + 2]! - this.t * SNOW_SPEED) % H) + H) % H;
        const sway = Math.sin(this.t * 0.8 + this.snowSeed[o + 3]!) * 0.5;
        p.setXYZ(i, this.snowSeed[o]! + sway, y, this.snowSeed[o + 1]! + Math.cos(this.t * 0.6 + this.snowSeed[o + 3]!) * 0.4);
      }
      p.needsUpdate = true;
      this.snow.geometry.setDrawRange(0, n);
    }

    this.rain.visible = rain > 0.01;
    if (this.rain.visible) {
      const n = Math.floor(RAIN_COUNT * Math.min(1, rain));
      const p = this.rain.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < n; i++) {
        const o = i * 3;
        const y = (((this.rainSeed[o + 2]! - this.t * RAIN_SPEED) % H) + H) % H;
        const x = this.rainSeed[o]!;
        const z = this.rainSeed[o + 1]!;
        p.setXYZ(i * 2, x, y, z);
        p.setXYZ(i * 2 + 1, x - 0.06, y + RAIN_LEN, z); // 雨絲微斜
      }
      p.needsUpdate = true;
      this.rain.geometry.setDrawRange(0, n * 2);
      (this.rain.material as THREE.LineBasicMaterial).opacity = 0.25 + 0.3 * Math.min(1, rain);
    }

    this.leaves.visible = leaves > 0.01;
    if (this.leaves.visible) {
      const n = Math.floor(LEAF_COUNT * Math.min(1, leaves));
      const p = this.leaves.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < n; i++) {
        const o = i * 4;
        const phase = this.leafSeed[o + 3]!;
        const y = (((this.leafSeed[o + 2]! - this.t * LEAF_SPEED) % H) + H) % H;
        p.setXYZ(i, this.leafSeed[o]! + Math.sin(this.t * 0.9 + phase) * 1.4, y, this.leafSeed[o + 1]! + Math.cos(this.t * 0.7 + phase) * 1.2);
      }
      p.needsUpdate = true;
      this.leaves.geometry.setDrawRange(0, n);
    }
  }

  dispose() {
    for (const o of [this.snow, this.rain, this.leaves]) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
    this.dot.dispose();
  }
}

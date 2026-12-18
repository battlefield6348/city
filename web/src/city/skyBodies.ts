import * as THREE from 'three';
import { magicSky, starSeal } from './magicArt';
import type { SkyDir } from './atmosphere';

const SKY_RADIUS = 230; // 天體離鏡頭多遠（跟著鏡頭走，`fog: false`）
const LOW_SUN = 20; // 仰角低於這個（度）太陽偏橘
const GLOW_BAND = 30; // 離地平線這麼近（度）光暈開始變大

function sunlight() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, '#ffbd6e'); gradient.addColorStop(0.15, '#ffb06099'); gradient.addColorStop(1, '#ff804000');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

/** 可見天體獨立於投影光源：太陽可以降到地平線，影子的光源仍保留安全仰角。 */
export class SkyBodies {
  readonly root = new THREE.Group();
  private sun = new THREE.Mesh(new THREE.SphereGeometry(3, 20, 12), new THREE.MeshBasicMaterial({ color: '#fff1b3', fog: false }));
  private moon = new THREE.Mesh(new THREE.SphereGeometry(2.4, 20, 12), new THREE.MeshBasicMaterial({ color: '#dce6f5', fog: false }));
  private stars: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private glow: THREE.Sprite;
  private dome?: ReturnType<typeof magicSky>;
  constructor(magic = false) {
    let seed = 73;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
    const positions: number[] = [];
    for (let i = 0; i < 600; i++) {
      const y = 0.03 + random() * 0.97, a = random() * Math.PI * 2, r = Math.sqrt(1 - y * y);
      positions.push(Math.cos(a) * r * 300, y * 300, Math.sin(a) * r * 300);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    this.stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#e0e8ff', size: 0.6, transparent: true, depthWrite: false, fog: false }));
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: magic ? starSeal(true) : sunlight(), transparent: true, depthWrite: false, fog: false }));
    if (magic) {
      this.dome = magicSky();
      this.glow.scale.setScalar(112);
      this.root.add(this.dome, this.glow);
    } else this.root.add(this.stars, this.glow, this.sun, this.moon);
    this.root.visible = false;
  }
  /**
   * `bodies` 是 `atmosphereAt().bodies`（S138：跟光源同一條方位、真的仰角，整條軌跡照海的方向轉過）；
   * 原本這裡自己算一條東升西落的路線，跟投影子的光源左右、前後都相反。
   */
  update(camera: THREE.Camera, bodies: { sun: SkyDir; moon: SkyDir }, night: number, cloud: number, mix: number) {
    this.root.visible = mix > 0;
    if (!this.root.visible) return;
    this.root.position.copy(camera.position);
    const place = (obj: THREE.Object3D, d: SkyDir) => {
      obj.position.set(d.x * SKY_RADIUS, d.y * SKY_RADIUS, d.z * SKY_RADIUS);
      obj.visible = d.y > -0.03; // 沉到地平線下一點點才藏（落下去的那一刻看得到）
    };
    if (this.dome) {
      this.dome.material.opacity = mix;
      place(this.glow, bodies.moon);
      this.glow.material.opacity = mix;
      return;
    }
    place(this.sun, bodies.sun);
    place(this.moon, bodies.moon);
    const el = THREE.MathUtils.radToDeg(Math.asin(Math.max(-1, Math.min(1, bodies.sun.y))));
    this.sun.material.color.set(el < LOW_SUN ? '#ffb16b' : '#fff1b3');
    this.sun.visible &&= cloud < 0.85;
    this.moon.visible &&= cloud < 0.85;
    this.glow.visible = this.sun.visible;
    this.glow.position.copy(this.sun.position);
    const twilight = Math.max(0, 1 - Math.abs(el) / GLOW_BAND);
    this.glow.scale.setScalar(25 + twilight * 65);
    this.glow.material.opacity = mix * (1 - cloud) * (0.2 + twilight * 0.5);
    (this.stars.material as THREE.PointsMaterial).opacity = night * night * (1 - cloud) * mix;
  }
  dispose() {
    this.root.removeFromParent();
    this.dome?.geometry.dispose();
    this.dome?.material.map?.dispose();
    this.dome?.material.dispose();
    for (const obj of [this.sun, this.moon, this.stars]) { obj.geometry.dispose(); obj.material.dispose(); }
    this.glow.material.map?.dispose(); this.glow.material.dispose();
  }
}

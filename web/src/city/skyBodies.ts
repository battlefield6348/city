import * as THREE from 'three';
import type { Daylight } from './atmosphere';

/** 可見天體獨立於投影光源：太陽可以降到地平線，影子的光源仍保留安全仰角。 */
export class SkyBodies {
  readonly root = new THREE.Group();
  private sun = new THREE.Mesh(new THREE.SphereGeometry(3, 20, 12), new THREE.MeshBasicMaterial({ color: '#fff1b3', fog: false }));
  private moon = new THREE.Mesh(new THREE.SphereGeometry(2.4, 20, 12), new THREE.MeshBasicMaterial({ color: '#dce6f5', fog: false }));
  private stars: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private glow: THREE.Sprite;
  constructor() {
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
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, '#ffbd6e'); gradient.addColorStop(0.15, '#ffb06099'); gradient.addColorStop(1, '#ff804000');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 128, 128);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false, fog: false }));
    this.root.add(this.stars, this.glow, this.sun, this.moon);
    this.root.visible = false;
  }
  update(camera: THREE.Camera, minute: number, daylight: Daylight, night: number, cloud: number, mix: number) {
    this.root.visible = mix > 0;
    if (!this.root.visible) return;
    this.root.position.copy(camera.position);
    const dayLength = daylight.sunset - daylight.sunrise;
    const day = (minute - daylight.sunrise) / dayLength;
    const nocturnal = ((minute - daylight.sunset + 1440) % 1440) / (1440 - dayLength);
    const place = (obj: THREE.Object3D, phase: number, peak: number) => {
      const angle = phase * Math.PI;
      obj.position.set(Math.cos(angle) * 230, Math.sin(angle) * 230 * Math.sin(THREE.MathUtils.degToRad(peak)), -Math.sin(angle) * 100);
      obj.visible = phase >= -0.015 && phase <= 1.015;
    };
    place(this.sun, day, daylight.peak);
    place(this.moon, nocturnal, 48);
    this.sun.material.color.set(day < 0.12 || day > 0.88 ? '#ffb16b' : '#fff1b3');
    this.sun.visible &&= cloud < 0.85;
    this.moon.visible &&= cloud < 0.85;
    this.glow.visible = this.sun.visible;
    this.glow.position.copy(this.sun.position);
    const twilight = Math.max(0, 1 - Math.min(Math.abs(day), Math.abs(day - 1)) / 0.15);
    this.glow.scale.setScalar(25 + twilight * 65);
    this.glow.material.opacity = mix * (1 - cloud) * (0.2 + twilight * 0.5);
    (this.stars.material as THREE.PointsMaterial).opacity = night * night * (1 - cloud) * mix;
  }
  dispose() {
    this.root.removeFromParent();
    for (const obj of [this.sun, this.moon, this.stars]) { obj.geometry.dispose(); obj.material.dispose(); }
    this.glow.material.map?.dispose(); this.glow.material.dispose();
  }
}

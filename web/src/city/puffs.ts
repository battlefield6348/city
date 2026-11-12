// 煙團（飛彈拖的煙、砲口煙、倒塌揚灰）共用一個 InstancedMesh（2026-11-12 效能：變身怪獸時軍隊一直打飛彈，
// 原本每團煙一個 Mesh 加一份材質，場上一千多團就多一千多次繪製呼叫，別人照你的彈道畫一樣多，大家都卡）。
// 每團自己的大小、顏色、淡出照舊；透明度用 instanceAlpha 屬性在著色器裡乘上去。
// shortcut: 同一個 InstancedMesh 裡的煙團不照距離排序（不寫深度，灰煙疊起來看不太出來）；要再精緻再分開畫
import * as THREE from 'three';

export const PUFF_MAX = 4096; // 同時最多幾團，滿了丟最舊的
const OPACITY = 0.55; // 剛冒出來的不透明度（同原本）
const RISE = 0.06; // 每秒往上飄多少
const GROW = 2.5; // 散到最後大到原本的 1 + GROW 倍

interface Puff { x: number; y: number; z: number; age: number; size: number; life: number; color: THREE.Color }

export class PuffCloud {
  readonly mesh: THREE.InstancedMesh;
  private readonly alpha: THREE.InstancedBufferAttribute;
  private list: Puff[] = [];
  private readonly m = new THREE.Matrix4();

  constructor() {
    const geo = new THREE.SphereGeometry(1, 8, 6);
    this.alpha = new THREE.InstancedBufferAttribute(new Float32Array(PUFF_MAX), 1);
    this.alpha.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('instanceAlpha', this.alpha);
    const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: OPACITY, depthWrite: false });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute float instanceAlpha;\nvarying float vPuffAlpha;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPuffAlpha = instanceAlpha;');
      sh.fragmentShader = 'varying float vPuffAlpha;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vPuffAlpha;');
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, PUFF_MAX);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color()); // 第一次畫之前就要有 instanceColor，材質才照有顏色編譯
    this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false; // 煙團到處都是，包圍球只照第一次算
  }

  get size() {
    return this.list.length;
  }

  add(at: { x: number; y: number; z: number }, size: number, life: number, color: string) {
    if (this.list.length >= PUFF_MAX) this.list.shift();
    const j = () => (Math.random() - 0.5) * 0.05;
    this.list.push({ x: at.x + j(), y: at.y + j(), z: at.z + j(), age: 0, size, life, color: new THREE.Color(color) });
  }

  /** 每格：變老、變大、往上飄、淡掉，散完的拿掉；照活著的重寫 instance。 */
  update(dt: number) {
    this.list = this.list.filter((p) => (p.age += dt) < p.life);
    this.list.forEach((p, i) => {
      const s = p.age / p.life;
      p.y += RISE * dt;
      const k = p.size * (1 + GROW * Math.sqrt(s));
      this.mesh.setMatrixAt(i, this.m.makeScale(k, k, k).setPosition(p.x, p.y, p.z));
      this.mesh.setColorAt(i, p.color);
      this.alpha.setX(i, 1 - s);
    });
    this.mesh.count = this.list.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
    this.alpha.needsUpdate = true;
  }

  clear() {
    this.list = [];
    this.mesh.count = 0;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}

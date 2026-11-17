// 會動的東西的貼地圓影（S135 效能）：大陰影圖只畫不會動的（建築、樹、路燈、園區），久久重算一次；車、人每格移動，
// 改成腳下一塊柔邊的深色橢圓（一個 InstancedMesh，PUBG 這類遊戲遠處也是這樣帶過）。只有 3D 用（2D 有自己的 airShadows）。
import * as THREE from 'three';

export interface Blob {
  x: number;
  y: number; // 地面高
  z: number;
  w: number; // 寬（半徑 × 2）
  l: number; // 長
  heading: number;
}

const MAX = 400;

function blobTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.75)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class BlobShadows {
  readonly mesh: THREE.InstancedMesh;
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly o = new THREE.Object3D();
  constructor() {
    this.mat = new THREE.MeshBasicMaterial({ color: '#000000', map: typeof document === 'undefined' ? null : blobTexture(), transparent: true, opacity: 0.38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.mat, MAX);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false; // 位置每格換，包圍球只算第一次
    this.mesh.renderOrder = 2; // 海面（beachModel，半透明 renderOrder 1）之後畫，不然海上的船影被海蓋掉
  }
  /** 這格要畫的圓影；night 0～1（夜裡月光弱、影子淡）。 */
  set(list: Blob[], night: number) {
    const n = Math.min(MAX, list.length);
    for (let i = 0; i < n; i++) {
      const b = list[i]!;
      this.o.position.set(b.x, b.y + 0.012, b.z);
      this.o.rotation.set(0, b.heading, 0);
      this.o.scale.set(b.w, 1, b.l);
      this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mat.opacity = 0.38 * (1 - 0.6 * night);
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mat.map?.dispose();
    this.mat.dispose();
  }
}

// Retro 畫面外的不畫（S217，使用者：比照 2D 把視線範圍外的處理掉）。
// 全城的建築、樹、路燈很多是合併成一個 InstancedMesh：three 的視錐剔除看的是整批的包圍球，
// 畫面裡只要有一個實例整批就照畫（S217 實測等角畫面送去畫 57 萬三角形，真的在畫面裡的只有 23 萬）。
// 這裡在 Retro 畫一格之前，每一批照實例的包圍球挑出在畫面附近的，搬進一個「代理」InstancedMesh 畫，原本那批這格藏起來、畫完放回。
// 原本那批不動：點選（射線）、上色（paint）、碰撞、倒塌動畫照舊用原本的實例編號，代理只是畫面。
// 不處理：關掉視錐剔除的（車流等每格在動的，包圍球不準）、太少的、大部分本來就在畫面裡的。
import * as THREE from 'three';

/** 實例少於這個不值得搬 */
const MIN_COUNT = 4;
/** 在畫面裡的超過這個比例就整批照畫 */
const KEEP_RATIO = 0.75;

type Proxy = {
  mesh: THREE.InstancedMesh;
  /** 代理自己的每實例屬性（名稱 → 原本的、代理的） */
  attrs: [THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute][];
  /** 每個實例的世界包圍球（照原本的 instanceMatrix 版本快取） */
  spheres: THREE.Sphere[];
  version: number;
  world: THREE.Matrix4;
};

const scratchM = new THREE.Matrix4();

export class InstanceCuller {
  readonly group = new THREE.Group();
  private readonly proxies = new Map<THREE.InstancedMesh, Proxy>();
  private hidden: THREE.InstancedMesh[] = [];
  /** 上一格實際畫了幾個實例、跳過幾個（開發面板、測試看） */
  stats = { meshes: 0, kept: 0, culled: 0 };

  constructor() {
    this.group.name = 'retro-instance-cull';
  }

  /** 照代理的 geometry：原本的頂點屬性共用，每實例屬性（屋頂顏色、淡化…）各自一份 */
  private makeProxy(src: THREE.InstancedMesh): Proxy {
    const geo = new THREE.BufferGeometry();
    geo.index = src.geometry.index;
    const attrs: Proxy['attrs'] = [];
    for (const [name, a] of Object.entries(src.geometry.attributes)) {
      if (a instanceof THREE.InstancedBufferAttribute) {
        const own = new THREE.InstancedBufferAttribute(new (a.array.constructor as Float32ArrayConstructor)(a.array.length), a.itemSize, a.normalized);
        geo.setAttribute(name, own);
        attrs.push([a, own]);
      } else geo.setAttribute(name, a as THREE.BufferAttribute);
    }
    for (const g of src.geometry.groups) geo.addGroup(g.start, g.count, g.materialIndex);
    geo.boundingSphere = null;
    const mesh = new THREE.InstancedMesh(geo, src.material, src.count);
    mesh.frustumCulled = false;
    mesh.castShadow = src.castShadow;
    mesh.receiveShadow = src.receiveShadow;
    mesh.renderOrder = src.renderOrder;
    mesh.layers.mask = src.layers.mask;
    mesh.matrixAutoUpdate = false;
    if (src.instanceColor) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(src.instanceColor.array.length), 3);
    this.group.add(mesh);
    return { mesh, attrs, spheres: [], version: -1, world: new THREE.Matrix4() };
  }

  /** 每個實例的世界包圍球（instanceMatrix 或世界矩陣變了才重算） */
  private spheres(src: THREE.InstancedMesh, p: Proxy) {
    if (p.version === src.instanceMatrix.version && p.world.equals(src.matrixWorld) && p.spheres.length === src.count) return p.spheres;
    if (!src.geometry.boundingSphere) src.geometry.computeBoundingSphere();
    const base = src.geometry.boundingSphere!;
    p.spheres = [];
    for (let i = 0; i < src.count; i++) {
      src.getMatrixAt(i, scratchM);
      scratchM.premultiply(src.matrixWorld);
      p.spheres.push(base.clone().applyMatrix4(scratchM));
    }
    p.version = src.instanceMatrix.version;
    p.world.copy(src.matrixWorld);
    return p.spheres;
  }

  /**
   * 畫這格之前：roots 底下看得到、開著視錐剔除的 InstancedMesh，挑出 frustum 附近（包圍球放大 margin）的實例搬進代理畫，原本的藏起來。
   * 一定要配 restore()（畫完放回）。
   * reach（3D 走路用，2026-12-04）：離 from 超過 far 的也不畫（霧外）；頂端高過 tall 的照 tallFar（遠方高樓不能突然消失）
   */
  apply(roots: readonly (THREE.Object3D | null)[], frustum: THREE.Frustum, margin: number, reach?: { from: THREE.Vector3; far: number; tallFar: number; tall: number }) {
    const seen = new Set<THREE.InstancedMesh>();
    const grown = new THREE.Sphere();
    this.stats = { meshes: 0, kept: 0, culled: 0 };
    for (const root of roots) {
      root?.traverseVisible((o) => {
        const src = o as THREE.InstancedMesh;
        if (!src.isInstancedMesh || !src.frustumCulled || src.count < MIN_COUNT) return;
        seen.add(src);
        const p = this.proxies.get(src) ?? this.proxies.set(src, this.makeProxy(src)).get(src)!;
        if (p.mesh.count !== src.count && p.mesh.instanceMatrix.count < src.count) {
          // 實例變多（重建時會換新的 mesh，這裡只是保險）：重做代理
          this.drop(src);
          return;
        }
        const spheres = this.spheres(src, p);
        const keep: number[] = [];
        for (let i = 0; i < spheres.length; i++) {
          grown.copy(spheres[i]!);
          grown.radius += margin;
          if (!frustum.intersectsSphere(grown)) continue;
          if (reach) {
            const s = spheres[i]!;
            const far = s.center.y + s.radius > reach.tall ? reach.tallFar : reach.far;
            if (s.center.distanceTo(reach.from) - s.radius > far) continue;
          }
          keep.push(i);
        }
        if (keep.length >= spheres.length * KEEP_RATIO) {
          p.mesh.visible = false;
          this.stats.kept += spheres.length;
          return;
        }
        // 搬：矩陣、顏色、每實例屬性照 keep 的順序排到前面
        const dst = p.mesh;
        for (let j = 0; j < keep.length; j++) {
          const i = keep[j]!;
          src.getMatrixAt(i, scratchM);
          dst.setMatrixAt(j, scratchM);
          if (src.instanceColor && dst.instanceColor) for (let k = 0; k < 3; k++) dst.instanceColor.array[j * 3 + k] = src.instanceColor.array[i * 3 + k]!;
          for (const [from, to] of p.attrs) for (let k = 0; k < from.itemSize; k++) to.array[j * from.itemSize + k] = from.array[i * from.itemSize + k]!;
        }
        dst.count = keep.length;
        dst.instanceMatrix.needsUpdate = true;
        if (dst.instanceColor) dst.instanceColor.needsUpdate = true;
        for (const [, to] of p.attrs) to.needsUpdate = true;
        dst.matrix.copy(src.matrixWorld);
        dst.matrixWorld.copy(src.matrixWorld);
        dst.material = src.material;
        dst.visible = keep.length > 0;
        src.visible = false;
        this.hidden.push(src);
        this.stats.meshes++;
        this.stats.kept += keep.length;
        this.stats.culled += spheres.length - keep.length;
      });
    }
    // 原本那批已經不在場景裡（城市重建換了新的）：代理收掉
    for (const src of [...this.proxies.keys()]) if (!seen.has(src)) this.drop(src);
  }

  /** 畫完：原本的放回、代理藏起來 */
  restore() {
    for (const m of this.hidden) m.visible = true;
    this.hidden = [];
    for (const p of this.proxies.values()) p.mesh.visible = false;
  }

  private drop(src: THREE.InstancedMesh) {
    const p = this.proxies.get(src);
    if (!p) return;
    this.proxies.delete(src);
    this.group.remove(p.mesh);
    // 只放代理自己的每實例屬性與 instance buffer；共用的頂點屬性不能放（原本那批還在用）
    for (const [, own] of p.attrs) p.mesh.geometry.deleteAttribute(Object.keys(p.mesh.geometry.attributes).find((k) => p.mesh.geometry.attributes[k] === own)!);
    p.mesh.dispose();
  }

  dispose() {
    for (const src of [...this.proxies.keys()]) this.drop(src);
    this.group.removeFromParent();
  }
}

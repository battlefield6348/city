// S250 魔法城破壞的畫面：倒塌矩陣、被斬斷的樓（上下兩半各用裁切面畫）、冰殼、地面痕跡、倒下的樹。規則在 spells/ruin.ts。
import * as THREE from 'three';
import type { SpellKind } from './spells/wandSpell';
import { fells, ruinSeconds, ruinShape, type CutPlane, type Ruin, type RuinMark, MAX_MARKS } from './spells/ruin';

type Spot = { x: number; y: number; z: number };
const Y = new THREE.Vector3(0, 1, 0);

// 繞黑洞中心收攏，保留物件本身朝向。
export function suctionMatrix(from: Spot, center: Spot, age: number) {
  const p = THREE.MathUtils.clamp(age / ruinSeconds('implode'), 0, 1);
  const offset = new THREE.Vector3().subVectors(from, center).applyAxisAngle(Y, p * 1.35).multiplyScalar(1 - p);
  const size = ruinShape('implode', age).size;
  return new THREE.Matrix4().makeScale(size, size, size)
    .setPosition(offset.add(center).addScaledVector(from, -size));
}

/** 建築整棟的變形矩陣（乘在原本的 instance 矩陣前面）；at 是地面中心、h 是樓高。 */
export function ruinMatrix(r: Pick<Ruin, 'style' | 'dir' | 'center'>, age: number, at: Spot, h: number): THREE.Matrix4 {
  const s = ruinShape(r.style, age);
  if (r.style === 'implode' && r.center) {
    return suctionMatrix(at, new THREE.Vector3(...r.center), age);
  }
  const axis = new THREE.Vector3(Math.cos(r.dir), 0, -Math.sin(r.dir)); // 往 dir 那邊倒
  return new THREE.Matrix4().makeTranslation(at.x + Math.sin(r.dir) * s.slide, at.y + s.lift - s.sink * h, at.z + Math.cos(r.dir) * s.slide)
    .multiply(new THREE.Matrix4().makeScale(s.size, s.size * s.flat, s.size))
    .multiply(new THREE.Matrix4().makeRotationAxis(axis, s.tilt))
    .multiply(new THREE.Matrix4().makeRotationY(s.twist))
    .multiply(new THREE.Matrix4().makeScale(1, s.squash, 1))
    .multiply(new THREE.Matrix4().makeTranslation(-at.x, -at.y, -at.z));
}

const SLIDE_SECONDS = 0.9; // 先沿切面滑開，再掉下去
/** 被斬斷的上半截第 age 秒在哪：沿切面往下滑（切得很平就往 dir 滑）、翻倒、掉進地面。 */
export function pieceMatrix([nx, ny, nz]: CutPlane, dir: number, age: number, at: Spot, h: number): THREE.Matrix4 {
  const n = new THREE.Vector3(nx, ny, nz);
  const slide = new THREE.Vector3(0, -1, 0).addScaledVector(n, ny);
  if (slide.length() < 0.15) slide.set(Math.sin(dir), 0, Math.cos(dir)).addScaledVector(n, -(Math.sin(dir) * nx + Math.cos(dir) * nz));
  if (ny < 0.3) slide.set(nx, 0, nz); // 直切：往旁邊倒開
  slide.normalize();
  const a = Math.max(0, age);
  const fall = Math.max(0, a - SLIDE_SECONDS);
  const move = slide.clone().multiplyScalar(1.6 * a * a / (1 + 0.5 * a));
  move.y -= 4.5 * fall * fall;
  const axis = new THREE.Vector3().crossVectors(Y, slide);
  const pivot = new THREE.Vector3(at.x, at.y + h / 2, at.z);
  return new THREE.Matrix4().makeTranslation(pivot.x + move.x, pivot.y + move.y, pivot.z + move.z)
    .multiply(axis.lengthSq() > 1e-6 ? new THREE.Matrix4().makeRotationAxis(axis.normalize(), Math.min(1.3, 0.5 * fall * fall + 0.06 * a)) : new THREE.Matrix4())
    .multiply(new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z));
}

/** 切面跟建築外框的交集（凸多邊形，斷面用）；沒切到回 null。 */
export function capGeometry([nx, ny, nz, c]: CutPlane, at: Spot, size: number, h: number): THREE.BufferGeometry | null {
  const n = new THREE.Vector3(nx, ny, nz);
  const e = size / 2;
  const corner = (i: number) => new THREE.Vector3(at.x + (i & 1 ? e : -e), at.y + (i & 2 ? h : 0), at.z + (i & 4 ? e : -e));
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 8; i++) for (const bit of [1, 2, 4]) {
    if (i & bit) continue;
    const a = corner(i), b = corner(i | bit);
    const da = a.dot(n) - c, db = b.dot(n) - c;
    if (da * db < 0) pts.push(a.lerp(b, da / (da - db)));
  }
  if (pts.length < 3) return null;
  const mid = pts.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(pts.length);
  const u = pts[0]!.clone().sub(mid).normalize(), v = new THREE.Vector3().crossVectors(n, u);
  const angle = (p: THREE.Vector3) => Math.atan2(p.clone().sub(mid).dot(v), p.clone().sub(mid).dot(u));
  pts.sort((a, b) => angle(a) - angle(b));
  const geo = new THREE.BufferGeometry().setFromPoints([mid, ...pts]);
  geo.setIndex(pts.flatMap((_, i) => [0, i + 1, ((i + 1) % pts.length) + 1]));
  geo.computeVertexNormals();
  return geo;
}

/** 材質複製一份加裁切面；場景的建築材質掛了自己的著色器，clone 不會帶，要一起搬。 */
function clipped(m: THREE.Material, plane: THREE.Plane) {
  const c = m.clone();
  c.onBeforeCompile = m.onBeforeCompile;
  c.customProgramCacheKey = m.customProgramCacheKey;
  c.clippingPlanes = [plane];
  c.clipShadows = true;
  c.side = THREE.DoubleSide;
  return c;
}

const pick = (a: THREE.InstancedBufferAttribute, i: number) => new THREE.InstancedBufferAttribute(a.array.slice(i * a.itemSize, (i + 1) * a.itemSize), a.itemSize, a.normalized);
/** 只留第 index 棟的幾何：逐棟屬性（變淡、強調色）是照編號存在幾何裡的。 */
function oneOf(geo: THREE.BufferGeometry, index: number) {
  const g = geo.clone();
  for (const [name, a] of Object.entries(g.attributes)) if (a instanceof THREE.InstancedBufferAttribute) g.setAttribute(name, pick(a, index));
  return g;
}

interface Cut { root: THREE.Group; stump: THREE.Object3D[]; base: THREE.Group; piece: THREE.Group; lower: THREE.Plane; upper: THREE.Plane; crumbleAt: number | null; ruin: Ruin; at: Spot; h: number; mats: THREE.Material[] }
const MARK_COLOR: Partial<Record<SpellKind, string>> = { circle: '#6b5416', zigzag: '#17161f', triangle: '#1c100a', water: '#258ec6', diamond: '#c8f3ff', spiral: '#6a5c48' };

export interface RuinPart {
  mesh: THREE.InstancedMesh;
  index: number;
  base?: THREE.Matrix4;
}

export function originalMatrix(part: RuinPart) {
  if (!part.base) {
    part.base = new THREE.Matrix4();
    part.mesh.getMatrixAt(part.index, part.base);
  }
  return part.base;
}

export class RuinView {
  private shells = new Map<string, THREE.Mesh>();
  private cuts = new Map<string, Cut>();
  private discs: THREE.InstancedMesh;
  private shellMat = new THREE.MeshLambertMaterial({ color: '#a9ecff', emissive: '#2b7fa0', transparent: true, opacity: 0.5, depthWrite: false });
  private shellGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  private capMat = new THREE.MeshLambertMaterial({ color: '#b9a88c', emissive: '#4a3a24', side: THREE.DoubleSide });

  constructor(private scene: THREE.Scene) {
    this.discs = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), MAX_MARKS);
    this.discs.setColorAt(0, new THREE.Color('#fff')); // 先建 instance 顏色，材質才會照有顏色的編譯
    this.discs.count = 0;
    this.discs.frustumCulled = false;
    scene.add(this.discs);
  }

  /** 地面痕跡；推飛、斬擊沒有痕跡，打在半空（牆上、屋頂）的不畫。 */
  setMarks(marks: RuinMark[], ground: (p: Spot) => number) {
    let n = 0;
    for (const m of marks) {
      const color = MARK_COLOR[m.kind];
      const y = ground(m);
      const r = m.kind === 'diamond' ? m.r : Math.min(m.r, 4); // 焦痕太大整條街都黑掉看不清楚；結冰照範圍鋪滿
      if (!color || m.y - y > Math.max(1.2, m.r) || n >= MAX_MARKS) continue;
      this.discs.setMatrixAt(n, new THREE.Matrix4().compose(new THREE.Vector3(m.x, y + 0.02 + n * 0.0001, m.z), new THREE.Quaternion(), new THREE.Vector3(r, 1, r)));
      this.discs.setColorAt(n++, new THREE.Color(color));
    }
    this.discs.count = n;
    this.discs.instanceMatrix.needsUpdate = true;
    if (this.discs.instanceColor) this.discs.instanceColor.needsUpdate = true;
  }

  shell(key: string, at: Spot, size: number, h: number) {
    if (this.shells.has(key)) return;
    const m = new THREE.Mesh(this.shellGeo, this.shellMat);
    m.position.set(at.x, at.y, at.z);
    m.scale.set(size * 1.04, h * 1.03, size * 1.04);
    this.scene.add(m);
    this.shells.set(key, m);
  }

  /** 把一棟切成兩半：parts 是那棟在各個 InstancedMesh 裡的位置與原本的矩陣（原本那份由場景縮成 0 藏起來）。 */
  cut(key: string, ruin: Ruin, at: Spot, size: number, h: number, parts: RuinPart[]) {
    const had = this.cuts.get(key);
    if (had && ruin.style === 'crumble') had.crumbleAt = ruin.at; // 上半截還在掉的話讓它掉完
    if (had || !ruin.cut) return;
    const [nx, ny, nz, c] = ruin.cut;
    const lower = new THREE.Plane(new THREE.Vector3(-nx, -ny, -nz), c);
    const upper = new THREE.Plane(new THREE.Vector3(nx, ny, nz), -c);
    const root = new THREE.Group(), base = new THREE.Group(), piece = new THREE.Group();
    const stump: THREE.Object3D[] = [], mats: THREE.Material[] = [];
    piece.matrixAutoUpdate = base.matrixAutoUpdate = false;
    for (const part of parts) {
      const { mesh, index } = part;
      const geometry = oneOf(mesh.geometry, index);
      for (const plane of [lower, upper]) {
        const mat = Array.isArray(mesh.material) ? mesh.material.map((m) => clipped(m, plane)) : clipped(mesh.material, plane);
        mats.push(...[mat].flat());
        const copy = new THREE.InstancedMesh(geometry, mat, 1);
        copy.setMatrixAt(0, originalMatrix(part));
        if (mesh.instanceColor) copy.instanceColor = pick(mesh.instanceColor, index);
        copy.frustumCulled = false;
        copy.castShadow = mesh.castShadow;
        copy.receiveShadow = true;
        if (plane === lower) {
          const cast = copy.raycast.bind(copy);
          copy.raycast = (rc, out) => { // 切掉的那半看不到，也打不到
            const from = out.length;
            cast(rc, out);
            for (let i = out.length - 1; i >= from; i--) if (lower.distanceToPoint(out[i]!.point) < 0) out.splice(i, 1);
          };
          stump.push(copy);
        }
        (plane === lower ? base : piece).add(copy);
      }
    }
    const cap = capGeometry(ruin.cut, at, size * 0.88, h);
    if (cap) (base.add(new THREE.Mesh(cap, this.capMat)), piece.add(new THREE.Mesh(cap, this.capMat)));
    root.add(base, piece);
    this.scene.add(root);
    this.cuts.set(key, { root, stump, base, piece, lower, upper, ruin, at, h, mats, crumbleAt: ruin.style === 'crumble' ? ruin.at : null });
  }

  /** 斬剩的下半截（擋子彈、魔法打得到）。 */
  stumps() { return [...this.cuts.values()].flatMap((c) => (c.crumbleAt === null ? c.stump : [])); }

  update(wall: number) {
    for (const c of this.cuts.values()) {
      const [a, b, d, e] = c.ruin.cut!;
      if (c.crumbleAt !== null && wall - c.crumbleAt < ruinSeconds('crumble') + 1) { // 多算 1 秒，停在最後一格
        c.base.matrix.copy(ruinMatrix({ style: 'crumble', dir: 0 }, wall - c.crumbleAt, c.at, c.h));
        c.lower.set(new THREE.Vector3(-a, -b, -d), e).applyMatrix4(c.base.matrix); // 裁切面跟著壓扁
      }
      const age = wall - c.ruin.at;
      c.piece.visible = c.ruin.style === 'cut' && age < ruinSeconds('cut');
      if (!c.piece.visible) continue;
      c.piece.matrix.copy(pieceMatrix(c.ruin.cut!, c.ruin.dir, age, c.at, c.h));
      const [nx, ny, nz, k] = c.ruin.cut!;
      c.upper.set(new THREE.Vector3(nx, ny, nz), -k).applyMatrix4(c.piece.matrix);
    }
  }

  /** 收掉一棟的冰殼與切開的兩半。 */
  drop(key: string) {
    this.shells.get(key)?.removeFromParent();
    this.shells.delete(key);
    const c = this.cuts.get(key);
    if (!c) return;
    c.root.removeFromParent();
    c.mats.forEach((m) => m.dispose());
    c.root.traverse((o) => {
      // 上下兩半共用幾何與切面，各自保留材質和實例矩陣。
      if (o instanceof THREE.Mesh && o.parent === c.base) o.geometry.dispose();
      if (o instanceof THREE.InstancedMesh) o.dispose();
    });
    this.cuts.delete(key);
  }
  clearBuildings() { for (const k of [...this.shells.keys(), ...this.cuts.keys()]) this.drop(k); }

  dispose() {
    this.clearBuildings();
    this.discs.removeFromParent();
    this.discs.geometry.dispose();
    (this.discs.material as THREE.Material).dispose();
    this.discs.dispose();
    for (const d of [this.shellMat, this.shellGeo, this.capMat]) d.dispose();
  }
}

/** 樹被打到的樣子（以樹根為軸，乘在原本矩陣前面）：推飛、斬擊、雷電、旋風吹倒，火焰燒到剩樹樁，光明壓扁，黑洞吸走。 */
function treeMatrix(m: RuinMark, x: number, y: number, z: number): THREE.Matrix4 {
  const out = new THREE.Matrix4().makeTranslation(x, y, z);
  if (m.kind === 'blackHole') out.multiply(new THREE.Matrix4().makeScale(0, 0, 0));
  else if (m.kind === 'triangle') out.multiply(new THREE.Matrix4().makeScale(0.5, 0.14, 0.5));
  else if (m.kind === 'circle') out.multiply(new THREE.Matrix4().makeScale(1.3, 0.07, 1.3));
  else {
    const dir = m.kind === 'zigzag' || m.kind === 'repulse' ? Math.atan2(x - m.x, z - m.z) : m.dir;
    out.multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(Math.cos(dir), 0, -Math.sin(dir)), 1.45));
  }
  return out.multiply(new THREE.Matrix4().makeTranslation(-x, -y, -z));
}

/** 照痕跡擺好每棵樹；沒被打到的放回原樣（復原時 marks 給空的）。 */
export function applyTreeRuin(meshes: THREE.InstancedMesh[], marks: RuinMark[]) {
  const moving: (() => void)[] = [];
  const m4 = new THREE.Matrix4();
  for (const mesh of meshes) {
    const base: Float32Array = (mesh.userData.ruinBase ??= new Float32Array(mesh.instanceMatrix.array));
    for (let i = 0; i < mesh.count; i++) {
      m4.fromArray(base, i * 16);
      const [x, y, z] = [base[i * 16 + 12]!, base[i * 16 + 13]!, base[i * 16 + 14]!];
      const hit = marks.find((m) => Math.abs(m.y - y) < Math.max(2.5, m.r) && fells(m, x, z));
      if (hit?.kind === 'blackHole' && hit.at !== undefined && Date.now() / 1000 < hit.at + ruinSeconds('implode')) {
        const orig = m4.clone();
        moving.push(() => {
          mesh.setMatrixAt(i, suctionMatrix({ x, y, z }, hit, Date.now() / 1000 - hit.at!).multiply(orig));
          mesh.instanceMatrix.needsUpdate = true;
        });
        continue;
      }
      mesh.setMatrixAt(i, hit ? treeMatrix(hit, x, y, z).multiply(m4) : m4);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
  if (!moving.length) return;
  const until = Math.max(...marks.map(m => m.at ?? 0)) + ruinSeconds('implode');
  return () => {
    for (const step of moving) step();
    for (const mesh of meshes) mesh.computeBoundingSphere();
    return Date.now() / 1000 < until;
  };
}

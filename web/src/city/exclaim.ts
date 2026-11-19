// 頭上冒的驚嘆號（S159，使用者要求）：Quaternius「Cube Exclamation」（CC0）方塊四面都刻了驚嘆號，白色那塊切出其中一面（splitTriangles），
// 轉成面向 +z、縮到 EXCLAIM_H 高、改成亮黃色，不另拼幾何。ExclaimMarks 照 key 冒一個：跳出來、晃一下、EXCLAIM_SECONDS 後縮掉，每格轉向鏡頭。
import * as THREE from 'three';
import { splitTriangles, type ModelPart } from './kitModel';

export const EXCLAIM_H = 0.16; // 驚嘆號多高（約 60 公分，Q 版角色頭上一眼看得到）
export const EXCLAIM_SECONDS = 2.5;
const POP = 0.18; // 跳出來花多久
const COLOR = '#ffd23f';

/** 從載好的模型取出一面的驚嘆號幾何（面向 +z、底部中心在原點）；找不到白色那塊回 null。 */
export function exclaimGeometry(parts: ModelPart[]): THREE.BufferGeometry | null {
  // 白色那塊：三個顏色分量都差不多、又不是暗的（另外兩塊是綠的）
  const white = parts.find((p) => Math.abs(p.color.r - p.color.g) < 0.1 && Math.abs(p.color.g - p.color.b) < 0.1 && p.color.g > 0.2);
  if (!white) return null;
  white.geo.computeBoundingBox();
  const box = white.geo.boundingBox!;
  const size = box.getSize(new THREE.Vector3());
  // 驚嘆號刻在四個側面：高是最長的那軸以外、跟方塊一樣寬的兩軸之一；取 +x 那一面（x 接近最大值的三角形）
  const edge = box.max.x - size.x * 0.12;
  const [, face] = splitTriangles(white.geo, (a, b, c) => a.x > edge && b.x > edge && c.x > edge);
  face.computeBoundingBox();
  if (!face.boundingBox || face.boundingBox.isEmpty()) return null;
  // 面朝 +x 轉成朝 +z；底部中心移到原點，縮到 EXCLAIM_H 高
  face.rotateY(-Math.PI / 2);
  face.computeBoundingBox();
  const b = face.boundingBox!;
  const c = b.getCenter(new THREE.Vector3());
  face.translate(-c.x, -b.min.y, -c.z);
  const k = EXCLAIM_H / Math.max(1e-6, b.max.y - b.min.y);
  face.scale(k, k, k);
  return face;
}

interface Mark {
  obj: THREE.Mesh;
  at: number;
}

export class ExclaimMarks {
  readonly root = new THREE.Group();
  private marks = new Map<string, Mark>();
  private mat = new THREE.MeshBasicMaterial({ color: COLOR, side: THREE.DoubleSide });
  constructor(private geo: THREE.BufferGeometry) {}

  /** 在 key 那個人頭上冒一個（已經有就重新跳一次）。 */
  pop(key: string, now: number) {
    let m = this.marks.get(key);
    if (!m) {
      const obj = new THREE.Mesh(this.geo, this.mat);
      this.root.add(obj);
      m = { obj, at: now };
      this.marks.set(key, m);
    }
    m.at = now;
  }

  /** 每格：照 headOf(key) 放到頭上（null 就收掉），面向鏡頭，跳出、晃、到時縮掉。 */
  update(now: number, camera: THREE.Camera, headOf: (key: string) => THREE.Vector3 | null) {
    for (const [key, m] of this.marks) {
      const t = now - m.at;
      const head = headOf(key);
      if (!head || t > EXCLAIM_SECONDS) {
        this.root.remove(m.obj);
        this.marks.delete(key);
        continue;
      }
      const grow = t < POP ? 1.3 * Math.sin((t / POP) * (Math.PI / 2)) : t > EXCLAIM_SECONDS - POP ? (EXCLAIM_SECONDS - t) / POP : 1 + 0.08 * Math.sin(t * 9) * Math.exp(-t * 2);
      m.obj.scale.setScalar(Math.max(0.001, grow));
      m.obj.position.copy(head);
      m.obj.position.y += 0.05 * Math.exp(-t * 4);
      m.obj.rotation.set(0, Math.atan2(camera.position.x - head.x, camera.position.z - head.z), 0);
    }
  }

  get count() {
    return this.marks.size;
  }

  dispose() {
    this.root.removeFromParent();
    this.marks.clear();
    this.mat.dispose();
    this.geo.dispose();
  }
}

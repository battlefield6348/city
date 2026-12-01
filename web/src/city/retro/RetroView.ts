// Retro 2.5D 的鏡頭（S210）：一顆正交鏡頭跟著人，畫的是 CityScene 同一個 scene（不另建世界）。
// tilt 是真的傾斜；shear 是從正上方往下看、投影矩陣再乘一個剪切（高度往畫面上方畫），兩種都用深度測試排前後，
// 所以多層高架、建築擋人都照真的高度，不靠 Y 軸排序。
import * as THREE from 'three';
import { clampParams, DEFAULT_RETRO, screenUp, shearFactor, towardCamera, type RetroCamParams, type Vec3 } from './camera';

/** 鏡頭離目標多遠（正交鏡頭的遠近不影響大小，只要夠遠不切到高樓、又不要讓霧把整個畫面吃掉） */
export const RETRO_DISTANCE = 120;
/**
 * 畫面要涵蓋的深度（S218）：畫面拉得很遠時，畫面下方（靠鏡頭那側）的地面離焦點超過 RETRO_DISTANCE，會跑到鏡頭後面被近裁切面切掉
 * （使用者截圖：俯瞰拉到最遠時下方一整塊變天空色）。鏡頭位置不動（海、城市的霧照鏡頭距離算，拉遠會整片變白），
 * 改成近裁切面伸到鏡頭後面（正交鏡頭可以是負的）、遠裁切面跟著放大
 */
export function retroDepth(height: number): number {
  return Math.max(RETRO_DISTANCE, height * 1.6);
}
/** 跟隨的平滑（每秒往目標靠近的倍率；0.1 秒左右追上） */
const FOLLOW = 12;

export class RetroView {
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, RETRO_DISTANCE * 3);
  params: RetroCamParams;
  /** 這格實際用的參數（室內時換成 ROOM_VIEW，S219）；toward、forward 照它 */
  active: RetroCamParams;
  /** 鏡頭離焦點多遠（固定；霧照它往後推） */
  readonly distance = RETRO_DISTANCE;
  private readonly focus = new THREE.Vector3();
  private placed = false;

  constructor(params: Partial<RetroCamParams> = {}) {
    this.params = clampParams({ ...DEFAULT_RETRO, ...params });
    this.active = this.params;
  }

  set(params: Partial<RetroCamParams>) {
    this.params = clampParams({ ...this.params, ...params });
    this.active = this.params;
  }

  /** 第一次 update 之前鏡頭矩陣還是預設的，游標射線算不得（S213 審查） */
  get ready(): boolean {
    return this.placed;
  }

  /** 從目標往鏡頭的方向（遮擋判斷用） */
  toward(): Vec3 {
    return towardCamera(this.active);
  }

  /** 地面上「畫面往上」的方向（W 往這邊走） */
  forward(): THREE.Vector3 {
    const u = screenUp(this.active);
    return new THREE.Vector3(u.x, 0, u.z);
  }

  /**
   * 每格：平滑跟著目標（腳下）、照畫面比例設正交視窗與投影。
   * snap 是一個低解析度像素等於幾個世界單位（0 是不對齊）：鏡頭在畫面平面上的位置對齊這個格距，
   * 不然鏡頭每格移動零點幾個像素，整個畫面的像素一格一格閃動、看起來一頓一頓的（S215，使用者回報有點卡）
   */
  update(target: THREE.Vector3, aspect: number, dt: number, snap = 0, height = this.params.height, view?: Partial<RetroCamParams>) {
    this.active = view ? { ...this.params, ...view } : this.params;
    if (!this.placed || this.focus.distanceToSquared(target) > 100) this.focus.copy(target);
    else this.focus.lerp(target, 1 - Math.exp(-FOLLOW * dt));
    this.placed = true;
    const p = this.active;
    const cam = this.camera;
    const half = height / 2; // 俯瞰用自己的畫面高（S216），走路用 params.height
    const depth = retroDepth(height);
    cam.near = RETRO_DISTANCE - depth + 0.1;
    cam.far = RETRO_DISTANCE + depth * 2;
    cam.left = -half * aspect;
    cam.right = half * aspect;
    cam.top = half;
    cam.bottom = -half;
    if (p.projection === 'tilt') {
      const d = towardCamera(p);
      cam.up.set(0, 1, 0);
      cam.position.set(this.focus.x + d.x * RETRO_DISTANCE, this.focus.y + d.y * RETRO_DISTANCE, this.focus.z + d.z * RETRO_DISTANCE);
    } else {
      // shear：鏡頭在正上方往下看、畫面上方朝 screenUp
      const up = screenUp(p);
      cam.up.set(up.x, 0, up.z);
      cam.position.set(this.focus.x, this.focus.y + RETRO_DISTANCE, this.focus.z);
    }
    cam.lookAt(this.focus);
    cam.updateMatrixWorld();
    if (snap > 0) {
      // 鏡頭的右方、上方兩軸各自四捨五入到格距（沿視線的前後不用對齊，正交投影不影響畫面）
      const e = cam.matrixWorld.elements;
      const right = new THREE.Vector3(e[0], e[1], e[2]);
      const up = new THREE.Vector3(e[4], e[5], e[6]);
      const r = cam.position.dot(right);
      const u = cam.position.dot(up);
      cam.position.addScaledVector(right, Math.round(r / snap) * snap - r).addScaledVector(up, Math.round(u / snap) * snap - u);
      cam.updateMatrixWorld();
    }
    cam.updateProjectionMatrix();
    if (p.projection === 'tilt') return;
    // shear：觀察空間的 z 朝上（世界 y），把 y' = y + k × (z + 距離) 乘進投影
    const k = shearFactor(p.pitch);
    const shear = new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, k, k * RETRO_DISTANCE, 0, 0, 1, 0, 0, 0, 0, 1);
    cam.projectionMatrix.multiply(shear);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }
}

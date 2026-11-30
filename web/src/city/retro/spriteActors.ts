// 方案 A 的 Sprite 人物（S211）：玩家、居民、別人的 3D 骨架這格藏起來，改在同一個位置立一張看板，
// 分格照骨架目前播的動作、播到幾成、朝向挑（spriteAtlas.ts）。全部人物一個 InstancedMesh、一次繪製呼叫；腳下另外一組圓影。
// 看板是直立的、正面朝鏡頭那側（水平），高度照 shear 換算，畫出來跟 3D 角色一樣大、一樣高，深度跟建築照真的高度比。
// 不吃場景光照（烤圖已經有光影），夜色只整體調暗。
import * as THREE from 'three';
import { shearFactor, type RetroCamParams } from './camera';
import { FOOT_ROW, FRAME_H, FRAME_W, SPRITE_PPU, UV_SCALE, dirOf, frameAt, frameIndex, frameUv, spriteClipOf } from './spriteAtlas';

export const ATLAS_URL = '/sprites/retro-actors/actors.png';
/** 一次最多畫幾個人（超過的照舊畫 3D） */
export const MAX_SPRITE_ACTORS = 128;
const MAX_ACTORS = MAX_SPRITE_ACTORS;
const UP = new THREE.Vector3(0, 1, 0);

export type SpriteActor = { x: number; y: number; z: number; heading: number; model: number; pose: string; phase: number };

export class SpriteActors {
  readonly group = new THREE.Group();
  private readonly mesh: THREE.InstancedMesh;
  private readonly shadows: THREE.InstancedMesh;
  private readonly frame: THREE.InstancedBufferAttribute;
  private readonly material: THREE.MeshBasicMaterial;
  private readonly matrix = new THREE.Matrix4();
  private readonly quat = new THREE.Quaternion();
  private readonly pos = new THREE.Vector3();
  private readonly one = new THREE.Vector3(1, 1, 1);
  private shapeKey = '';
  ready = false;

  constructor() {
    const tex = new THREE.TextureLoader().load(ATLAS_URL, () => (this.ready = true));
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.material = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5 });
    this.material.onBeforeCompile = (shader) => {
      shader.uniforms.spriteUvScale = { value: new THREE.Vector2(UV_SCALE.u, UV_SCALE.v) };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aFrame;\nuniform vec2 spriteUvScale;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = uv * spriteUvScale + aFrame;');
    };
    this.material.customProgramCacheKey = () => 'retroSprite';
    this.frame = new THREE.InstancedBufferAttribute(new Float32Array(MAX_ACTORS * 2), 2);
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.material, MAX_ACTORS);
    this.mesh.geometry.setAttribute('aFrame', this.frame);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    // 腳下的圓影（平放、半透明、不寫深度）
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x1a1824, transparent: true, opacity: 0.32, depthWrite: false });
    this.shadows = new THREE.InstancedMesh(new THREE.CircleGeometry(0.5, 12).rotateX(-Math.PI / 2), shadowMat, MAX_ACTORS);
    this.shadows.frustumCulled = false;
    this.shadows.count = 0;
    this.group.add(this.shadows, this.mesh);
    this.group.visible = false;
  }

  /**
   * 照投影換算看板的形狀：寬照像素；直立的看板畫到畫面上高度會乘一個係數（shear 是 1/tan(俯角)、tilt 是 cos(俯角)），
   * 高度先除掉它，畫出來才是圖集的像素大小。腳底（第 FOOT_ROW 列的中心）落在原點。
   */
  private shape(p: Pick<RetroCamParams, 'projection' | 'pitch'>) {
    const key = `${p.projection}:${p.pitch}`;
    if (key === this.shapeKey) return;
    this.shapeKey = key;
    const k = p.projection === 'shear' ? shearFactor(p.pitch) : Math.cos((p.pitch * Math.PI) / 180);
    const w = FRAME_W / SPRITE_PPU;
    const h = FRAME_H / (SPRITE_PPU * k);
    const below = (FRAME_H - FOOT_ROW - 0.5) / (SPRITE_PPU * k);
    const g = new THREE.PlaneGeometry(w, h).translate(0, h / 2 - below, 0);
    g.setAttribute('aFrame', this.frame);
    this.mesh.geometry.dispose();
    this.mesh.geometry = g;
  }

  /** 這格要畫的人物；cam 是 Retro 鏡頭參數，night 是夜色 0～1 */
  update(actors: readonly SpriteActor[], cam: Pick<RetroCamParams, 'projection' | 'pitch' | 'yaw'>, night: number) {
    const yaw = cam.yaw;
    this.shape(cam);
    this.quat.setFromAxisAngle(UP, (-yaw * Math.PI) / 180);
    const n = Math.min(actors.length, MAX_ACTORS);
    for (let i = 0; i < n; i++) {
      const a = actors[i]!;
      this.pos.set(a.x, a.y, a.z);
      this.matrix.compose(this.pos, this.quat, this.one);
      this.mesh.setMatrixAt(i, this.matrix);
      this.matrix.makeScale(0.32, 1, 0.2).setPosition(a.x, a.y + 0.01, a.z);
      this.shadows.setMatrixAt(i, this.matrix);
      const clip = spriteClipOf(a.pose);
      const uv = frameUv(frameIndex(a.model, dirOf(a.heading, yaw), clip, frameAt(clip, a.phase)));
      this.frame.setXY(i, uv.u, uv.v);
    }
    this.mesh.count = n;
    this.shadows.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.shadows.instanceMatrix.needsUpdate = true;
    this.frame.needsUpdate = true;
    this.material.color.setScalar(1 - 0.55 * night);
  }

  dispose() {
    this.material.map?.dispose();
    this.material.dispose();
    this.mesh.geometry.dispose();
    this.shadows.geometry.dispose();
    (this.shadows.material as THREE.Material).dispose();
  }
}

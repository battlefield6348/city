// Retro 2.5D 的復古畫面（S211 起；S212 定案方案 B：人物、建築都是 3D 模型，畫面處理三件事一起做）：
// 1. 分段光照：受光材質的明暗收成幾階（卡通式），改的是材質本身，不是整個畫面加濾鏡。
// 2. 低解析度渲染：先畫到 1/pixel 大小的畫面，再用最近鄰放大，像素邊緣保持銳利。
// 3. 色階：放大時每個顏色通道收成固定幾階（0 是不收）。
// 階數是共用 uniform，0 就整段跳過（CityScene 每格不是 Retro 畫面就歸零）。
import * as THREE from 'three';

export type RetroArt = {
  /** Retro 畫面處理開不開（關掉是 S210 只換鏡頭的樣子，開發面板比較用） */
  on: boolean;
  /** 低解析度：幾個螢幕像素畫成一個（1 是不降） */
  pixel: number;
  /** 分段光照幾階（0 是不分段） */
  bands: number;
  /** 每個顏色通道幾階（0 是不收） */
  levels: number;
};

/** 美術規範（主規格「美術規範」章，S212）：低解析度 3 倍、光照 3 階、色階 12 */
export const DEFAULT_ART: RetroArt = { on: true, pixel: 3, bands: 3, levels: 12 };

const bandsUniform = { value: 0 };

/** 這格要不要分段光照（0 關掉） */
export function setBands(n: number) {
  bandsUniform.value = n;
}

/** 讓受光材質（Lambert／Phong／Standard）會分段光照；回傳有沒有改 */
export function patchToon(m: THREE.Material): boolean {
  if (m.userData.retroToon || !('isMeshLambertMaterial' in m || 'isMeshStandardMaterial' in m || 'isMeshPhongMaterial' in m)) return false;
  m.userData.retroToon = true;
  const prev = m.onBeforeCompile;
  const prevKey = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (shader, renderer) => {
    prev.call(m, shader, renderer);
    shader.uniforms.retroBands = bandsUniform;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float retroBands;').replace(
      '#include <opaque_fragment>',
      `if (retroBands > 0.0) {
  // 受光（不含自發光）對底色的亮度比例收成幾階：只有明暗變成一塊一塊，光的顏色（夜色、暖光、舞廳燈）照舊
  vec3 retroLit = outgoingLight - totalEmissiveRadiance;
  vec3 retroBase = max(diffuseColor.rgb, vec3(0.001));
  float retroShade = dot(retroLit, vec3(0.299, 0.587, 0.114)) / max(dot(retroBase, vec3(0.299, 0.587, 0.114)), 0.001);
  float retroStep = floor(retroShade * retroBands + 0.5) / retroBands;
  // 最暗那一階以下（夜裡的影子、暗室）照原本的明暗：收成 0 會變全黑（S212 夜景截圖抓到）
  if (retroStep <= 0.0) retroStep = retroShade;
  outgoingLight = retroLit * (retroStep / max(retroShade, 0.001)) + totalEmissiveRadiance;
}
#include <opaque_fragment>`
    );
  };
  m.customProgramCacheKey = () => `${prevKey()}|retroToon`;
  m.needsUpdate = true;
  return true;
}

export function patchToonTree(root: THREE.Object3D): number {
  let n = 0;
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) if (m && patchToon(m)) n++;
  });
  return n;
}

/** 低解析度畫面：先畫到小的畫面，再用最近鄰放大到螢幕，放大時收色階 */
export class LowRes {
  private target: THREE.WebGLRenderTarget | null = null;
  private readonly quad: THREE.Mesh;
  private readonly blitScene = new THREE.Scene();
  private readonly blitCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly levels = { value: 0 };
  private readonly material: THREE.MeshBasicMaterial;
  private readonly size = new THREE.Vector2();

  constructor() {
    // 透明＋不混色：小畫面的 alpha 原樣寫回畫布（客廳電視、夜店銀幕是在畫布上挖 alpha 0 的洞，透出後面的 iframe）
    this.material = new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.NoBlending });
    this.material.onBeforeCompile = (shader) => {
      shader.uniforms.retroLevels = this.levels;
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float retroLevels;').replace(
        '#include <colorspace_fragment>',
        `#include <colorspace_fragment>
if (retroLevels > 0.0) gl_FragColor.rgb = floor(gl_FragColor.rgb * retroLevels + 0.5) / retroLevels;`
      );
    };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.quad.frustumCulled = false;
    this.blitScene.add(this.quad);
  }

  /** 照畫面大小與 pixel 畫一格：scene 用 camera 畫到小畫面，再放大到螢幕 */
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, pixel: number, levels: number) {
    renderer.getDrawingBufferSize(this.size);
    const px = Math.max(1, Math.round(pixel) || 1);
    const w = Math.max(1, Math.floor(this.size.x / px));
    const h = Math.max(1, Math.floor(this.size.y / px));
    if (!this.target || this.target.width !== w || this.target.height !== h) {
      this.target?.dispose();
      // 存成 sRGB（硬體轉換）：8 位元存線性值的話暗部階數太少，夜景會分層
      this.target = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, colorSpace: THREE.SRGBColorSpace });
      this.material.map = this.target.texture;
      this.material.needsUpdate = true;
    }
    this.levels.value = levels;
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(prev);
    // 放大那一步不要把 renderer.info 歸零，數字才是「場景＋放大」（開發面板、效能基準讀它）
    const auto = renderer.info.autoReset;
    renderer.info.autoReset = false;
    try {
      renderer.render(this.blitScene, this.blitCam);
    } finally {
      renderer.info.autoReset = auto;
    }
  }

  dispose() {
    this.target?.dispose();
    this.material.dispose();
    this.quad.geometry.dispose();
  }
}

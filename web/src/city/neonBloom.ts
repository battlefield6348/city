import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/** S227 AI 城夜景泛光：燈條、全息、招牌、亮窗往外暈開。只有亮度超過門檻的像素會暈，白牆與路面照原樣 */
export class NeonBloom {
  private composer: EffectComposer;
  private pass: RenderPass;
  private bloom: UnrealBloomPass;
  private size = new THREE.Vector2();

  constructor(private renderer: THREE.WebGLRenderer) {
    renderer.getDrawingBufferSize(this.size);
    // 合體出擊口（S207）在地面用 stencil 挖洞，中間這張圖也要有 stencil
    const target = new THREE.WebGLRenderTarget(this.size.x, this.size.y, { type: THREE.HalfFloatType, stencilBuffer: true });
    this.composer = new EffectComposer(renderer, target);
    this.pass = new RenderPass(new THREE.Scene(), new THREE.Camera());
    // 模糊在半解析度做，軟體繪圖也撐得住
    this.bloom = new UnrealBloomPass(new THREE.Vector2(this.size.x / 2, this.size.y / 2), 0.6, 0.45, 0.7);
    this.composer.addPass(this.pass);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }

  render(scene: THREE.Scene, camera: THREE.Camera) {
    const w = this.size.x, h = this.size.y;
    this.renderer.getDrawingBufferSize(this.size);
    if (this.size.x !== w || this.size.y !== h) {
      this.composer.setPixelRatio(1);
      this.composer.setSize(this.size.x, this.size.y);
    }
    this.pass.scene = scene;
    this.pass.camera = camera;
    this.composer.render();
  }

  dispose() {
    this.bloom.dispose();
    this.composer.dispose();
  }
}

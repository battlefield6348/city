import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import type { FutureLook } from './futureLook';

// S227 AI 城夜景泛光；S228 加上最後一道色調對應＋色彩分級（取代 OutputPass）。
// 場景畫進半浮點中間圖（線性、還沒 tone mapping），renderer 本身不開 tone mapping，所以整條路只在這裡做一次 tone mapping 和一次 sRGB 轉換。
// 泛光只抓超過門檻的像素：發光材質乘了 glowGain（futureShaders.ts）才超得過，被局部光照亮的牆、路面不會一起暈。
const GradeShader = {
  name: 'FutureGradeShader',
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    toneMappingExposure: { value: 1 },
    grade: { value: 1 },
    shadowTint: { value: new THREE.Color() },
    shadowAmount: { value: 0 },
    midTint: { value: new THREE.Color() },
    midAmount: { value: 0 },
    highlightTint: { value: new THREE.Color() },
    highlightAmount: { value: 0 },
    contrast: { value: 1 },
    saturation: { value: 1 },
    lift: { value: 0 }
  },
  vertexShader: /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`,
  fragmentShader: /* glsl */ `
#include <tonemapping_pars_fragment>
uniform sampler2D tDiffuse;
uniform float grade;
uniform vec3 shadowTint;
uniform float shadowAmount;
uniform vec3 midTint;
uniform float midAmount;
uniform vec3 highlightTint;
uniform float highlightAmount;
uniform float contrast;
uniform float saturation;
uniform float lift;
varying vec2 vUv;
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 tintOf(vec3 t) { return t / max(lum(t), 0.001); }
void main() {
  vec4 src = texture2D(tDiffuse, vUv);
  vec3 c = TONE_MAP(src.rgb);
  if (grade > 0.5) {
    float l = lum(c);
    float ws = 1.0 - smoothstep(0.0, 0.3, l);
    float wh = smoothstep(0.45, 0.95, l);
    float wm = clamp(1.0 - ws - wh, 0.0, 1.0);
    c += shadowTint * lift * (1.0 - smoothstep(0.0, 0.15, l)); // 黑位抬到深青綠，不留純黑
    c *= mix(vec3(1.0), tintOf(shadowTint), shadowAmount * ws);
    c *= mix(vec3(1.0), tintOf(midTint), midAmount * wm);
    c = mix(c, c * tintOf(highlightTint), highlightAmount * wh);
    c = 0.18 * pow(max(c, 0.0) / 0.18, vec3(contrast));
    c = mix(vec3(lum(c)), c, saturation);
    c = min(c, vec3(1.0));
  }
  gl_FragColor = sRGBTransferOETF(vec4(c, src.a));
}
`
};

const TONE: Record<FutureLook['toneMapping'] | 'linear', string> = { aces: 'ACESFilmicToneMapping', agx: 'AgXToneMapping', neutral: 'NeutralToneMapping', linear: 'LinearToneMapping' };

export class NeonBloom {
  private composer: EffectComposer;
  private pass: RenderPass;
  private bloom: UnrealBloomPass;
  private grade: ShaderPass;
  private size = new THREE.Vector2();
  private tone: FutureLook['toneMapping'] | 'linear' | null = null;

  constructor(private renderer: THREE.WebGLRenderer) {
    renderer.getDrawingBufferSize(this.size);
    // 合體出擊口（S207）在地面用 stencil 挖洞，中間這張圖也要有 stencil
    const target = new THREE.WebGLRenderTarget(this.size.x, this.size.y, { type: THREE.HalfFloatType, stencilBuffer: true });
    this.composer = new EffectComposer(renderer, target);
    // composer 預設照 renderer 的像素比（最高 2）放大，size 已經是畫布實際像素，不能再乘
    this.composer.setPixelRatio(1);
    this.pass = new RenderPass(new THREE.Scene(), new THREE.Camera());
    // 模糊在半解析度做，軟體繪圖也撐得住
    this.bloom = new UnrealBloomPass(new THREE.Vector2(this.size.x / 2, this.size.y / 2), 0.6, 0.45, 0.7);
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.pass);
    this.composer.addPass(this.bloom);
    this.composer.addPass(this.grade);
  }

  /** 場景畫進去的中間圖（預先編譯要對它編，著色器才跟實際算圖同一份） */
  get target() {
    return this.composer.renderTarget1;
  }

  /** 沒有 S228 光影時（`?look=off` 對照組）：S227 的泛光參數、不做 tone mapping 與分級，只轉 sRGB（等於原本的 OutputPass） */
  setLegacy() {
    this.bloom.enabled = true;
    this.bloom.strength = 0.6;
    this.bloom.radius = 0.45;
    this.bloom.threshold = 0.7;
    const u = this.grade.uniforms as typeof GradeShader.uniforms;
    u.toneMappingExposure.value = 1;
    u.grade.value = 0;
    this.setTone('linear');
  }

  /** 每格套目前的光影設定（改 tone mapping 種類會重編這一道） */
  setLook(look: FutureLook) {
    this.bloom.enabled = look.bloom && look.bloomStrength > 0;
    this.bloom.strength = look.bloomStrength;
    this.bloom.radius = look.bloomRadius;
    this.bloom.threshold = look.bloomThreshold;
    const u = this.grade.uniforms as typeof GradeShader.uniforms;
    u.toneMappingExposure.value = look.exposure;
    u.grade.value = look.grade ? 1 : 0;
    u.shadowTint.value.set(look.shadowTint);
    u.shadowAmount.value = look.shadowAmount;
    u.midTint.value.set(look.midTint);
    u.midAmount.value = look.midAmount;
    u.highlightTint.value.set(look.highlightTint);
    u.highlightAmount.value = look.highlightAmount;
    u.contrast.value = look.contrast;
    u.saturation.value = look.saturation;
    u.lift.value = look.lift;
    this.setTone(look.toneMapping);
  }

  private setTone(t: FutureLook['toneMapping'] | 'linear') {
    if (this.tone === t) return;
    this.tone = t;
    const m = this.grade.material as THREE.ShaderMaterial;
    m.defines = { TONE_MAP: TONE[t] };
    m.needsUpdate = true;
  }

  render(scene: THREE.Scene, camera: THREE.Camera) {
    const w = this.size.x, h = this.size.y;
    this.renderer.getDrawingBufferSize(this.size);
    if (this.size.x !== w || this.size.y !== h) {
      this.composer.setSize(this.size.x, this.size.y);
    }
    this.pass.scene = scene;
    this.pass.camera = camera;
    this.composer.render();
  }

  dispose() {
    this.bloom.dispose();
    this.grade.dispose();
    this.composer.dispose();
  }
}

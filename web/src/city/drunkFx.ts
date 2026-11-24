// 喝醉的畫面扭曲（S185，2026-11-24 使用者：要像 GTA 喝醉那樣，看什麼物體都扭曲）：
// 醉的時候先把整個場景畫到一張貼圖，再用全螢幕著色器畫到畫面——水波般的扭曲、偏一點的重影（複視）、輕微模糊、四周變暗。
// 沒醉不經過這裡（照常直接畫，沒有額外成本）。透明度照原圖第一個取樣：客廳電視、夜店銀幕挖的洞照樣透得出去（洞本身不扭曲）。
import * as THREE from 'three';

const VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FRAG = `
uniform sampler2D tScene;
uniform float k;      // 醉的程度 0～1
uniform float t;      // 秒
uniform vec2 texel;   // 一個像素多大（uv）
varying vec2 vUv;
vec4 blurAt(vec2 uv, float r) {
  vec4 c = texture2D(tScene, uv);
  c += texture2D(tScene, uv + vec2(r, 0.0) * texel);
  c += texture2D(tScene, uv - vec2(r, 0.0) * texel);
  c += texture2D(tScene, uv + vec2(0.0, r) * texel);
  c += texture2D(tScene, uv - vec2(0.0, r) * texel);
  return c / 5.0;
}
void main() {
  // 水波扭曲：兩組不同方向、不同速度的正弦，越醉越大
  vec2 uv = vUv;
  uv.x += k * 0.012 * sin(uv.y * 9.0 + t * 1.9) + k * 0.005 * sin(uv.y * 23.0 - t * 2.7);
  uv.y += k * 0.010 * cos(uv.x * 7.0 + t * 1.4) + k * 0.004 * sin(uv.x * 19.0 + t * 2.2);
  // 往中間拉一點再晃，邊緣才不會露出貼圖外面
  uv = (uv - 0.5) * (1.0 - 0.04 * k) + 0.5;
  float blur = 1.0 + 3.0 * k;
  vec4 base = blurAt(uv, blur);
  // 重影：第二個影像繞著慢慢飄
  vec2 ghost = k * vec2(0.018 * sin(t * 0.8), 0.012 * cos(t * 0.6 + 1.0));
  vec4 second = blurAt(uv + ghost, blur);
  vec3 col = mix(base.rgb, second.rgb, 0.45 * k);
  // 四周變暗（視野變窄）
  float d = distance(vUv, vec2(0.5));
  col *= 1.0 - k * 0.55 * smoothstep(0.35, 0.75, d);
  gl_FragColor = vec4(col, texture2D(tScene, vUv).a);
  #include <colorspace_fragment>
}`;

export class DrunkFx {
  private rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  private mat = new THREE.ShaderMaterial({
    uniforms: { tScene: { value: this.rt.texture }, k: { value: 0 }, t: { value: 0 }, texel: { value: new THREE.Vector2() } },
    vertexShader: VERT,
    fragmentShader: FRAG,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending // 透明度照原圖寫進畫布（挖洞的地方要保持透明）
  });
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private size = new THREE.Vector2();

  constructor() {
    this.quad.frustumCulled = false;
  }

  /** 畫一格：k 是醉的程度（0～1，大於 0 才呼叫），t 是秒。 */
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, k: number, t: number) {
    renderer.getDrawingBufferSize(this.size);
    if (this.rt.width !== this.size.x || this.rt.height !== this.size.y) this.rt.setSize(this.size.x, this.size.y);
    renderer.setRenderTarget(this.rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    this.mat.uniforms.k!.value = k;
    this.mat.uniforms.t!.value = t;
    (this.mat.uniforms.texel!.value as THREE.Vector2).set(1 / this.size.x, 1 / this.size.y);
    renderer.render(this.quad, this.cam);
  }

  dispose() {
    this.rt.dispose();
    this.mat.dispose();
    this.quad.geometry.dispose();
  }
}

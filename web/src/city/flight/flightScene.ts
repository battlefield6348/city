// 機窗外與機艙的 3D 場景（S205）：自己的 renderer，跟城市分開。乘客坐右側靠窗，像第一人稱遊戲一樣鎖定滑鼠直接轉頭（使用者不要拖曳）、滾輪縮放，
// 飛機照 route.ts 的時間軸自己飛；到站停妥後呼叫 onDone。單位公尺，遠到 16 萬公尺，用 logarithmicDepthBuffer。
import * as THREE from 'three';
import { EYE, FLOOR, makeCabin, MY_SEAT, ROW, seatPassengers } from './cabin';
import { seatScreen } from './screen';
import { cabinNoise } from './cabinNoise';
import { isSoundMuted } from '../sacredSound';
import { atAirport, cloudiness, PHASE_LABEL, phaseAt, poseAt, SKIP_TO, T_END, type FlightPhase } from './route';
import { airportClouds, airportMeshes, cloudTexture, fujiClouds, fujiTerrain, groundMesh } from './terrain';
import { makeWing } from './wing';

const SKY_TOP = new THREE.Color('#2f6fd0');
const SKY_HORIZON = new THREE.Color('#cfe0f2');
const HAZE = new THREE.Color('#a9c0de'); // 高空往下看的藍色大氣
const CLOUD = new THREE.Color('#eef2f7');
const FOG_FAR = 42000;
// 預設看窗外：往右、往下約 28 度（機翼斜在畫面上半、地面與山在下面，照使用者給的照片）
const LOOK = { yaw: -1.31, pitch: -0.49 }; // 略朝前（約 15 度）：左下邊緣是引擎、右上是翼尖
const PITCH_MAX = 1.25;

export class FlightView {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(64, 1, 0.03, 160000);
  private rig = new THREE.Group();
  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private cloudsA: THREE.Group;
  private cloudsB: THREE.Group;
  private airport: THREE.Group;
  private terrain: THREE.Mesh | null = null;
  private screen = seatScreen();
  private wing = makeWing();
  private noise = cabinNoise(); // 選航線那一下點擊之後建，瀏覽器才讓它出聲
  private animate: ((dt: number) => void) | null = null;
  private yaw = LOOK.yaw;
  private pitch = LOOK.pitch;
  private t = 0;
  private last = performance.now();
  private raf = 0;
  private phase: FlightPhase | null = null;
  private screenAt = -1;
  private done = false;
  private resize: ResizeObserver;
  private disposed = false;

  constructor(private el: HTMLElement, private onPhase: (p: FlightPhase) => void, private onDone: () => void) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    el.appendChild(this.renderer.domElement);

    this.scene.fog = new THREE.Fog(HAZE, 0, FOG_FAR);
    this.scene.add(new THREE.HemisphereLight('#d6e6ff', '#6f6a55', 1.0));
    const sun = new THREE.DirectionalLight('#fff6e8', 2.6);
    sun.position.set(1, 0.6, 0.45); // 東南斜照，跟航空照片的影子同一邊
    this.scene.add(sun);

    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(50000, 32, 16), // 半徑 15 萬時被遠裁切面切掉一塊塊，露出黑底（使用者回報的閃爍黑塊，實測只畫天空時 14 萬個黑點）；最先畫又不做深度測試，大小不影響其他東西
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false, // 最先畫的背景，其他東西都蓋在上面
        fog: false,
        uniforms: { top: { value: SKY_TOP.clone() }, horizon: { value: SKY_HORIZON.clone() }, white: { value: 0 } },
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform vec3 top; uniform vec3 horizon; uniform float white; varying vec3 vP; void main(){ vec3 c = mix(horizon, top, pow(clamp(vP.y, 0.0, 1.0), 0.6)); gl_FragColor = vec4(mix(c, vec3(0.93,0.95,0.97), white), 1.0); }'
      })
    );
    this.sky.renderOrder = -1; // 最先畫，其他東西蓋在上面
    this.scene.add(this.sky, groundMesh());
    this.airport = airportMeshes();
    const tex = cloudTexture();
    this.cloudsA = airportClouds(tex);
    this.cloudsB = fujiClouds(tex);
    this.scene.add(this.airport, this.cloudsA, this.cloudsB);
    fujiTerrain()
      .then((m) => { if (this.disposed) disposeTree(m); else { this.terrain = m; this.scene.add(m); } })
      .catch((e) => console.warn('富士山圖資載入失敗', e));

    const cabin = makeCabin();
    seatPassengers(cabin.obj, cabin.rows).then((f) => (this.animate = f)).catch((e) => console.warn('乘客載入失敗', e));
    this.rig.rotation.order = 'YXZ';
    this.camera.rotation.order = 'YXZ';
    this.screen.obj.position.set(MY_SEAT.x, FLOOR + 1.0, MY_SEAT.z - ROW + 0.345);
    this.screen.obj.rotation.x = 0.12; // 跟前座椅背一樣往後仰
    this.rig.add(this.wing.obj, cabin.obj, this.screen.obj, this.camera);
    this.scene.add(this.rig);

    const c = this.renderer.domElement;
    c.addEventListener('click', this.lock);
    document.addEventListener('mousemove', this.onMove);
    c.addEventListener('wheel', this.onWheel, { passive: false });
    this.lock(); // 選航線那一下點擊還算使用者操作，通常鎖得到；鎖不到就等點畫面

    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(el);
    this.fit();
    this.loop();
  }

  /** 跳過起飛，直接到富士山在右前方。 */
  skip() {
    if (this.t < SKIP_TO) this.t = SKIP_TO;
  }

  /** 自己按的靜音（城市的靜音另外算）。 */
  muted = false;
  /** 子母畫面（同城市 S185）：畫面的影像串流，塞進影片再開瀏覽器的子母畫面。 */
  pipStream(fps = 30): MediaStream {
    return this.renderer.domElement.captureStream(fps);
  }

  /** 轉回看窗外。 */
  lookOut() {
    this.yaw = LOOK.yaw;
    this.pitch = LOOK.pitch;
    this.camera.fov = 64;
    this.camera.updateProjectionMatrix();
  }

  /** 鎖定滑鼠（Esc 由瀏覽器放開）；Chrome 剛放開一秒內再鎖會拒絕，接住 promise 不要變成未處理的錯誤。 */
  private lock = () => {
    const c = this.renderer.domElement;
    if (document.pointerLockElement === c) return;
    try { (c.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* 沒有使用者操作時會拒絕 */ }
  };
  private onMove = (e: MouseEvent) => {
    if (document.pointerLockElement !== this.renderer.domElement) return;
    const k = 0.0022 * (this.camera.fov / 64);
    this.yaw -= e.movementX * k;
    this.pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, this.pitch - e.movementY * k));
  };
  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.camera.fov = Math.max(30, Math.min(80, this.camera.fov + Math.sign(e.deltaY) * 4));
    this.camera.updateProjectionMatrix();
  };

  private fit() {
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.t += dt;
    const t = this.t, p = poseAt(t);
    this.rig.position.set(p.x, p.y + 2.5, p.z);
    const rough = p.y < 10 && phaseAt(t) !== 'boarding' ? 0.01 : 0.0012; // 跑道上顛簸
    this.rig.rotation.set(p.pitch + (Math.random() - 0.5) * rough, p.heading, p.bank + (Math.random() - 0.5) * rough);
    // 看窗外時頭往窗邊靠，轉回艙內坐回椅子
    const out = Math.max(0, -Math.sin(this.yaw)) * Math.max(0, Math.cos(this.pitch));
    this.camera.position.set(EYE.x + 0.28 * out, EYE.y - 0.04 * out, EYE.z); // 臉貼近窗，窗看出去的角度才夠寬
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    const c = cloudiness(t, p.y);
    const fog = this.scene.fog as THREE.Fog;
    fog.far = FOG_FAR * Math.pow(140 / FOG_FAR, c);
    fog.color.copy(HAZE).lerp(CLOUD, c);
    this.sky.position.copy(this.rig.position);
    this.sky.material.uniforms.white!.value = c;
    const home = atAirport(t);
    this.cloudsA.visible = this.airport.visible = home;
    this.cloudsB.visible = !home;
    if (this.terrain) this.terrain.visible = !home;
    this.wing.tick(t);
    this.noise.setMuted(this.muted || isSoundMuted());
    this.noise.update(t);
    this.animate?.(dt);
    const ph = phaseAt(t);
    if (ph !== this.phase) this.onPhase((this.phase = ph));
    if (t - this.screenAt > 0.5) {
      const q = poseAt(t + 0.5);
      this.screen.draw({ x: p.x, z: p.z, heading: p.heading, phase: PHASE_LABEL[ph], alt: Math.max(0, p.y - 3), kmh: Math.hypot(q.x - p.x, q.z - p.z) * 7.2, t, total: T_END });
      this.screenAt = t;
    }
    if (t >= T_END && !this.done) {
      this.done = true;
      this.onDone();
    }
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.noise.dispose();
    this.resize.disconnect();
    document.removeEventListener('mousemove', this.onMove);
    if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
    disposeTree(this.scene);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}

/** 放掉幾何、材質、貼圖；Sprite 的幾何是 three 全域共用的（城市也在用），不放。 */
function disposeTree(root: THREE.Object3D) {
  const textures = new Set<THREE.Texture>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!(o as THREE.Sprite).isSprite) m.geometry?.dispose();
    for (const mat of ([] as THREE.Material[]).concat(m.material ?? [])) {
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture) textures.add(v);
      mat.dispose();
    }
  });
  textures.forEach((t) => t.dispose());
}

// 機窗外與機艙的 3D 場景（S205）：自己的 renderer，跟城市分開。乘客坐右側靠窗，像第一人稱遊戲一樣鎖定滑鼠直接轉頭（使用者不要拖曳）、滾輪縮放，
// 飛機照 route.ts 的時間軸自己飛；到站停妥後呼叫 onDone。單位公尺，遠到 16 萬公尺，用 logarithmicDepthBuffer。
import * as THREE from 'three';
import { DEFAULT_SEAT, eyeAt, FLOOR, makeCabin, ROW, SEATS, seatPassengers, Z_FRONT, type SeatSpot } from './cabin';
import { seatScreen } from './screen';
import { cabinNoise } from './cabinNoise';
import { isSoundMuted } from '../sacredSound';
import { cloudiness, RUNWAY_START, sceneAt, phaseLabel, phaseAt, poseAt, SKIP_TO, T_END, type FlightPhase, type FlightRoute } from './route';
import { makeAirport } from './airportScene';
import { airportClouds, cloudTexture, groundMesh, landmarkClouds, landmarkTerrain, loadMeta } from './terrain';
import { makeWing } from './wing';

const SKY_TOP = new THREE.Color('#2f6fd0');
const SKY_HORIZON = new THREE.Color('#cfe0f2');
const HAZE = new THREE.Color('#a9c0de'); // 高空往下看的藍色大氣
const CLOUD = new THREE.Color('#eef2f7');
const FOG_FAR = 42000;
// 預設看窗外：往右、往下約 28 度（機翼斜在畫面上半、地面與山在下面，照使用者給的照片）
const LOOK_PITCH = -0.49; // 坐下時往下約 28 度看窗外（預設座位：右前方約 15 度，左下邊緣是引擎、右上是翼尖）
const PITCH_MAX = 1.25;

/** 起飛、降落時窗外改畫城市（S205）：給機上鏡頭相對跑道頭的位置（公尺）與朝向，城市畫得了回 true。 */
export type Backdrop = (rel: { x: number; y: number; z: number }, quat: THREE.Quaternion, fov: number) => boolean;

export class FlightView {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(64, 1, 0.03, 160000);
  private rig = new THREE.Group();
  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private cloudsA: THREE.Group;
  private cloudsB: THREE.Group;
  private tokyo: THREE.Group; // 出發機場（城市畫不了時才看得到）
  private taoyuan: THREE.Group; // 抵達機場
  private terrain: THREE.Mesh | null = null;
  private screen: ReturnType<typeof seatScreen>;
  private ground: THREE.Mesh;
  // 起降畫城市時的雲：天空球不畫，改這層白色半透明球（MeshBasic 才走對數深度，被機艙、機翼擋住）
  private whiteout = new THREE.Mesh(new THREE.SphereGeometry(40000, 24, 12), new THREE.MeshBasicMaterial({ color: '#eef2f7', side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  private camWorld = new THREE.Vector3();
  private camQuat = new THREE.Quaternion();
  private wing = makeWing();
  private leftWing = makeWing(-1);
  private seat: SeatSpot = DEFAULT_SEAT;
  private noise = cabinNoise(); // 選航線那一下點擊之後建，瀏覽器才讓它出聲
  private sitAt: ((x: number, z: number) => void) | null = null; // 乘客載好後才有：換到的位子那位讓位
  private yaw = DEFAULT_SEAT.yaw;
  private pitch = LOOK_PITCH;
  private t = 0;
  private last = performance.now();
  private raf = 0;
  private phase: FlightPhase | null = null;
  private screenAt = -1;
  private done = false;
  private resize: ResizeObserver;
  private disposed = false;

  constructor(private el: HTMLElement, private route: FlightRoute, private onPhase: (p: FlightPhase) => void, private onDone: () => void, private backdrop?: Backdrop) {
    this.screen = seatScreen(route);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true, alpha: true }); // 起降畫城市時這層要透明
    this.renderer.setClearColor(0x000000, 0);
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
    this.ground = groundMesh();
    this.scene.add(this.sky, this.ground, this.whiteout);
    this.tokyo = makeAirport(route.airports[0]);
    this.taoyuan = makeAirport(route.airports[1]);
    const tex = cloudTexture();
    this.cloudsA = airportClouds(tex);
    this.cloudsB = landmarkClouds(tex, route);
    this.scene.add(this.tokyo, this.taoyuan, this.cloudsA, this.cloudsB);
    loadMeta(route)
      .then((meta) => { this.screen.setMeta(meta); return landmarkTerrain(route, meta); })
      .then((m) => { if (this.disposed) disposeTree(m); else { this.terrain = m; this.scene.add(m); } })
      .catch((e) => console.warn(`${route.name}圖資載入失敗`, e));

    const cabin = makeCabin();
    seatPassengers(cabin.obj, this.seat).then((f) => { if (!this.disposed) { this.sitAt = f; f(this.seat.x, this.seat.z); } }).catch((e) => console.warn('乘客載入失敗', e));
    this.rig.rotation.order = 'YXZ';
    this.camera.rotation.order = 'YXZ';
    this.screen.obj.rotation.x = 0.12; // 跟前座椅背一樣往後仰
    this.rig.add(this.wing.obj, this.leftWing.obj, cabin.obj, this.screen.obj, this.camera);
    this.setSeat(DEFAULT_SEAT.id);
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

  /** 換座位：眼睛、預設視線、椅背螢幕都跟著換到那一排。 */
  setSeat(id: string) {
    this.seat = SEATS.find((s) => s.id === id) ?? DEFAULT_SEAT;
    // 第一排前面沒有椅背，螢幕掛在前隔板上
    this.screen.obj.position.set(this.seat.x, FLOOR + 1.0, this.seat.row === 1 ? Z_FRONT + 0.02 : this.seat.z - ROW + 0.345);
    this.screen.obj.rotation.x = this.seat.row === 1 ? 0 : 0.12;
    this.sitAt?.(this.seat.x, this.seat.z);
    this.lookOut();
  }

  get seatId() {
    return this.seat.id;
  }

  /** 轉回看窗外。 */
  lookOut() {
    this.yaw = this.seat.yaw;
    this.pitch = LOOK_PITCH;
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
    const t = this.t, p = poseAt(this.route, t);
    this.rig.position.set(p.x, p.y + 2.5, p.z);
    const rough = p.y < 10 && phaseAt(t) !== 'boarding' ? 0.01 : 0.0012; // 跑道上顛簸
    this.rig.rotation.set(p.pitch + (Math.random() - 0.5) * rough, p.heading, p.bank + (Math.random() - 0.5) * rough);
    // 看窗外時頭往窗邊靠，轉回艙內坐回椅子
    const s = this.seat, eye = eyeAt(s);
    const out = Math.max(0, -s.side * Math.sin(this.yaw)) * Math.max(0, Math.cos(this.pitch));
    this.camera.position.set(eye.x + s.side * 0.28 * out, eye.y - 0.04 * out, eye.z); // 臉貼近窗，窗看出去的角度才夠寬
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    const c = cloudiness(this.route, t, p.y);
    const fog = this.scene.fog as THREE.Fog;
    fog.far = FOG_FAR * Math.pow(140 / FOG_FAR, c);
    fog.color.copy(HAZE).lerp(CLOUD, c);
    this.sky.position.copy(this.rig.position);
    this.sky.material.uniforms.white!.value = c;
    const where = sceneAt(t);
    // 起降：窗外先叫城市用這個角度畫（畫在下層的城市畫布），畫得了這層就只畫機艙、機翼、雲
    this.camera.updateWorldMatrix(true, false);
    this.camera.getWorldPosition(this.camWorld);
    this.camera.getWorldQuaternion(this.camQuat);
    const city = where !== 'sight' && !!this.backdrop?.({ x: this.camWorld.x, y: this.camWorld.y, z: this.camWorld.z - RUNWAY_START }, this.camQuat, this.camera.fov);
    this.sky.visible = this.ground.visible = !city;
    this.whiteout.visible = city;
    this.whiteout.position.copy(this.rig.position);
    (this.whiteout.material as THREE.MeshBasicMaterial).opacity = c;
    this.tokyo.visible = !city && where === 'from';
    this.taoyuan.visible = !city && where === 'to';
    this.cloudsA.visible = where !== 'sight';
    this.cloudsB.visible = where === 'sight';
    if (this.terrain) this.terrain.visible = where === 'sight';
    this.wing.tick(t);
    this.leftWing.tick(t + 0.4);
    this.noise.setMuted(this.muted || isSoundMuted());
    this.noise.update(t);
    const ph = phaseAt(t);
    if (ph !== this.phase) this.onPhase((this.phase = ph));
    if (t - this.screenAt > 0.5) {
      const q = poseAt(this.route, t + 0.5);
      this.screen.draw({ x: p.x, z: p.z, heading: p.heading, phase: phaseLabel(this.route, ph), alt: Math.max(0, p.y - 3), kmh: Math.hypot(q.x - p.x, q.z - p.z) * 7.2, t, total: T_END });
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

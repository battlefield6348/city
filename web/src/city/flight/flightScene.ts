// 機窗外的 3D 場景（S205）：自己的 renderer，跟城市分開；乘客視角固定在右窗，只有窗外照 route.ts 的時間軸移動。
// 單位公尺，遠到 15 萬公尺，用 logarithmicDepthBuffer 避免遠近打架。
import * as THREE from 'three';
import { AIRPORT_Z, CLOUD_A, CLOUD_B, cloudiness, FUJI, fujiHeight, phaseAt, poseAt, SKIP_TO, T_SWITCH, type FlightPhase } from './route';

const SKY_TOP = new THREE.Color('#2f6fd0');
const SKY_HORIZON = new THREE.Color('#cfe0f2');
const HAZE = new THREE.Color('#a9c0de'); // 高空往下看的藍色大氣
const CLOUD = new THREE.Color('#eef2f7');

// 便宜的平滑雜訊（幾個正弦疊起來）
const noise = (x: number, z: number) =>
  Math.sin(x * 0.00031 + 1.3) * Math.cos(z * 0.00027 - 0.4) + 0.5 * Math.sin(x * 0.0011 - z * 0.0009 + 2.1) + 0.25 * Math.sin(x * 0.0037 + z * 0.0029);

function cloudTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 7; i++) {
    const x = 34 + Math.random() * 60, y = 40 + Math.random() * 48, r = 22 + Math.random() * 26;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function clouds(tex: THREE.Texture, n: number, place: () => THREE.Vector3, size: [number, number]) {
  const g = new THREE.Group();
  const mats = [0.75, 0.9, 1].map((o) => new THREE.SpriteMaterial({ map: tex, color: 0xffffff, transparent: true, opacity: o, depthWrite: false }));
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(mats[i % mats.length]);
    s.position.copy(place());
    const k = size[0] + Math.random() * (size[1] - size[0]);
    s.scale.set(k * 1.6, k, 1);
    g.add(s);
  }
  return g;
}

/** 富士山：同心圓網格（越往山頂越密），頂點色畫雪線與往下流的雪溝。 */
function fujiMesh() {
  const rings = 140, segs = 240;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const snow = new THREE.Color('#f4f6fa'), rock = new THREE.Color('#5d5650'), forest = new THREE.Color('#3f5636'), c = new THREE.Color();
  for (let i = 0; i <= rings; i++) {
    const r = FUJI.radius * 1.02 * Math.pow(i / rings, 1.7);
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const x = FUJI.x + r * Math.cos(a), z = FUJI.z + r * Math.sin(a);
      const h = fujiHeight(r);
      pos.push(x, h - 20, z);
      // 雪線不規則、幾道雪溝往下流；雪與岩石之間柔和過渡，不切出鋸齒
      const wob = Math.sin(a * 7 + Math.sin(a * 3) * 2) + 0.6 * Math.sin(a * 17 + 2.3) + 0.4 * Math.sin(a * 31 + Math.sin(a * 9));
      const gully = Math.pow(Math.max(0, wob) / 2, 2.5) * 650; // 長短不一的雪溝
      const line = 2750 - gully + Math.sin(a * 2 + 0.5) * 150;
      c.copy(forest).lerp(rock, Math.min(1, Math.max(0, (h - 900) / 900))).multiplyScalar(0.9 + 0.1 * noise(x, z));
      c.lerp(snow, Math.min(1, Math.max(0, (h - line) / 220 + 0.5)));
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < segs; j++) {
      const a = i * (segs + 1) + j, b = a + segs + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
}

/** 大地：從富士山一路鋪到出發機場，起伏的丘陵，山腳與跑道附近壓平。 */
function groundMesh() {
  const size = 280000, seg = 220;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, AIRPORT_Z / 2);
  const p = geo.attributes.position!;
  const col: number[] = [];
  const green = new THREE.Color('#6f8c5a'), brown = new THREE.Color('#9c9576'), town = new THREE.Color('#9a9a96'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const rf = Math.hypot(x - FUJI.x, z - FUJI.z);
    const ra = Math.hypot(x, z - AIRPORT_Z);
    const n = noise(x, z);
    const hills = Math.max(0, n) * 900 * Math.min(1, Math.max(0, (rf - FUJI.radius * 0.9) / 15000)) * Math.min(1, ra / 15000);
    p.setY(i, hills - 30);
    c.copy(green).lerp(brown, 0.5 + 0.5 * Math.sin(x * 0.0021 + z * 0.0017)).multiplyScalar(0.85 + 0.12 * noise(x * 5, z * 5)); // 一塊塊田地深淺
    if (noise(x * 3.1, z * 2.7) > 1.1) c.lerp(town, 0.6); // 零星的城鎮
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
}

function airportMeshes() {
  const g = new THREE.Group();
  const runway = new THREE.Mesh(new THREE.PlaneGeometry(60, 3400), new THREE.MeshLambertMaterial({ color: '#45484d' }));
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(0, 0.05, AIRPORT_Z - 1500);
  g.add(runway);
  const dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f2f2f2' }), 56);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 56; i++) dash.setMatrixAt(i, m.makeTranslation(0, 0.1, AIRPORT_Z + 150 - i * 60));
  // 跑道邊線
  const edge = new THREE.Mesh(new THREE.PlaneGeometry(1, 3400).rotateX(-Math.PI / 2), dash.material);
  for (const x of [-28, 28]) { const e = edge.clone(); e.position.set(x, 0.1, AIRPORT_Z - 1500); g.add(e); }
  g.add(dash);
  // 右邊（+x）的航廈、停機坪與停著的飛機：起飛時從右窗看得到
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(260, 900).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#8d9096' }));
  apron.position.set(230, 0.04, AIRPORT_Z - 300);
  g.add(apron);
  const glass = new THREE.MeshLambertMaterial({ color: '#5b86b8' }), roof = new THREE.MeshLambertMaterial({ color: '#e5e7ea' });
  const hall = new THREE.Mesh(new THREE.BoxGeometry(60, 22, 700), glass);
  hall.position.set(360, 11, AIRPORT_Z - 300);
  const top = new THREE.Mesh(new THREE.BoxGeometry(70, 3, 720), roof);
  top.position.set(360, 23, AIRPORT_Z - 300);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(5, 7, 70, 12), roof);
  tower.position.set(300, 35, AIRPORT_Z + 250);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(11, 9, 9, 12), glass);
  cab.position.set(300, 74, AIRPORT_Z + 250);
  g.add(hall, top, tower, cab);
  const body = new THREE.MeshLambertMaterial({ color: '#f4f5f7' });
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Group();
    const f = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 45, 10).rotateX(Math.PI / 2), body);
    const w = new THREE.Mesh(new THREE.BoxGeometry(44, 0.8, 7), body);
    w.position.y = -1;
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.8, 9, 6), body);
    t.position.set(0, 5, 20);
    p.add(f, w, t);
    p.rotation.y = Math.PI / 2;
    p.position.set(285, 4, AIRPORT_Z - 600 + i * 140);
    g.add(p);
  }
  return g;
}

/** 機翼（照左翼畫：-x 往左、-z 往前、y 往上；場景再左右鏡射成右翼）：後掠、上反角、翼尖小翼、整流罩紅尖、發動機。 */
function wingMesh() {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: '#d8dce2', roughness: 0.45, metalness: 0.35 });
  const red = new THREE.MeshStandardMaterial({ color: '#c8102e', roughness: 0.5 });
  const navy = new THREE.MeshStandardMaterial({ color: '#23477e', roughness: 0.5, metalness: 0.2 });
  // 平面形狀用 (x, -z)，擠出後轉成水平
  const s = new THREE.Shape([new THREE.Vector2(-2, 5), new THREE.Vector2(-32, -9), new THREE.Vector2(-32.5, -12), new THREE.Vector2(-2, -4)].map((v) => v));
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.45, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const wing = new THREE.Mesh(geo, skin);
  g.add(wing);
  const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4, 2.4), skin);
  winglet.position.set(-32.3, 2, 10.2);
  winglet.rotation.z = -0.25;
  winglet.rotation.x = -0.35;
  g.add(winglet);
  // 襟翼滑軌整流罩：後緣下方往後伸，尖端紅色（照使用者給的照片）
  for (const [x, z] of [[-9, 4.4], [-15, 7.2], [-21, 10]] as const) {
    const fair = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 3.4, 8).rotateX(Math.PI / 2), skin);
    fair.position.set(x, -0.1, z - 0.6);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.7, 8).rotateX(Math.PI / 2), red);
    tip.position.set(x, -0.1, z + 1.45);
    g.add(fair, tip);
  }
  const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.2, 6, 20, 1, true).rotateX(Math.PI / 2), navy);
  nacelle.position.set(-10, -1.9, -4.5);
  nacelle.material.side = THREE.DoubleSide;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.18, 8, 24), red);
  lip.position.set(-10, -1.9, -7.5);
  const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.2, 4), skin);
  pylon.position.set(-10, -0.6, -3);
  g.add(nacelle, lip, pylon);
  g.rotation.z = -0.09; // 上反角：翼尖往上
  return g;
}

export class FlightView {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(64, 1, 0.3, 160000);
  private rig = new THREE.Group();
  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private cloudsA: THREE.Group;
  private cloudsB: THREE.Group;
  private airport: THREE.Group;
  private t = 0;
  private last = performance.now();
  private raf = 0;
  private phase: FlightPhase | null = null;
  private resize: ResizeObserver;

  constructor(private el: HTMLElement, private onPhase: (p: FlightPhase) => void) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    el.appendChild(this.renderer.domElement);

    this.scene.fog = new THREE.Fog(HAZE, 0, 38000);
    this.scene.add(new THREE.HemisphereLight('#d6e6ff', '#6f6a55', 1.0));
    const sun = new THREE.DirectionalLight('#fff6e8', 2.8);
    sun.position.set(1, 0.55, 0.35); // 斜照，山的明暗面分得出來
    this.scene.add(sun);

    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(150000, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { top: { value: SKY_TOP.clone() }, horizon: { value: SKY_HORIZON.clone() }, white: { value: 0 } },
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform vec3 top; uniform vec3 horizon; uniform float white; varying vec3 vP; void main(){ vec3 c = mix(horizon, top, pow(clamp(vP.y, 0.0, 1.0), 0.6)); gl_FragColor = vec4(mix(c, vec3(0.93,0.95,0.97), white), 1.0); }'
      })
    );
    this.scene.add(this.sky);
    this.scene.add(groundMesh(), fujiMesh());
    this.airport = airportMeshes();
    this.scene.add(this.airport);

    const tex = cloudTexture();
    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    this.cloudsA = clouds(tex, 420, () => new THREE.Vector3(rand(-5000, 5000), rand(CLOUD_A.base, CLOUD_A.top), rand(AIRPORT_Z - 9000, AIRPORT_Z - 1500)), [250, 700]);
    this.cloudsB = clouds(tex, 1100, () => {
      const r = rand(7000, 26000), a = rand(0, Math.PI * 2); // 山腰以外：雲片插進山坡會切出硬邊
      return new THREE.Vector3(FUJI.x + r * Math.cos(a), rand(CLOUD_B.base, CLOUD_B.top), FUJI.z + r * Math.sin(a));
    }, [500, 1800]);
    this.scene.add(this.cloudsA, this.cloudsB);

    // 乘客：坐左窗、頭貼近窗、往左稍微往下看，看得到機翼根部到翼尖
    this.rig.rotation.order = 'YXZ';
    const wing = wingMesh();
    wing.scale.x = -1; // 鏡射成右翼（three 照行列式自動翻面）
    this.rig.add(wing, this.camera);
    // 右窗、座位在機翼後緣後面、高過機翼：機頭在畫面左、機翼從左下斜到右上、底下是地面（照使用者給的照片）
    // 視線往下約 28 度（同繞山時山頂的俯角），機翼比視線高、斜在畫面上半
    this.camera.position.set(2.9, 2.6, 8);
    const look = new THREE.Matrix4().lookAt(this.camera.position, new THREE.Vector3(22.9, -8, 9.8), new THREE.Vector3(0, 1, 0));
    this.camera.quaternion.setFromRotationMatrix(look);
    this.scene.add(this.rig);

    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(el);
    this.fit();
    this.loop();
  }

  /** 跳過起飛，直接從富士山旁的雲裡開始。 */
  skip() {
    if (this.t < SKIP_TO) this.t = SKIP_TO;
  }

  private fit() {
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    this.t += Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const t = this.t, p = poseAt(t);
    this.rig.position.set(p.x, p.y + 2.5, p.z);
    // 滑跑時機身微微抖動
    const shake = t > 4 && p.y < 10 ? 0.012 : 0.0015;
    this.rig.rotation.set(p.pitch + (Math.random() - 0.5) * shake, p.heading, p.bank + (Math.random() - 0.5) * shake);
    const c = cloudiness(t, p.y);
    const fog = this.scene.fog as THREE.Fog;
    fog.far = 38000 * Math.pow(140 / 38000, c);
    fog.near = 0;
    fog.color.copy(HAZE).lerp(CLOUD, c);
    this.sky.position.copy(this.rig.position);
    this.sky.material.uniforms.white!.value = c;
    const a = t < T_SWITCH;
    this.cloudsA.visible = this.airport.visible = a;
    this.cloudsB.visible = !a;
    const ph = phaseAt(t);
    if (ph !== this.phase) this.onPhase((this.phase = ph));
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    cancelAnimationFrame(this.raf);
    this.resize.disconnect();
    const textures = new Set<THREE.Texture>();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!(o as THREE.Sprite).isSprite) m.geometry?.dispose(); // Sprite 的幾何是 three 全域共用的，城市也在用
      for (const mat of ([] as THREE.Material[]).concat(m.material ?? [])) {
        const map = (mat as THREE.SpriteMaterial).map;
        if (map) textures.add(map);
        mat.dispose();
      }
    });
    textures.forEach((t) => t.dispose());
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}

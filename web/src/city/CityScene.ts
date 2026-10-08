import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';

import type { IssueStatus, IssueType } from '@/api/issues';
import { LOT_PAD, type Building, type CityLayout, type District } from './layout';

// 配色：SimCity 的分區色（住宅綠、商業藍、公共紫、工業琥珀）對應單的類型；其餘都是安靜的中性色
export const TYPE_COLORS: Record<'story' | 'task' | 'feature' | 'bug', string> = {
  story: '#57B26A',
  task: '#3F8FD8',
  feature: '#8A6FD1',
  bug: '#E39B2E'
};
export const BLUEPRINT = '#2F6FD0';
export const SCAFFOLD = '#A9A08C';
export const CRANE = '#F2C230';
export const FLAG = '#EF6F5E';

// 白天（淺色模式）與夜晚（深色模式）只差在環境：天空、道路、人行道、燈光、藍圖樓層；建築本身的類型色不變（使用者決定）
interface Palette {
  sky: string;
  road: string;
  // 街區人行道依大型工作的狀態上色；未分類用灰
  district: Record<IssueStatus | 'none', string>;
  hemi: { sky: string; ground: string; intensity: number };
  sun: { color: string; intensity: number };
  // 藍圖樓層：半透明的面往 tint 混 mix，加上藍圖線；夜晚面跟線都偏亮藍、線更實，看起來在發光
  ghost: { tint: string; mix: number; opacity: number; wire: string; wireOpacity: number };
}
const DAY: Palette = {
  sky: '#DCEFF2',
  road: '#6B7480',
  district: { todo: '#E3E6DA', idea: '#E3E6DA', in_progress: '#CBE3C0', in_review: '#E9E0C8', done: '#D6DCE6', none: '#D9D9D9' },
  hemi: { sky: '#ffffff', ground: '#9aa3ad', intensity: 1.1 },
  sun: { color: '#fff6e5', intensity: 1.6 },
  ghost: { tint: '#ffffff', mix: 0.75, opacity: 0.3, wire: BLUEPRINT, wireOpacity: 0.6 }
};
const NIGHT: Palette = {
  sky: '#0D1524',
  road: '#3A4558',
  district: { todo: '#5E6862', idea: '#5E6862', in_progress: '#4C7258', in_review: '#7A6E52', done: '#56637A', none: '#5C5E64' },
  hemi: { sky: '#9db4d8', ground: '#1c2230', intensity: 0.85 },
  sun: { color: '#c4d6f5', intensity: 1.1 },
  ghost: { tint: '#3d8bff', mix: 0.6, opacity: 0.35, wire: '#7cc4ff', wireOpacity: 0.95 }
};

const PLATE_TOP = 0.3; // 街區人行道的高度
const FLOOR_HEIGHT = 0.8;
const FLOOR_GAP = 0.06; // 樓層之間留一點縫，看得出幾層
const DIM_MIX = 0.88; // 變淡的建築往天空色混多少

const typeColor = (t: IssueType) => new THREE.Color(TYPE_COLORS[t as keyof typeof TYPE_COLORS] ?? '#999999');
// 空地地基：類型色往白混 35%（圖例用 Story 的）
const lotColor = (t: IssueType) => typeColor(t).lerp(new THREE.Color('#ffffff'), 0.35);
export const LOT_COLOR = '#' + lotColor('story').getHexString();

export interface CitySceneEvents {
  // 點到建築（單號）；點到空白處給 null
  pick: (key: string | null) => void;
  // 滑過建築時給 tooltip 用的資料與容器內座標；離開建築給 null
  hover: (b: Building | null, x: number, y: number) => void;
}

// 一組 InstancedMesh：第 i 個 instance 屬於 owners[i]，base[i] 是它原本的顏色
interface Layer {
  mesh: THREE.InstancedMesh;
  owners: Building[];
  base: THREE.Color[];
  pickable: boolean;
}

/**
 * CityScene 把 layoutCity 的結果畫成方塊城市。
 * 同類的方塊（實心樓層、藍圖樓層、藍圖線、鷹架立柱、地基）各用一個 InstancedMesh，
 * 四百多棟、八百多層也只有幾個 draw call；點擊用 raycaster 拿 instanceId 對回單號。
 * InstancedMesh 的材質整組共用，沒辦法單棟改透明度，所以篩選掉的建築改成「顏色往天空色混」退到背景。
 */
export class CityScene {
  private renderer: THREE.WebGLRenderer;
  private labels: CSS2DRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private city = new THREE.Group();
  private layers: Layer[] = [];
  // 起重機、旗子：一棟一組，篩選掉時直接隱藏
  private props: THREE.Object3D[] = [];
  private dimmed = new Set<string>();
  private palette = DAY;
  private layout: CityLayout | null = null;
  private hemi = new THREE.HemisphereLight();
  private sun = new THREE.DirectionalLight();
  private hovered: string | null = null;
  private frame = 0;
  private resizeObserver: ResizeObserver;
  private downAt = { x: 0, y: 0 };
  // 量 FPS 用：最近一秒畫了幾格
  private frames = 0;
  private fpsSince = performance.now();
  fps = 0;

  constructor(
    private container: HTMLElement,
    private events: CitySceneEvents
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // 路牌是疊在 canvas 上的 HTML；滑鼠事件也掛在這層（它蓋在 canvas 上面）
    this.labels = new CSS2DRenderer();
    this.labels.domElement.className = 'city-labels';
    container.appendChild(this.labels.domElement);

    this.scene.fog = new THREE.Fog(DAY.sky, 180, 460);
    this.applyPalette();
    this.scene.add(this.hemi);
    const sun = this.sun;
    sun.position.set(-60, 110, 40);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const s = sun.shadow.camera;
    s.left = s.bottom = -130;
    s.right = s.top = 130;
    s.far = 400;
    this.scene.add(sun);
    this.scene.add(this.city);

    this.camera = new THREE.PerspectiveCamera(45, 1, 0.5, 1000);
    this.controls = new OrbitControls(this.camera, this.labels.domElement);
    this.controls.enableDamping = true;
    // 不讓鏡頭鑽到地底下
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 380;

    const el = this.labels.domElement;
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointerup', this.onUp);
    el.addEventListener('pointerleave', this.onLeave);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.loop();
  }

  /** 換一份佈局就整座城市重建（四百多棟重建很快，不必做差異更新）。fitCamera 為 true 時鏡頭拉到看得到全城。 */
  setLayout(layout: CityLayout, fitCamera: boolean) {
    this.layout = layout;
    this.clearCity();

    // 地面整片是道路，街區是墊高的人行道
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(layout.width + 24, layout.depth + 24),
      new THREE.MeshLambertMaterial({ color: this.palette.road })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.city.add(ground);
    for (const d of layout.districts) this.addDistrict(d);
    this.addBuildings(layout.buildings);
    this.paint();

    if (fitCamera) {
      const r = Math.max(layout.width, layout.depth, 30);
      this.camera.position.set(r * 0.55, r * 0.7, r * 0.85);
      this.controls.target.set(0, 0, 0);
      this.controls.update();
    }
  }

  /** 深色模式是夜晚：換天空與燈光，再用同一份佈局重建（顏色在建立時決定），鏡頭不動。 */
  setTheme(dark: boolean) {
    const next = dark ? NIGHT : DAY;
    if (next === this.palette) return;
    this.palette = next;
    this.applyPalette();
    if (this.layout) this.setLayout(this.layout, false);
  }

  private applyPalette() {
    const p = this.palette;
    this.scene.background = new THREE.Color(p.sky);
    (this.scene.fog as THREE.Fog).color.set(p.sky);
    this.hemi.color.set(p.hemi.sky);
    this.hemi.groundColor.set(p.hemi.ground);
    this.hemi.intensity = p.hemi.intensity;
    this.sun.color.set(p.sun.color);
    this.sun.intensity = p.sun.intensity;
  }

  /** 篩選：不符合的建築退到背景（不移除，城市格局才不會跳動），也不能點。 */
  setDimmed(keys: Set<string>) {
    this.dimmed = keys;
    this.paint();
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    const el = this.labels.domElement;
    el.removeEventListener('pointermove', this.onMove);
    el.removeEventListener('pointerdown', this.onDown);
    el.removeEventListener('pointerup', this.onUp);
    el.removeEventListener('pointerleave', this.onLeave);
    this.clearCity();
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    el.remove();
  }

  private addDistrict(d: District) {
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(d.width, PLATE_TOP, d.depth),
      new THREE.MeshLambertMaterial({ color: this.palette.district[d.status ?? 'none'] })
    );
    plate.position.set(d.x + d.width / 2, PLATE_TOP / 2, d.z + d.depth / 2);
    plate.receiveShadow = true;
    this.city.add(plate);

    // 路牌：街區北緣中間，名稱加棟數
    const sign = document.createElement('div');
    // 未分類用灰底；還沒有單的街區用小一號的半透明路牌，免得一排空街區的路牌疊在一起
    let signClass = 'city-sign';
    if (!d.key) signClass += ' city-sign--none';
    else if (d.buildingCount === 0) signClass += ' city-sign--empty';
    sign.className = signClass;
    sign.textContent = d.buildingCount === 0 ? `${d.name}（尚無單）` : `${d.name} · ${d.buildingCount} 棟`;
    const label = new CSS2DObject(sign);
    label.position.set(d.x + d.width / 2, PLATE_TOP + 0.1, d.z);
    this.city.add(label);
  }

  private addBuildings(list: Building[]) {
    const solid: [Building, number][] = [];
    const ghost: [Building, number][] = [];
    for (const b of list) {
      for (let f = 0; f < b.floors; f++) (f < b.builtFloors ? solid : ghost).push([b, f]);
    }
    // 樓層與地基的幾何是單位寬，每棟依占地（點數）縮放
    const floorGeo = new THREE.BoxGeometry(1, FLOOR_HEIGHT - FLOOR_GAP, 1);
    const floorY = (f: number) => PLATE_TOP + f * FLOOR_HEIGHT + (FLOOR_HEIGHT - FLOOR_GAP) / 2;

    // 實心樓層：已完成的子任務，顏色依類型
    this.addLayer(
      floorGeo,
      new THREE.MeshLambertMaterial(),
      solid.map(([b, f]) => ({ b, x: b.x, y: floorY(f), z: b.z, w: b.size, color: typeColor(b.type) })),
      { pickable: true, shadow: true }
    );

    // 藍圖樓層（招牌）：還沒完成的子任務畫成半透明＋藍圖線，建築看起來正在往上長
    const ghostItems = ghost.map(([b, f]) => ({ b, x: b.x, y: floorY(f), z: b.z, w: b.size }));
    const gp = this.palette.ghost;
    this.addLayer(
      floorGeo,
      new THREE.MeshBasicMaterial({ transparent: true, opacity: gp.opacity, depthWrite: false }),
      ghostItems.map((g) => ({ ...g, color: typeColor(g.b.type).lerp(new THREE.Color(gp.tint), gp.mix) })),
      { pickable: true }
    );
    this.addLayer(
      floorGeo,
      new THREE.MeshBasicMaterial({ wireframe: true, transparent: true, opacity: gp.wireOpacity }),
      ghostItems.map((g) => ({ ...g, color: new THREE.Color(gp.wire) })),
      {}
    );

    // 空地（To Do）：分區色的地基
    const pads = list.filter((b) => b.stage === 'lot');
    this.addLayer(
      new THREE.BoxGeometry(1, 0.12, 1),
      new THREE.MeshLambertMaterial(),
      pads.map((b) => ({ b, x: b.x, y: PLATE_TOP + 0.06, z: b.z, w: b.size + LOT_PAD, color: lotColor(b.type) })),
      { pickable: true }
    );

    // 鷹架（IDEA）：四個角的立柱，跟空地分得出來
    const poles: { b: Building; x: number; y: number; z: number; h: number }[] = [];
    for (const b of list.filter((x) => x.stage === 'scaffold')) {
      const off = b.size / 2 + 0.12;
      const h = b.floors * FLOOR_HEIGHT + 0.3;
      for (const [dx, dz] of [[-off, -off], [off, -off], [-off, off], [off, off]] as const) {
        poles.push({ b, x: b.x + dx, y: PLATE_TOP + h / 2, z: b.z + dz, h });
      }
    }
    this.addLayer(
      new THREE.BoxGeometry(0.1, 1, 0.1),
      new THREE.MeshLambertMaterial(),
      poles.map((p) => ({ ...p, color: new THREE.Color(SCAFFOLD) })),
      { shadow: true }
    );

    // 起重機（施工中）與驗收旗（IN REVIEW）：棟數少，一棟一組
    for (const b of list) {
      const top = PLATE_TOP + b.floors * FLOOR_HEIGHT;
      if (b.stage === 'construction') this.addProp(this.crane(b.size), b, top);
      if (b.stage === 'review') this.addProp(this.flag(), b, top);
    }
  }

  private addLayer(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    // w：水平縮放（寬與深），h：垂直縮放；沒給是 1
    items: { b: Building; x: number; y: number; z: number; w?: number; h?: number; color: THREE.Color }[],
    opts: { pickable?: boolean; shadow?: boolean }
  ) {
    if (!items.length) return;
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    const m = new THREE.Matrix4();
    items.forEach((it, i) => {
      m.makeScale(it.w ?? 1, it.h ?? 1, it.w ?? 1).setPosition(it.x, it.y, it.z);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, it.color);
    });
    mesh.castShadow = !!opts.shadow;
    mesh.receiveShadow = true;
    this.city.add(mesh);
    this.layers.push({ mesh, owners: items.map((it) => it.b), base: items.map((it) => it.color.clone()), pickable: !!opts.pickable });
  }

  private addProp(obj: THREE.Object3D, b: Building, top: number) {
    obj.position.set(b.x, top, b.z);
    obj.userData.owner = b.key;
    obj.traverse((o) => (o.castShadow = true));
    this.city.add(obj);
    this.props.push(obj);
  }

  // 立柱立在屋頂角落，跟著占地內縮（占地 2 時在 0.7），小點數的建築起重機才不會懸空
  private crane(size: number) {
    const g = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: CRANE });
    const c = size / 2 - 0.3;
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 0.18), mat);
    mast.position.set(c, 1.1, c);
    const jib = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.14), mat);
    jib.position.set(c - 0.6, 2.15, c);
    const cable = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 0.04), new THREE.MeshBasicMaterial({ color: '#444444' }));
    cable.position.set(c - 1.6, 1.65, c);
    g.add(mast, jib, cable);
    return g;
  }

  private flag() {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.08), new THREE.MeshLambertMaterial({ color: '#f5f5f5' }));
    pole.position.y = 0.7;
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.42, 0.04), new THREE.MeshLambertMaterial({ color: FLAG }));
    cloth.position.set(0.39, 1.15, 0);
    g.add(pole, cloth);
    return g;
  }

  // 依篩選與 hover 重新上色：從原色算，不會越混越淡
  private paint() {
    const sky = new THREE.Color(this.palette.sky);
    const c = new THREE.Color();
    for (const { mesh, owners, base } of this.layers) {
      owners.forEach((b, i) => {
        c.copy(base[i]!);
        if (this.dimmed.has(b.key)) c.lerp(sky, DIM_MIX);
        else if (this.hovered === b.key) c.offsetHSL(0, 0, 0.12);
        mesh.setColorAt(i, c);
      });
      mesh.instanceColor!.needsUpdate = true;
    }
    for (const p of this.props) p.visible = !this.dimmed.has(p.userData.owner);
  }

  private clearCity() {
    this.city.traverse((o) => {
      // InstancedMesh 的 instanceMatrix / instanceColor buffer 要靠它自己的 dispose 才會釋放
      if (o instanceof THREE.InstancedMesh) o.dispose();
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((mt) => mt.dispose());
      }
      if (o instanceof CSS2DObject) o.element.remove();
    });
    this.city.clear();
    this.layers = [];
    this.props = [];
  }

  private pick(e: PointerEvent): Building | null {
    const rect = this.labels.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const pickable = this.layers.filter((l) => l.pickable);
    const hits = this.raycaster.intersectObjects(pickable.map((l) => l.mesh), false);
    for (const h of hits) {
      const layer = pickable.find((l) => l.mesh === h.object);
      const b = layer && h.instanceId !== undefined ? layer.owners[h.instanceId] : undefined;
      if (b && !this.dimmed.has(b.key)) return b;
    }
    return null;
  }

  private onMove = (e: PointerEvent) => {
    const b = this.pick(e);
    const key = b?.key ?? null;
    if (key !== this.hovered) {
      this.hovered = key;
      this.paint();
    }
    this.labels.domElement.style.cursor = b ? 'pointer' : 'grab';
    const rect = this.container.getBoundingClientRect();
    this.events.hover(b, e.clientX - rect.left, e.clientY - rect.top);
  };

  private onDown = (e: PointerEvent) => {
    this.downAt = { x: e.clientX, y: e.clientY };
  };

  // 只有左鍵算點擊（右鍵是平移）；拖曳旋轉後放開也不算
  private onUp = (e: PointerEvent) => {
    if (e.button !== 0) return;
    if (Math.hypot(e.clientX - this.downAt.x, e.clientY - this.downAt.y) > 4) return;
    this.events.pick(this.pick(e)?.key ?? null);
  };

  private onLeave = () => {
    if (this.hovered !== null) {
      this.hovered = null;
      this.paint();
    }
    this.events.hover(null, 0, 0);
  };

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.labels.setSize(w, h);
  }

  private loop = () => {
    this.frame = requestAnimationFrame(this.loop);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
    this.frames++;
    const now = performance.now();
    if (now - this.fpsSince >= 1000) {
      this.fps = Math.round((this.frames * 1000) / (now - this.fpsSince));
      this.frames = 0;
      this.fpsSince = now;
    }
  };
}

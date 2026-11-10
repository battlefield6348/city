import * as THREE from 'three';
import type { Building, CityLayout } from '../layout';
import { AVATARS, type Avatar } from '../avatars';
import { bakeBuildings, bakeGlow, bakeGround, bakeShadows, type BakeArea, type BuildingSprite } from './bake';
import { OBLIQUE, OBLIQUE_X, PX, SHEET, WALK_MIN_ZOOM, ZOOMS, buildingBox, carSprite, charTile, facing, shown, snap, snapHeading, stepZoom, type Facing } from './grid';

const SHEET_URL = '/sprites/kenney-rpg-urban/tilemap_packed.png';
const FOLLOW_TAU = 0.03; // 鏡頭跟人的平滑（秒）：約 0.1 秒內追上，不會拖著跑
const WALK_FPS = 6;
const CAM_HEIGHT = 600;
const SHADE = 0.45; // 高架底下的人車壓暗到幾成
const DIMMED_OPACITY = 0.3; // 篩選掉的建築
const SEE_THROUGH = 0.35; // 擋住自己的建築變多透明（使用者選）
const GHOST_OPACITY = 0.55; // 被建築擋住的人、車在建築上畫的剪影

/** 2D 要畫的一個人：自己是 −1。y 是腳下高度（站在高架上、跳起來會往上畫）；shade 是在高架底下。 */
export interface PixelChar { id: number; x: number; y?: number; z: number; avatar: Avatar | null; char?: number; shade?: boolean } // char：直接指定第幾個像素人物（警察）

/** 2D 要畫的一台車（第 2 段）：車流、自己開的、別人開的、警車。heading 同 3D（0 朝 +z）。 */
export interface PixelCar { id: string; x: number; y?: number; z: number; heading: number; variant: number; kind: 'car' | 'moto' | 'police'; burnt?: boolean; shade?: boolean }

// 畫出來的大小（世界單位，寬 × 長）：比 3D 車身（0.6 × 1.2）大一點才看得清楚，一條車道（1.5）還放得下
// shortcut: 0.75 倍不是整數倍，像素會有一點不均勻；要完全銳利就得畫 12×24 的專用車圖
const CAR_SIZE = { car: [0.75, 1.5], police: [0.75, 1.5], moto: [0.4, 0.8] } as const;
const POLICE_BLINK = 4; // 警燈每秒換色幾次

interface CharView { mesh: THREE.Mesh; ghost: THREE.Mesh; tex: THREE.Texture; face: Facing; last: { x: number; z: number }; walkT: number }
type Slot = 'ground' | 'glow' | 'shade';

const pixelTexture = (src: HTMLCanvasElement | HTMLImageElement) => {
  const t = src instanceof HTMLCanvasElement ? new THREE.CanvasTexture(src) : new THREE.Texture(src);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
};

// 平放在地上、不做深度測試的一片（畫的先後照 renderOrder；全部 transparent，不然不透明的會整批先畫）
const flat = (order: number, map: THREE.Texture, extra: THREE.MeshBasicMaterialParameters = {}) => {
  const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, ...extra });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m);
  mesh.renderOrder = order;
  return mesh;
};

const dropMesh = (m: THREE.Mesh, keepMap = false) => {
  m.removeFromParent();
  m.geometry.dispose();
  const mat = m.material as THREE.MeshBasicMaterial;
  if (!keepMap) mat.map?.dispose();
  mat.dispose();
};

// 人、車、建築一起照「前緣」的 z 排先後（北邊的先畫、南邊的蓋在上面）；地上的影子在最底下
const sortOrder = (frontZ: number) => 1_000_000 + frontZ * 100;
const SHADOW_ORDER = 10;
const GHOST_ORDER = 3_000_000; // 剪影畫在所有建築上面

/** 俯視 2D 像素城市（S121）：自己的 scene 與正交鏡頭，畫面上方永遠是北（−z），斜俯視（高的東西往北畫）。 */
export class PixelView {
  readonly scene = new THREE.Scene(); // 地面、樹、光暈（畫在 3D 世界上面、高架下面）
  readonly actors = new THREE.Scene(); // 建築、車、人、影子、懸停框（畫在高架上面）
  // 鏡頭擺在很高的地方：飛機、直升機飛得高也還在鏡頭下面
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, CAM_HEIGHT * 2);
  zoom = 1;
  center = { x: 0, z: 0 };
  private size = { w: 1, h: 1 };
  private sheet: HTMLImageElement | null = null;
  private ready: Promise<void>;
  private ground: THREE.Mesh | null = null;
  private glow: THREE.Mesh | null = null;
  private shade: THREE.Mesh | null = null; // 建築在地上的影子
  private boxes: (ReturnType<typeof buildingBox> & { key: string })[] = [];
  private roads = '';
  private bakeSeq = 0;
  private atlas: THREE.Texture | null = null;
  private buildings = new Map<string, THREE.Mesh>();
  private dimmed = new Set<string>();
  private chars = new Map<number, CharView>();
  private cars = new Map<string, { mesh: THREE.Mesh; ghost: THREE.Mesh; tex: THREE.Texture; sprite: number }>();
  private shadows: THREE.Mesh[] = [];
  private shadowGeo = new THREE.CircleGeometry(0.5, 12).rotateX(-Math.PI / 2);
  private shadowMat = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.3, depthTest: false, depthWrite: false });
  private shear = new THREE.Matrix4();
  private hover = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 0, -0.5), new THREE.Vector3(0.5, 0, 0.5), new THREE.Vector3(-0.5, 0, 0.5)]),
    new THREE.LineBasicMaterial({ color: '#ffffff', depthTest: false })
  );

  constructor() {
    this.camera.up.set(0, 0, -1);
    // 斜俯視：高的東西往北（z − OBLIQUE × y）、往東（x + OBLIQUE_X × y）畫，在鏡頭的投影裡做，地面（y = 0）不變形
    this.shear.set(1, OBLIQUE_X, 0, 0, 0, 1, 0, 0, 0, -OBLIQUE, 1, 0, 0, 0, 0, 1);
    this.hover.renderOrder = sortOrder(1e6);
    this.hover.visible = false;
    this.actors.add(this.hover);
    this.ready = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        this.sheet = img;
        resolve();
      };
      img.onerror = reject;
      img.src = SHEET_URL;
    });
  }

  /** 換佈局、屋頂顏色時重烤；路網沒變就不重烤地面。素材還沒載入時等它，只套最後一次。 */
  async setCity(layout: CityLayout, colors: Map<number, string>, dimmed: Set<string>) {
    const seq = ++this.bakeSeq;
    await this.ready;
    if (seq !== this.bakeSeq) return;
    const img = this.sheet!;
    const roads = JSON.stringify(layout.roads) + layout.districts.length;
    if (roads !== this.roads || !this.ground) {
      this.roads = roads;
      this.replace('ground', bakeGround(layout, img), 0);
      this.replace('glow', bakeGlow(layout), 1, { blending: THREE.AdditiveBlending, opacity: 0 });
    }
    this.replace('shade', bakeShadows(layout), 0.5);
    this.boxes = layout.buildings.map((b) => ({ key: b.key, ...buildingBox(b) }));
    const { canvas, rects } = bakeBuildings(layout, img, { colors });
    for (const m of this.buildings.values()) dropMesh(m, true);
    this.buildings.clear();
    this.atlas?.dispose();
    const atlas = (this.atlas = pixelTexture(canvas));
    for (const b of layout.buildings) {
      const r = rects.get(b.key);
      if (r) this.buildings.set(b.key, this.buildingMesh(b, r, atlas, canvas));
    }
    this.setDimmed(dimmed);
  }

  private buildingMesh(b: Building, r: BuildingSprite, atlas: THREE.Texture, canvas: HTMLCanvasElement) {
    const tex = atlas.clone(); // 共用同一張圖（source），只換 UV
    tex.repeat.set(r.w / canvas.width, r.h / canvas.height);
    tex.offset.set(r.x / canvas.width, 1 - (r.y + r.h) / canvas.height);
    const mesh = flat(0, tex);
    const w = r.w / PX;
    const h = r.h / PX;
    const size = (r.w - r.dx) / PX; // 占地（畫出來的，整數像素）
    // 圖的左下角貼著占地的西南角，往北、往東延伸（屋頂與兩道牆）；斜俯視的位移已經畫進圖裡，所以這片放在地面 y = 0
    const front = b.z + size / 2;
    mesh.scale.set(w, 1, h);
    mesh.position.set(b.x - size / 2 + w / 2, 0, front - h / 2);
    mesh.renderOrder = sortOrder(front);
    mesh.userData.front = front;
    this.actors.add(mesh);
    return mesh;
  }

  setDimmed(dimmed: Set<string>) {
    this.dimmed = dimmed;
  }

  // 畫出來的點 p（地面座標）、腳下 z 在 z 的人或車，被哪些建築擋住（建築的南緣比他更南、而且圖蓋到那一點）
  private covering(p: { x: number; z: number }, z: number) {
    return this.boxes.filter((b) => b.front > z + 0.05 && p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ);
  }

  private replace(slot: Slot, baked: { canvas: HTMLCanvasElement; area: BakeArea }, order: number, extra: THREE.MeshBasicMaterialParameters = {}) {
    const old = this[slot];
    if (old) dropMesh(old);
    const mesh = flat(order, pixelTexture(baked.canvas), extra);
    const w = baked.canvas.width / PX;
    const h = baked.canvas.height / PX;
    mesh.scale.set(w, 1, h);
    mesh.position.set(baked.area.x + w / 2, 0, baked.area.z + h / 2);
    this[slot] = mesh;
    this.scene.add(mesh);
  }

  /** 懸停框：框住那棟畫出來的整張圖（屋頂＋牆）。 */
  setHover(b: Building | null) {
    const m = b && this.buildings.get(b.key);
    this.hover.visible = !!m;
    if (m) {
      this.hover.position.copy(m.position);
      this.hover.scale.copy(m.scale);
    }
  }

  resize(w: number, h: number) {
    this.size = { w, h };
  }

  /** 螢幕座標（相對畫面左上角，CSS 像素）換世界地面座標（y = 0，斜俯視不影響地面）。 */
  toWorld(sx: number, sy: number) {
    const k = PX * this.zoom;
    return { x: this.center.x + (sx - this.size.w / 2) / k, z: this.center.z + (sy - this.size.h / 2) / k };
  }

  pan(dx: number, dy: number) {
    const k = PX * this.zoom;
    this.center.x -= dx / k;
    this.center.z -= dy / k;
  }

  zoomBy(dir: 1 | -1, walking: boolean) {
    this.zoom = stepZoom(this.zoom, dir, walking ? WALK_MIN_ZOOM : ZOOMS[0]);
  }

  /** 每格：鏡頭跟著 follow（null 是自由平移）、夜色、人、車、飛機的影子。 */
  frame(dt: number, chars: PixelChar[], cars: PixelCar[], shadows: { x: number; z: number; r: number }[], follow: { x: number; y?: number; z: number } | null, walking: boolean, night: number) {
    if (walking && this.zoom < WALK_MIN_ZOOM) this.zoom = WALK_MIN_ZOOM;
    if (follow) {
      // 跟的是畫出來的位置：飛在天上的照高度往北
      const f = shown(follow, Math.max(0, follow.y ?? 0));
      const k = 1 - Math.exp(-dt / FOLLOW_TAU);
      this.center.x += (f.x - this.center.x) * k;
      this.center.z += (f.z - this.center.z) * k;
    }
    const tone = 1 - 0.55 * night;
    const tint = (m: THREE.Mesh | null | undefined) => (m?.material as THREE.MeshBasicMaterial | undefined)?.color.setRGB(tone, tone, Math.min(1, tone * 1.08));
    tint(this.ground);
    for (const m of this.buildings.values()) tint(m);
    // 擋住自己（鏡頭跟著的那個）的建築變半透明；篩選掉的維持淡
    const see = new Set(follow ? this.covering(shown({ x: follow.x, z: follow.z - 0.4 }, Math.max(0, follow.y ?? 0)), follow.z).map((b) => b.key) : []);
    for (const [key, m] of this.buildings) (m.material as THREE.MeshBasicMaterial).opacity = this.dimmed.has(key) ? DIMMED_OPACITY : see.has(key) ? SEE_THROUGH : 1;
    if (this.glow) (this.glow.material as THREE.MeshBasicMaterial).opacity = night;
    if (this.sheet) {
      this.drawShadows(shadows);
      this.drawCars(cars, tone);
      this.drawChars(dt, chars, tone);
    }
    const k = PX * this.zoom;
    const hw = this.size.w / 2 / k;
    const hh = this.size.h / 2 / k;
    const cx = snap(this.center.x, this.zoom);
    const cz = snap(this.center.z, this.zoom);
    this.camera.position.set(cx, CAM_HEIGHT, cz);
    this.camera.lookAt(cx, 0, cz);
    this.camera.updateMatrixWorld();
    Object.assign(this.camera, { left: -hw, right: hw, top: hh, bottom: -hh });
    this.camera.updateProjectionMatrix();
    // P × V × S × V⁻¹：three 之後再乘 V，等於先對世界座標做 S（斜俯視）；CSS2D、視錐剔除都照這個算
    this.camera.projectionMatrix.multiply(this.camera.matrixWorldInverse).multiply(this.shear).multiply(this.camera.matrixWorld);
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
  }

  // 被建築擋住時在建築上面畫一層半透明的同一張圖（剪影），不然整個人不見（使用者回報）
  private placeGhost(ghost: THREE.Mesh, body: THREE.Mesh, p: { x: number; z: number }, z: number) {
    ghost.visible = this.covering(p, z).length > 0;
    if (!ghost.visible) return;
    ghost.position.copy(body.position);
    ghost.rotation.copy(body.rotation);
    ghost.scale.copy(body.scale);
  }

  private ghostOf(tex: THREE.Texture) {
    const g = flat(GHOST_ORDER, tex, { opacity: GHOST_OPACITY, alphaTest: 0.5 });
    g.visible = false;
    this.actors.add(g);
    return g;
  }

  private drawShadows(list: { x: number; z: number; r: number }[]) {
    while (this.shadows.length < list.length) {
      const m = new THREE.Mesh(this.shadowGeo, this.shadowMat);
      m.renderOrder = SHADOW_ORDER;
      this.actors.add(m);
      this.shadows.push(m);
    }
    this.shadows.forEach((m, i) => {
      const s = list[i];
      m.visible = !!s;
      if (s) {
        m.position.set(s.x, 0, s.z);
        m.scale.setScalar(s.r * 2);
      }
    });
  }

  private drawCars(list: PixelCar[], tone: number) {
    const sheet = this.sheet!;
    const seen = new Set<string>();
    const blink = Math.floor((performance.now() / 1000) * POLICE_BLINK) % 2;
    for (const c of list) {
      seen.add(c.id);
      const sprite = carSprite(c.kind === 'police' ? 3 : c.variant);
      let v = this.cars.get(c.id);
      if (!v || v.sprite !== sprite) {
        if (v) this.dropCar(v);
        const tex = pixelTexture(sheet);
        tex.repeat.set(SHEET.tile / sheet.width, (SHEET.tile * 2) / sheet.height);
        tex.offset.set(((sprite % SHEET.cols) * SHEET.tile) / sheet.width, 1 - ((Math.floor(sprite / SHEET.cols) + 2) * SHEET.tile) / sheet.height);
        v = { mesh: flat(0, tex, { alphaTest: 0.5 }), ghost: this.ghostOf(tex), tex, sprite };
        this.actors.add(v.mesh);
        this.cars.set(c.id, v);
      }
      const [w, len] = CAR_SIZE[c.kind];
      v.mesh.scale.set(w, 1, len);
      v.mesh.rotation.y = snapHeading(c.heading) + Math.PI; // 圖的車頭朝上（−z），heading 0 朝 +z
      v.mesh.position.set(c.x, c.y ?? 0, c.z);
      v.mesh.renderOrder = sortOrder(c.z);
      const color = (v.mesh.material as THREE.MeshBasicMaterial).color;
      if (c.burnt) color.set('#3a3a3a');
      else if (c.kind === 'police') color.set(blink ? '#ff8f8f' : '#8fa8ff');
      else color.setRGB(1, 1, 1);
      color.multiplyScalar((c.shade ? SHADE : 1) * tone);
      this.placeGhost(v.ghost, v.mesh, shown(c, c.y ?? 0), c.z);
    }
    for (const [id, v] of this.cars) {
      if (seen.has(id)) continue;
      this.dropCar(v);
      this.cars.delete(id);
    }
  }

  private dropCar(v: { mesh: THREE.Mesh; ghost: THREE.Mesh }) {
    dropMesh(v.ghost, true);
    dropMesh(v.mesh);
  }

  private drawChars(dt: number, list: PixelChar[], tone: number) {
    const sheet = this.sheet!;
    const seen = new Set<number>();
    for (const c of list) {
      seen.add(c.id);
      let v = this.chars.get(c.id);
      if (!v) {
        const tex = pixelTexture(sheet);
        const mesh = flat(0, tex, { alphaTest: 0.5 });
        this.actors.add(mesh);
        v = { mesh, ghost: this.ghostOf(tex), tex, face: 'down', last: { x: c.x, z: c.z }, walkT: 0 };
        this.chars.set(c.id, v);
      }
      const dx = c.x - v.last.x;
      const dz = c.z - v.last.z;
      const moving = Math.hypot(dx, dz) > 1e-3;
      v.face = facing(dx, dz, v.face);
      v.walkT = moving ? v.walkT + dt : 0;
      v.last = { x: c.x, z: c.z };
      const frame = moving ? ((1 + (Math.floor(v.walkT * WALK_FPS) % 2)) as 1 | 2) : 0;
      const { tile, flip } = charTile(c.char ?? Math.max(0, AVATARS.indexOf(c.avatar ?? AVATARS[0])), v.face, frame);
      const tw = SHEET.tile / sheet.width;
      const u = (tile % SHEET.cols) * tw;
      const t = 1 - ((Math.floor(tile / SHEET.cols) + 1) * SHEET.tile) / sheet.height;
      v.tex.repeat.set(flip ? -tw : tw, SHEET.tile / sheet.height);
      v.tex.offset.set(flip ? u + tw : u, t);
      v.mesh.position.set(c.x, c.y ?? 0, c.z - 0.5); // 腳踩在人的位置：圖往北（畫面上方）挪半格
      v.mesh.renderOrder = sortOrder(c.z);
      (v.mesh.material as THREE.MeshBasicMaterial).color.setScalar((c.shade ? SHADE : 1) * tone);
      this.placeGhost(v.ghost, v.mesh, shown({ x: c.x, z: c.z - 0.4 }, c.y ?? 0), c.z); // 看身體中間那一點
    }
    for (const [id, v] of this.chars) {
      if (seen.has(id)) continue;
      this.dropCar(v);
      this.chars.delete(id);
    }
  }

  dispose() {
    this.bakeSeq++;
    for (const v of [...this.chars.values(), ...this.cars.values()]) this.dropCar(v);
    for (const m of this.buildings.values()) dropMesh(m, true);
    this.atlas?.dispose();
    this.chars.clear();
    this.cars.clear();
    this.buildings.clear();
    for (const slot of ['ground', 'glow', 'shade'] as const) {
      const m = this[slot];
      if (m) dropMesh(m);
    }
    this.shadowGeo.dispose();
    this.shadowMat.dispose();
    this.hover.geometry.dispose();
    (this.hover.material as THREE.Material).dispose();
  }
}

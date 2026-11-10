import * as THREE from 'three';
import type { Building, CityLayout } from '../layout';
import { AVATARS, type Avatar } from '../avatars';
import { bakeBuildings, bakeGlow, bakeGround, type BakeArea, type RoofLook } from './bake';
import { PX, SHEET, WALK_MIN_ZOOM, ZOOMS, carSprite, charTile, facing, snap, snapHeading, stepZoom, type Facing } from './grid';

const SHEET_URL = '/sprites/kenney-rpg-urban/tilemap_packed.png';
const FOLLOW_TAU = 0.03; // 鏡頭跟人的平滑（秒）：約 0.1 秒內追上，不會拖著跑
const WALK_FPS = 6;
const CAM_HEIGHT = 600;

/** 2D 要畫的一個人：自己是 −1。 */
export interface PixelChar { id: number; x: number; z: number; avatar: Avatar | null; char?: number } // char：直接指定第幾個像素人物（警察）

/** 2D 要畫的一台車（第 2 段）：車流、自己開的、別人開的、警車。heading 同 3D（0 朝 +z）。 */
export interface PixelCar { id: string; x: number; z: number; heading: number; variant: number; kind: 'car' | 'moto' | 'police'; burnt?: boolean }

// 畫出來的大小（世界單位，寬 × 長）：比 3D 車身（0.6 × 1.2）大一點才看得清楚，一條車道（1.5）還放得下
// shortcut: 0.75 倍不是整數倍，像素會有一點不均勻；要完全銳利就得畫 12×24 的專用車圖
const CAR_SIZE = { car: [0.75, 1.5], police: [0.75, 1.5], moto: [0.4, 0.8] } as const;
const POLICE_BLINK = 4; // 警燈每秒換色幾次

interface CharView { mesh: THREE.Mesh; tex: THREE.Texture; face: Facing; last: { x: number; z: number }; walkT: number }
type Slot = 'ground' | 'roofs' | 'glow';

const pixelTexture = (src: HTMLCanvasElement | HTMLImageElement) => {
  const t = src instanceof HTMLCanvasElement ? new THREE.CanvasTexture(src) : new THREE.Texture(src);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
};

// 平放在地上、不做深度測試的一片（畫的先後照 renderOrder）
const flat = (order: number, map: THREE.Texture, extra: THREE.MeshBasicMaterialParameters = {}) => {
  const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, ...extra });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m);
  mesh.renderOrder = order;
  return mesh;
};

const dropMesh = (m: THREE.Mesh) => {
  m.removeFromParent();
  m.geometry.dispose();
  const mat = m.material as THREE.MeshBasicMaterial;
  mat.map?.dispose();
  mat.dispose();
};

/** 俯視 2D 像素城市（S121）：自己的 scene 與正交鏡頭，畫面上方永遠是北（−z）。 */
export class PixelView {
  readonly scene = new THREE.Scene(); // 地面、建築、樹、光暈（畫在 3D 世界上面、高架下面）
  readonly actors = new THREE.Scene(); // 車、人、懸停框（畫在高架上面）
  // 鏡頭擺在很高的地方：飛機、直升機飛得高也還在鏡頭下面
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, CAM_HEIGHT * 2);
  zoom = 1;
  center = { x: 0, z: 0 };
  private size = { w: 1, h: 1 };
  private sheet: HTMLImageElement | null = null;
  private ready: Promise<void>;
  private ground: THREE.Mesh | null = null;
  private roofs: THREE.Mesh | null = null;
  private glow: THREE.Mesh | null = null;
  private roads = '';
  private bakeSeq = 0;
  private chars = new Map<number, CharView>();
  private cars = new Map<string, { mesh: THREE.Mesh; tex: THREE.Texture; sprite: number }>();
  private hover = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 0, -0.5), new THREE.Vector3(0.5, 0, 0.5), new THREE.Vector3(-0.5, 0, 0.5)]),
    new THREE.LineBasicMaterial({ color: '#ffffff', depthTest: false })
  );

  constructor() {
    this.camera.up.set(0, 0, -1);
    this.hover.renderOrder = 5;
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

  /** 換佈局、屋頂顏色或篩選時重烤；路網沒變就不重烤地面。素材還沒載入時等它，只套最後一次。 */
  async setCity(layout: CityLayout, look: RoofLook) {
    const seq = ++this.bakeSeq;
    await this.ready;
    if (seq !== this.bakeSeq) return;
    const img = this.sheet!;
    const roads = JSON.stringify(layout.roads);
    if (roads !== this.roads || !this.ground) {
      this.roads = roads;
      this.replace('ground', bakeGround(layout, img), 0);
      this.replace('glow', bakeGlow(layout), 1, { blending: THREE.AdditiveBlending, opacity: 0 });
    }
    this.replace('roofs', bakeBuildings(layout, img, look), 2);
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

  setHover(b: Building | null) {
    this.hover.visible = !!b;
    if (b) {
      this.hover.position.set(b.x, 0, b.z);
      this.hover.scale.set(b.size, 1, b.size);
    }
  }

  resize(w: number, h: number) {
    this.size = { w, h };
  }

  /** 螢幕座標（相對畫面左上角，CSS 像素）換世界地面座標。 */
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

  /** 每格：鏡頭跟著 follow（null 是自由平移）、夜色、人物。 */
  frame(dt: number, chars: PixelChar[], cars: PixelCar[], follow: { x: number; z: number } | null, walking: boolean, night: number) {
    if (walking && this.zoom < WALK_MIN_ZOOM) this.zoom = WALK_MIN_ZOOM;
    if (follow) {
      const k = 1 - Math.exp(-dt / FOLLOW_TAU);
      this.center.x += (follow.x - this.center.x) * k;
      this.center.z += (follow.z - this.center.z) * k;
    }
    const tone = 1 - 0.55 * night;
    for (const m of [this.ground, this.roofs]) (m?.material as THREE.MeshBasicMaterial | undefined)?.color.setRGB(tone, tone, Math.min(1, tone * 1.08));
    if (this.glow) (this.glow.material as THREE.MeshBasicMaterial).opacity = night;
    if (this.sheet) {
      this.drawCars(cars);
      this.drawChars(dt, chars);
    }
    const k = PX * this.zoom;
    const hw = this.size.w / 2 / k;
    const hh = this.size.h / 2 / k;
    Object.assign(this.camera, { left: -hw, right: hw, top: hh, bottom: -hh });
    this.camera.updateProjectionMatrix();
    const cx = snap(this.center.x, this.zoom);
    const cz = snap(this.center.z, this.zoom);
    this.camera.position.set(cx, CAM_HEIGHT, cz);
    this.camera.lookAt(cx, 0, cz);
    this.camera.updateMatrixWorld();
  }

  private drawCars(list: PixelCar[]) {
    const sheet = this.sheet!;
    const seen = new Set<string>();
    const blink = Math.floor((performance.now() / 1000) * POLICE_BLINK) % 2;
    for (const c of list) {
      seen.add(c.id);
      const sprite = carSprite(c.kind === 'police' ? 3 : c.variant);
      let v = this.cars.get(c.id);
      if (!v || v.sprite !== sprite) {
        if (v) dropMesh(v.mesh);
        const tex = pixelTexture(sheet);
        tex.repeat.set(SHEET.tile / sheet.width, (SHEET.tile * 2) / sheet.height);
        tex.offset.set(((sprite % SHEET.cols) * SHEET.tile) / sheet.width, 1 - ((Math.floor(sprite / SHEET.cols) + 2) * SHEET.tile) / sheet.height);
        v = { mesh: flat(3, tex, { alphaTest: 0.5 }), tex, sprite };
        this.actors.add(v.mesh);
        this.cars.set(c.id, v);
      }
      const [w, len] = CAR_SIZE[c.kind];
      v.mesh.scale.set(w, 1, len);
      v.mesh.rotation.y = snapHeading(c.heading) + Math.PI; // 圖的車頭朝上（−z），heading 0 朝 +z
      v.mesh.position.set(c.x, 0, c.z);
      const color = (v.mesh.material as THREE.MeshBasicMaterial).color;
      if (c.burnt) color.set('#3a3a3a');
      else if (c.kind === 'police') color.set(blink ? '#ff8f8f' : '#8fa8ff');
      else color.set('#ffffff');
    }
    for (const [id, v] of this.cars) {
      if (seen.has(id)) continue;
      dropMesh(v.mesh);
      this.cars.delete(id);
    }
  }

  private drawChars(dt: number, list: PixelChar[]) {
    const seen = new Set<number>();
    const sheet = this.sheet;
    for (const c of list) {
      if (!sheet) break;
      seen.add(c.id);
      let v = this.chars.get(c.id);
      if (!v) {
        const tex = pixelTexture(sheet);
        const mesh = flat(4, tex, { alphaTest: 0.5 }); // 也要 transparent：不透明的會比地面（透明）先畫、被蓋掉
        this.actors.add(mesh);
        v = { mesh, tex, face: 'down', last: { x: c.x, z: c.z }, walkT: 0 };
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
      v.mesh.position.set(c.x, 0, c.z - 0.5); // 腳踩在人的位置：圖往北（畫面上方）挪半格
    }
    for (const [id, v] of this.chars) {
      if (seen.has(id)) continue;
      dropMesh(v.mesh);
      this.chars.delete(id);
    }
  }

  dispose() {
    this.bakeSeq++;
    for (const v of [...this.chars.values(), ...this.cars.values()]) dropMesh(v.mesh);
    this.chars.clear();
    this.cars.clear();
    for (const slot of ['ground', 'roofs', 'glow'] as const) {
      const m = this[slot];
      if (m) dropMesh(m);
    }
    this.hover.geometry.dispose();
    (this.hover.material as THREE.Material).dispose();
  }
}

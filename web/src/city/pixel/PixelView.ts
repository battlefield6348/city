import { swimStrokeCanvas } from './swimArt';
import { RING_BREAK_SECONDS } from '../swimming';
import { swimRingCanvas } from '../swimRing';
import { portOf } from '../port';
import { portScenery } from './portPixel';
import { melonCanvas } from './crowdArt';
import { PixelScars } from './scorchPixel';
import { PixelKaiju } from './PixelKaiju';
import { stationScenery, gondolaScenery } from './transitScenery';
import type { Gondola } from '../gondola';
import { PixelMovers } from './moverPixel';
import { ScenerySprites } from './scenerySprites';
import { baseScenery, campusScenery, leisureScenery, trackScenery } from './worldScenery';
import { PixelRoads } from './roadPixel';
import type { Suburbs } from '../suburbs';
import type { LeisureLayout } from '../leisure';
import { mikoSheet } from './mikoSprite';
import { ShrinePixel } from './ShrinePixel';
import { SeaPixel } from './seaPixel';
import { AirportPixel } from './airportPixel';
import { SitePixel } from './SitePixel';
import { npcSheet, NPC_PALETTES } from './npcSprite';
import { policeSheet } from './policeSprite';
import * as THREE from 'three';
import type { Building, CityLayout } from '../layout';
import { AVATARS, type Avatar } from '../avatars';
import { bakeBuildings, bakeGlow, bakeGround, type BakeArea, type BuildingSprite } from './bake';
import { CHUNK, chunkHasContent, chunksIn, paintChunk, type WorldGround } from './world';
import type { Highway } from '../highway';
import type { Rail } from '../rail';
import { HighwayPixel } from './highwayPixel';
import { OBLIQUE, PX, SHEET, WALK_DEFAULT_ZOOM, WALK_MIN_ZOOM, ZOOMS, buildingBox, carSprite, charTile, facing, shown, snap, snapHeading, stepZoom, type Facing } from './grid';

export const SHEET_URL = import.meta.env.BASE_URL + 'sprites/kenney-rpg-urban/tilemap_packed.png';
const FOLLOW_TAU = 0.03; // 鏡頭跟人的平滑（秒）：約 0.1 秒內追上，不會拖著跑
const WALK_FPS = 6;
const CAM_HEIGHT = 600;
const SHADE = 0.45; // 高架底下的人車壓暗到幾成
const DIMMED_OPACITY = 0.3; // 篩選掉的建築
export const SEE_THROUGH = 0.35; // 擋住自己的建築變多透明（使用者選；機場、聖地的像素建築也用）
const GHOST_OPACITY = 0.55; // 被建築擋住的人、車在建築上畫的剪影
const WORLD_BAKE_PER_FRAME = 3; // 城外地面一格最多烤幾塊（一塊 512×512，烤一塊約幾毫秒；縮到最小一次要幾十塊，分幾格烤完）
const WORLD_KEEP = 160; // 最多留幾塊；超過就丟掉最久沒用到的
const WORLD_IDLE = 120; // 幾格沒用到才可以丟
const WORLD_ORDER = -1; // 城外地面在城市地面（0）底下

/** 2D 要畫的一個人：自己是 −1。y 是畫的腳下高度（CityScene.pixelY：地形照實、高出的壓縮）；shade 是在高架底下。 */
export interface PixelChar { id: number | string; x: number; y?: number; z: number; avatar: Avatar | null; char?: number; shade?: boolean; miko?: boolean; npc?: keyof typeof NPC_PALETTES; heading?: number; melon?: boolean; down?: boolean; swimming?: boolean; ringVisible?: boolean; ring?: number; breakAge?: number; struggling?: boolean } // char：直接指定第幾個像素人物（警察）

/** 2D 要畫的一台車（第 2 段）：車流、自己開的、別人開的、警車。heading 同 3D（0 朝 +z）。 */
// rider／passenger：駕駛與後座的角色名稱（`AVATARS`），場景已經在傳；2D 還沒畫出來
export interface PixelCar { id: string; x: number; y?: number; z: number; heading: number; variant: number; kind: 'car' | 'moto' | 'police'; burnt?: boolean; shade?: boolean; occupied?: boolean; rider?: string; passenger?: string }

// 畫出來的大小（世界單位，寬 × 長）：比 3D 車身（0.6 × 1.2）大一點才看得清楚，一條車道（1.5）還放得下
// shortcut: 0.75 倍不是整數倍，像素會有一點不均勻；要完全銳利就得畫 12×24 的專用車圖
const CAR_SIZE = { car: [0.75, 1.5], police: [0.75, 1.5], moto: [0.8, 1.6] } as const;
const POLICE_BLINK = 4; // 警燈每秒換色幾次

interface CharView { mesh: THREE.Mesh; ghost: THREE.Mesh; tex: THREE.Texture; face: Facing; last: { x: number; z: number }; walkT: number; prop?: THREE.Mesh; ring?: THREE.Mesh; stroke?: THREE.Mesh }
type Slot = 'ground' | 'glow';

/** 像素圖的貼圖（不糊、不做 mipmap、sRGB）；機場、聖地、山的像素圖也用。 */
export const pixelTexture = (src: HTMLCanvasElement | HTMLImageElement) => {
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
export const sortOrder = (frontZ: number) => 1_000_000 + frontZ * 100;
/** 夜色（0～1）時像素圖乘多少亮度（城外的像素樹也用，pixel/treesPixel.ts）。 */
export const nightTone = (night: number) => 1 - 0.55 * night;
/** 像素圖照夜色調暗（tone 是 nightTone 的結果；藍色多留一點）。 */
export const tintNight = (m: THREE.MeshBasicMaterial, tone: number) => m.color.setRGB(tone, tone, Math.min(1, tone * 1.08));
const SHADOW_ORDER = 10;
const GHOST_ORDER = 3_000_000; // 剪影畫在所有建築上面

/** 俯視 2D 像素城市（S125）：自己的 scene 與正交鏡頭，畫面上方永遠是北（−z），斜俯視（高的東西往北畫）。 */
export class PixelView {
  readonly scene = new THREE.Scene(); // 地面、樹、光暈（畫在 3D 世界上面、高架下面）
  readonly world = new THREE.Scene();
  readonly actors = new THREE.Scene(); // 建築、車、人、影子、懸停框（畫在高架上面）
  readonly movers = new PixelMovers(this.actors);
  readonly kaiju = new PixelKaiju(this.actors);
  readonly scars = new PixelScars();
  readonly scenery = new ScenerySprites(this.actors, this.world);
  readonly suburbRoads = new PixelRoads();
  readonly transit = new ScenerySprites(this.actors);
  private transitRails: Rail[] = [];
  private transitGondola: Gondola | null = null;
  syncTransit(rails: Rail[], gondola: Gondola | null) {
    if (gondola === this.transitGondola && rails.length === this.transitRails.length && rails.every((r,i)=>r===this.transitRails[i])) return;
    this.transitRails = [...rails]; this.transitGondola = gondola;
    this.transit.build([...stationScenery(rails), ...(gondola ? gondolaScenery(gondola) : [])], ['rail', 'gondola']);
  }
  private sceneryOf: Suburbs | null = null;
  private leisureOf: LeisureLayout | null = null;
  syncScenery(s: Suburbs | null, l: LeisureLayout | null) {
    if (s === this.sceneryOf && l === this.leisureOf) return;
    this.sceneryOf = s; this.leisureOf = l;
    const port = s ? portOf(s) : null; // 軍港與軍艦（S140）
    this.scenery.build([...(s?.base ? baseScenery(s.base) : []), ...(s ? campusScenery(s) : []), ...(s ? trackScenery(s) : []), ...(l ? leisureScenery(l) : []), ...(port ? portScenery(port) : [])], ['base', 'campus', 'tracks', 'leisure', 'port']);
    this.suburbRoads.sync(s);
  }
  readonly shrine = new ShrinePixel(this.actors);
  readonly sites = new SitePixel(this.actors); // 媽祖廟、山寺、教堂、金字塔
  readonly highway = new HighwayPixel(); // 高架、匝道、軌道與橋墩（highway.scene，畫在地面與人車之間）
  readonly airport = new AirportPixel(this.actors, this.world); // 機場建物（actors）與地面標線（world）
  readonly sea = new SeaPixel(this.world); // 海面日落（S138）：海上的色調與往太陽的閃光帶（world）
  // 鏡頭擺在很高的地方：飛機、直升機飛得高也還在鏡頭下面
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, CAM_HEIGHT * 2);
  zoom = 0.5;
  private walkingView = false;
  private overviewZoom = 0.5;
  private walkingZoom = WALK_DEFAULT_ZOOM;
  center = { x: 0, z: 0 };
  private size = { w: 1, h: 1 };
  private sheet: HTMLImageElement | null = null;
  private bikeSheet: HTMLImageElement | null = null;
  private ready: Promise<void>;
  private ground: THREE.Mesh | null = null;
  groundArea: BakeArea | null = null; // 地面實際烤的範圍（素材圖載完、烤好才有）；CityScene 判斷 2D 底層要不要畫
  private glow: THREE.Mesh | null = null;
  private worldGround: WorldGround | null = null;
  private worldChunks = new Map<string, { mesh: THREE.Mesh; used: number }>();
  private grassChunk: THREE.Texture | null = null; // 只有草地的塊共用這張
  private frameNo = 0;
  private boxes: (ReturnType<typeof buildingBox> & { key: string })[] = [];
  private roads = '';
  private bakeSeq = 0;
  private disposed = false;
  private atlas: THREE.Texture | null = null;
  private buildings = new Map<string, THREE.Mesh>();
  private dimmed = new Set<string>();
  private melonTexture: THREE.Texture | null = null;
  get charactersReady() { return !!this.sheet; }
  private chars = new Map<number | string, CharView>();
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
    // 斜俯視：高的東西往北畫（z − OBLIQUE × y），在鏡頭的投影裡做，地面（y = 0）不變形
    this.shear.set(1, 0, 0, 0, 0, 1, 0, 0, 0, -OBLIQUE, 1, 0, 0, 0, 0, 1);
    this.world.background = new THREE.Color('#5fb38f'); // 城外地面還沒烤到的塊先露出草地色（同 CityScene 的 PIXEL_GRASS，改一邊要改另一邊）
    this.hover.renderOrder = sortOrder(1e6);
    this.hover.visible = false;
    this.actors.add(this.hover);
    this.ready = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = async () => {
        if (this.disposed) { resolve(); return; }
        this.sheet = img;
        const load = (name: string) => new Promise<HTMLImageElement | null>((done) => {
          const asset = new Image();
          asset.onload = () => done(asset);
          asset.onerror = () => done(null);
          asset.src = `${import.meta.env.BASE_URL}sprites/baked-actors/${name}.png?v=2`;
        });
        const bike = await load('motorcycle');
        if (!this.disposed) this.bikeSheet = bike;
        resolve();
      };
      img.onerror = event => { if (this.disposed) resolve(); else reject(event); };
      img.src = SHEET_URL;
    });
  }

  /** 高架、鐵路換了才重建（每格呼叫；素材還沒載入就先不畫）。 */
  syncHighway(hw: Highway | null, rails: Rail[]) {
    if (this.sheet) this.highway.sync(hw, rails, this.sheet);
  }

  /** 換佈局、屋頂顏色時重烤；路網沒變就不重烤地面。素材還沒載入時等它，只套最後一次。 */
  async setCity(layout: CityLayout, colors: Map<number, string>, dimmed: Set<string>) {
    if (this.disposed) return;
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
    // 圖的下緣貼著占地的南緣，往北延伸（屋頂＋牆）；斜俯視的位移已經畫進圖裡，所以這片放在地面 y = 0
    const front = b.z + w / 2;
    mesh.scale.set(w, 1, h);
    mesh.position.set(b.x, 0, front - h / 2);
    mesh.renderOrder = sortOrder(front);
    mesh.userData.front = front;
    this.actors.add(mesh);
    return mesh;
  }

  /** 城外地面換了（郊區、高架重算）：丟掉烤好的塊，之後照鏡頭範圍重烤；null 是不畫（底層 3D 照舊整個畫） */
  setWorld(w: WorldGround | null) {
    if (w === this.worldGround) return;
    this.worldGround = w;
    this.dropWorld();
  }

  /** 城外地面有沒有在畫（素材圖載好、有描述）：CityScene 照它決定底層 3D 要不要藏起貼地的平面 */
  get hasWorld() {
    return this.worldGround !== null && this.sheet !== null;
  }

  private dropWorld() {
    for (const { mesh } of this.worldChunks.values()) this.dropChunk(mesh);
    this.worldChunks.clear();
  }

  // 共用的草地圖不放（dispose 才放）
  private dropChunk(mesh: THREE.Mesh) {
    dropMesh(mesh, (mesh.material as THREE.MeshBasicMaterial).map === this.grassChunk);
  }

  // 鏡頭看得到的塊（地面 y = 0 不受斜俯視影響，照鏡頭範圍外加半塊）：已經烤好的記一下用到，沒有的每格最多烤 WORLD_BAKE_PER_FRAME 塊
  private updateWorld(hw: number, hh: number, cx: number, cz: number, tone: number) {
    const w = this.worldGround;
    if (!w || !this.sheet) return;
    this.frameNo++;
    const pad = CHUNK / 2;
    let baked = 0;
    for (const { cx: x, cz: z } of chunksIn({ minX: cx - hw - pad, maxX: cx + hw + pad, minZ: cz - hh - pad, maxZ: cz + hh + pad }, { x: cx, z: cz })) {
      const key = `${x},${z}`;
      const have = this.worldChunks.get(key);
      if (have) have.used = this.frameNo;
      else {
        // 只有草地的塊共用一張圖、幾乎不花成本，不佔每格的名額（不然縮到最小時路面要等很久才出來）
        const content = chunkHasContent(w, x, z);
        if (content && baked >= WORLD_BAKE_PER_FRAME) continue;
        if (content) baked++;
        this.worldChunks.set(key, { mesh: this.bakeChunk(w, x, z, content), used: this.frameNo });
      }
    }
    if (this.worldChunks.size > WORLD_KEEP) {
      const old = [...this.worldChunks].filter(([, c]) => c.used < this.frameNo - WORLD_IDLE).sort((a, b) => a[1].used - b[1].used);
      for (const [key, c] of old.slice(0, this.worldChunks.size - WORLD_KEEP)) {
        this.dropChunk(c.mesh);
        this.worldChunks.delete(key);
      }
    }
    for (const { mesh } of this.worldChunks.values()) tintNight(mesh.material as THREE.MeshBasicMaterial, tone);
  }

  private bakeChunk(w: WorldGround, cx: number, cz: number, content: boolean) {
    const paint = () => {
      const c = document.createElement('canvas');
      c.width = c.height = CHUNK * PX;
      paintChunk(c.getContext('2d')!, this.sheet!, SHEET, w, cx, cz);
      return pixelTexture(c);
    };
    let tex: THREE.Texture;
    if (content) tex = paint();
    else tex = this.grassChunk ??= paint(); // 只有草地：每塊長一樣（格子跟世界對齊，塊的邊長是格子的整數倍）
    const mesh = flat(WORLD_ORDER, tex);
    mesh.scale.set(CHUNK, 1, CHUNK);
    mesh.position.set((cx + 0.5) * CHUNK, 0, (cz + 0.5) * CHUNK);
    this.world.add(mesh);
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
    if (slot === 'ground') this.groundArea = baked.area;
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
    return { x: snap(this.center.x, this.zoom) + (sx - this.size.w / 2) / k, z: snap(this.center.z, this.zoom) + (sy - this.size.h / 2) / k };
  }

  /** 俯瞰與步行各記一份縮放；泡湯近景也不會把俯瞰視角帶近。 */
  setWalking(walking: boolean) {
    if (walking === this.walkingView) return;
    if (this.walkingView) this.walkingZoom = this.zoom;
    else this.overviewZoom = this.zoom;
    this.walkingView = walking;
    this.zoom = walking ? this.walkingZoom : this.overviewZoom;
  }

  pan(dx: number, dy: number) {
    const k = PX * this.zoom;
    this.center.x -= dx / k;
    this.center.z -= dy / k;
  }

  zoomBy(dir: 1 | -1, walking: boolean) {
    this.setWalking(walking);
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
    const tone = nightTone(night);
    const tint = (m: THREE.Mesh | null | undefined) => {
      if (m) tintNight(m.material as THREE.MeshBasicMaterial, tone);
    };
    tint(this.ground);
    this.highway.tint(tone);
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
    this.updateWorld(hw, hh, cx, cz, tone);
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
    ghost.visible = this.covering(p, z).length > 0 || this.shrine.covers({x:p.x,z}) || this.airport.covers(p, z) || this.sites.covers(p, z) || this.scenery.covers(p,z) || this.transit.covers(p,z);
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
      const sprite = c.kind === 'police' ? -1 : c.kind === 'moto' ? -2 : carSprite(c.variant);
      let v = this.cars.get(c.id);
      if (!v || v.sprite !== sprite) {
        if (v) this.dropCar(v);
        const tex = pixelTexture(c.kind === 'police' ? policeSheet(sheet) : c.kind === 'moto' && this.bikeSheet ? this.bikeSheet : sheet);
        if (c.kind === 'police') {
          tex.repeat.set(0.5, 1);
        } else if (c.kind === 'moto' && this.bikeSheet) {
          tex.repeat.set(0.5, 1);
        } else {
          tex.repeat.set(SHEET.tile / sheet.width, (SHEET.tile * 2) / sheet.height);
          tex.offset.set(((sprite % SHEET.cols) * SHEET.tile) / sheet.width, 1 - ((Math.floor(sprite / SHEET.cols) + 2) * SHEET.tile) / sheet.height);
        }
        v = { mesh: flat(0, tex, { alphaTest: 0.5, depthTest: true }), ghost: this.ghostOf(tex), tex, sprite };
        this.actors.add(v.mesh);
        this.cars.set(c.id, v);
      }
      if (c.kind === 'moto' && this.bikeSheet) v.tex.offset.x = c.occupied ? 0.5 : 0;
      if (c.kind === 'police') v.tex.offset.x = c.burnt ? 0 : blink * 0.5;
      const [w, len] = CAR_SIZE[c.kind];
      v.mesh.scale.set(w, 1, len);
      v.mesh.rotation.y = snapHeading(c.heading) + Math.PI; // 圖的車頭朝上（−z），heading 0 朝 +z
      v.mesh.position.set(c.x, (c.y ?? 0) + 0.05, c.z); // y 已經是畫的高度（CityScene.pixelY）
      v.mesh.renderOrder = sortOrder(c.z);
      const color = (v.mesh.material as THREE.MeshBasicMaterial).color;
      if (c.burnt) color.set('#3a3a3a');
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

  private dropCar(v: { mesh: THREE.Mesh; ghost: THREE.Mesh; prop?: THREE.Mesh; ring?: THREE.Mesh; stroke?: THREE.Mesh }) {
    if (v.stroke) dropMesh(v.stroke);
    if (v.ring) dropMesh(v.ring, true);
    if (v.prop) dropMesh(v.prop, true);
    dropMesh(v.ghost, true);
    dropMesh(v.mesh);
  }

  private swimRingTextures = new Map<number, THREE.Texture>();
  private swimStrokeTexture: THREE.Texture | null = null;
  private mikoAtlas: HTMLCanvasElement | null = null;
  private npcAtlas = new Map<string, HTMLCanvasElement>(); // 四座聖地 NPC 換過色的人物圖

  private drawChars(dt: number, list: PixelChar[], tone: number) {
    const sheet = this.sheet!;
    const seen = new Set<number | string>();
    for (const c of list) {
      seen.add(c.id);
      let v = this.chars.get(c.id);
      if (!v) {
        const npc = c.npc;
        if (npc && !this.npcAtlas.has(npc)) this.npcAtlas.set(npc, npcSheet(sheet, NPC_PALETTES[npc]));
        const tex = pixelTexture(c.miko ? (this.mikoAtlas ??= mikoSheet(sheet)) : npc ? this.npcAtlas.get(npc)! : sheet);
        const mesh = flat(0, tex, { alphaTest: 0.5, depthTest: true });
        this.actors.add(mesh);
        v = { mesh, ghost: this.ghostOf(tex), tex, face: 'down', last: { x: c.x, z: c.z }, walkT: 0 };
        this.chars.set(c.id, v);
      }
      const dx = c.x - v.last.x;
      const dz = c.z - v.last.z;
      const moving = Math.hypot(dx, dz) > 1e-3;
      v.face = !moving && c.heading !== undefined ? facing(Math.sin(c.heading), Math.cos(c.heading), v.face) : facing(dx, dz, v.face);
      v.walkT = moving ? v.walkT + dt : 0;
      v.last = { x: c.x, z: c.z };
        const phase = Math.floor(v.walkT * WALK_FPS) % 4;
        const frame: 0 | 1 | 2 = moving ? ([0, 1, 0, 2] as const)[phase]! : 0;
        const { tile, flip } = charTile(c.char ?? Math.max(0, AVATARS.indexOf(c.avatar ?? AVATARS[0])), v.face, frame);
        const tw = SHEET.tile / sheet.width;
        const u = (tile % SHEET.cols) * tw;
        v.tex.repeat.set(flip ? -tw : tw, SHEET.tile / sheet.height);
        v.tex.offset.set(flip ? u + tw : u, 1 - ((Math.floor(tile / SHEET.cols) + 1) * SHEET.tile) / sheet.height);
      if (c.swimming) {
        const full = v.tex.repeat.y;
        v.tex.repeat.y *= 0.625;
        v.tex.offset.y += full * 0.375;
      }
      v.mesh.scale.z = c.swimming ? 0.625 : 1;
      v.mesh.rotation.y = c.down ? Math.PI / 2 : 0;
      v.mesh.position.set(c.x, (c.y ?? 0) + 0.05, c.z - (c.down ? 0.1 : 0.5)); // 腳踩在人的位置：圖往北（畫面上方）挪半格；y 已經是畫的高度
      v.mesh.renderOrder = sortOrder(c.z);
      (v.mesh.material as THREE.MeshBasicMaterial).color.setScalar((c.shade ? SHADE : 1) * tone);
      if (c.melon && !v.prop) {
        v.prop = flat(0, this.melonTexture ??= pixelTexture(melonCanvas()), { alphaTest: 0.5 });
        v.prop.scale.set(7 / PX, 1, 6 / PX); this.actors.add(v.prop);
      }
      if (v.prop) {
        v.prop.visible = !!c.melon && !c.down;
        const bite = Math.floor(performance.now() / 700 + String(c.id).length) % 4 === 0;
        v.prop.position.set(c.x + (v.face === 'left' ? -0.3 : 0.3), (c.y ?? 0) + 0.05, c.z - (bite ? 0.77 : 0.52));
        v.prop.renderOrder = v.mesh.renderOrder + 0.1;
        tintNight(v.prop.material as THREE.MeshBasicMaterial, tone);
      }
      if (c.swimming && !v.stroke) {
        v.stroke = flat(0, (this.swimStrokeTexture ??= pixelTexture(swimStrokeCanvas())).clone(), { alphaTest: 0.5 });
        v.stroke.scale.set(1,1,1); this.actors.add(v.stroke);
      }
      if (v.stroke) {
        v.stroke.visible = !!c.swimming;
        const frame = Math.floor(performance.now() / (c.struggling ? 100 : moving ? 160 : 280)) % 4;
        const direction = { down: 0, left: 1, up: 2, right: 3 }[v.face];
        const map = (v.stroke.material as THREE.MeshBasicMaterial).map!;
        map.repeat.set(0.25,0.25); map.offset.set(frame/4,1-(direction+1)/4);
        v.stroke.position.set(c.x, (c.y ?? 0)+0.055, c.z-0.2);
        v.stroke.renderOrder = v.mesh.renderOrder-0.1;
        tintNight(v.stroke.material as THREE.MeshBasicMaterial,tone);
      }
      const showRing = !!(c.ringVisible ?? c.swimming);
      const ringHits = c.ring ?? 3;
      const ringAge = c.breakAge ?? RING_BREAK_SECONDS;
      const ringArt = Math.max(1, ringHits);
      if (showRing && !this.swimRingTextures.has(ringArt)) this.swimRingTextures.set(ringArt, pixelTexture(swimRingCanvas(ringArt)));
      if (showRing && !v.ring) {
        v.ring = flat(0, this.swimRingTextures.get(ringArt)!, { alphaTest: 0.5 });
        v.ring.scale.set(0.7, 1, 0.42);
        this.actors.add(v.ring);
      }
      if (v.ring) {
        v.ring.visible = showRing && (ringHits > 0 || ringAge < RING_BREAK_SECONDS);
        if (showRing) (v.ring.material as THREE.MeshBasicMaterial).map = this.swimRingTextures.get(ringArt)!;
        const burst = ringHits > 0 ? 0 : Math.min(1,ringAge/RING_BREAK_SECONDS);
        v.ring.scale.set(0.7+burst*0.2,1,0.42*(1-burst*0.9));
        v.ring.position.set(c.x, (c.y ?? 0) + 0.06, c.z - 0.02);
        v.ring.renderOrder = v.mesh.renderOrder - 0.05;
        tintNight(v.ring.material as THREE.MeshBasicMaterial, tone);
      }
      this.placeGhost(v.ghost, v.mesh, shown({ x: c.x, z: c.z - 0.4 }, c.y ?? 0), c.z); // 看身體中間那一點
    }
    for (const [id, v] of this.chars) {
      if (seen.has(id)) continue;
      this.dropCar(v);
      this.chars.delete(id);
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.bakeSeq++;
    this.sheet = this.bikeSheet = null;
    this.worldGround = null;
    this.melonTexture?.dispose();
    for (const tex of this.swimRingTextures.values()) tex.dispose();
    this.swimStrokeTexture?.dispose();
    this.highway.dispose();
    this.shrine.dispose();
    this.airport.dispose();
    this.sea.dispose();
    this.sites.dispose();
    this.scenery.dispose();
    this.transit.dispose();
    this.movers.dispose();
    this.kaiju.dispose();
    this.scars.dispose();
    this.suburbRoads.dispose();
    for (const v of [...this.chars.values(), ...this.cars.values()]) this.dropCar(v);
    for (const m of this.buildings.values()) dropMesh(m, true);
    this.atlas?.dispose();
    this.chars.clear();
    this.cars.clear();
    this.buildings.clear();
    for (const slot of ['ground', 'glow'] as const) {
      const m = this[slot];
      if (m) dropMesh(m);
    }
    this.dropWorld();
    this.grassChunk?.dispose();
    this.grassChunk = null;
    this.shadowGeo.dispose();
    this.shadowMat.dispose();
    this.hover.geometry.dispose();
    (this.hover.material as THREE.Material).dispose();
  }
}

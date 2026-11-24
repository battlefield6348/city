import { markTreeInstances } from './treeDamage';
import { markScenery } from './pixel/scenerySprites';
import { markMountain } from './pixel/mountainPixel';
import { makeSpringBoard } from './springBoard';
import { SpringHost, type CharacterKit } from './springHost';
import { GossipCrowd } from './gossipCrowd';
import type { ModelPart } from './kitModel';
import type { Point } from './walk';
import * as THREE from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import type { LeisureLayout } from './leisure';
import { bambooGeometry } from './vegetation';
import { insideCafe } from './cafe';
import { mountainPlantSpots, springBambooRing, springBambooWorld, springEntrance, type MountainPlant } from './leisurePlants';
import { markPixelTree } from './pixel/treesPixel';
import { SPRING, GOSSIP_BOARDS, gossipBoardSpot, leisureHeight, mountainRoadDistance, scenicLinkEdge } from './leisure';
import { mountainGrid, mountainGround, mountainMesh, ROAD_LIFT, SUMMIT_R, SUMMIT_Y } from './mountain';
import { KR, paintSubRoad } from './subRoadModel';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { gltfLoader } from './gltfLoader';

// Kenney Nature Kit（CC0，web/public/models/nature-kit/）：八卦山的松樹與岩石，整個分頁只載一次，每座山 clone 幾何
type NatureModel = 'pine' | 'rock';
export interface NaturePart { geo: THREE.BufferGeometry; color: THREE.Color }
const NATURE_FILES: Record<NatureModel, string> = { pine: 'tree_pineDefaultA.glb', rock: 'rock_largeA.glb' };
let natureKit: Promise<Record<NatureModel, NaturePart[]> | null> | null = null;
function loadNature() {
  natureKit ??= (async () => {
    const loader = gltfLoader();
    const out = {} as Record<NatureModel, NaturePart[]>;
    for (const [kind, file] of Object.entries(NATURE_FILES) as [NatureModel, string][]) {
      const gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}models/nature-kit/${file}`);
      gltf.scene.updateMatrixWorld(true);
      const parts: NaturePart[] = [];
      gltf.scene.traverse(o => {
        if (!(o instanceof THREE.Mesh)) return;
        const mat = o.material as THREE.MeshStandardMaterial;
        parts.push({ geo: o.geometry.clone().applyMatrix4(o.matrixWorld), color: mat.color.clone() });
      });
      out[kind] = parts;
    }
    return out;
  })().catch(() => null);
  return natureKit;
}

// Park Info Board by J-Toastie（CC-BY 3.0），以人物尺度縮到 0.8 高；快取模板，每座牌獨立複製。
let infoBoard: Promise<NaturePart[] | null> | null = null;
export function loadInfoBoard() {
  infoBoard ??= new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/poly-pizza/park-info-board.glb`).then(gltf => {
    gltf.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(gltf.scene), center = box.getCenter(new THREE.Vector3());
    const scale = 0.8 / (box.max.y - box.min.y);
    const parts: NaturePart[] = [];
    gltf.scene.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      const mat = o.material as THREE.MeshStandardMaterial;
      const geo = o.geometry.clone().applyMatrix4(o.matrixWorld).translate(-center.x, -box.min.y, -center.z).scale(scale, scale, scale);
      parts.push({ geo, color: mat.color.clone() });
      o.geometry.dispose(); mat.dispose();
    });
    return parts;
  }).catch(() => null);
  return infoBoard;
}

// 所有幾何與材質由景點群組獨有，CityScene.dropSuburbs 一併釋放。
const HOST_INSET = 0.38; // 大姐離池緣多近（身體中心到池內緣）：往前平放的手臂剛好擱在面前那塊矮石上
const HOST_ROCK_R = SPRING.pool + 0.12; // 那塊矮石的中心離池心多遠
const SPRING_ROCKS = 22; // 池邊那圈石頭幾顆
const HOST_ROCK_Y = 0.43; // 矮石中心高度（頂端約 0.59，大姐肩膀約 0.58）

export class LeisureModel {
  readonly root = new THREE.Group();
  private steam: THREE.Mesh[] = [];
  private boardMarker: CSS2DObject | null = null;
  private boardLights: { light: THREE.PointLight; sign: THREE.Group }[] = [];
  // 溫泉大姐、吃瓜群眾用居民模板（S122），模板載好才放（attachPeople）；不歸郊區群組釋放，dropPeople 自己放
  private host: SpringHost | null = null;
  private hostAt: { x: number; y: number; z: number; heading: number } | null = null;
  private crowd: GossipCrowd | null = null;
  /** `grassAt`：郊區草地在那一點的顏色（場景給）；山腳照它，越高才越偏山的顏色，跟草地接得起來（S125）。 */
  constructor(readonly layout: LeisureLayout, private readonly grassAt?: (x: number, z: number) => THREE.Color) {
    this.drawMountain();
    this.root.add(markScenery(makeSpringBoard(layout.board), 'leisure'));
    for (const [link, color] of [[layout.link, '#b8ac8c']] as const) {
      if (!link) continue;
      const { from, to, fromY, toY } = link;
      const dx = to.x - from.x, dz = to.z - from.z, len = Math.hypot(dx, dz) || 1;
      const vertices: number[] = [];
      const at = (t: number, side: number) => {
        const edge = scenicLinkEdge(link, t), offset = edge.center + side * edge.half;
        return [from.x + dx * t - dz / len * offset, fromY + (toY - fromY) * t, from.z + dz * t + dx / len * offset];
      };
      for (let i = 0; i < 32; i++) {
        const t = i / 32, next = (i + 1) / 32;
        vertices.push(...at(t, 1), ...at(t, -1), ...at(next, -1), ...at(t, 1), ...at(next, -1), ...at(next, 1));
      }
      const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); geo.computeVertexNormals();
      this.root.add(markScenery(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })), 'leisure'));
    }
    for (const s of layout.sites) {
      const g = new THREE.Group(); g.position.set(s.center.x, s.kind === 'gossip' ? SUMMIT_Y : 0, s.center.z); g.rotation.y = s.rotY ?? 0; this.root.add(markScenery(g, 'leisure'));

      // 西側入口的步道銜接既有郊區。

      if (s.kind === 'spring') {
        this.disc(g, '#718268', 16, 14, 0.05);
        // 密竹環繞，入口方向保留缺口。
        const entrance = springEntrance(s);
        const matrix = new THREE.Matrix4();
        const ring = springBambooRing(entrance); // 2D 照同一份畫像素竹子（pixel/treesPixel.ts）
        for (const leaves of [false, true]) {
          const bamboo = new THREE.InstancedMesh(bambooGeometry(leaves), new THREE.MeshLambertMaterial({ color: leaves ? '#426c48' : '#72945b' }), ring.length);
          ring.forEach((p, i) => {
            matrix.compose(new THREE.Vector3(p.x, 0.06, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 2.4), new THREE.Vector3(1.4, 1.7 + i % 4 * 0.12, 1.4));
            bamboo.setMatrixAt(i, matrix);
          });
          bamboo.castShadow = true; markTreeInstances(bamboo, springBambooWorld(s)); g.add(markPixelTree(bamboo));
        }
        const path = this.box(g, '#b8ac8c', 2, 0.06, 9, Math.cos(entrance) * 6, 0.09, Math.sin(entrance) * 6);
        path.rotation.y = Math.PI / 2 - entrance;
        // 大姐在入口右手邊、趴在池緣內側（腳在池底，只露頭肩）、面向池外：走在池邊的人看得到她的臉（2026-11-12 起，原本在池裡面向池心）
        const ha = entrance + 0.6, hr = SPRING.pool - HOST_INSET, hx = s.center.x + Math.cos(ha) * hr, hz = s.center.z + Math.sin(ha) * hr;
        this.hostAt = { x: hx, y: SPRING.floor, z: hz, heading: Math.atan2(hx - s.center.x, hz - s.center.z) };
        // 池子（S122 起走得進去，高度見 leisure.ts 的 SPRING）：石砌池身、不透明水面蓋住水面下的身體
        this.cylinder(g, '#716c62', 6.5, 0.45, 0, 0.25, 0);
        this.cylinder(g, '#72ccc5', SPRING.pool, 0.12, 0, SPRING.water - 0.06, 0);
        // 池邊一圈石頭（2026-11-12 使用者要小一點：半徑 0.65 → 0.42、頂端約 1.1 → 0.8，顆數 16 → 22 圈才不會有空隙；只是裝飾，擋人照 springBlocked）
        for (let i = 0; i < SPRING_ROCKS; i++) {
          const a = i / SPRING_ROCKS * Math.PI * 2;
          const off = Math.abs(Math.atan2(Math.sin(a - entrance), Math.cos(a - entrance)));
          if (off < 0.3) continue; // 入口通道不放石頭
          const rock = this.sphere(g, '#8b8b7f', 0.42, Math.cos(a) * 6.2, 0.5, Math.sin(a) * 6.2); rock.scale.set(1.4, 0.7, 1);
        }
        // 大姐面前一塊矮扁的池邊石（跟上面那圈同一種壓扁圓石）：那圈頂端約 0.8、還是比她肩膀高，手臂擱不上去；這塊頂端約在她肩膀高度
        const lean = this.sphere(g, '#8f8c80', 0.42, Math.cos(ha) * HOST_ROCK_R, HOST_ROCK_Y, Math.sin(ha) * HOST_ROCK_R);
        lean.scale.set(1.25, 0.38, 1.25);
        // 入口木棧板緩坡：從步道爬上池緣（跟 SPRING 的 rampOut～ledgeOut 一致），再沿池內斜坡走進水裡
        const rise = SPRING.rimTop - SPRING.path, run = SPRING.rampOut - SPRING.ledgeOut, mid = (SPRING.rampOut + SPRING.ledgeOut) / 2;
        const deck = this.box(g, '#987554', SPRING.gap * 2, 0.18, Math.hypot(rise, run), Math.cos(entrance) * mid, (SPRING.rimTop + SPRING.path) / 2 - 0.09, Math.sin(entrance) * mid);
        deck.rotation.order = 'YXZ';
        deck.rotation.y = Math.PI / 2 - entrance;
        deck.rotation.x = Math.atan2(rise, run);
        for (const z of [-10, 10]) for (const x of [-10, 10]) {
          this.box(g, '#604c3e', 0.2, 2, 0.2, x, 1, z);
          this.box(g, '#ffe2a1', 0.7, 0.65, 0.7, x, 2.1, z);
        }
        for (let i = 0; i < 14; i++) {
          const m = this.sphere(g, '#eefaf4', 0.45, 0, 1, 0);
          (m.material as THREE.Material).dispose();
          m.material = new THREE.MeshBasicMaterial({ color: '#eefaf4', transparent: true, opacity: 0.18, depthWrite: false });
          this.steam.push(m);
        }
      } else {
        // 山頂平台（S122：半徑 SUMMIT_R，高度同路面 ROAD_LIFT，壓在地形上）
        this.disc(g, '#b9b091', SUMMIT_R, SUMMIT_R, ROAD_LIFT);
        ((g.children[g.children.length - 1] as THREE.Mesh).material as THREE.MeshLambertMaterial).setValues({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
        const bagua = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.12, 8), new THREE.MeshLambertMaterial({ color: '#4c5a50' }));
        bagua.position.y = 0.12; g.add(bagua);
        const placeholders = new THREE.Group(); g.add(placeholders);
        for (const board of GOSSIP_BOARDS) {
          const sign = new THREE.Group(); sign.position.set(board.x, ROAD_LIFT, board.z); sign.rotation.y = board.heading; g.add(sign);
          if (board === GOSSIP_BOARDS[1]) {
            const element = document.createElement('div'); element.setAttribute('aria-hidden', 'true');
            element.textContent = '↓ 傳聞板 · 靠近後按 E 看傳聞／留紙條';
            Object.assign(element.style, { color: '#f7edcf', background: 'rgba(37,43,37,.92)', border: '1px solid rgba(243,216,144,.55)', borderRadius: '5px', padding: '7px 11px', fontSize: '12px', whiteSpace: 'nowrap', pointerEvents: 'none', boxShadow: '0 2px 8px #0003', marginTop: '-14px' });
            this.boardMarker = new CSS2DObject(element);
            this.boardMarker.center.set(0.5, 1); // 底邊掛在牌頂上方，固定螢幕留白不隨縮放消失。
            this.boardMarker.position.set(0, 1.6, -0.15);
            this.boardMarker.visible = false; sign.add(this.boardMarker);
          }
          // 屋簷下的實體暖燈；靠近時稍亮，牌框自然受到暖色照明。
          const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffd994' }));
          lamp.position.set(0, 0.65, 0.23); sign.add(lamp);
          const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 5), new THREE.MeshLambertMaterial({ color: '#5b4934' }));
          hanger.position.set(0, 0.71, 0.23); sign.add(hanger);
          const light = new THREE.PointLight('#ffd69c', 0.12, 1.8, 1.5); light.position.set(0, 0.55, 0.32); sign.add(light);
          this.boardLights.push({ light, sign });
          const fallback = this.box(placeholders, '#624a37', 0.7, 0.5, 0.08, board.x, 0.55, board.z);
          fallback.rotation.y = board.heading;
          void loadInfoBoard().then(parts => {
            if (!parts || !this.root.parent) return;
            fallback.visible = false;
            for (const p of parts) {
              const mesh = new THREE.Mesh(p.geo.clone(), new THREE.MeshLambertMaterial({ color: p.color, vertexColors: p.geo.hasAttribute('color'), side: THREE.DoubleSide }));
              mesh.castShadow = true; mesh.receiveShadow = true; sign.add(mesh);
            }
          });
        }
      }
    }
    const summit = layout.sites.find(s => s.kind === 'gossip');
    if (summit) {
      // 山頂平台的高度由 leisureHeight 決定（山體可能改），群眾站在平台上、不站在山路上
      this.crowd = new GossipCrowd(gossipBoardSpot(summit), (p) => leisureHeight(layout, p) ?? 0, (p) => mountainRoadDistance(layout, p) > 1.8 && layout.hill.summitSlots.every(s => Math.hypot(s.x - p.x, s.z - p.z) > 2), GOSSIP_BOARDS.map((_, i) => gossipBoardSpot(summit, i)));
      this.root.add(this.crowd.root);
    }
  }
  /** 居民模板與西瓜載好後放溫泉大姐與吃瓜群眾（S122，CityScene 載好任一個都呼叫；放過不重放）。 */
  attachPeople(kit: CharacterKit[] | null, melon: ModelPart | null, hostModel: number) {
    const k = kit?.[hostModel];
    if (k && this.hostAt && !this.host) {
      this.host = new SpringHost(k, this.hostAt);
      this.root.add(this.host.root);
    }
    this.crowd?.setPeople(kit, melon);
  }
  /** 溫泉大姐的位置（池裡走路時擋人）。 */
  hostSpot(): Point | null {
    return this.host ? { x: this.hostAt!.x, z: this.hostAt!.z } : null;
  }
  /** 郊區群組 dropModel 前先拿掉：骨架與居民模板共用的幾何材質不能被一起釋放。 */
  dropPeople() {
    this.boardMarker?.removeFromParent();
    this.boardMarker = null;
    this.host?.dispose();
    this.host = null;
    this.crowd?.dispose();
    this.crowd = null;
  }
  // 八卦山（S122）：地形網格跟物理同一份（mountain.ts），山路照郊區公路的畫法（subRoadModel.ts），樹與岩石用 Kenney Nature Kit
  private drawMountain() {
    const hill = this.layout.hill;
    const { pos, index } = mountainMesh(hill, (p) => insideCafe(this.layout.cafe, p, 0.3)); // 咖啡廳（S133）嵌進山坡：建築範圍（含兩側石牆）挖空
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const heights = mountainGrid(hill).heights;
    // 坡陡的地方偏土石色、高處偏深綠（只靠頂點色，不另外貼圖）
    const n = geo.getAttribute('normal'), colors = new Float32Array(pos.length);
    const grass = new THREE.Color('#6f8955'), forest = new THREE.Color('#58744a'), rock = new THREE.Color('#8a8064'), c = new THREE.Color();
    for (let k = 0; k < n.count; k++) {
      const steep = THREE.MathUtils.smoothstep(1 - n.getY(k), 0.25, 0.6);
      c.copy(grass).lerp(forest, THREE.MathUtils.clamp(heights[k]! / SUMMIT_Y, 0, 1) * 0.7).lerp(rock, steep);
      // 山腳（高 2.5 以內）往郊區草地色收：原本整座山一個綠、邊緣鋸齒一圈很明顯（使用者截圖）
      if (this.grassAt) c.lerp(this.grassAt(pos[k * 3]!, pos[k * 3 + 2]!), 1 - THREE.MathUtils.smoothstep(heights[k]!, 0, 2.5));
      colors[k * 3] = c.r; colors[k * 3 + 1] = c.g; colors[k * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const terrain = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    terrain.userData.walkSurface = true; terrain.receiveShadow = true; this.root.add(markMountain(terrain));
    const ground = (p: Point) => mountainGround(hill, p) ?? 0;
    // 山路：柏油、邊線、虛線、護欄同郊區公路；路面在地形上 ROAD_LIFT（物理同值）
    const roadStart = this.root.children.length;
    paintSubRoad(this.root, hill.road, { ey: (p) => ground(p) + ROAD_LIFT, others: [hill.connector], continuous: true });
    for (const o of this.root.children.slice(roadStart)) markMountain(o);
    // 山腳停車場：平的柏油與兩格白線
    const lot = hill.lot;
    const lotMat = new THREE.MeshLambertMaterial({ color: KR.asphalt, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const lotMesh = new THREE.Mesh(new THREE.PlaneGeometry(lot.maxX - lot.minX, lot.maxZ - lot.minZ).rotateX(-Math.PI / 2), lotMat);
    lotMesh.position.set((lot.minX + lot.maxX) / 2, ROAD_LIFT, (lot.minZ + lot.maxZ) / 2); lotMesh.receiveShadow = true; this.root.add(markMountain(lotMesh));
    const lineMat = new THREE.MeshLambertMaterial({ color: '#e8e4da', polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    for (const [s0, s1] of [hill.slots, hill.summitSlots]) {
      if (s0 && s1) {
        // 兩格之間與兩側的分隔線，沿車身方向
        const along = { x: Math.sin(s0.heading), z: Math.cos(s0.heading) };
        const side = { x: s1.x - s0.x, z: s1.z - s0.z };
        for (const k of [-0.5, 0.5, 1.5]) {
          const line = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 2).rotateX(-Math.PI / 2), lineMat);
          const x = s0.x + side.x * k, z = s0.z + side.z * k;
          line.position.set(x, (leisureHeight(this.layout, { x, z }) ?? ROAD_LIFT) + 0.004, z);
          line.rotation.y = Math.atan2(along.x, along.z);
          this.root.add(markMountain(line));
        }
      }
    }
    // 郊區群組已經拿掉（重建）就不種了，不然沒人釋放
    void loadNature().then(kit => { if (kit && this.root.parent?.parent) this.plantMountain(kit); });
  }
  // 針葉林與岩石：固定種子撒點，避開路面兩側、停車場與山頂平台（只畫不擋）；模型載好才種
  private plantMountain(kit: Record<NatureModel, NaturePart[]>) {
    const { pines: spots, rocks } = mountainPlantSpots(this.layout); // 2D 照同一份畫像素樹（pixel/treesPixel.ts）
    const place = (parts: NaturePart[], list: MountainPlant[], height: number, trees = false) => {
      if (!list.length) return;
      const box = new THREE.Box3();
      for (const part of parts) { part.geo.computeBoundingBox(); box.union(part.geo.boundingBox!); }
      const k = height / Math.max(0.001, box.max.y - box.min.y);
      const m = new THREE.Matrix4();
      for (const part of parts) {
        const mesh = new THREE.InstancedMesh(part.geo.clone(), new THREE.MeshLambertMaterial({ color: part.color }), list.length);
        list.forEach((q, i) => {
          // 往下埋一點，坡上的樹不會一邊懸空
          m.compose(new THREE.Vector3(q.x, q.y - 0.15 - box.min.y * k * q.s, q.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), q.r), new THREE.Vector3(k * q.s, k * q.s, k * q.s));
          mesh.setMatrixAt(i, m);
        });
        mesh.castShadow = true; mesh.receiveShadow = true;
        if (trees) markTreeInstances(mesh, list);
        this.root.add(markPixelTree(mesh)); // 松樹、岩石都由像素物件替代
      }
    };
    place(kit.pine, spots, 4.2, true); // 約 16 公尺高的松樹
    place(kit.rock, rocks, 1.1);
  }
  private disc(g: THREE.Group, color: string, rx: number, rz: number, y: number) {
    const points = Array.from({ length: 65 }, (_, i) => {
      const a = i / 64 * Math.PI * 2, rough = 1 + 0.035 * Math.sin(a * 5) + 0.025 * Math.cos(a * 7);
      return new THREE.Vector2(Math.cos(a) * rx * rough, Math.sin(a) * rz * rough);
    });
    const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(points)).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color }));
    m.position.y = y; m.receiveShadow = true; g.add(m);
  }
  private box(g: THREE.Group, color: string, w: number, h: number, d: number, x: number, y: number, z: number) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color })); m.position.set(x, y, z); m.receiveShadow = true; g.add(m); return m;
  }
  private cylinder(g: THREE.Group, color: string, r: number, h: number, x: number, y: number, z: number) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 40), new THREE.MeshLambertMaterial({ color })); m.position.set(x, y, z); g.add(m); return m;
  }
  private sphere(g: THREE.Group, color: string, r: number, x: number, y: number, z: number) {
    const m = new THREE.Mesh<THREE.SphereGeometry, THREE.Material>(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshLambertMaterial({ color })); m.position.set(x, y, z); g.add(m); return m;
  }
  pixelFigures() {
    return [...(this.crowd?.pixelFigures() ?? []), ...(this.host ? [{id:'spring-host',kind:'host' as const,source:this.host.root,down:false}] : [])];
  }
  crowdTargets() { return this.crowd?.targets() ?? []; }
  hitCrowd(id: number) { return this.crowd?.hit(id) ?? false; }
  crowdSnapshot() { return this.crowd?.life.snapshot() ?? []; }
  applyCrowd(data: unknown) { this.crowd?.life.apply(data); }
  setCount(count: number) {
    this.crowd?.setCount(count);
  }
  update(t: number, player?: Point & { y?: number }) {
    this.host?.update(t, player);
    if (this.boardMarker) {
      const at = this.boardMarker.getWorldPosition(new THREE.Vector3());
      const d = player ? Math.min(...this.boardLights.map(({ sign }) => { const p = sign.getWorldPosition(new THREE.Vector3()); return Math.hypot(player.x - p.x, player.z - p.z); })) : Infinity;
      this.boardMarker.visible = d <= 8 && (!player?.y || Math.abs(player.y - at.y) < 2);
      this.boardMarker.element.textContent = d <= 1.0 ? 'E 看傳聞 · 留一則職場八卦' : '↓ 傳聞板 · 靠近後按 E 看傳聞／留紙條';
    }
    for (const { light, sign } of this.boardLights) {
      const at = sign.getWorldPosition(new THREE.Vector3());
      const near = player ? Math.hypot(player.x - at.x, player.z - at.z) : Infinity;
      const target = near < 3 ? 0.45 : 0.12;
      light.intensity += (target - light.intensity) * 0.08;
    }
    this.steam.forEach((m, i) => {
      const k = (t * 0.24 + i / 14) % 1;
      m.position.set(Math.sin(i * 2.4 + t * 0.15) * 3.8, 0.7 + k * 3.5, Math.cos(i * 2.4) * 3.8);
      m.scale.setScalar(0.5 + k * 1.8); (m.material as THREE.MeshBasicMaterial).opacity = Math.sin(k * Math.PI) * 0.2;
    });
    this.crowd?.update(t);
  }
}

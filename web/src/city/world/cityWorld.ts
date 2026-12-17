import { slideSeaBodies, type SeaBody } from '../swimCollision';
import { seaSurfaceAt } from '../seaSurface';
import { swimSink, type SwimState } from '../swimming';
import { DECK_Y, deckOn } from '../bikeway';
import { inOffice } from '../office';
import { costcoDeckY, costcoStepBlocked, homeYardY, homeFloorY, onHome, costcoGroundBox, costcoRoofBoxes, COSTCO_WALL_H, homeBoxes, type Home } from '../costco';
import { type Gondola } from '../gondola';
import { mountainGround, mountainPaved } from '../mountain';
import { insideBox, leisureHeight, springBlocked, leisureAt, type LeisureLayout } from '../leisure';
import { keepAboard, onQuay, portOf, quayFloor, shipFloor } from '../port';
import { ROOM_Y, roomAt } from '../warshipRooms';
import { type Series } from '../futureCity';
import { FLOOR_HEIGHT } from '../model';
import type { Building, CityLayout } from '../layout';
import { inHall } from '../garageHall';
import { grow, PLAYER_RADIUS, type Box, type Point } from '../walk';
import { roofHeight } from '../parachute';
import { inTrench, inUnderNode, UNDER_DEPTH, underpassHeight, type Underpass } from '../underpass';
import { onPier, pierY, SEA_Y, type Pier } from '../pier';
import { RUBBLE } from '../collapse';
import { highwayHeight, keepOnRoad, type Highway } from '../highway';
import { inSea, inShallow, keepAshore, groundUnder, onSuburb, pushOntoSuburb, suburbHeight, tooSteep, underLowDeck, plazaAt, siteBoxes, type Ground, type Suburbs } from '../suburbs';
import { type Rail } from '../rail';

export const inBox = (p: Point, b: Box, pad: number) => p.x > b.minX - pad && p.x < b.maxX + pad && p.z > b.minZ - pad && p.z < b.maxZ + pad;
export const PLATE_TOP = 0.05; // 街區人行道的高度（約 19 公分，跟真的路緣差不多；太高走在路上像站在溝裡）
export const EYE_HEIGHT = 0.43;
export const RAISED = 0.15; // 腳下高過這個、而且是高架路面：算在匝道或橋面上（照 keepOnRoad 留在路面上）
const HELI_RADIUS = 0.3; // 算腳下有沒有建築時機身多寬（太大的話貼著建築降落會停在半空）
export const BED_HALF = 0.65; // 道床半寬（addRail 畫 1.3 寬）：月台邊跳下軌道後走得到的範圍
export const RAIL_PIER = 0.36; // 鐵路橋墩柱寬（addRail）
export const RAIL_DECK = 0.24; // 道床在軌面下多厚（addRail）
export const MONORAIL_HALF = 0.41;
export const MONORAIL_DEPTH = 0.4;
export const SUSPENDED_BEAM_Y = 1.14; // 相對車廂原點的懸吊軌梁中心
export const SUSPENDED_BEAM_H = 0.18;
export const RAIL_TOP = 0.1; // 鋼軌頂在軌面上多高
export const DECK_LEVEL = 0.6; // 腳下高過這個就是在高架上（地面約 0、人行道 0.05、環線 1.2、橫貫線 2.6）

export function feetY(eyeY: number, jumpY: number) {
  return eyeY - EYE_HEIGHT - jumpY;
}

/** 城市重建時建立一份新的幾何資料；動態阻擋物由場景在同一份資料上更新。 */
export class WorldGeometry {
  downtownBuilding: Building | undefined;
  futureSet = new Map<string, Series>(); // AI 城換成系列模組的工單建築（S227）
  suburbs: Suburbs | null = null;
  leisure: LeisureLayout | null = null;
  hallSolids: { box: Box; top: number }[] = []; // 市政大樓與夜店的柱狀碰撞（空中用；地面照 cityHallBlockers）
  home: Home | null = null; // 市區住家（S160）
  gondola: Gondola | null = null;
  cityArea: Box | null = null; // 城市（含外圍道路）範圍；郊區、高架另外判斷
  walkBoxes: Box[] = []; // 建築加上停著的車
  buildingBoxes: Box[] = [];
  propBoxes: Box[] = [];
  camBoxes: Box[] = [];
  driveBoxes: Box[] = []; // 建築與街道家具，沒加半徑（開車時照車頭方向加上車身外框）
  walkArea: Box | null = null;
  highway: Highway | null = null; // 環城高架（S35）；城市太小時沒有
  unders: Underpass[] = [];
  underWalls = { surface: [] as Box[], under: [] as Box[] };
  walkBoxesUnder: Box[] = []; // 下層走路擋人的方框（walkBoxes 換成下層的牆）
  pier: Pier | null = null;
  rail: Rail | null = null;
  branch: Rail | null = null;

  constructor(readonly layout: CityLayout | null = null) {}

  updateCollisionBoxes({ gates = [], parked, poolDoor, pigPenFence, laborBoxes, baseParked, bouncers }: {
    gates?: readonly Box[];
    parked: readonly Box[];
    poolDoor: readonly Box[];
    pigPenFence: readonly Box[];
    laborBoxes: readonly Box[];
    baseParked: readonly Box[];
    bouncers: readonly Box[];
  }) {
    const r = { x: PLAYER_RADIUS, z: PLAYER_RADIUS };
    const { buildingBoxes, propBoxes, underWalls, suburbs, home, rail, branch, leisure } = this;
    this.walkBoxes = [...buildingBoxes, ...propBoxes, ...grow([...gates], r), ...poolDoor, ...pigPenFence, ...laborBoxes, ...parked, ...grow(underWalls.surface, r), ...baseParked, ...bouncers];
    this.walkBoxesUnder = [...buildingBoxes, ...propBoxes, ...poolDoor, ...parked, ...grow(underWalls.under, r)];
    // 鏡頭避開建築與停車，穿過路燈桿及樹幹。
    this.camBoxes = [...buildingBoxes, ...laborBoxes, ...parked, ...(suburbs ? siteBoxes(suburbs, PLAYER_RADIUS, 'camera') : []),
      ...homeBoxes(home, PLAYER_RADIUS, 'camera', true), ...poolDoor, ...(rail?.towers ?? []), ...(branch?.towers ?? []), ...(leisure?.cafe.walls ?? [])];
  }
}

/** 只讀地形與碰撞查詢，與場景的輸入、渲染和載具狀態無關。 */
export class CityWorld {
  private roofTops = new WeakMap<Building, number>();

  constructor(
    private readonly geometry: WorldGeometry,
    private readonly collapses: Pick<ReadonlySet<string>, 'has'>,
    private readonly stump: (b: Building) => number | undefined = () => undefined, // 被斬斷剩幾單位高（S250）
  ) {}

  get walkBoxes(): readonly Box[] { return this.geometry.walkBoxes; }
  get walkBoxesUnder(): readonly Box[] { return this.geometry.walkBoxesUnder; }
  get walkArea() { return this.geometry.walkArea; }
  get camBoxes(): readonly Box[] { return this.geometry.camBoxes; }
  get driveBoxes(): readonly Box[] { return this.geometry.driveBoxes; }
  get underWalls(): { readonly surface: readonly Box[]; readonly under: readonly Box[] } { return this.geometry.underWalls; }
  get buildingBoxes(): readonly Box[] { return this.geometry.buildingBoxes; }
  get cityArea() { return this.geometry.cityArea; }

  // 空中、頂樓擋人和鏡頭的方框：只有頂樓比 y 高的建築（藍圖樓層不算，飛得過矮房子）
  airBoxes(y: number): Box[] {
    const boxes: Box[] = [];
    for (const b of this.geometry.layout?.buildings ?? []) {
      if (!b.builtFloors || this.roofTop(b) <= y) continue;
      const h = b.size / 2 + PLAYER_RADIUS;
      boxes.push({ minX: b.x - h, maxX: b.x + h, minZ: b.z - h, maxZ: b.z + h });
    }
    for (const s of this.geometry.hallSolids) if (s.top > y) boxes.push(grow([s.box], { x: PLAYER_RADIUS, z: PLAYER_RADIUS })[0]!);
    return boxes;
  }

  // 同一份佈局沿用屋頂高度快取，倒塌中的瓦礫高度則即時計算。
  roofTop(b: Building) {
    if (this.collapses.has(b.key)) return this.groundAt(b) + (this.stump(b) ?? (b.builtFloors * FLOOR_HEIGHT) * RUBBLE); // 倒塌到重建好之前都當瓦礫（S63）
    if (b === this.geometry.downtownBuilding || this.geometry.futureSet.has(b.key)) return PLATE_TOP + b.builtFloors * FLOOR_HEIGHT;
    let y = this.roofTops.get(b);
    if (y === undefined) this.roofTops.set(b, (y = this.groundAt(b) + roofHeight(b, this.geometry.layout!)));
    return y;
  }

  landingFloor(p: Point) {
    let floor = this.groundAt(p);
    let roof: Building | null = null;
    for (const b of this.geometry.layout?.buildings ?? []) {
      const h = b.size / 2 + PLAYER_RADIUS;
      if (!b.builtFloors || Math.abs(p.x - b.x) > h || Math.abs(p.z - b.z) > h) continue;
      const top = this.roofTop(b);
      if (top <= floor) continue;
      floor = top;
      roof = b;
    }
    return { floor, roof };
  }

  buildingAbove(p: Point, y: number, pad: number) {
    return this.geometry.layout?.buildings.find(b => {
      const half = b.size / 2 + pad;
      return b.builtFloors > 0 && Math.abs(p.x - b.x) < half && Math.abs(p.z - b.z) < half && this.roofTop(b) > y;
    });
  }

  hitsHall(p: Point, y: number, pad: number) {
    return this.geometry.hallSolids.some(s => s.top > y && inBox(p, s.box, pad));
  }

  hitsAirport(p: Point, y: number, pad: number) {
    return !!this.geometry.highway?.airport?.blocks.some(block => block.height > y && inBox(p, block.box, pad));
  }

  // 直升機腳下最高的地面或屋頂（機身範圍內，藍圖樓層不算）
  heliFloor(p: Point & { y?: number }, climb?: number) {
    let top = this.groundAt(p, p.y); // 有高度的（手榴彈、直升機）照自己的高度選層（S39 橫貫線底下的街道）
    const under = (t: number) => climb === undefined || p.y === undefined || t <= p.y + climb;
    for (const b of this.geometry.layout?.buildings ?? []) {
      if (b.builtFloors <= 0) continue;
      const h = b.size / 2 + HELI_RADIUS;
      if (Math.abs(p.x - b.x) < h && Math.abs(p.z - b.z) < h && under(this.roofTop(b))) top = Math.max(top, this.roofTop(b));
    }
    for (const s of this.geometry.hallSolids) if (inBox(p, s.box, HELI_RADIUS) && under(s.top)) top = Math.max(top, s.top);
    return top;
  }

  // 飛機、直升機撞高架鐵路（S99，使用者回報飛機穿過柱子與軌道）：橋墩柱（柱頂以下）與道床（軌面下 RAIL_DECK 到軌面上 RAIL_TOP）。
  // 機身底在 y、高 top，pad 是機身半寬。shortcut: 市區柱頂伸向軌道的橫樑、高架站的月台與雨棚沒算，要準再照 addRail 的方塊算
  railHit(p: Point, y: number, top: number, pad: number) {
    for (const r of [this.geometry.rail, this.geometry.branch]) {
      if (!r) continue;
      const suspended = r.guideway === 'suspended';
      const beamOffset = suspended ? SUSPENDED_BEAM_Y : 0;
      const mono = r.guideway === 'monorail';
      const trackHalf = suspended ? 0.19 : mono ? MONORAIL_HALF : BED_HALF;
      const trackDepth = suspended ? SUSPENDED_BEAM_H / 2 : mono ? MONORAIL_DEPTH : RAIL_DECK;
      for (const q of r.pillars) if (y < q.y + beamOffset && Math.hypot(p.x - q.cx, p.z - q.cz) < RAIL_PIER / 2 + pad) return true;
      // 路線每 1 取一點，照最近的點量會多算最多半格寬
      for (const q of r.pts) if (q.y > 0 && y < q.y + beamOffset + RAIL_TOP && y + top > q.y + beamOffset - trackDepth && Math.hypot(p.x - q.x, p.z - q.z) < trackHalf + pad + 0.5) return true;
    }
    return false;
  }

  // 走路腳下的路面：地下道路口那格照在哪一層（groundAt 那格一律回地面）
  walkGround(p: Point, y: number, under: boolean, swim: SwimState) {
    if (this.floatingAt(p, y)) return seaSurfaceAt(this.geometry.suburbs!.beach!, p, Date.now() / 1000) - 0.08 - swimSink(swim);
    return under && this.underNodeAt(p) ? -UNDER_DEPTH : this.groundAt(p, y);
  }

  floatingAt(p: Point, y: number) {
    return this.swimmingAt(p, y) && !!this.geometry.suburbs && !inShallow(this.geometry.suburbs, p);
  }

  swimmingAt(p: Point, y: number) {
    return !!this.geometry.suburbs && inSea(this.geometry.suburbs, p) && y < SEA_Y + 0.5
      && !onQuay(this.port, p) && !(this.geometry.pier && onPier(this.geometry.pier, p)) && shipFloor(this.port, p, y) === null;
  }

  // 在不在高架、橫貫線上（S39，使用者回報開在高速公路上會撞到底下的車）：上面只跟同一層的人車碰，街上的建築、路燈、車流都在底下
  // 只看高度會把郊區山寺那座山（S38，高 HILL）也當成高架，山上的建築、停著的車都不擋，所以要那一點真的有高架路面
  onDeck(y: number, p: Point) {
    return y > DECK_LEVEL && !!this.geometry.highway && highwayHeight(this.geometry.highway, p, y) != null;
  }

  // 兩個高度是不是同一層（地下道往下的都當地面，那邊另外照 under 分）
  sameLevel(a: number, b: number) {
    return Math.abs(Math.max(0, a) - Math.max(0, b)) < DECK_LEVEL;
  }

  // 車的路面高度（S35）：高架、匝道、地下道（under 是在不在下層）、郊區（S38），其他地方 0（車照舊畫在 lift 高度，街區人行道那 19 公分不抬）；y 是腳下現在多高（選層）
  roadY(p: Point, under = false, y?: number) {
    if (y !== undefined && y < ROOM_Y + 20 && (inOffice(p) || inHall(p))) return ROOM_Y; // OFFICE 的辦公椅（S163）、展廳的車（S222），地圖底下
    return leisureHeight(this.geometry.leisure, p) ?? this.deckAt(p, y) ?? this.suburbHeightAt(p) ?? underpassHeight(this.geometry.unders, p, under) ?? 0;
  }

  // 高架路面高度（highwayHeight），但上面的路面比腳高一層時不算（人車在地面）（2026-11-03 起高架底下開得過去：
  // 只有橋面一層的地方 highwayHeight 會取它，車一鑽進橋面底下就被當成在橋面上、卡住）
  deckAt(p: Point, y?: number) {
    const h = this.roadHeightAt(p, y);
    // 地面那層到處都能去：上面的路面都比腳高一層時就是站在地上
    return h == null || y === undefined || h - y < DECK_LEVEL ? h : null;
  }

  // 軍港（S140；照沙灘快取，郊區換了自己跟著換）
  get port() {
    return this.geometry.suburbs ? portOf(this.geometry.suburbs) : null;
  }

  inCity(p: Point) {
    const city = this.geometry.cityArea;
    return !!city && p.x >= city.minX && p.x <= city.maxX && p.z >= city.minZ && p.z <= city.maxZ;
  }

  inCityMargin(p: Point, margin: number) {
    const city = this.geometry.cityArea;
    return !!city && inBox(p, city, margin);
  }

  insideHome(p: Point) {
    const home = this.geometry.home;
    return !!home && (inBox(p, home.box, 0) || inBox(p, home.garage, 0));
  }

  refugeAt(p: Point) {
    const site = leisureAt(this.geometry.leisure, p);
    return (site?.kind === 'spring' ? site.entry : null)
      ?? (this.geometry.suburbs ? plazaAt(this.geometry.suburbs, p)?.gate : null) ?? null;
  }

  sanctuaryAt(p: Point) {
    return leisureAt(this.geometry.leisure, p)?.kind === 'spring'
      || (!!this.geometry.suburbs && !!plazaAt(this.geometry.suburbs, p));
  }

  underNodeAt(p: Point) {
    return inUnderNode(this.geometry.unders, p);
  }

  trenchAt(p: Point) {
    return inTrench(this.geometry.unders, p);
  }

  roadHeightAt(p: Point, y?: number) {
    return this.geometry.highway ? highwayHeight(this.geometry.highway, p, y) : null;
  }

  suburbHeightAt(p: Point) {
    return this.geometry.suburbs ? suburbHeight(this.geometry.suburbs, p) : null;
  }

  leisureHeightAt(p: Point) {
    return leisureHeight(this.geometry.leisure, p);
  }

  moveBoxes(boxes: readonly Box[], feet: number, radius: number, dynamic: readonly Box[]) {
    const blockers = dynamic.length ? [...boxes, ...dynamic] : boxes;
    const costco = this.geometry.suburbs?.costco;
    if (!costco || feet < COSTCO_WALL_H - 0.8) return blockers;
    return [...blockers.filter(b => !costcoGroundBox(costco, b)), ...costcoRoofBoxes(costco, radius)];
  }

  // y：腳下現在多高（S39 高架下有交流道道路，同一個位置有兩層，取不高過腳下的那層）；沒給是最高那層（從上面掉下來的東西）
  groundAt(p: Point, y?: number) {
    const homeY = homeFloorY(this.geometry.home, p, y);
    if (homeY !== null) return homeY;
    const yardY = homeYardY(this.geometry.home, p); // 後院架高木平台、泳池池底（2026-11-20）
    if (yardY !== null) return yardY;
    const deck = costcoDeckY(this.geometry.suburbs?.costco ?? null, p, y);
    if (deck !== null) return deck;
    if (y !== undefined && y < ROOM_Y + 20 && (roomAt(p) || inOffice(p) || inHall(p))) return ROOM_Y; // 軍艦的房間（地圖底下，S147）、OFFICE（S162）
    const ship = shipFloor(this.port, p, y); // 軍艦舷梯、甲板（S140）：腳下夠高才站上去，底下涉水的照水底
    if (ship != null) return ship;
    const hw = this.deckAt(p, y);
    if (hw != null) return hw;
    const pier = this.geometry.pier && pierY(this.geometry.pier, p); // 碼頭棧板（S139）
    if (pier != null) return pier;
    if (deckOn(this.geometry.suburbs?.bikeway ?? null, p)) return DECK_Y; // 觀海平台（S158）：前段懸在沙灘坡上
    const quay = quayFloor(this.port, p); // 軍港水泥碼頭（S146）：蓋過底下的沙灘坡
    if (quay != null) return quay;
    const stop = this.geometry.gondola?.stops.find(s => Math.hypot(s.x - p.x, s.z - p.z) < 2.8);
    if (stop) return stop.y + 0.12;
    const leisure = leisureHeight(this.geometry.leisure, p);
    if (leisure !== null) return leisure;
    const sub = this.suburbHeightAt(p);
    if (sub != null) return sub;
    // 地下道坑道（S35；路口那格回地面，下層要另外照 roadY 算）
    const dip = underpassHeight(this.geometry.unders, p, false);
    if (dip != null) return dip;
    return this.onDistrict(p) ? PLATE_TOP : 0;
  }

  onDistrict(p: Point) {
    return !!this.geometry.layout?.districts.some((d) => p.x > d.x && p.x < d.x + d.width && p.z > d.z && p.z < d.z + d.depth);
  }

  // 能走、能開的地方（城市、高架與匝道、郊區平台；開車多郊區公路），出去了推回最近的一塊；m 是人或車的半寬
  keep(p: Point, m: number, walking: boolean, y: number, prev?: Point, swimBodies?: () => readonly SeaBody[]): Point {
    const s = this.geometry.suburbs;
    // 走在軍艦舷梯、甲板上（S140）：海上，不照 keepAshore 拉回岸邊；只能留在上面或從舷梯岸上那頭走下去
    const aboard = walking && prev ? keepAboard(this.port, p, prev, m, y) : null;
    if (aboard) return aboard;
    if (walking && s && inSea(s, p) && y < SEA_Y + 0.5) {
      p = slideSeaBodies(prev ?? p, p, swimBodies?.() ?? [], m);
    }
    // 行人可入海游泳；車輛仍擋在海岸線。
    if (s && !walking && !onQuay(this.port, p)) p = keepAshore(s, p, m, false);
    const c = this.geometry.cityArea!;
    // 溫泉（S122）：池子走得進去，池緣與石頭那一圈只有入口通道過得去；被擋時沿軸滑（同 moveWithin）
    if (walking && prev && springBlocked(this.geometry.leisure, p, m)) {
      const slide = [{ x: p.x, z: prev.z }, { x: prev.x, z: p.z }].find((q) => !springBlocked(this.geometry.leisure, q, m));
      return slide ?? { x: prev.x, z: prev.z };
    }
    if (this.geometry.leisure && prev && insideBox(this.geometry.leisure.mountain, prev) && !insideBox(this.geometry.leisure.mountain, p) && (leisureHeight(this.geometry.leisure, prev) ?? 0) > 0.5) return { x: prev.x, z: prev.z };
    // 八卦山的草坡也能開（S125 使用者要求開放，原本只走山路）：照郊區草地限速（paved 只認山路、停車場），護欄、樹不擋
    // 山寺的山壁、賽道土堤（S88）從側面上不去：不擋的話一步被墊上去，車被拋飛好幾十秒動不了（2026-11-05 使用者回報）
    if (s?.costco && prev && costcoStepBlocked(s.costco, p, y)) return { x: prev.x, z: prev.z };
    if (s && prev && tooSteep(s, p, y) && !(walking && this.swimmingAt(prev, y) && inSea(s, p))) return { x: prev.x, z: prev.z };
    // 地面那層不限範圍（2026-11-03 使用者要求：開放、只要不超出地圖最大範圍，走路開車都一樣；範圍由 moveWithin／drive 的 walkArea 夾）。
    // 在高架、匝道上（腳下是架高的路面）照 keepOnRoad，不然會從橋面邊開出去；地面那層只擋上面太低、鑽不過去的匝道
    const hw = this.geometry.highway;
    // 剛才在架高的路面上也算（只看新位置的話，從橋面、匝道沒有擋牆的邊開出去那一步腳下已經沒路面，會被放行掉到地面）
    const raised = !!hw && y > RAISED && (highwayHeight(hw, p, y) != null || (!!prev && highwayHeight(hw, prev, y) != null));
    if (!raised && onHome(this.geometry.home, p, m)) return p;
    if (s && !raised && (!(hw && underLowDeck(hw, p, m)) || onSuburb(s, p, m, walking))) return p;
    const base = hw
      ? keepOnRoad(hw, p, m, y, prev)
      : { x: Math.min(Math.max(p.x, c.minX + m), c.maxX - m), z: Math.min(Math.max(p.z, c.minZ + m), c.maxZ - m) };
    if (!s || raised || (base.x === p.x && base.z === p.z)) return base; // 在橋面上時底下的草地不算（不然開出橋面邊就掉下去）
    const alt = pushOntoSuburb(s, p, m, walking);
    return Math.hypot(alt.x - p.x, alt.z - p.z) < Math.hypot(base.x - p.x, base.z - p.z) ? alt : base;
  }

  // 車輪底下的郊外地面：郊區照 groundUnder；八卦山在郊區範圍外（groundUnder 回 null，原本被當成碎石不減速，使用者回報），山路以外都是草地
  wheelGround(p: Point, feet: number): Ground | 'field' | null {
    if (costcoDeckY(this.geometry.suburbs?.costco ?? null, p, feet) !== null) return null;
    const g = this.geometry.suburbs && groundUnder(this.geometry.suburbs, p);
    if (g) return g;
    if (!this.geometry.leisure || !insideBox(this.geometry.leisure.mountain, p) || mountainGround(this.geometry.leisure.hill, p) === null) return null;
    return this.geometry.suburbs && suburbHeight(this.geometry.suburbs, p) !== null ? null : 'grass'; // 接外環的連接路伸進山區那一小段是柏油
  }

  // 車輪壓在高架、匝道、交流道道路上（柏油，底下的草地不算；2026-11-03 使用者回報高架上被當草地限速）。
  // highwayHeight 在全都比腳高時回最低那層，所以要確定是腳下這層，不然高架底下的草地也被當成柏油
  paved(p: Point, y: number) {
    if (costcoDeckY(this.geometry.suburbs?.costco ?? null, p, y) !== null) return true;
    if (this.geometry.leisure && insideBox(this.geometry.leisure.mountain, p) && mountainPaved(this.geometry.leisure.hill, p)) return true;
    const h = this.roadHeightAt(p, y);
    return h != null && h <= y + DECK_LEVEL / 2;
  }
}

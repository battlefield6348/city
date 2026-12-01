import type { IssueStatus, IssueSummary, IssueType } from '@/api/issues';

// 城市佈局：純函式，同樣的資料一定排出同樣的城市（跟輸入順序無關），3D 場景只負責把它畫出來。
// 對應方式見設計文件「假設」：大型工作＝街區、Story / Task / Bug / Feature＝建築、點數＝樓層數（S178）、狀態＝外觀。

export type Stage = 'lot' | 'scaffold' | 'construction' | 'review' | 'done';

export const STAGE_BY_STATUS: Record<IssueStatus, Stage> = {
  todo: 'lot',
  idea: 'scaffold',
  in_progress: 'construction',
  in_review: 'review',
  done: 'done'
};

export const STAGE_LABELS: Record<Stage, string> = {
  lot: '空地（To Do）',
  scaffold: '鷹架（Idea）',
  construction: '施工中（In Progress）',
  review: '驗收中（In Review）',
  done: '完工（Done）'
};

export interface Building {
  key: string;
  summary: string;
  type: IssueType;
  status: IssueStatus;
  stage: Stage;
  // 所屬街區的單號；null 是「未分類」（沒有父層）
  districtKey: string | null;
  // 建築中心點（世界座標，地面 y = 0）
  x: number;
  z: number;
  // 總樓層 = 點數（1 點 1 層、小數無條件進位、沒估點或 0 點算 1 層、不封頂；S178 使用者決定）；To Do 是空地 0 層
  // 蓋好的樓層只看狀態：Done 整棟蓋好，其他整棟是藍圖樓層
  floors: number;
  builtFloors: number;
  // 占地邊長（樓層方塊的寬與深），每棟一樣是 BUILDING_SIZE（S178 起點數改表現在高度上）
  size: number;
  // 負責人的帳號 id（S35：屋頂用他的顏色）；null 是沒指派
  assignee: number | null;
}

export interface District {
  key: string | null;
  name: string;
  status: IssueStatus | null;
  // 左上角與尺寸（含街區內留白，不含外圍道路）
  x: number;
  z: number;
  width: number;
  depth: number;
  buildingCount: number;
  // 市政廣場（市中心預留給市政大樓的那塊，不是工單的街區）
  civic?: boolean;
}

// 道路中心線的一段：兩端都是路口中心，沿 x 或沿 z（x1 <= x2、z1 <= z2）
export interface RoadSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
}

// 路口：arms 是接了幾段路（2 轉角、3 丁字、4 十字）
export interface Intersection {
  x: number;
  z: number;
  arms: number;
}

// 紅綠燈的位置：axis 是它管哪個方向的車（東西向 ew、南北向 ns）
export interface SignalPost {
  x: number;
  z: number;
  axis: 'ew' | 'ns';
}

export interface CityLayout {
  districts: District[];
  buildings: Building[];
  // 路網：街區之間與整座城市外圍一圈的道路（寬 ROAD）
  roads: RoadSegment[];
  intersections: Intersection[];
  // 丁字與十字路口各兩座紅綠燈
  signals: SignalPost[];
  // 整座城市的範圍（以原點為中心）
  width: number;
  depth: number;
}

// 尺寸（世界單位）：一格放一棟，建築佔 CELL - GAP
export const CELL = 3;
export const BUILDING_SIZE = 2; // 每棟的占地
export const LOT_PAD = 0.4; // 地基比樓層每邊多出的總寬
export const PADDING = 1.5; // 街區內四周留白
export const ROAD = 3; // 街區之間的道路寬
export const ROADSIDE = ROAD / 2 + 0.25; // 從路中心線到路邊（斑馬線從這裡開始、路燈立在這裡）
const LAMP_SPACING = 7; // 路燈間距
const LAMP_START = ROADSIDE + 0.7 + 0.4; // 路口、斑馬線（深 0.7）之後才開始放路燈、畫虛線
const EMPTY_DISTRICT_CELLS = 1; // 沒有建築的街區也留一格空地
// 市政廣場：市中心預留 CIVIC_COLS × CIVIC_ROWS 格給市政大樓（使用者要求），路網照一般街區繞著它
export const CIVIC_KEY = 'civic';
export const CIVIC_NAME = '市政廣場';
const CIVIC_COLS = 5;
const CIVIC_ROWS = 4;

/** 樓層數：1 點 1 層，小數（0.5、2.5）無條件進位，沒估點或 0 點算 1 層；不封頂（S178 使用者決定） */
export const floorsOf = (points: number | null): number => Math.max(1, Math.ceil(points ?? 1));

const BUILDING_TYPES: IssueType[] = ['story', 'task', 'bug', 'feature'];

// 排好的街區（左上角，尚未移到以原點為中心）與一排排的街區（給路網用）
type Placed = { d: { key: string | null; list: IssueSummary[]; cols: number; width: number; depth: number }; x: number; z: number };
type Row = { z: number; depth: number; items: Placed[] };

const keyNumber = (key: string) => Number(key.slice(key.indexOf('-') + 1));

/** 街區格子由中心往外的順序 [欄, 列]：照離中心的距離，一樣遠照列、欄 */
export function centerOut(cols: number, rows: number): [number, number][] {
  const cx = (cols - 1) / 2;
  const cz = (rows - 1) / 2;
  const cells: [number, number][] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push([c, r]);
  const dist = ([c, r]: [number, number]) => (c - cx) ** 2 + (r - cz) ** 2;
  return cells.sort((a, b) => dist(a) - dist(b) || a[1] - b[1] || a[0] - b[0]);
}

export function layoutCity(issues: IssueSummary[]): CityLayout {
  const epics = issues.filter((i) => i.type === 'epic');
  const epicKeys = new Set(epics.map((e) => e.key));
  const buildingIssues = issues
    .filter((i) => BUILDING_TYPES.includes(i.type))
    .sort((a, b) => keyNumber(a.key) - keyNumber(b.key));

  // 依街區分組；父層不是這批資料裡的大型工作就歸「未分類」
  const groups = new Map<string | null, IssueSummary[]>(epics.map((e) => [e.key, []]));
  for (const i of buildingIssues) {
    const k = i.parent_key && epicKeys.has(i.parent_key) ? i.parent_key : null;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(i);
  }

  // 街區順序：建築多的在前；一樣多時依單號，「未分類」排在同數量的最後
  const order = [...groups.entries()].sort(([ka, a], [kb, b]) => {
    if (a.length !== b.length) return b.length - a.length;
    if (ka === null) return 1;
    if (kb === null) return -1;
    return keyNumber(ka) - keyNumber(kb);
  });

  // 每個街區排成接近正方形的格子
  const sized = order.map(([key, list]) => {
    const cells = Math.max(list.length, EMPTY_DISTRICT_CELLS);
    const cols = Math.ceil(Math.sqrt(cells));
    const rows = Math.ceil(cells / cols);
    return { key, list, cols, width: cols * CELL + PADDING * 2, depth: rows * CELL + PADDING * 2 };
  });

  const civic = { key: CIVIC_KEY, list: [], cols: CIVIC_COLS, width: CIVIC_COLS * CELL + PADDING * 2, depth: CIVIC_ROWS * CELL + PADDING * 2 };

  // 街區一排一排擺（shelf packing）；每排目標寬度取總面積開根號，讓整座城市接近正方形
  const totalArea = [...sized, civic].reduce((s, d) => s + (d.width + ROAD) * (d.depth + ROAD), 0);
  const targetWidth = Math.max(Math.sqrt(totalArea), ...sized.map((d) => d.width));
  const rows: Row[] = [];
  let x = 0;
  for (const d of sized) {
    let row = rows[rows.length - 1];
    if (!row || (x > 0 && x + d.width > targetWidth)) {
      x = 0;
      row = { z: 0, depth: 0, items: [] };
      rows.push(row);
    }
    row.items.push({ d, x, z: 0 });
    x += d.width + ROAD;
  }
  // 市政廣場插在中間那排的中間，後面的街區往右挪（沒有資料就沒有城市，也不蓋）；之後才一排排算 z
  const mid = rows[Math.floor((rows.length - 1) / 2)];
  if (mid) {
    const at = Math.ceil(mid.items.length / 2);
    const prev = mid.items[at - 1];
    mid.items.splice(at, 0, { d: civic, x: prev ? prev.x + prev.d.width + ROAD : 0, z: 0 });
    for (const p of mid.items.slice(at + 1)) p.x += civic.width + ROAD;
  }
  let z = 0;
  for (const r of rows) {
    r.z = z;
    r.depth = Math.max(...r.items.map((p) => p.d.depth));
    for (const p of r.items) p.z = z;
    z += r.depth + ROAD;
  }
  const placed = rows.flatMap((r) => r.items);
  const width = Math.max(...placed.map((p) => p.x + p.d.width), 0);
  const depth = Math.max(...placed.map((p) => p.z + p.d.depth), 0);
  // 整座城市移到以原點為中心
  const ox = -width / 2;
  const oz = -depth / 2;

  const epicByKey = new Map(epics.map((e) => [e.key, e]));
  const districts: District[] = [];
  const buildings: Building[] = [];
  for (const { d, x: dx, z: dz } of placed) {
    if (d === civic) {
      districts.push({ key: CIVIC_KEY, name: CIVIC_NAME, status: null, x: dx + ox, z: dz + oz, width: d.width, depth: d.depth, buildingCount: 0, civic: true });
      continue;
    }
    const epic = d.key ? epicByKey.get(d.key) : undefined;
    districts.push({
      key: d.key,
      name: epic ? epic.summary : '未分類',
      status: epic ? epic.status : null,
      x: dx + ox,
      z: dz + oz,
      width: d.width,
      depth: d.depth,
      buildingCount: d.list.length
    });
    // 高樓從街區中間往外排（2026-12-01 使用者要求）：樓層多的先挑離中心近的格子，一樣高照單號
    const cells = centerOut(d.cols, Math.round((d.depth - PADDING * 2) / CELL));
    const floorsOfIssue = (i: IssueSummary) => (i.status === 'todo' ? 0 : floorsOf(i.story_points)); // To Do 只有空地（使用者決定），開工後才照點數長出樓層
    const tallFirst = [...d.list].sort((a, b) => floorsOfIssue(b) - floorsOfIssue(a) || keyNumber(a.key) - keyNumber(b.key));
    tallFirst.forEach((i, idx) => {
      const [col, row] = cells[idx]!;
      const floors = floorsOfIssue(i);
      buildings.push({
        key: i.key,
        summary: i.summary,
        type: i.type,
        status: i.status,
        stage: STAGE_BY_STATUS[i.status],
        districtKey: d.key,
        x: dx + ox + PADDING + col * CELL + CELL / 2,
        z: dz + oz + PADDING + row * CELL + CELL / 2,
        floors,
        builtFloors: i.status === 'done' ? floors : 0,
        size: BUILDING_SIZE,
        assignee: i.assignee_id
      });
    });
  }

  const { roads, intersections } = roadNetwork(rows, width, ox, oz);
  const signals = signalPosts(intersections, roads, districts);
  return { districts, buildings, roads, intersections, signals, width, depth };
}

// 路網：每排上下各一條東西向的路（第一排上方、最後一排下方是外圍），左右外圍各一條南北向的路，
// 同一排相鄰街區之間是南北向的路、接到上下兩條東西向的路。座標都在路中心線上
function roadNetwork(
  rows: Row[],
  width: number,
  ox: number,
  oz: number
): { roads: RoadSegment[]; intersections: Intersection[] } {
  if (!rows.length) return { roads: [], intersections: [] };
  const ewZ = [-ROAD / 2, ...rows.map((r) => r.z + r.depth + ROAD / 2)];
  const edges = [-ROAD / 2, width + ROAD / 2];
  // 第 i 排街區之間南北向道路的 x
  const between = rows.map((r) => r.items.slice(0, -1).map((p) => p.x + p.d.width + ROAD / 2));

  const roads: RoadSegment[] = [];
  const seg = (x1: number, z1: number, x2: number, z2: number) =>
    roads.push({ x1: x1 + ox, z1: z1 + oz, x2: x2 + ox, z2: z2 + oz });
  for (let i = 0; i < rows.length; i++) {
    for (const ex of [...edges, ...between[i]!]) seg(ex, ewZ[i]!, ex, ewZ[i + 1]!);
  }
  // 東西向的路被接上來的南北向道路切成一段一段（上一排往下接、這一排往上接，還有左右外圍）
  ewZ.forEach((ez, k) => {
    const xs = [...new Set([...edges, ...(between[k - 1] ?? []), ...(between[k] ?? [])])].sort((a, b) => a - b);
    for (let j = 0; j + 1 < xs.length; j++) seg(xs[j]!, ez, xs[j + 1]!, ez);
  });

  const nodes = new Map<string, Intersection>();
  for (const r of roads) {
    for (const [px, pz] of [[r.x1, r.z1], [r.x2, r.z2]] as const) {
      const k = `${px},${pz}`;
      const node = nodes.get(k) ?? { x: px, z: pz, arms: 0 };
      node.arms++;
      nodes.set(k, node);
    }
  }
  return { roads, intersections: [...nodes.values()] };
}

const SIGNAL_INSET = ROAD / 2 + 0.3; // 紅綠燈離路口中心（沿兩個軸）多遠，剛好在路口轉角外

// 紅綠燈：丁字和十字路口各兩座，一座管東西向、一座管南北向，立在路口的轉角。
// 站在街區上的轉角優先，其次照對角順序；轉角可能落在隔壁路口的路上（兩排的南北向路剛好錯開一個路寬時很常見），那種不能用
function signalPosts(intersections: Intersection[], roads: RoadSegment[], districts: District[]): SignalPost[] {
  const inRoad = (x: number, z: number) =>
    roads.some((r) => x > r.x1 - ROAD / 2 && x < r.x2 + ROAD / 2 && z > r.z1 - ROAD / 2 && z < r.z2 + ROAD / 2);
  const onDistrict = (x: number, z: number) =>
    districts.some((d) => x > d.x && x < d.x + d.width && z > d.z && z < d.z + d.depth);
  const posts: SignalPost[] = [];
  for (const n of intersections) {
    if (n.arms < 3) continue;
    const corners = [[-1, -1], [1, 1], [1, -1], [-1, 1]]
      .map(([sx, sz]) => ({ x: n.x + sx! * SIGNAL_INSET, z: n.z + sz! * SIGNAL_INSET }))
      .filter((c) => !inRoad(c.x, c.z));
    const ranked = [...corners.filter((c) => onDistrict(c.x, c.z)), ...corners.filter((c) => !onDistrict(c.x, c.z))];
    const [a, b] = ranked;
    if (a) posts.push({ ...a, axis: 'ew' });
    if (b) posts.push({ ...b, axis: 'ns' });
  }
  return posts;
}

export interface LampPost {
  x: number;
  z: number;
  dx: number; // 橫桿往路面伸的方向
  dz: number;
}

/** 路燈：沿路每 LAMP_SPACING 一盞，立在靠城市中心那一側的路邊（同一條街各段都在同一側）；太短的路段放不下。場景畫、碰撞（S33）共用。 */
export function lampPosts(layout: CityLayout): LampPost[] {
  const lamps: LampPost[] = [];
  for (const r of layout.roads) {
    const ew = r.z1 === r.z2;
    const len = ew ? r.x2 - r.x1 : r.z2 - r.z1;
    const free = len - LAMP_START * 2;
    const side = (ew ? r.z1 : r.x1) > 0 ? -1 : 1;
    const count = Math.floor(free / LAMP_SPACING);
    for (let i = 1; i <= count; i++) {
      const t = LAMP_START + (free / (count + 1)) * i;
      const across = side * ROADSIDE;
      lamps.push({ ...(ew ? { x: r.x1 + t, z: r.z1 + across } : { x: r.x1 + across, z: r.z1 + t }), dx: ew ? 0 : -side, dz: ew ? -side : 0 });
    }
  }
  return lamps;
}

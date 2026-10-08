import type { IssueStatus, IssueSummary, IssueType } from '@/api/issues';

// 城市佈局：純函式，同樣的資料一定排出同樣的城市（跟輸入順序無關），3D 場景只負責把它畫出來。
// 對應方式見設計文件「假設」：大型工作＝街區、Story / Task / Bug / Feature＝建築、子任務＝樓層、狀態＝外觀。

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
  scaffold: '鷹架（IDEA）',
  construction: '施工中（In Progress）',
  review: '驗收中（IN REVIEW）',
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
  // 總樓層 = 子任務數；沒有子任務時 To Do 是空地 0 層（使用者決定）、其他算 1 層
  // 蓋好的樓層 = Done 的子任務數（沒有子任務時 Done 才算 1）
  floors: number;
  builtFloors: number;
  // 占地邊長（樓層方塊的寬與深），依點數變化，見 buildingSize
  size: number;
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
}

export interface CityLayout {
  districts: District[];
  buildings: Building[];
  // 整座城市的範圍（以原點為中心）
  width: number;
  depth: number;
}

// 尺寸（世界單位）：一格放一棟，建築佔 CELL - GAP
export const CELL = 3;
export const BUILDING_SIZE = 2; // 沒填點數時的占地
export const LOT_PAD = 0.4; // 地基比樓層每邊多出的總寬
const PADDING = 1.5; // 街區內四周留白
const ROAD = 3; // 街區之間的道路寬
const EMPTY_DISTRICT_CELLS = 1; // 沒有建築的街區也留一格空地

// 點數對應占地（使用者決定用占地反映點數，高度已是子任務數）：0 點最小，13 點以上封頂；
// 用平方根，小點數之間也看得出差別。最大占地加上地基仍小於一格，相鄰建築不會碰在一起
const MIN_SIZE = 1.2;
const MAX_SIZE = 2.5;
const POINTS_CAP = 13;

export function buildingSize(points: number | null): number {
  if (points == null) return BUILDING_SIZE;
  return MIN_SIZE + (MAX_SIZE - MIN_SIZE) * Math.sqrt(Math.min(points, POINTS_CAP) / POINTS_CAP);
}

const BUILDING_TYPES: IssueType[] = ['story', 'task', 'bug', 'feature'];

const keyNumber = (key: string) => Number(key.slice(key.indexOf('-') + 1));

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

  // 街區一排一排擺（shelf packing）；每排目標寬度取總面積開根號，讓整座城市接近正方形
  const totalArea = sized.reduce((s, d) => s + (d.width + ROAD) * (d.depth + ROAD), 0);
  const targetWidth = Math.max(Math.sqrt(totalArea), ...sized.map((d) => d.width));
  const placed: { d: (typeof sized)[number]; x: number; z: number }[] = [];
  let x = 0;
  let z = 0;
  let rowDepth = 0;
  for (const d of sized) {
    if (x > 0 && x + d.width > targetWidth) {
      x = 0;
      z += rowDepth + ROAD;
      rowDepth = 0;
    }
    placed.push({ d, x, z });
    x += d.width + ROAD;
    rowDepth = Math.max(rowDepth, d.depth);
  }
  const width = Math.max(...placed.map((p) => p.x + p.d.width), 0);
  const depth = Math.max(...placed.map((p) => p.z + p.d.depth), 0);
  // 整座城市移到以原點為中心
  const ox = -width / 2;
  const oz = -depth / 2;

  const epicByKey = new Map(epics.map((e) => [e.key, e]));
  const districts: District[] = [];
  const buildings: Building[] = [];
  for (const { d, x: dx, z: dz } of placed) {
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
    d.list.forEach((i, idx) => {
      const col = idx % d.cols;
      const row = Math.floor(idx / d.cols);
      const total = i.children_total ?? 0;
      // 沒有子任務時 Done 才算蓋好 1 層
      let builtFloors = i.status === 'done' ? 1 : 0;
      if (total > 0) builtFloors = i.children_done ?? 0;
      buildings.push({
        key: i.key,
        summary: i.summary,
        type: i.type,
        status: i.status,
        stage: STAGE_BY_STATUS[i.status],
        districtKey: d.key,
        x: dx + ox + PADDING + col * CELL + CELL / 2,
        z: dz + oz + PADDING + row * CELL + CELL / 2,
        floors: total > 0 ? total : i.status === 'todo' ? 0 : 1,
        builtFloors,
        size: buildingSize(i.story_points)
      });
    });
  }

  return { districts, buildings, width, depth };
}

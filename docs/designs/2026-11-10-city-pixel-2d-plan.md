# S125 第 1 段：城市俯視 2D 像素模式（切換與城市基本畫面）實作計畫

> **給執行的 agent：** 必須用 superpowers:subagent-driven-development（建議）或 superpowers:executing-plans，一個任務一個任務做。步驟用核取方塊（`- [ ]`）追蹤。回覆一律繁體中文。**這個專案只在使用者說要 commit 時才 commit**，所以每個任務的結尾是「跑測試」，不是 commit。

**目標：** 城市頁右上角加一顆「2D／3D」按鈕。切到 2D 後，畫面變成從正上方往下看的像素城市：看得到地面、道路、工單建築、樹、自己和其他玩家，可以走路、點建築開工單、E 開單、聊天、標記。

**做法：** 新資料夾 `web/src/city/pixel/`。`PixelView` 自己帶一個 `THREE.Scene` 和正交鏡頭；切到 2D 時，`CityScene` 每幀改用 `renderer.render(pixel.scene, pixel.camera)` 畫，3D scene 照常模擬、只是不畫。CSS2D 標籤（單號招牌、名字、聊天泡泡、標記）仍然在 3D scene 裡，改用像素鏡頭投影，所以照常顯示。地面、道路、樹、建築在 `setLayout` 時烤成兩張 canvas 貼圖；人物是每人一片四邊形，換貼圖的 UV。點選建築時，把游標換算成地面座標再找所在的建築，不需要對 3D 模型做射線檢查。

**技術：** Vue 3、TypeScript、Three.js（`OrthographicCamera`、`CanvasTexture`、`NearestFilter`）、vitest、Playwright（scratchpad 裡的 node 腳本）。

**Spec：** `docs/designs/2026-11-10-city-pixel-2d.md`

---

## 檔案結構

| 檔案 | 職責 |
|---|---|
| `web/public/sprites/kenney-rpg-urban/tilemap_packed.png`、`License.txt` | 素材（CC0），27 欄 × 18 列、每格 16px、無間隔 |
| `web/src/city/pixel/viewPref.ts`（＋ test） | 讀寫 localStorage `iini.city.view` |
| `web/src/city/pixel/grid.ts`（＋ test） | 純計算：比例、縮放級距、像素對齊、面向、人物格號、屋頂拼圖表、找游標下的建築、影子長度 |
| `web/src/city/pixel/bake.ts` | 把佈局畫進 canvas：地面與道路、建築與樹、夜晚路燈光暈（要 DOM，用瀏覽器驗） |
| `web/src/city/pixel/PixelView.ts` | 像素 scene、正交鏡頭、跟隨／平移／縮放、人物、懸停框、螢幕座標換世界座標 |
| `web/src/city/pixel/CLAUDE.md` | 這一層的職責與慣例 |
| `web/src/city/CityScene.ts` | `setView2d`，以及在繪製、走路、點選、標記、進出城這幾處接上 2D |
| `web/src/views/CityView.vue` | 按鈕、記住設定、2D 的操作提示 |

座標慣例（整份計畫通用）：**1 個世界單位 = 素材 1 格 = 16 像素 × 縮放倍數**；畫面上方是世界 −z（北），右方是 +x（東）。

---

### 任務 1：放素材

**檔案：**
- 新增：`web/public/sprites/kenney-rpg-urban/tilemap_packed.png`
- 新增：`web/public/sprites/kenney-rpg-urban/License.txt`

- [ ] **步驟 1：從使用者下載的 zip 複製兩個檔案**

```bash
cd /home/ryan/projects/iini-city
d=$(mktemp -d) && unzip -q .screenshots/kenney_rpg-urban-pack.zip -d "$d"
mkdir -p web/public/sprites/kenney-rpg-urban
cp "$d/Tilemap/tilemap_packed.png" "$d/License.txt" web/public/sprites/kenney-rpg-urban/
file web/public/sprites/kenney-rpg-urban/tilemap_packed.png
```

預期：`PNG image data, 432 x 288`

---

### 任務 2：記住 2D／3D 設定

**檔案：**
- 新增：`web/src/city/pixel/viewPref.ts`
- 測試：`web/src/city/pixel/viewPref.test.ts`

- [ ] **步驟 1：寫會失敗的測試**

```ts
import { describe, expect, it } from 'vitest';
import { loadView, saveView } from './viewPref';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('viewPref', () => {
  it('沒存過是 3d', () => expect(loadView(memory())).toBe('3d'));
  it('存了 2d 讀回 2d', () => {
    const s = memory();
    saveView('2d', s);
    expect(loadView(s)).toBe('2d');
  });
  it('亂七八糟的值當 3d', () => {
    const s = memory();
    s.setItem('iini.city.view', 'x');
    expect(loadView(s)).toBe('3d');
  });
  it('讀寫丟例外（無痕、被擋）不炸', () => {
    const bad = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
    expect(loadView(bad)).toBe('3d');
    expect(() => saveView('2d', bad)).not.toThrow();
  });
});
```

- [ ] **步驟 2：跑測試，確認失敗**

執行：`cd web && npx vitest run src/city/pixel/viewPref.test.ts`
預期：FAIL，找不到 `./viewPref`

- [ ] **步驟 3：實作**

```ts
// 城市畫面用 2D 還是 3D（S125，給會 3D 暈的人）：存在這台瀏覽器，只影響自己的畫面
export type CityView = '2d' | '3d';
const KEY = 'iini.city.view';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

const local = (): Store | null => (typeof localStorage === 'undefined' ? null : localStorage);

export function loadView(store: Store | null = local()): CityView {
  try {
    return store?.getItem(KEY) === '2d' ? '2d' : '3d';
  } catch {
    return '3d';
  }
}

export function saveView(v: CityView, store: Store | null = local()) {
  try {
    store?.setItem(KEY, v);
  } catch {
    // 無痕模式寫不進去就只在這次有效
  }
}
```

- [ ] **步驟 4：跑測試，確認通過**

執行：`cd web && npx vitest run src/city/pixel/viewPref.test.ts`
預期：4 個測試都 PASS

---

### 任務 3：純計算 `grid.ts`

**檔案：**
- 新增：`web/src/city/pixel/grid.ts`
- 測試：`web/src/city/pixel/grid.test.ts`

- [ ] **步驟 1：寫會失敗的測試**

```ts
import { describe, expect, it } from 'vitest';
import type { Building } from '../layout';
import { buildingAt, charTile, facing, shadowPx, snap, stepZoom, ROOFS, ROOF_OF, PX } from './grid';

const b = (key: string, x: number, z: number, size = 2): Building =>
  ({ key, x, z, size, summary: '', type: 'task', status: 'todo', stage: 'lot', districtKey: null, floors: 0, builtFloors: 0, assignee: null });

describe('stepZoom', () => {
  it('往上、往下一級', () => {
    expect(stepZoom(1, 1)).toBe(2);
    expect(stepZoom(1, -1)).toBe(0.5);
  });
  it('到底就停', () => {
    expect(stepZoom(4, 1)).toBe(4);
    expect(stepZoom(0.25, -1)).toBe(0.25);
  });
  it('走路時最少 1 倍', () => {
    expect(stepZoom(1, -1, 1)).toBe(1);
    expect(stepZoom(0.5, 1, 1)).toBe(1);
  });
});

describe('snap', () => {
  it('對齊到螢幕整數像素', () => {
    expect(snap(0.51, 1)).toBeCloseTo(8 / PX);
    expect(snap(0.51, 2)).toBeCloseTo(16 / (PX * 2));
  });
});

describe('facing', () => {
  it('四個方向（北是 −z、畫面上方）', () => {
    expect(facing(0, -1, 'down')).toBe('up');
    expect(facing(0, 1, 'up')).toBe('down');
    expect(facing(1, 0, 'down')).toBe('right');
    expect(facing(-1, 0, 'down')).toBe('left');
  });
  it('斜走取比較大的那一軸', () => expect(facing(0.8, -0.3, 'down')).toBe('right'));
  it('沒動就維持原本的方向', () => expect(facing(0.0001, 0, 'left')).toBe('left'));
});

describe('charTile', () => {
  it('第一個人物：前、後、側', () => {
    expect(charTile(0, 'down', 0)).toEqual({ tile: 23, flip: false });
    expect(charTile(0, 'up', 0)).toEqual({ tile: 25, flip: false });
    expect(charTile(0, 'right', 0)).toEqual({ tile: 26, flip: false });
    expect(charTile(0, 'left', 0)).toEqual({ tile: 26, flip: true });
  });
  it('走路的格往下一列；人物每 3 列一個、6 個循環', () => {
    expect(charTile(0, 'down', 1).tile).toBe(50);
    expect(charTile(1, 'down', 0).tile).toBe(104);
    expect(charTile(6, 'down', 0).tile).toBe(23);
  });
});

describe('屋頂表', () => {
  it('五種狀態都有 3×3 拼圖', () => {
    for (const set of Object.values(ROOF_OF)) {
      expect(ROOFS[set]).toHaveLength(3);
      for (const row of ROOFS[set]) expect(row).toHaveLength(3);
    }
  });
});

describe('buildingAt', () => {
  const list = [b('A', 0, 0), b('B', 3, 0)];
  it('點在占地裡', () => expect(buildingAt(list, 0.9, -0.9)?.key).toBe('A'));
  it('點在空地', () => expect(buildingAt(list, 1.5, 0)).toBeNull());
  it('略過指定的（篩選掉的）', () => expect(buildingAt(list, 3, 0, new Set(['B'])) ).toBeNull());
});

describe('shadowPx', () => {
  it('越高越長、有上限', () => {
    expect(shadowPx(0)).toBe(0);
    expect(shadowPx(3)).toBe(6);
    expect(shadowPx(50)).toBe(16);
  });
});
```

- [ ] **步驟 2：跑測試，確認失敗**

執行：`cd web && npx vitest run src/city/pixel/grid.test.ts`
預期：FAIL，找不到 `./grid`

- [ ] **步驟 3：實作**

```ts
import type { Building, Stage } from '../layout';

// 2D 像素城市（S125）的純計算；素材是 Kenney RPG Urban Pack 的 tilemap_packed.png（27 欄 × 18 列、每格 16px）
export const PX = 16; // 1 世界單位畫幾個像素（縮放 1 倍時）
export const SHEET = { cols: 27, rows: 18, tile: 16 };
export const ZOOMS = [0.25, 0.5, 1, 2, 3, 4];
export const WALK_MIN_ZOOM = 1; // 走路、開車最少 1 倍；¼、½ 只有俯瞰能用

export function stepZoom(zoom: number, dir: 1 | -1, min = ZOOMS[0]!): number {
  const levels = ZOOMS.filter((z) => z >= min);
  const i = levels.findIndex((z) => z >= zoom);
  const at = i < 0 ? levels.length - 1 : i;
  // 目前比最低還小（從俯瞰的 ½ 走進城市）：直接拉到最低那級
  if (zoom < levels[0]!) return levels[0]!;
  return levels[Math.min(levels.length - 1, Math.max(0, at + dir))]!;
}

/** 世界座標對齊到螢幕整數像素，像素不會一半粗一半細。 */
export function snap(v: number, zoom: number) {
  const k = PX * zoom;
  return Math.round(v * k) / k;
}

export type Facing = 'down' | 'up' | 'left' | 'right';

/** 移動量換四方向（北是 −z，畫面上方）；幾乎沒動維持原本的。 */
export function facing(dx: number, dz: number, prev: Facing): Facing {
  if (Math.hypot(dx, dz) < 1e-3) return prev;
  if (Math.abs(dx) > Math.abs(dz)) return dx > 0 ? 'right' : 'left';
  return dz < 0 ? 'up' : 'down';
}

// 人物：6 個，各佔右邊 4 欄（23～26：前、前（另一款）、後、側）× 3 列（站、走 1、走 2）；左邊用側面左右翻
const CHAR_COL = { down: 0, up: 2, right: 3, left: 3 } as const;
export function charTile(char: number, f: Facing, frame: 0 | 1 | 2): { tile: number; flip: boolean } {
  const c = ((char % 6) + 6) % 6;
  return { tile: (c * 3 + frame) * SHEET.cols + 23 + CHAR_COL[f], flip: f === 'left' };
}

// 屋頂 3×3 拼圖（上、中、下三排的格號）；中間那排、那欄可以重複鋪到任何大小
export type RoofSet = 'gray' | 'beige' | 'blue' | 'red' | 'orange';
export const ROOFS: Record<RoofSet, number[][]> = {
  gray: [[8, 9, 10], [35, 36, 37], [62, 63, 64]],
  beige: [[89, 90, 91], [116, 117, 118], [143, 144, 145]],
  blue: [[170, 171, 172], [197, 198, 199], [224, 225, 226]],
  red: [[17, 18, 19], [71, 72, 73], [98, 99, 100]],
  orange: [[125, 126, 127], [179, 180, 181], [206, 207, 208]]
};
export const ROOF_OF: Record<Stage, RoofSet> = { lot: 'orange', scaffold: 'beige', construction: 'red', review: 'blue', done: 'gray' };

// 其他用到的格
export const TILE = { grass: 28, pavement: 36, asphalt: 440, crosswalk: 405, dash: 433, treeTop: 259, treeBottom: 286, barrier: 248, sign: 334 };

/** 世界點落在哪一棟的占地裡；skip 是篩選掉的單號（跟俯瞰點擊一樣穿過去）。 */
export function buildingAt(list: Building[], x: number, z: number, skip?: Set<string>): Building | null {
  for (const b of list) {
    if (skip?.has(b.key)) continue;
    if (Math.abs(x - b.x) <= b.size / 2 && Math.abs(z - b.z) <= b.size / 2) return b;
  }
  return null;
}

/** 屋頂往右下的影子幾像素（縮放 1 倍）：樓層越多越長，8 層封頂。 */
export function shadowPx(floors: number) {
  return Math.min(floors, 8) * 2;
}
```

- [ ] **步驟 4：跑測試，確認通過**

執行：`cd web && npx vitest run src/city/pixel/grid.test.ts`
預期：全部 PASS

---

### 任務 4：把城市烤成像素圖 `bake.ts`

**檔案：**
- 新增：`web/src/city/pixel/bake.ts`

這個檔案要 canvas，vitest（node 環境）跑不了，在任務 7 用瀏覽器驗。

- [ ] **步驟 1：實作**

```ts
import type { Building, CityLayout } from '../layout';
import { ROAD, ROADSIDE, lampPosts } from '../layout';
import { decorSpots } from '../decor';
import { ZEBRA_AT } from '../roadTiles';
import { PX, ROOFS, ROOF_OF, SHEET, TILE, shadowPx } from './grid';

const T = SHEET.tile;
const MARGIN = 4; // 城市外圍多畫幾個單位的草地

/** 烤出來的圖覆蓋的世界範圍（左上角與寬深，單位是世界單位）。 */
export interface BakeArea { x: number; z: number; width: number; depth: number }

export function bakeArea(layout: CityLayout): BakeArea {
  return { x: -layout.width / 2 - MARGIN, z: -layout.depth / 2 - MARGIN, width: layout.width + MARGIN * 2, depth: layout.depth + MARGIN * 2 };
}

function canvasFor(a: BakeArea) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(a.width * PX);
  c.height = Math.ceil(a.depth * PX);
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return { c, g };
}

const tileXY = (n: number) => [(n % SHEET.cols) * T, Math.floor(n / SHEET.cols) * T] as const;

function drawTile(g: CanvasRenderingContext2D, img: CanvasImageSource, n: number, x: number, y: number, rot90 = false) {
  const [sx, sy] = tileXY(n);
  if (!rot90) return g.drawImage(img, sx, sy, T, T, Math.round(x), Math.round(y), T, T);
  g.save();
  g.translate(Math.round(x) + T, Math.round(y));
  g.rotate(Math.PI / 2);
  g.drawImage(img, sx, sy, T, T, 0, 0, T, T);
  g.restore();
}

/** 一整塊用同一格重複鋪滿（像素座標）。 */
function fillTile(g: CanvasRenderingContext2D, img: CanvasImageSource, n: number, x: number, y: number, w: number, h: number) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  for (let yy = y; yy < y + h; yy += T) for (let xx = x; xx < x + w; xx += T) drawTile(g, img, n, xx, yy);
  g.restore();
}

/** 3×3 拼圖鋪成 w×h 像素：四角各取外側 8×8，四邊與中間重複鋪。 */
function drawNine(g: CanvasRenderingContext2D, img: CanvasImageSource, set: number[][], x: number, y: number, w: number, h: number) {
  const H = T / 2;
  const part = (n: number, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number) => {
    const [tx, ty] = tileXY(n);
    g.save();
    g.beginPath();
    g.rect(dx, dy, dw, dh);
    g.clip();
    for (let yy = dy; yy < dy + dh; yy += sh) for (let xx = dx; xx < dx + dw; xx += sw) g.drawImage(img, tx + sx, ty + sy, sw, sh, xx, yy, sw, sh);
    g.restore();
  };
  const [top, mid, bot] = set as [number[], number[], number[]];
  const iw = w - T;
  const ih = h - T;
  part(top[0]!, 0, 0, H, H, x, y, H, H);
  part(top[1]!, 0, 0, T, H, x + H, y, iw, H);
  part(top[2]!, H, 0, H, H, x + w - H, y, H, H);
  part(mid[0]!, 0, 0, H, T, x, y + H, H, ih);
  part(mid[1]!, 0, 0, T, T, x + H, y + H, iw, ih);
  part(mid[2]!, H, 0, H, T, x + w - H, y + H, H, ih);
  part(bot[0]!, 0, H, H, H, x, y + h - H, H, H);
  part(bot[1]!, 0, H, T, H, x + H, y + h - H, iw, H);
  part(bot[2]!, H, H, H, H, x + w - H, y + h - H, H, H);
}

/** 地面：草地、街區人行道、柏油路、中線虛線、路口斑馬線。路網沒變就不用重烤。 */
export function bakeGround(layout: CityLayout, img: CanvasImageSource) {
  const a = bakeArea(layout);
  const { c, g } = canvasFor(a);
  const px = (x: number) => (x - a.x) * PX;
  const pz = (z: number) => (z - a.z) * PX;
  fillTile(g, img, TILE.grass, 0, 0, c.width, c.height);
  for (const d of layout.districts) fillTile(g, img, TILE.pavement, px(d.x), pz(d.z), d.width * PX, d.depth * PX);
  const half = ROAD / 2;
  for (const r of layout.roads) fillTile(g, img, TILE.asphalt, px(r.x1 - half), pz(r.z1 - half), (r.x2 - r.x1 + ROAD) * PX, (r.z2 - r.z1 + ROAD) * PX);
  const nodes = new Map(layout.intersections.map((n) => [`${n.x},${n.z}`, n.arms]));
  for (const r of layout.roads) {
    const ew = r.z1 === r.z2;
    const len = ew ? r.x2 - r.x1 : r.z2 - r.z1;
    // 中線虛線：每 2 單位一段，路口附近不畫
    for (let s = ROADSIDE + 1; s < len - ROADSIDE - 1; s += 2) {
      const x = ew ? r.x1 + s : r.x1;
      const z = ew ? r.z1 : r.z1 + s;
      drawTile(g, img, TILE.dash, px(x) - T / 2, pz(z) - T / 2, !ew);
    }
    // 斑馬線：路段兩端接的是丁字或十字路口才畫，橫跨整條路寬
    for (const [end, sign] of [[0, 1], [len, -1]] as const) {
      const nx = ew ? r.x1 + end : r.x1;
      const nz = ew ? r.z1 : r.z1 + end;
      if ((nodes.get(`${nx},${nz}`) ?? 0) < 3) continue;
      const at = ew ? nx + sign * ZEBRA_AT : nz + sign * ZEBRA_AT;
      for (let k = -half + 0.5; k < half; k += 1) {
        if (ew) drawTile(g, img, TILE.crosswalk, px(at) - T / 2, pz(nz + k) - T / 2, true);
        else drawTile(g, img, TILE.crosswalk, px(nx + k) - T / 2, pz(at) - T / 2);
      }
    }
  }
  return { canvas: c, area: a };
}

export interface RoofLook { colors: Map<number, string>; dimmed: Set<string> }

/** 建築與樹：狀態、負責人顏色、篩選變淡一改就重烤（地面不用）。 */
export function bakeBuildings(layout: CityLayout, img: CanvasImageSource, look: RoofLook) {
  const a = bakeArea(layout);
  const { c, g } = canvasFor(a);
  const px = (x: number) => (x - a.x) * PX;
  const pz = (z: number) => (z - a.z) * PX;
  const tmp = document.createElement('canvas');
  const tg = tmp.getContext('2d')!;
  // 北邊的先畫，南邊的影子、樹冠才會蓋在上面
  const list = [...layout.buildings].sort((p, q) => p.z - q.z);
  for (const b of list) {
    const s = Math.max(T, Math.round(b.size * PX));
    const x = Math.round(px(b.x) - s / 2);
    const y = Math.round(pz(b.z) - s / 2);
    g.globalAlpha = look.dimmed.has(b.key) ? 0.3 : 1;
    const sh = shadowPx(b.floors);
    if (sh) {
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(x + sh, y + sh, s, s);
    }
    roof(tg, tmp, img, b, s, look.colors);
    g.drawImage(tmp, 0, 0, s, s, x, y, s, s);
    if (b.stage === 'lot') drawTile(g, img, TILE.sign, x + s / 2 - T / 2, y + s / 2 - T / 2);
    if (b.stage === 'construction') for (let k = 0; k + T <= s; k += T) drawTile(g, img, TILE.barrier, x + k, y + s - T / 2);
  }
  g.globalAlpha = 1;
  for (const t of decorSpots(layout)) {
    if (t.kind === 'planter') continue; // 花台第 1 段不畫
    drawTile(g, img, TILE.treeBottom, px(t.x) - T / 2, pz(t.z) - T * 0.75);
    drawTile(g, img, TILE.treeTop, px(t.x) - T / 2, pz(t.z) - T * 1.75);
  }
  return { canvas: c, area: a };
}

// 一棟的屋頂畫進 tmp（左上角 s×s）：完成的灰屋頂乘上負責人顏色，透明的邊角維持透明
function roof(tg: CanvasRenderingContext2D, tmp: HTMLCanvasElement, img: CanvasImageSource, b: Building, s: number, colors: Map<number, string>) {
  if (tmp.width < s) tmp.width = tmp.height = s;
  tg.imageSmoothingEnabled = false;
  tg.globalCompositeOperation = 'source-over';
  tg.clearRect(0, 0, tmp.width, tmp.height);
  drawNine(tg, img, ROOFS[ROOF_OF[b.stage]], 0, 0, s, s);
  const color = b.stage === 'done' && b.assignee !== null ? colors.get(b.assignee) : undefined;
  if (!color) return;
  tg.globalCompositeOperation = 'multiply';
  tg.fillStyle = color;
  tg.fillRect(0, 0, s, s);
  tg.globalCompositeOperation = 'destination-in';
  drawNine(tg, img, ROOFS.gray, 0, 0, s, s);
  tg.globalCompositeOperation = 'source-over';
}

/** 夜晚路燈的光暈：每盞一圈，整張用加亮疊在上面，透明度跟著夜色。 */
export function bakeGlow(layout: CityLayout) {
  const a = bakeArea(layout);
  const { c, g } = canvasFor(a);
  const r = 2.2 * PX;
  for (const l of lampPosts(layout)) {
    const x = (l.x + l.dx * 0.6 - a.x) * PX;
    const y = (l.z + l.dz * 0.6 - a.z) * PX;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(255,214,130,0.55)');
    grad.addColorStop(1, 'rgba(255,214,130,0)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return { canvas: c, area: a };
}
```

- [ ] **步驟 2：型別檢查**

執行：`cd web && npx vue-tsc --noEmit -p tsconfig.app.json`
預期：沒有錯誤（找不到這個 tsconfig 的話改跑 `npm run build`）

---

### 任務 5：像素畫面 `PixelView.ts`

**檔案：**
- 新增：`web/src/city/pixel/PixelView.ts`

- [ ] **步驟 1：實作**

```ts
import * as THREE from 'three';
import type { Building, CityLayout } from '../layout';
import { AVATARS, type Avatar } from '../avatars';
import { bakeBuildings, bakeGlow, bakeGround, type BakeArea, type RoofLook } from './bake';
import { PX, SHEET, WALK_MIN_ZOOM, ZOOMS, charTile, facing, snap, stepZoom, type Facing } from './grid';

const SHEET_URL = '/sprites/kenney-rpg-urban/tilemap_packed.png';
const FOLLOW_TAU = 0.03; // 鏡頭跟人的平滑（秒）；約 0.1 秒內追上，不會拖著跑
const WALK_FPS = 6;

/** 2D 要畫的一個人：自己是 −1。 */
export interface PixelChar { id: number; x: number; z: number; avatar: Avatar | null }

interface CharView { mesh: THREE.Mesh; tex: THREE.Texture; face: Facing; last: { x: number; z: number }; walkT: number }

const pixelTexture = (src: HTMLCanvasElement | HTMLImageElement) => {
  const t = src instanceof HTMLCanvasElement ? new THREE.CanvasTexture(src) : new THREE.Texture(src);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
};

const flat = (order: number, map: THREE.Texture, extra: THREE.MeshBasicMaterialParameters = {}) => {
  const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, ...extra });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m);
  mesh.renderOrder = order;
  return mesh;
};

/** 俯視 2D 像素城市（S125）：自己的 scene 與正交鏡頭，畫面上方永遠是北（−z）。 */
export class PixelView {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 500);
  zoom = 1;
  center = { x: 0, z: 0 };
  private size = { w: 1, h: 1 };
  private sheet: HTMLImageElement | null = null;
  private ready: Promise<void>;
  private ground: THREE.Mesh | null = null;
  private roofs: THREE.Mesh | null = null;
  private glow: THREE.Mesh | null = null;
  private roads = '';
  private chars = new Map<number, CharView>();
  private hover = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 0, -0.5), new THREE.Vector3(0.5, 0, 0.5), new THREE.Vector3(-0.5, 0, 0.5)]),
    new THREE.LineBasicMaterial({ color: '#ffffff', depthTest: false })
  );

  constructor() {
    this.scene.background = new THREE.Color('#5fb38f');
    this.camera.up.set(0, 0, -1);
    this.hover.renderOrder = 3;
    this.hover.visible = false;
    this.scene.add(this.hover);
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

  /** 換佈局、換屋頂顏色或篩選時重烤；路網沒變就不重烤地面。素材還沒載入時等它。 */
  async setCity(layout: CityLayout, look: RoofLook) {
    await this.ready;
    const img = this.sheet!;
    const roads = JSON.stringify(layout.roads);
    if (roads !== this.roads || !this.ground) {
      this.roads = roads;
      this.replace('ground', bakeGround(layout, img), 0);
      this.replace('glow', bakeGlow(layout), 1, { blending: THREE.AdditiveBlending, opacity: 0 });
    }
    this.replace('roofs', bakeBuildings(layout, img, look), 2);
  }

  private replace(slot: 'ground' | 'roofs' | 'glow', baked: { canvas: HTMLCanvasElement; area: BakeArea }, order: number, extra: THREE.MeshBasicMaterialParameters = {}) {
    const old = this[slot];
    if (old) {
      this.scene.remove(old);
      old.geometry.dispose();
      const m = old.material as THREE.MeshBasicMaterial;
      m.map?.dispose();
      m.dispose();
    }
    const mesh = flat(order, pixelTexture(baked.canvas), extra);
    const a = baked.area;
    mesh.scale.set(baked.canvas.width / PX, 1, baked.canvas.height / PX);
    mesh.position.set(a.x + baked.canvas.width / PX / 2, 0, a.z + baked.canvas.height / PX / 2);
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
  frame(dt: number, chars: PixelChar[], follow: { x: number; z: number } | null, walking: boolean, night: number) {
    if (walking && this.zoom < WALK_MIN_ZOOM) this.zoom = WALK_MIN_ZOOM;
    if (follow) {
      const k = 1 - Math.exp(-dt / FOLLOW_TAU);
      this.center.x += (follow.x - this.center.x) * k;
      this.center.z += (follow.z - this.center.z) * k;
    }
    const tone = 1 - 0.55 * night;
    for (const m of [this.ground, this.roofs]) (m?.material as THREE.MeshBasicMaterial | undefined)?.color.setRGB(tone, tone, tone * 1.08);
    if (this.glow) (this.glow.material as THREE.MeshBasicMaterial).opacity = night;
    this.drawChars(dt, chars);
    const k = PX * this.zoom;
    const hw = this.size.w / 2 / k;
    const hh = this.size.h / 2 / k;
    Object.assign(this.camera, { left: -hw, right: hw, top: hh, bottom: -hh });
    this.camera.updateProjectionMatrix();
    const cx = snap(this.center.x, this.zoom);
    const cz = snap(this.center.z, this.zoom);
    this.camera.position.set(cx, 100, cz);
    this.camera.lookAt(cx, 0, cz);
    this.camera.updateMatrixWorld();
  }

  private drawChars(dt: number, list: PixelChar[]) {
    const seen = new Set<number>();
    for (const c of list) {
      seen.add(c.id);
      let v = this.chars.get(c.id);
      if (!v) {
        const tex = pixelTexture(this.sheet!);
        tex.repeat.set(SHEET.tile / this.sheet!.width, SHEET.tile / this.sheet!.height);
        const mesh = flat(4, tex, { alphaTest: 0.5, transparent: false });
        this.scene.add(mesh);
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
      const { tile, flip } = charTile(Math.max(0, AVATARS.indexOf(c.avatar ?? AVATARS[0])), v.face, frame);
      const w = this.sheet!.width;
      const h = this.sheet!.height;
      const u = ((tile % SHEET.cols) * SHEET.tile) / w;
      const t = 1 - ((Math.floor(tile / SHEET.cols) + 1) * SHEET.tile) / h;
      v.tex.repeat.x = (flip ? -1 : 1) * (SHEET.tile / w);
      v.tex.offset.set(flip ? u + SHEET.tile / w : u, t);
      // 腳踩在人的位置：圖往北（畫面上方）挪半格
      v.mesh.position.set(c.x, 0, c.z - 0.5);
    }
    for (const [id, v] of this.chars) {
      if (seen.has(id)) continue;
      this.scene.remove(v.mesh);
      v.mesh.geometry.dispose();
      (v.mesh.material as THREE.Material).dispose();
      v.tex.dispose();
      this.chars.delete(id);
    }
  }

  dispose() {
    this.drawChars(0, []);
    for (const slot of ['ground', 'roofs', 'glow'] as const) {
      const m = this[slot];
      if (!m) continue;
      m.geometry.dispose();
      (m.material as THREE.MeshBasicMaterial).map?.dispose();
      (m.material as THREE.Material).dispose();
    }
    this.hover.geometry.dispose();
    (this.hover.material as THREE.Material).dispose();
  }
}
```

注意：`drawChars` 用到 `this.sheet!`，素材還沒載好時不能呼叫。所以 `frame` 最前面要擋一下：`if (!this.sheet) return;` 放在 `this.drawChars` 那行之前，只略過人物，鏡頭照常更新。

- [ ] **步驟 2：型別檢查**

執行：`cd web && npm run build`
預期：建置成功

---

### 任務 6：接進 `CityScene`

**檔案：**
- 修改：`web/src/city/CityScene.ts`

這裡的每一處都只在 `this.pixelOn` 為 true 時走新的路，3D 行為不變。

- [ ] **步驟 1：import 與欄位**

檔案開頭的 import 加：

```ts
import { PixelView, type PixelChar } from './pixel/PixelView';
import { buildingAt } from './pixel/grid';
```

在 `private pingWheel ...` 那行下面加：

```ts
  // 俯視 2D 像素模式（S125）：開著時每格改畫 pixel 的 scene，3D 照常模擬只是不畫；pointerAt 是游標在畫面上的位置（2D 的「準心」）
  private pixel: PixelView | null = null;
  private pixelOn = false;
  private pointerAt: { x: number; y: number } | null = null;
```

- [ ] **步驟 2：切換方法**（放在 `setDimmed` 前面）

```ts
  /** 切 2D／3D（S125）：人和車留在原地，只換鏡頭、畫法、輸入。 */
  setView2d(on: boolean) {
    if (on === this.pixelOn) return;
    this.pixelOn = on;
    if (on) {
      this.pixel ??= new PixelView();
      this.pixel.resize(this.container.clientWidth, this.container.clientHeight);
      const t = this.mode === 'walk' ? this.eye : this.controls.target;
      this.pixel.center = { x: t.x, z: t.z };
      this.rebakePixel();
      this.look.unlock();
      if (this.mode === 'choose') this.cancelChoose();
    }
    // 進出城的鏡頭飛行做到一半就直接落地
    const f = this.flight;
    if (f) {
      this.flight = null;
      this.camera.position.copy(f.to);
      this.camera.lookAt(f.toLook);
      f.done();
    }
    this.controls.enabled = !on && this.mode === 'orbit' && !this.following;
    if (this.hovered !== null) this.setHovered(null);
  }

  private rebakePixel() {
    if (this.pixelOn && this.pixel && this.layout) void this.pixel.setCity(this.layout, { colors: this.ownerColors, dimmed: this.dimmed });
  }
```

- [ ] **步驟 3：佈局、篩選、顏色變了就重烤**

在 `setLayout`、`setDimmed`、`setOwnerColors` 三個方法的最後一行各加一行 `this.rebakePixel();`。

- [ ] **步驟 4：繪製**

在 `loop` 裡，把

```ts
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
```

換成

```ts
    if (this.pixelOn && this.pixel) {
      const follow = this.mode === 'walk' ? this.eye : this.following ? this.peers.get(this.following.id)?.shown ?? null : null;
      this.pixel.frame(dt, this.pixelChars(), follow, this.mode === 'walk', this.nightShown);
      this.renderer.render(this.pixel.scene, this.pixel.camera);
      this.labels.render(this.scene, this.pixel.camera); // 招牌、名字、泡泡、標記照樣用 CSS2D，換鏡頭投影
    } else {
      this.renderer.render(this.scene, this.camera);
      this.labels.render(this.scene, this.camera);
    }
```

並在 `loop` 前面加：

```ts
  // 2D 要畫的人：自己（走路中、活著）與城裡的每個人；第 1 段開車的人也畫成人（車在第 2 段）
  private pixelChars(): PixelChar[] {
    const list: PixelChar[] = [];
    if (this.mode === 'walk' && this.dead === null) list.push({ id: -1, x: this.eye.x, z: this.eye.z, avatar: this.avatarName });
    for (const [id, p] of this.peers) list.push({ id, x: p.shown.x, z: p.shown.z, avatar: p.rigName });
    return list;
  }
```

`resize()` 最後加一行：`this.pixel?.resize(w, h);`

`dispose()` 裡加一行：`this.pixel?.dispose();`

- [ ] **步驟 5：走路方向照畫面**

在 `walk()` 裡，把

```ts
    const look = this.camera.getWorldDirection(new THREE.Vector3());
```

換成

```ts
    // 2D 的「前方」固定是畫面上方（北），W 往上、D 往右
    const look = this.pixelOn ? new THREE.Vector3(0, 0, -1) : this.camera.getWorldDirection(new THREE.Vector3());
```

- [ ] **步驟 6：準心改成游標**

`updateTarget()` 最前面加：

```ts
    if (this.pixelOn) {
      const w = this.pixelPoint();
      const b = w && Math.hypot(w.x - this.eye.x, w.z - this.eye.z) <= TARGET_RANGE ? this.pixelBuilding(w, true) : null;
      if ((b?.key ?? null) !== this.hovered) this.setHovered(b);
      return;
    }
```

並在它旁邊加兩個小方法：

```ts
  // 2D：游標指到的地面點；游標不在畫面上是 null
  private pixelPoint() {
    return this.pixel && this.pointerAt ? this.pixel.toWorld(this.pointerAt.x, this.pointerAt.y) : null;
  }

  // 2D：這點上的建築。dimmedBlocks 同 firstHit：true 時篩掉的那棟擋住（回 null），false 時穿過去
  private pixelBuilding(p: { x: number; z: number }, dimmedBlocks: boolean): Building | null {
    const list = this.layout?.buildings ?? [];
    const b = buildingAt(list, p.x, p.z);
    if (!b || !this.dimmed.has(b.key)) return b;
    return dimmedBlocks ? null : buildingAt(list, p.x, p.z, this.dimmed);
  }
```

`setHovered` 改成同時通知像素層，並且在 2D 時把浮框放在游標旁：

```ts
  private setHovered(b: Building | null) {
    this.hovered = b?.key ?? null;
    this.paint();
    this.pixel?.setHover(this.pixelOn ? b : null);
    const at = this.pixelOn && this.pointerAt ? this.pointerAt : { x: this.container.clientWidth / 2, y: this.container.clientHeight / 2 };
    this.events.hover(b, at.x, at.y);
  }
```

- [ ] **步驟 7：滑鼠：記位置、俯瞰拖曳平移與懸停、點建築開單、滾輪縮放**

`onMove` 最前面（`riteDrag` 判斷之後）加：

```ts
    const rect = this.container.getBoundingClientRect();
    this.pointerAt = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    if (this.pixelOn) {
      if (this.mode !== 'orbit') return;
      if (e.buttons & 1) {
        this.pixel!.pan(e.movementX, e.movementY);
        this.following && this.follow(null);
        return;
      }
      const w = this.pixelPoint();
      const b = w ? this.pixelBuilding(w, false) : null;
      if ((b?.key ?? null) !== this.hovered) this.setHovered(b);
      this.labels.domElement.style.cursor = b ? 'pointer' : 'grab';
      return;
    }
```

（`onMove` 下面原本的 `const rect = this.container.getBoundingClientRect();` 改用上面這個 `rect`，刪掉重複宣告。）

`onUp` 在 `if (e.button !== 0) return;` 那行之後、拖曳距離判斷之後加：

```ts
    if (this.pixelOn) {
      // 2D 不鎖游標；走路時點畫面沒有作用（E 開單），俯瞰點建築開工單
      if (this.mode === 'orbit') {
        const w = this.pixelPoint();
        this.events.pick((w && this.pixelBuilding(w, false)?.key) ?? null);
      }
      return;
    }
```

`onLeave` 最前面加：`this.pointerAt = null;`

`onRiteWheel` 最前面加：

```ts
    if (this.pixelOn) {
      e.preventDefault();
      this.pixel!.zoomBy(e.deltaY < 0 ? 1 : -1, this.mode === 'walk');
      return;
    }
```

`lockPointer()` 最前面加：`if (this.pixelOn) return; // 2D 不鎖游標`

- [ ] **步驟 8：進出城不飛鏡頭、Q 直接站到畫面中央**

`fly()` 最前面加：

```ts
    if (this.pixelOn) {
      // 2D 沒有鏡頭動畫：3D 鏡頭直接擺到終點（切回 3D 時是對的），馬上落地
      this.camera.position.copy(to);
      this.camera.lookAt(toLook);
      this.camera.fov = toFov;
      this.camera.updateProjectionMatrix();
      return done();
    }
```

`chooseLanding()` 把 `this.setMode('choose');` 換成：

```ts
    if (this.pixelOn) this.enterWalk(this.pixel!.center); // 站到畫面中央最近能走的地方（landingSpot 會推出建築）
    else this.setMode('choose');
```

`exitWalk()` 的 `fly(...)` 完成後會設 `controls.enabled = true`，2D 時要關掉：在 `exitWalk` 的 `fly` 回呼裡 `this.controls.enabled = true;` 改成 `this.controls.enabled = !this.pixelOn;`。

- [ ] **步驟 9：標記標在游標**

`pingPoint()` 第一行之後加：

```ts
    if (this.pixelOn) {
      const w = this.pixelPoint();
      if (!w || Math.hypot(w.x - this.eye.x, w.z - this.eye.z) > PING_RANGE) return null;
      return { x: w.x, y: 0, z: w.z };
    }
```

- [ ] **步驟 10：跑全部測試與建置**

執行：`cd web && npm test && npm run build`
預期：全部 PASS，建置成功

---

### 任務 7：`CityView` 按鈕與提示

**檔案：**
- 修改：`web/src/views/CityView.vue`

- [ ] **步驟 1：狀態與切換**（放在 `soundMuted` 旁邊）

```ts
import { loadView, saveView } from '@/city/pixel/viewPref';

// 俯視 2D 像素模式（S125，給會 3D 暈的人）：存在這台瀏覽器
const view2d = ref(loadView() === '2d');
function toggleView() {
  view2d.value = !view2d.value;
  saveView(view2d.value ? '2d' : '3d');
  scene.value?.setView2d(view2d.value);
}
```

在 `scene.value = new CityScene(...)` 之後（`setOwnerColors` 那行旁邊）加：

```ts
  if (view2d.value) scene.value.setView2d(true);
```

- [ ] **步驟 2：按鈕**（放在「聲音」按鈕前面；不限遊玩模式，俯瞰也能用）

```vue
          <n-button :theme-overrides="cityButtonTheme" size="small" :aria-pressed="view2d" data-testid="city-view" @click="toggleView">{{ view2d ? '畫面：2D' : '畫面：3D' }}</n-button>
```

- [ ] **步驟 3：2D 的提示**

「點一下繼續走」那個 `div` 的 `v-if` 最後加 `&& !view2d`。

行走提示改成依模式顯示：

```vue
            <span v-if="view2d" class="walk-hint">WASD／方向鍵移動 · Shift 跑步 · 滾輪 縮放 · F 上下車 · T 手機 · M 地圖 · E 開滑鼠指的工單 · Enter 聊天 · 按住 Alt 標記（G 問號 · B 前往這裡）</span>
            <span v-else class="walk-hint">（原本那段文字不變）</span>
```

- [ ] **步驟 4：跑測試與建置**

執行：`cd web && npm test && npm run build`
預期：全部 PASS（`architecture.test.ts` 也過），建置成功

---

### 任務 8：瀏覽器實測

**檔案：**
- 新增（scratchpad，不進 repo）：`/tmp/claude-1000/-home-ryan-projects-iini-city/4d7ff49c-d012-43b9-972e-894731370844/scratchpad/pixel2d.mjs`

- [ ] **步驟 1：起環境**

```bash
docker start iini-city-postgres-1; docker restart iini-city-api-1
cd /home/ryan/projects/iini-city/api && echo -n 'pw2d1234' | DATABASE_URL='postgres://iini:iini@localhost:15433/iini?sslmode=disable' go run ./cmd/admin -username px2d -name 像素測試
cd /home/ryan/projects/iini-city/web && VITE_PLAY_MODE=on VITE_API_ORIGIN=http://localhost:28081 ./node_modules/.bin/vite --port 5199 --strictPort   # 背景跑，記下 pid
```

- [ ] **步驟 2：寫測試腳本**

腳本要做的事，每一步都截圖到 `/home/ryan/projects/iini-city/.screenshots/px-*.png`：

1. 開兩個 browser context（A、B），都用 `px2d / pw2d1234` 登入，打開 `/city`，等 `[data-testid=city-loading]` 消失。
2. A 按 `[data-testid=city-view]`，按鈕文字變「畫面：2D」，截圖 `px-a-orbit.png`。
3. A 重新整理頁面，按鈕還是「畫面：2D」。
4. A 滑鼠移到一棟建築上，`.tip` 出現；點它，工單詳情面板打開；關掉。
5. A、B 都按 Q 進城。A 按住 W 0.8 秒，確認畫面中央附近的人物還在（鏡頭跟著），截圖 `px-a-walk.png`。
6. A 把滑鼠移到一棟建築（30 單位內）上、按 E，工單面板打開；關掉。
7. A 按 Enter、輸入「2d 你好」、Enter；B 的聊天區看得到。
8. A 把滑鼠移到地面、按 G；B 的畫面出現「?」標記，聊天區出現 A 打了問號。
9. B（3D）截圖 `px-b-3d.png`，看得到 A 的角色在城裡。
10. A 按 Tab、左鍵，`[data-testid=weapon-wheel]` 之類的武器輪盤沒有出現（第 1 段還不能用武器）。
11. A 再按一次 `[data-testid=city-view]` 切回 3D，按「點一下繼續走」可以繼續走，截圖 `px-a-back3d.png`。

Chromium 路徑：`~/.cache/ms-playwright/chromium-1200/chrome-linux64/chrome`，參數 `--use-angle=swiftshader --enable-unsafe-swiftshader`。

- [ ] **步驟 3：跑腳本，逐張看截圖**

執行：`cd /tmp/claude-1000/-home-ryan-projects-iini-city/4d7ff49c-d012-43b9-972e-894731370844/scratchpad && node pixel2d.mjs`

逐張用 Read 看截圖，檢查：
- 道路、斑馬線、屋頂、樹的位置跟 3D 一致
- 人物的方向對：往右走時臉朝右。如果是反的，把 `grid.ts` 的 `flip` 改成 `f === 'right'`，並同步改測試
- 像素清楚，沒有模糊

- [ ] **步驟 4：清理**

```bash
docker exec iini-city-postgres-1 psql -U iini -d iini -c "UPDATE users SET active=false, deleted_at=now() WHERE username='px2d'"
kill <vite 的 pid>
```

---

### 任務 9：文件

**檔案：**
- 新增：`web/src/city/pixel/CLAUDE.md`
- 修改：`web/src/city/CLAUDE.md`、`web/CLAUDE.md`（`public/` 那段加 `sprites/kenney-rpg-urban/`）、`docs/designs/2026-10-06-iini-city-design.md`（S125 進度表改成「第 1 段 DONE」）

- [ ] **步驟 1：`pixel/CLAUDE.md`**

````markdown
# web/src/city/pixel/

俯視 2D 像素城市（S125，給會 3D 暈的人；設計見 `docs/designs/2026-11-10-city-pixel-2d.md`）。

## 關鍵檔案

- `grid.ts`：純計算（有測試）。1 世界單位 = 素材 1 格 = 16px × 縮放；縮放級距 ¼～4（走路最少 1）；畫面上方是北（−z）；人物格號、屋頂 3×3 拼圖表（狀態 → 哪一套）、用到的其他格號都在這裡，換素材只改這個檔
- `bake.ts`：把佈局畫進 canvas。地面（路網沒變不重烤）、建築與樹（狀態、負責人顏色、篩選一變就重烤）、路燈光暈
- `PixelView.ts`：自己的 scene 與正交鏡頭；`frame()` 每格跟隨、夜色、畫人；`toWorld()` 螢幕座標換地面座標（2D 的點選、準心、標記都靠它）
- `viewPref.ts`：localStorage `iini.city.view`

## 慣例

- 3D 的 `CityScene` 照常模擬，2D 只是換一個 scene 與鏡頭畫；CSS2D 標籤留在 3D scene，用像素鏡頭投影
- `CityScene` 裡 2D 的分支一律看 `this.pixelOn`；新玩法要想清楚 2D 怎麼操作（游標當準心、不鎖游標）
- 貼圖一律 `NearestFilter`、不做 mipmap；鏡頭位置用 `snap()` 對齊整數像素
- 第 1 段 2D 還不能用武器（Tab、左鍵都要鎖游標）、開車只畫人，見設計文件的分段
````

- [ ] **步驟 2：上層 CLAUDE.md 各加一行**

`web/src/city/CLAUDE.md`：加一條「S125 俯視 2D 像素模式：`pixel/`（見該層 CLAUDE.md）；CityScene 用 `pixelOn` 分支，涵蓋繪製、走路方向、準心、點選、標記、進出城」。

`web/CLAUDE.md` 的 `public/` 說明：加上「2D 像素城市的素材 `public/sprites/kenney-rpg-urban/`（Kenney RPG Urban Pack，CC0，只放 `tilemap_packed.png`）」。

- [ ] **步驟 3：最後一次全部跑**

執行：`cd web && npm test && npm run build`
預期：全部 PASS，建置成功

---

## 不在這一段（後面的段落）

- 車和車流的像素圖、開車的鏡頭（第 2 段）
- 2D 用武器：游標瞄準換掉 `aimRay()`、Tab 與左鍵不需要鎖游標（第 3 段）
- 高架、郊區、機場、鐵路、直升機、飛機、賽道的 2D 畫法（第 4 段）；第 1 段走到這些地方時，地面只畫到城市範圍外 4 單位，外面是草地色

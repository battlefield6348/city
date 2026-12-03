// 賽博龐克城市的外觀（S225 第 6、7 項，純函式，不碰 Three.js）：
// 每棟蓋好的大樓外牆掛霓虹燈條、直立招牌、全息看板與 Quaternius Cyberpunk Game Kit 的招牌／冷氣／電視／天線，天上沿街道飛的飛行車。
// 只算位置，畫法在 cyberpunkModel.ts；主題的 neon 開著才用（cityThemes.ts）。
import { CELL, type Building, type CityLayout, type RoadSegment } from './layout';
import type { Box } from './walk';
import { DOOR_DIR, FLOOR_HEIGHT, MODELS, doorSide, pickModel, stackedSize, type Side } from './model';

/** cyberpunk-kit.glb 裡的節點名稱（License.txt 有清單） */
const KIT_SIGNS = ['Sign_1', 'Sign_2', 'Sign_3', 'Sign_4', 'Sign_Small_1', 'Sign_Small_2', 'Sign_Small_3'] as const;
const KIT_CORNERS = ['Sign_Corner_1', 'Sign_Corner_2', 'Sign_Corner_3'] as const;
const KIT_ACS = ['AC', 'AC_Side', 'AC_Stacked'] as const;
export const KIT_ROOF = ['Antenna_1', 'Antenna_2', 'TV_1', 'TV_2'] as const;
/** 地上的東西：照模型原點（桿子底）擺，不搬中心；路燈的燈臂朝 +z */
export const KIT_GROUND = ['Light_Street_1'] as const;
export type KitName = (typeof KIT_SIGNS)[number] | (typeof KIT_CORNERS)[number] | (typeof KIT_ACS)[number] | (typeof KIT_ROOF)[number] | (typeof KIT_GROUND)[number];

/** 直立招牌上的字（cyberpunkModel.ts 照索引畫） */
export const BLADE_TEXTS = ['拉麵', '網咖', '夜市', '義體', '電腦', '當舖', '旅館', '卡拉OK', '藥局', '電子', '修理', '酒吧', '24H', 'AI'] as const;
const NEON_COLORS = 3; // 2077 的招牌黃、青、警示紅（cyberpunkModel.ts 的 NEON）

/** 霓虹燈條：方塊中心與尺寸（y 從街區面算） */
export interface FacadePiece { x: number; y: number; z: number; w: number; h: number; d: number; color: number }
export type Neon = FacadePiece;
/** 直立招牌：垂直於外牆伸出去的一片，ry 照 three 的 rotateY（平面原本朝 +z） */
export interface Blade { x: number; y: number; z: number; ry: number; w: number; h: number; text: number; color: number }
/** 全息看板：貼在外牆前面一片，會閃、會捲 */
export interface Holo { x: number; y: number; z: number; ry: number; w: number; h: number; seed: number }
/** 套件模型：原點擺在 (x, y, z)，ry 讓模型正面朝外，s 等比縮放 */
export interface KitProp { kind: KitName; x: number; y: number; z: number; ry: number; s: number }

export const FACADE_COLORS = [0x626b70, 0x35555d, 0x8b6340] as const;

export interface CyberDecor { facades: FacadePiece[]; neons: Neon[]; blades: Blade[]; holos: Holo[]; props: KitProp[] }

/** 每棟固定的亂數（照單號），城市重建、別人電腦算出來都一樣 */
function rng(key: string) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const SIDES: Side[] = ['n', 'e', 's', 'w'];
const NEON_T = 0.025; // 燈條粗細
const BLADE_W = 0.24;
const KIT_SCALE = { sign: 0.55, ac: 0.36, roof: 0.6, corner: 0.5 };

/** 模型實際的外牆：半寬（x、z，已照轉向換過）、模型頂、屋頂面 */
export function footprint(b: Building, side: Side) {
  const p = pickModel(b, side);
  if (!p) return null;
  const m = MODELS[p.model]!;
  const turned = Math.abs(Math.sin(p.rotY)) > 0.5;
  const hx = (turned ? m.halfZ : m.halfX) * p.sx;
  const hz = (turned ? m.halfX : m.halfZ) * p.sz;
  return { hx, hz, top: b.builtFloors * FLOOR_HEIGHT, roof: stackedSize(p).roof * p.sy };
}

export function cyberDecor(layout: CityLayout): CyberDecor {
  const out: CyberDecor = { facades: [], neons: [], blades: [], holos: [], props: [] };
  const byKey = new Map(layout.districts.map((d) => [d.key, d]));
  for (const b of layout.buildings) {
    const d = byKey.get(b.districtKey);
    const door = d ? doorSide(b, d) : 's';
    const f = footprint(b, door);
    if (!f) continue;
    const r = rng(b.key);
    const floors = b.builtFloors;
    // 每一面：往外的方向 n、沿牆的方向 t、牆離中心多遠、半寬
    const face = (s: Side) => {
      const n = DOOR_DIR[s];
      const off = n.x ? f.hx : f.hz;
      return { n, t: { x: -n.z, z: n.x }, off, half: n.x ? f.hz : f.hx };
    };
    const at = (fc: ReturnType<typeof face>, u: number, gap: number) => ({ x: b.x + fc.n.x * (fc.off + gap) + fc.t.x * u, z: b.z + fc.n.z * (fc.off + gap) + fc.t.z * u });
    const faceRy = (fc: ReturnType<typeof face>) => Math.atan2(fc.n.x, fc.n.z);
    const pick = <T>(list: readonly T[]) => list[Math.floor(r() * list.length)]!;
    const others = SIDES.filter((s) => s !== door);
    const color = Math.floor(r() * NEON_COLORS);

    // 以樓高區分街邊店面、中型辦公樓與高樓的街道立面。
    // 門口上方保留通行高度，側牆裝飾從二樓起，避免佔用地面動線。
    const piece = (s: Side, u: number, y: number, width: number, height: number, depth: number, finish: number) => {
      const fc = face(s);
      const center = at(fc, u, depth * 0.4);
      out.facades.push({
        ...center, y, w: fc.n.x ? depth : width, h: height,
        d: fc.n.x ? width : depth, color: finish
      });
    };
    const front = face(door);
    // 門楣照明伸出牆面，保留門口與人行道的淨空。
    const entryLight = at(front, 0, floors <= 3 ? 0.186 : 0.036);
    const lightWidth = front.half * (floors <= 3 ? 1.55 : 0.9);
    out.neons.push({
      ...entryLight, y: 0.6,
      w: front.n.x ? NEON_T : lightWidth, h: NEON_T, d: front.n.x ? lightWidth : NEON_T,
      color: 0
    });
    if (floors <= 3) {
      piece(door, 0, 0.63, front.half * 1.76, 0.065, 0.22, 2);
      // 雨棚下的支肋貼在兩側，中央保留入口。
      for (const side of [-1, 1]) {
        piece(door, side * front.half * 0.74, 0.565, front.half * 0.14, 0.07, 0.16, 0);
      }
    } else if (floors <= 7) {
      for (const s of others) {
        const fc = face(s);
        for (let floor = 1; floor < floors; floor++) {
          const y = floor * FLOOR_HEIGHT + 0.12;
          piece(s, 0, y, fc.half * 1.68, 0.09, 0.15, 0);
          for (const side of [-1, 1]) {
            piece(s, side * fc.half * 0.65, y + 0.11, fc.half * 0.22, 0.13, 0.11, 1);
          }
        }
      }
    } else {
      for (const s of others) {
        const fc = face(s);
        const base = FLOOR_HEIGHT;
        for (const sign of [-1, 1]) {
          piece(s, sign * fc.half * 0.78, (base + f.roof) / 2, fc.half * 0.24, f.roof - base, 0.19, 1);
        }
      }
    }

    // 屋頂邊一圈燈條：在屋頂面（模型頂含屋頂上的機房，照它放會浮在半空）
    if (floors >= 2) {
      for (const s of SIDES) {
        const fc = face(s);
        const c = at(fc, 0, NEON_T / 2);
        const along = 2 * fc.half + NEON_T;
        out.neons.push({ x: c.x, y: f.roof - NEON_T / 2, z: c.z, w: fc.n.x ? NEON_T : along, h: NEON_T, d: fc.n.x ? along : NEON_T, color });
      }
    }
    // 正面兩個角一條直的燈條
    if (floors >= 4 && r() < 0.6) {
      const fc = face(door);
      for (const u of [-fc.half, fc.half]) {
        const c = at(fc, u, NEON_T / 2);
        out.neons.push({ x: c.x, y: f.roof / 2 + 0.1, z: c.z, w: NEON_T, h: f.roof - 0.2, d: NEON_T, color: (color + 1) % NEON_COLORS });
      }
    }
    // 直立招牌：垂直於外牆伸出去，貼著牆角
    if (floors >= 2) {
      const n = Math.min(3, 1 + Math.floor(floors / 4));
      for (let i = 0; i < n; i++) {
        const fc = face(i === 0 ? door : pick(SIDES));
        const h = Math.min(f.top - 0.5, 0.5 + r() * 0.5);
        if (h < 0.35) continue;
        const u = (r() < 0.5 ? -1 : 1) * Math.max(0, fc.half - 0.12);
        const c = at(fc, u, BLADE_W / 2 + 0.02);
        out.blades.push({ x: c.x, y: 0.4 + h / 2 + r() * Math.max(0, f.top - h - 0.6), z: c.z, ry: Math.atan2(fc.t.x, fc.t.z), w: BLADE_W, h, text: Math.floor(r() * BLADE_TEXTS.length), color: Math.floor(r() * NEON_COLORS) });
      }
    }
    // 電子看板面向街道，底部留在入口上方。
    if (floors >= 4 && r() < 0.78) {
      const fc = face(door);
      const w = 2 * fc.half * 0.82;
      const h = Math.min(w * (floors >= 8 ? 1.42 : 0.8), f.top * 0.36);
      const c = at(fc, 0, 0.04);
      out.holos.push({ x: c.x, y: Math.max(1.15, f.top * (0.38 + r() * 0.18)), z: c.z, ry: faceRy(fc), w, h, seed: Math.floor(r() * 1000) });
    }
    // 套件：門旁邊的招牌（門在正面中間，放中間會擋住門口）
    {
      const fc = face(door);
      const c = at(fc, (r() < 0.5 ? -1 : 1) * fc.half * (0.6 + r() * 0.2), 0.02);
      out.props.push({ kind: pick(KIT_SIGNS), x: c.x, y: Math.min(0.62, f.top - 0.15), z: c.z, ry: faceRy(fc), s: KIT_SCALE.sign });
    }
    // 側面、背面每幾層一台冷氣
    for (let fl = 1; fl < Math.min(floors, 16); fl++) {
      if (r() > 0.3) continue;
      const fc = face(pick(others));
      const c = at(fc, (r() - 0.5) * 1.4 * fc.half, 0.06);
      out.props.push({ kind: pick(KIT_ACS), x: c.x, y: fl * FLOOR_HEIGHT + 0.15, z: c.z, ry: faceRy(fc), s: KIT_SCALE.ac });
    }
    // 轉角招牌
    if (floors >= 3 && r() < 0.5) {
      const fc = face(door);
      const sgn = r() < 0.5 ? -1 : 1;
      const c = at(fc, sgn * fc.half, 0);
      out.props.push({ kind: pick(KIT_CORNERS), x: c.x, y: f.top * (0.4 + r() * 0.3), z: c.z, ry: faceRy(fc) + (sgn > 0 ? 0 : Math.PI / 2), s: KIT_SCALE.corner });
    }
    // 屋頂：天線、電視
    if (floors >= 2 && r() < 0.7) {
      const fc = face(door);
      const c = at(fc, (r() - 0.5) * fc.half, -fc.off * 0.5);
      out.props.push({ kind: pick(KIT_ROOF), x: c.x, y: f.roof, z: c.z, ry: faceRy(fc), s: KIT_SCALE.roof });
    }
  }
  return out;
}

/** 飛行車的航道：沿一整條街（同一直線的路段併起來）的正上方，兩端伸出城外 */
export interface SkyLane { x1: number; z1: number; x2: number; z2: number; y: number }
// 兩端伸出去多遠：超過俯瞰的霧（ORBIT_VIEW.fogFar 460），飛到盡頭繞回另一頭都在霧裡，看不到車憑空冒出來（2026-12-02 使用者：飛天車不要中途出現、延伸到地圖外）
export const SKY_MARGIN = 480;
export const FLYER_GAP = 48; // 同一條航道上平均隔多遠一台（2026-12-03 使用者：飛天車減少一點，原本 28）
export const FLYER_SPEED = 5;
const MIN_LANE = 12;
const MAX_LANES = 12;

export function skyLanes(roads: RoadSegment[]): SkyLane[] {
  const lines = new Map<string, { h: boolean; c: number; lo: number; hi: number }>();
  for (const r of roads) {
    const h = Math.abs(r.z1 - r.z2) < 1e-6;
    const c = h ? r.z1 : r.x1;
    const k = `${h ? 'h' : 'v'}${c.toFixed(2)}`;
    const [a, b] = h ? [r.x1, r.x2] : [r.z1, r.z2];
    const l = lines.get(k) ?? { h, c, lo: Infinity, hi: -Infinity };
    l.lo = Math.min(l.lo, a, b);
    l.hi = Math.max(l.hi, a, b);
    lines.set(k, l);
  }
  const long = [...lines.values()].filter((l) => l.hi - l.lo >= MIN_LANE).sort((a, b) => b.hi - b.lo - (a.hi - a.lo) || a.c - b.c);
  return long.slice(0, MAX_LANES).map((l, i) => {
    const y = 4.5 + (i % 4) * 1.1; // 交叉的航道錯開高度
    const lo = l.lo - SKY_MARGIN;
    const hi = l.hi + SKY_MARGIN;
    return l.h ? { x1: lo, z1: l.c, x2: hi, z2: l.c, y } : { x1: l.c, z1: lo, x2: l.c, z2: hi, y };
  });
}

/** 第 i 台車在航道上的位置：dir 1 從 1 往 2 飛、−1 反過來，各自靠右 0.45；飛到盡頭從另一頭再進來 */
export function flyerPose(lane: SkyLane, dir: 1 | -1, phase: number, t: number) {
  const dx = lane.x2 - lane.x1;
  const dz = lane.z2 - lane.z1;
  const len = Math.hypot(dx, dz);
  const s = (((t * FLYER_SPEED + phase * len) % len) + len) % len;
  const k = dir > 0 ? s / len : 1 - s / len;
  const ux = dx / len;
  const uz = dz / len;
  const side = 0.45 * dir; // 往行進方向的右邊（右手邊是 (−uz, ux) 乘方向）
  return {
    x: lane.x1 + dx * k - uz * side,
    z: lane.z1 + dz * k + ux * side,
    y: lane.y + Math.sin(t * 1.7 + phase * 20) * 0.08,
    heading: Math.atan2(ux * dir, uz * dir)
  };
}

// 通緝時附近的無人機離開航道圍到玩家頭上（2026-12-03 使用者：被通緝附近無人機燈光變紅藍並聚集到玩家身邊）
export const SWARM_MAX = 5;
export const SWARM_RADIUS = 80; // 多遠內的會被叫來
export const SWARM_IN = 3; // 飛過來要幾秒
export const SWARM_OUT = 4; // 沒通緝了飛回航道要幾秒

/** 挑最近的幾台（已經在追的優先留著，不會換來換去）；cands 是還在飛的 */
export function pickSwarm(cands: { i: number; x: number; z: number }[], at: { x: number; z: number }, keep: ReadonlySet<number>): Set<number> {
  const near = cands.map((c) => ({ i: c.i, d: Math.hypot(c.x - at.x, c.z - at.z) })).filter((c) => c.d <= SWARM_RADIUS || keep.has(c.i));
  near.sort((a, b) => Number(keep.has(b.i)) - Number(keep.has(a.i)) || a.d - b.d);
  return new Set(near.slice(0, SWARM_MAX).map((c) => c.i));
}

/** 圍在玩家頭上的第 k 台（共 n 台）：一圈慢慢轉、高低錯開，機頭朝玩家 */
export function swarmSlot(k: number, n: number, t: number, at: { x: number; y: number; z: number }) {
  const a = t * 0.45 + (k / Math.max(1, n)) * Math.PI * 2;
  const r = 3.6 + (k % 2) * 0.8;
  const x = at.x + Math.sin(a) * r;
  const z = at.z + Math.cos(a) * r;
  return { x, z, y: at.y + 3 + (k % 3) * 0.5 + Math.sin(t * 2 + k) * 0.12, heading: Math.atan2(at.x - x, at.z - z) };
}

export const FLYER_RESPAWN = 30; // 打下來的飛行車幾秒後回到航道
const FALL_G = 7;

/** 被打下來的飛行車（2026-12-02 使用者：飛天車要能打下來）：帶著航道速度往前甩、越轉越快往下掉，落到 ground 停住（landed） */
export function flyerFall(from: { x: number; y: number; z: number; heading: number }, age: number, ground: number) {
  const fallT = Math.sqrt((2 * Math.max(0, from.y - ground)) / FALL_G); // 落地的時間
  const a = Math.min(age, fallT);
  const glide = FLYER_SPEED * (1 - Math.exp(-a)); // 往前甩、越來越慢（積分 FLYER_SPEED·e^−t）
  return {
    x: from.x + Math.sin(from.heading) * glide,
    z: from.z + Math.cos(from.heading) * glide,
    y: Math.max(ground, from.y - 0.5 * FALL_G * a * a),
    heading: from.heading + a * (2 + a * 3),
    landed: age >= fallT
  };
}

/** 遠景巨型大樓（2026-12-02 使用者：照 2077 夜城的天際線）：郊區外框再往外 SKYLINE_GAP 排兩圈，海那邊不放；只是遠景，不擋人車、2D 不畫 */
export interface Tower { x: number; z: number; w: number; d: number; h: number }
export const SKYLINE_GAP = 14;
const SKYLINE_STEP = 16; // 沿外框每隔多遠一棟（再左右亂偏）
const SKYLINE_ROW = 20; // 第二圈再往外多遠（S227 使用者偏好同事原本的兩圈巨塔牆，照原樣保留）

export function skylineTowers(box: Box, sea: { out: { x: number; z: number }; sand: number } | null): Tower[] {
  const r = rng('skyline');
  const out: Tower[] = [];
  for (let row = 0; row < 2; row++) {
    const g = SKYLINE_GAP + row * SKYLINE_ROW;
    const b = { minX: box.minX - g, maxX: box.maxX + g, minZ: box.minZ - g, maxZ: box.maxZ + g };
    const edges: [number, number, number, number][] = [
      [b.minX, b.minZ, b.maxX, b.minZ],
      [b.maxX, b.minZ, b.maxX, b.maxZ],
      [b.maxX, b.maxZ, b.minX, b.maxZ],
      [b.minX, b.maxZ, b.minX, b.minZ]
    ];
    for (const [x1, z1, x2, z2] of edges) {
      const len = Math.hypot(x2 - x1, z2 - z1);
      for (let s = row * SKYLINE_STEP * 0.5; s < len; s += SKYLINE_STEP) {
        const k = (s + (r() - 0.5) * SKYLINE_STEP * 0.6) / len;
        const w = 6 + r() * 8;
        const d = 6 + r() * 8;
        // 往外推半個寬，裡圈的牆不壓到郊區外框
        const push = Math.max(w, d) / 2 + r() * 4;
        const x = x1 + (x2 - x1) * k + Math.sign(Math.round((z2 - z1) / len)) * push;
        const z = z1 + (z2 - z1) * k - Math.sign(Math.round((x2 - x1) / len)) * push;
        if (sea && x * sea.out.x + z * sea.out.z > sea.sand - 6) continue; // 沙灘、海那側不放
        out.push({ x, z, w, d, h: (row ? 70 : 40) + r() * (row ? 90 : 60) });
      }
    }
  }
  return out;
}

/** P0 樣本只佔一棟已完工且鄰街的真實工單。 */
export function downtownSample(layout: Pick<CityLayout, 'buildings' | 'districts'>): Building | undefined {
  let nearest = Infinity;
  let sample: Building | undefined;
  const districts = new Map(layout.districts.map((district) => [district.key, district]));
  for (const building of layout.buildings) {
    if (building.stage !== 'done' || building.builtFloors < 3 || building.builtFloors > 6) continue;
    const district = districts.get(building.districtKey);
    if (!district) continue;
    const distance = Math.min(building.x - district.x, district.x + district.width - building.x,
      building.z - district.z, district.z + district.depth - building.z);
    if (distance < nearest) {
      nearest = distance;
      sample = building;
    }
  }
  return sample;
}

/** 大樓之間的纜線、管線（2026-12-03 使用者：大樓之間加管線，要有碰撞）：pts 沿線每 SPAN_STEP 一點（世界座標，y 含街區面），r 是粗細 */
export interface Span { kind: 'cable' | 'pipe' | 'neon'; pts: { x: number; y: number; z: number }[]; r: number; color: number; minX: number; maxX: number; minZ: number; maxZ: number }
/** 外牆上直的粗管線：從地面到 top，擋人擋車 */
export interface WallPipe { x: number; z: number; r: number; top: number }
export interface CyberWires { spans: Span[]; pipes: WallPipe[] }

export const SPAN_STEP = 0.25;
const CABLE_R = 0.02;
const PIPE_R = 0.065;
const NEON_R = 0.022;
export const WALL_PIPE_R = 0.05;

/** 同街區相鄰（隔一格 CELL）的兩棟蓋好的樓之間拉 2～6 條，高度在兩棟較矮的屋頂底下；不跨馬路（飛行車航道在街上） */
/** 外框覆寫：S227 系列大樓不是 MODELS 的模型，照它自己的占地與高度給；回 null 照 footprint */
export type WireFoot = (b: Building) => { hx: number; hz: number; roof: number } | null;

export function cyberWires(layout: CityLayout, plate: number, foot?: WireFoot): CyberWires {
  const out: CyberWires = { spans: [], pipes: [] };
  const byKey = new Map(layout.districts.map((d) => [d.key, d]));
  const info = new Map<Building, { hx: number; hz: number; roof: number }>();
  const at = new Map<string, Building>();
  const cell = (x: number, z: number) => `${Math.round(x * 10)},${Math.round(z * 10)}`;
  for (const b of layout.buildings) {
    const d = byKey.get(b.districtKey);
    const f = b.builtFloors >= 2 ? (foot?.(b) ?? footprint(b, d ? doorSide(b, d) : 's')) : null;
    if (!f) continue;
    info.set(b, f);
    at.set(cell(b.x, b.z), b);
  }
  for (const [a, fa] of info) {
    for (const dir of [{ x: 1, z: 0 }, { x: 0, z: 1 }]) {
      const b = at.get(cell(a.x + dir.x * CELL, a.z + dir.z * CELL));
      if (!b || b.districtKey !== a.districtKey) continue;
      const fb = info.get(b)!;
      const r = rng(`${a.key}~${b.key}`);
      const lo = FLOOR_HEIGHT * 1.5;
      const hi = Math.min(fa.roof, fb.roof) - 0.3;
      if (hi <= lo) continue;
      const half = Math.min(dir.x ? fa.hz : fa.hx, dir.x ? fb.hz : fb.hx) * 0.8;
      const ax = dir.x ? a.x + fa.hx : a.x;
      const az = dir.z ? a.z + fa.hz : a.z;
      const bx = dir.x ? b.x - fb.hx : b.x;
      const bz = dir.z ? b.z - fb.hz : b.z;
      const n = 2 + Math.floor(r() * 5);
      for (let i = 0; i < n; i++) {
        const roll = r();
        const kind: Span['kind'] = roll < 0.55 ? 'cable' : roll < 0.85 ? 'pipe' : 'neon';
        const u = (r() * 2 - 1) * half; // 沿牆的位置
        const y = plate + lo + r() * (hi - lo);
        const sag = kind === 'pipe' ? 0 : 0.1 + r() * 0.4;
        const len = Math.hypot(bx - ax, bz - az);
        const k = Math.max(2, Math.ceil(len / SPAN_STEP));
        const pts = Array.from({ length: k + 1 }, (_, j) => {
          const t = j / k;
          return { x: ax + (bx - ax) * t + dir.z * u, y: y - sag * 4 * t * (1 - t), z: az + (bz - az) * t + dir.x * u };
        });
        const xs = pts.map((p) => p.x);
        const zs = pts.map((p) => p.z);
        out.spans.push({ kind, pts, r: kind === 'cable' ? CABLE_R : kind === 'pipe' ? PIPE_R : NEON_R, color: Math.floor(r() * NEON_COLORS), minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) });
      }
    }
  }
  // 外牆直管：門那面以外，每棟 0～2 根，貼牆從地面往上
  for (const [b, f] of info) {
    const d = byKey.get(b.districtKey);
    const door = d ? doorSide(b, d) : 's';
    const r = rng(`${b.key}|pipe`);
    const n = 1 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const s = SIDES.filter((x) => x !== door)[Math.floor(r() * 3)]!;
      const nd = DOOR_DIR[s];
      const off = nd.x ? f.hx : f.hz;
      const half = nd.x ? f.hz : f.hx;
      const u = (r() * 2 - 1) * half * 0.85;
      out.pipes.push({ x: b.x + nd.x * (off + WALL_PIPE_R) - nd.z * u, z: b.z + nd.z * (off + WALL_PIPE_R) + nd.x * u, r: WALL_PIPE_R, top: plate + f.roof * (0.5 + r() * 0.5) });
    }
  }
  return out;
}

/** 身體（底 y、高 top、水平半徑 pad）碰到哪條纜線管線：直升機、飛機、跳傘用 */
export function spanHit(spans: Span[], p: { x: number; z: number }, y: number, top: number, pad: number): boolean {
  for (const s of spans) {
    const m = pad + s.r + SPAN_STEP / 2; // 取樣點之間最多差半格
    if (p.x < s.minX - m || p.x > s.maxX + m || p.z < s.minZ - m || p.z > s.maxZ + m) continue;
    for (const q of s.pts) if (y < q.y + s.r && y + top > q.y - s.r && Math.hypot(p.x - q.x, p.z - q.z) < m) return true;
  }
  return false;
}

/** 高度範圍 [y, y + top] 碰得到的纜線取樣點，各一個方框（加 pad）：跳傘的 moveWithin 用 */
export function spanBoxes(spans: Span[], y: number, top: number, pad: number): Box[] {
  const out: Box[] = [];
  for (const s of spans)
    for (const q of s.pts) {
      if (y >= q.y + s.r || y + top <= q.y - s.r) continue;
      const m = pad + s.r + SPAN_STEP / 2;
      out.push({ minX: q.x - m, maxX: q.x + m, minZ: q.z - m, maxZ: q.z + m });
    }
  return out;
}

/** 外牆直管擋人擋車的方框 */
export function wallPipeBoxes(pipes: WallPipe[], pad: number): Box[] {
  return pipes.map((p) => ({ minX: p.x - p.r - pad, maxX: p.x + p.r + pad, minZ: p.z - p.r - pad, maxZ: p.z + p.r + pad }));
}

// 魔法學院城的外觀（S229 第 3 項，純函式，不碰 Three.js）：主題 castle 開著才用（cityThemes.ts）。
// 原創的魔法學院城下鎮——工單大樓頂上加 Kenney Castle Kit 的尖塔屋頂與角樓、門那面掛長旗，路燈換成浮空燈籠。
// 只算位置，畫法在 magicModel.ts。不用任何既有作品的名字、校徽、學院或咒語名。
import type { CityLayout, LampPost } from './layout';
import { DOOR_DIR, MODELS, doorSide, pickModel, stackedSize, type Side } from './model';

/** magicModel.ts 載的零件（檔名在 MAGIC_FILES） */
export type MagicPiece = 'spire' | 'turret' | 'turretRoof' | 'banner' | 'flag' | 'lantern';

/** 一件零件擺在哪：y 從街區面（PLATE_TOP）算起，縮放直接乘在原始模型上，ry 同 three 的 rotateY */
export interface MagicItem { x: number; y: number; z: number; ry: number; sx: number; sy: number; sz: number }

/** 浮空燈籠：位置是燈籠底，phase 讓每盞上下飄的節奏錯開 */
export interface Lantern { x: number; y: number; z: number; phase: number }

export const SPIRE_FILL = 0.78; // 尖塔屋頂占屋頂面多少（Kenney tower-square-roof 原始 1 × 2 × 1）
export const SPIRE_PITCH = 0.85; // 尖塔高 = 寬 × 2 × 這個（原始是 2 倍寬，壓矮一點不會像針）
export const TURRET_FLOORS = 5; // 幾層以上的大樓四角加角樓
export const FLAG_FLOORS = 9; // 幾層以上尖塔頂插旗
export const BANNER_FLOORS = 3; // 幾層以上門那面掛長旗
export const LANTERN_Y = 1.55; // 浮空燈籠離地多高（原本路燈燈頭約 1.73）
export const LANTERN_REACH = 0.5; // 從路燈桿位置往路面伸多少（同 Kenney 路燈燈臂）
export const LANTERN_BOB = 0.08; // 上下飄的幅度

// Kenney 零件原始尺寸（解析 glb 量的）
const TURRET = { w: 0.96, d: 0.82, h: 0.46 }; // tower-hexagon-mid
const BANNER = { w: 0.62, h: 2.17 }; // flag-banner-long：薄的那面朝 +x

function rng(key: string) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** 照單號擺每棟蓋好的大樓頂上的尖塔、角樓、旗子與門旁的長旗。住宅（Suburban）本來就是斜屋頂，只插一面小旗。 */
export type RoofPiece = Exclude<MagicPiece, 'lantern'>;

export function magicDecor(layout: Pick<CityLayout, 'buildings' | 'districts'>): Record<RoofPiece, (MagicItem & { key: string })[]> {
  const out: Record<RoofPiece, (MagicItem & { key: string })[]> = { spire: [], turret: [], turretRoof: [], banner: [], flag: [] };
  const byKey = new Map(layout.districts.map((d) => [d.key, d]));
  for (const b of layout.buildings) {
    const d = byKey.get(b.districtKey);
    const door: Side = d ? doorSide(b, d) : 's';
    const p = pickModel(b, door);
    if (!p) continue;
    const m = MODELS[p.model]!;
    const turned = Math.abs(Math.sin(p.rotY)) > 0.5;
    const hx = (turned ? m.halfZ : m.halfX) * p.sx;
    const hz = (turned ? m.halfX : m.halfZ) * p.sz;
    const size = stackedSize(p);
    const r = rng(b.key);
    if (m.kit === 'suburban') {
      // 斜屋頂的屋脊插一面小三角旗（屋脊在模型頂）
      out.flag.push({ key: b.key, x: b.x, y: size.height * p.sy, z: b.z, ry: r() * Math.PI * 2, sx: 0.35, sy: 0.35, sz: 0.35 });
      continue;
    }
    const roof = size.roof * p.sy;
    const w = Math.min(hx, hz) * 2 * SPIRE_FILL;
    // 尖塔照門轉、四邊對齊外牆
    const ry = p.rotY;
    out.spire.push({ key: b.key, x: b.x, y: roof, z: b.z, ry, sx: w, sy: w * SPIRE_PITCH, sz: w });
    if (b.builtFloors >= FLAG_FLOORS) out.flag.push({ key: b.key, x: b.x, y: roof + w * 2 * SPIRE_PITCH - 0.05, z: b.z, ry: r() * Math.PI * 2, sx: 0.6, sy: 0.6, sz: 0.6 });
    if (b.builtFloors >= TURRET_FLOORS) {
      // 四角各一座六角角樓（兩節塔身加尖頂），貼著屋頂邊往內
      const s = Math.min(hx, hz) * 0.42;
      const inX = hx - (TURRET.w * s) / 2;
      const inZ = hz - (TURRET.d * s) / 2;
      const segs = 2 + (b.builtFloors >= FLAG_FLOORS ? 1 : 0);
      for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        const x = b.x + cx * inX;
        const z = b.z + cz * inZ;
        for (let k = 0; k < segs; k++) out.turret.push({ key: b.key, x, y: roof + k * TURRET.h * s, z, ry: 0, sx: s, sy: s, sz: s });
        out.turretRoof.push({ key: b.key, x, y: roof + segs * TURRET.h * s, z, ry: 0, sx: s, sy: s * 1.3, sz: s });
      }
    }
    if (b.builtFloors >= BANNER_FLOORS) {
      // 門那面兩側各掛一面長旗（長旗薄的那面原本朝 +x，轉到朝外），頂端在屋頂下一點
      const n = DOOR_DIR[door];
      const t = { x: -n.z, z: n.x };
      const off = n.x ? hx : hz;
      const half = n.x ? hz : hx;
      const len = Math.min(roof * 0.55, 2.2);
      const s = len / BANNER.h;
      const bry = Math.atan2(-n.z, n.x);
      for (const side of [-1, 1]) {
        const along = side * half * 0.62;
        out.banner.push({ key: b.key, x: b.x + n.x * (off + 0.01) + t.x * along, y: roof - len - 0.05, z: b.z + n.z * (off + 0.01) + t.z * along, ry: bry, sx: s, sy: s, sz: (s * BANNER.w * 0.9) / BANNER.w });
      }
    }
  }
  return out;
}

/** 浮空燈籠：照路燈的位置（`lampPosts`）往路面伸到原本燈頭那一點，浮在半空；沒有燈桿。 */
export function lanternsAt(lamps: LampPost[]): Lantern[] {
  return lamps.map((l, i) => ({ x: l.x + l.dx * LANTERN_REACH, y: LANTERN_Y, z: l.z + l.dz * LANTERN_REACH, phase: (i * 2.399963) % (Math.PI * 2) }));
}

/** 燈籠在時間 t（秒）飄到的高度：慢慢上下飄、各自錯開 */
export function lanternBob(l: Lantern, t: number): number {
  return l.y + Math.sin(t * 0.9 + l.phase) * LANTERN_BOB;
}

// ── 外觀第二輪（S229，2026-12-08 使用者）：天上的浮空蠟燭與飛過的貓頭鷹 ──

export const CANDLE_STREET_GAP = 3.2; // 街道上空每隔多遠一根蠟燭
export const CANDLE_STREET_Y = [2.4, 3.4] as const; // 街道上空蠟燭的高度範圍（燈籠 1.55 之上、矮樓屋頂附近）
export const CANDLE_CASTLE_N = 28; // 城堡周圍幾根
export const CANDLE_CASTLE_Y = [2.6, 6.2] as const; // 城堡周圍的高度範圍（主塔約 5.5 高）
export const CANDLE_BOB = 0.12; // 上下浮動幅度
export const CANDLE_MAX = 240; // 整城最多幾根（大城市街道很多，只取前面這些）

/** 一根浮空蠟燭：位置是蠟燭底，phase 錯開上下浮動的節奏 */
export type Candle = Lantern;

/**
 * 浮空蠟燭：城堡（市政廣場那塊）四周一圈、高低錯落；每條街道中線上空每 CANDLE_STREET_GAP 一根，左右稍微錯開。
 * 照位置算亂數，每台電腦一樣（不用同步）。
 */
export function candlesAt(layout: Pick<CityLayout, 'districts' | 'roads'>): Candle[] {
  const out: Candle[] = [];
  const civic = layout.districts.find((d) => d.civic);
  if (civic) {
    const cx = civic.x + civic.width / 2;
    const cz = civic.z + civic.depth / 2;
    const r = rng('castle-candles');
    for (let i = 0; i < CANDLE_CASTLE_N; i++) {
      const a = (i / CANDLE_CASTLE_N) * Math.PI * 2 + r() * 0.2;
      const k = 0.42 + r() * 0.16; // 城堡占地外緣附近（街區半寬的四到六成）
      const [lo, hi] = CANDLE_CASTLE_Y;
      out.push({ x: cx + Math.cos(a) * (civic.width / 2) * k * 1.1, y: lo + r() * (hi - lo), z: cz + Math.sin(a) * (civic.depth / 2) * k * 1.1, phase: r() * Math.PI * 2 });
    }
  }
  for (const road of layout.roads) {
    const len = Math.hypot(road.x2 - road.x1, road.z2 - road.z1);
    const n = Math.floor(len / CANDLE_STREET_GAP);
    if (n < 1) continue;
    const r = rng(`${road.x1},${road.z1},${road.x2},${road.z2}`);
    const ux = (road.x2 - road.x1) / len;
    const uz = (road.z2 - road.z1) / len;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) * (len / n);
      const side = (r() - 0.5) * 1.4; // 橫跨路面左右錯開（路寬 3）
      const [lo, hi] = CANDLE_STREET_Y;
      out.push({ x: road.x1 + ux * t - uz * side, y: lo + r() * (hi - lo), z: road.z1 + uz * t + ux * side, phase: r() * Math.PI * 2 });
    }
  }
  return out.slice(0, CANDLE_MAX);
}

/** 蠟燭在時間 t（秒）浮到的高度 */
export function candleBob(c: Candle, t: number): number {
  return c.y + Math.sin(t * 0.7 + c.phase) * CANDLE_BOB;
}

export const OWL_COUNT = 5;
/** 一隻貓頭鷹在某一刻的位置、朝向（yaw：繞 y 轉，0 朝 +z）與側傾（bank，轉彎往內倒） */
export interface OwlPose { x: number; y: number; z: number; yaw: number; bank: number }

/**
 * 貓頭鷹的飛行軌跡：照電腦時間（秒）算，不同步（每台電腦時間差不多就差不多）。
 * 前兩隻繞城堡盤旋、後面幾隻在城市上空繞大橢圓，半徑、高度、速度、方向各自不同。
 */
export function owlAt(i: number, t: number, layout: Pick<CityLayout, 'districts' | 'width' | 'depth'>): OwlPose {
  const civic = layout.districts.find((d) => d.civic);
  const cx = civic ? civic.x + civic.width / 2 : 0;
  const cz = civic ? civic.z + civic.depth / 2 : 0;
  const r = rng(`owl-${i}`);
  const castle = i < 2;
  const rx = castle ? (civic ? civic.width * (0.45 + r() * 0.15) : 8) : layout.width * (0.22 + r() * 0.18);
  const rz = castle ? (civic ? civic.depth * (0.45 + r() * 0.15) : 8) : layout.depth * (0.22 + r() * 0.18);
  const dir = i % 2 ? -1 : 1;
  const speed = 2.4 + r() * 1; // 沿軌跡每秒飛多遠（世界單位）
  const w = (dir * speed) / Math.max(1, (rx + rz) / 2); // 角速度
  const a = r() * Math.PI * 2 + t * w;
  const y = (castle ? 4.6 : 6) + r() * 2.2 + Math.sin(t * 0.4 + i) * 0.5; // 主塔約 5.5、尖塔更高：繞城堡的在塔身間穿梭
  const x = (castle ? cx : 0) + Math.cos(a) * rx;
  const z = (castle ? cz : 0) + Math.sin(a) * rz;
  // 切線方向：d(x,z)/da = (−sin a · rx, cos a · rz)，乘上轉的方向
  const tx = -Math.sin(a) * rx * dir;
  const tz = Math.cos(a) * rz * dir;
  return { x, y, z, yaw: Math.atan2(tx, tz), bank: -dir * 0.35 };
}

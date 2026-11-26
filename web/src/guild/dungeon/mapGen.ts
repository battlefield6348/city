// 勇者地下城（S190）：純函式迷宮與樓層生成器
// 保證起點→（符文鑰匙）→傳送門出口完全連通，並隨層數提高難度與生成已逝勇者菁英怪。

import type {
  DoorState,
  EnemyKind,
  EnemyState,
  FloorMap,
  FormerHero,
  KeyColor,
  PickupKind,
  PickupState,
  RoomRect,
  TileType,
  TorchPos,
  WeaponId,
} from './types';
import { isWallTile } from './types';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const getCell = (grid: TileType[][], x: number, y: number): TileType => grid[y]?.[x] ?? 1;
const setCell = (grid: TileType[][], x: number, y: number, v: TileType): void => {
  const row = grid[y];
  if (row && x >= 0 && x < row.length) row[x] = v;
};

const FALLBACK_HEROES: FormerHero[] = [
  { id: -1, name: '無名先驅', sprite: 'KnightGold' },
  { id: -2, name: '遠古劍聖', sprite: 'Samurai' },
  { id: -3, name: '遺忘賢者', sprite: 'SorcererBlack' },
  { id: -4, name: '幽影行者', sprite: 'Vampire' },
];

const ENEMY_STATS: Record<
  EnemyKind,
  { name: string; hp: number; speed: number; damage: number; attackRange: number; ranged: boolean }
> = {
  slime: { name: '地牢史萊姆', hp: 42, speed: 1.5, damage: 9, attackRange: 1.0, ranged: false },
  goblin: { name: '哥布林斥候', hp: 55, speed: 2.35, damage: 12, attackRange: 1.1, ranged: false },
  skeleton: { name: '骷髏法師', hp: 62, speed: 1.65, damage: 14, attackRange: 7.5, ranged: true },
  gargoyle: { name: '石像鬼衛兵', hp: 92, speed: 2.0, damage: 16, attackRange: 6.5, ranged: true },
  fallen_hero: { name: '失落英靈', hp: 115, speed: 2.1, damage: 17, attackRange: 8.5, ranged: true },
};

export interface GenerateFloorOptions {
  floor: number;
  seed: number;
  formerHeroes: FormerHero[];
  unlockedWeapons: Record<WeaponId, boolean>;
  nextIdStart?: number;
}

export function generateFloor(opts: GenerateFloorOptions): { map: FloorMap; nextId: number } {
  const { floor, seed, formerHeroes, unlockedWeapons } = opts;
  let nextId = opts.nextIdStart ?? 1;
  const rng = mulberry32((seed ^ (floor * 2654435761)) >>> 0);
  const randInt = (lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));

  // 隨樓層微幅擴大：B1F 19x19，逐步到上限 25x25
  const size = Math.min(25, 19 + Math.floor((floor - 1) / 2) * 2);
  const width = size;
  const height = size;
  const grid: TileType[][] = Array.from({ length: height }, () => Array<TileType>(width).fill(1));
  const explored: boolean[][] = Array.from({ length: height }, () => Array<boolean>(width).fill(false));

  // 1. 切割房間（保持 1 格邊界牆）
  const rooms: RoomRect[] = [];
  const targetRooms = Math.min(10, 6 + Math.floor(floor / 2));
  for (let attempt = 0; attempt < 90 && rooms.length < targetRooms; attempt++) {
    const rw = randInt(3, 5);
    const rh = randInt(3, 5);
    const rx = randInt(1, width - rw - 2);
    const ry = randInt(1, height - rh - 2);
    const overlaps = rooms.some(
      (r) => rx < r.x + r.w + 1 && rx + rw + 1 > r.x && ry < r.y + r.h + 1 && ry + rh + 1 > r.y,
    );
    if (overlaps) continue;
    rooms.push({
      x: rx,
      y: ry,
      w: rw,
      h: rh,
      cx: Math.floor(rx + rw / 2),
      cy: Math.floor(ry + rh / 2),
    });
    for (let y = ry; y < ry + rh; y++) {
      for (let x = rx; x < rx + rw; x++) setCell(grid, x, y, 0);
    }
  }

  // 保底：至少建立 3 個房間
  if (rooms.length < 3) {
    rooms.length = 0;
    const fallback: [number, number, number, number][] = [
      [2, 2, 4, 4],
      [Math.floor(width / 2) - 2, Math.floor(height / 2) - 2, 4, 4],
      [width - 6, height - 6, 4, 4],
    ];
    for (const [rx, ry, rw, rh] of fallback) {
      rooms.push({ x: rx, y: ry, w: rw, h: rh, cx: rx + 2, cy: ry + 2 });
      for (let y = ry; y < ry + rh; y++) {
        for (let x = rx; x < rx + rw; x++) setCell(grid, x, y, 0);
      }
    }
  }

  // 2. 用 L 形走廊串接所有房間（最小生成樹式連接 + 少量迴路）
  const carveCorridor = (x0: number, y0: number, x1: number, y1: number) => {
    let x = x0;
    let y = y0;
    const horizFirst = rng() < 0.5;
    if (horizFirst) {
      while (x !== x1) {
        setCell(grid, x, y, 0);
        x += x < x1 ? 1 : -1;
      }
      while (y !== y1) {
        setCell(grid, x, y, 0);
        y += y < y1 ? 1 : -1;
      }
    } else {
      while (y !== y1) {
        setCell(grid, x, y, 0);
        y += y < y1 ? 1 : -1;
      }
      while (x !== x1) {
        setCell(grid, x, y, 0);
        x += x < x1 ? 1 : -1;
      }
    }
    setCell(grid, x1, y1, 0);
  };

  for (let i = 1; i < rooms.length; i++) {
    const cur = rooms[i]!;
    let best = rooms[0]!;
    let bestD = Infinity;
    for (let j = 0; j < i; j++) {
      const prev = rooms[j]!;
      const d = Math.hypot(cur.cx - prev.cx, cur.cy - prev.cy);
      if (d < bestD) {
        bestD = d;
        best = prev;
      }
    }
    carveCorridor(best.cx, best.cy, cur.cx, cur.cy);
  }
  if (rooms.length >= 4) {
    const r0 = rooms[0]!;
    const rPrev = rooms[rooms.length - 2]!;
    carveCorridor(r0.cx, r0.cy, rPrev.cx, rPrev.cy);
  }

  // 3. 裝飾牆面材質（青苔磚、符文石柱）
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (getCell(grid, x, y) !== 1) continue;
      const r = rng();
      if (r < 0.28) setCell(grid, x, y, 2);
      else if (r < 0.36) setCell(grid, x, y, 3);
    }
  }

  // 4. 起點在 rooms[0]，出口在距離起點最遠的房間
  const startRoom = rooms[0]!;
  let exitRoom = rooms[rooms.length - 1]!;
  let maxDist = -1;
  for (let i = 1; i < rooms.length; i++) {
    const rm = rooms[i]!;
    const d = Math.hypot(rm.cx - startRoom.cx, rm.cy - startRoom.cy);
    if (d > maxDist) {
      maxDist = d;
      exitRoom = rm;
    }
  }

  // 出口房緊鄰牆設為發光傳送門牆 (tile 8)
  const exitPos = { x: exitRoom.cx + 0.5, y: exitRoom.cy + 0.5 };
  const portalWallCandidates: [number, number][] = [
    [exitRoom.cx, exitRoom.y - 1],
    [exitRoom.cx, exitRoom.y + exitRoom.h],
    [exitRoom.x - 1, exitRoom.cy],
    [exitRoom.x + exitRoom.w, exitRoom.cy],
  ];
  for (const [wx, wy] of portalWallCandidates) {
    if (wx >= 0 && wy >= 0 && wx < width && wy < height && isWallTile(getCell(grid, wx, wy))) {
      setCell(grid, wx, wy, 8);
      break;
    }
  }

  // 計算玩家出生朝向：朝向最近的開闊通道
  let spawnAngle = 0;
  const dirs: [number, number, number][] = [
    [1, 0, 0],
    [0, 1, Math.PI / 2],
    [-1, 0, Math.PI],
    [0, -1, -Math.PI / 2],
  ];
  for (const [dx, dy, ang] of dirs) {
    if (getCell(grid, startRoom.cx + dx, startRoom.cy + dy) === 0) {
      spawnAngle = ang;
      break;
    }
  }
  const spawn = { x: startRoom.cx + 0.5, y: startRoom.cy + 0.5, angle: spawnAngle };

  // 5. 在走廊與房間入口放滑動木門
  const doors: DoorState[] = [];
  const isDoorSpot = (x: number, y: number): boolean => {
    if (getCell(grid, x, y) !== 0) return false;
    if (x === startRoom.cx && y === startRoom.cy) return false;
    if (x === exitRoom.cx && y === exitRoom.cy) return false;
    const ns =
      isWallTile(getCell(grid, x, y - 1)) &&
      isWallTile(getCell(grid, x, y + 1)) &&
      getCell(grid, x - 1, y) === 0 &&
      getCell(grid, x + 1, y) === 0;
    const ew =
      isWallTile(getCell(grid, x - 1, y)) &&
      isWallTile(getCell(grid, x + 1, y)) &&
      getCell(grid, x, y - 1) === 0 &&
      getCell(grid, x, y + 1) === 0;
    return ns || ew;
  };
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      if (doors.length >= 6) break;
      if (!isDoorSpot(x, y)) continue;
      if (doors.some((d) => Math.hypot(d.x - x, d.y - y) < 3)) continue;
      if (rng() < 0.45) {
        setCell(grid, x, y, 4);
        doors.push({ x, y, tile: 4, open: 0, opening: false, unlocked: true, closeTimer: 0 });
      }
    }
  }

  // 6. B2F 以上有機會把一扇門升級成符文鎖門，並確保對應鑰匙在起點不經該門可到達處
  const pickups: PickupState[] = [];
  const addPickup = (kind: PickupKind, x: number, y: number) => {
    pickups.push({ id: nextId++, kind, x, y, collected: false });
  };

  if (floor >= 2 && doors.length > 0) {
    const keyColors: { color: KeyColor; tile: 5 | 6 | 7; pickup: PickupKind }[] = [
      { color: 'red', tile: 5, pickup: 'key_red' },
      { color: 'blue', tile: 6, pickup: 'key_blue' },
      { color: 'gold', tile: 7, pickup: 'key_gold' },
    ];
    const chosenKey = keyColors[(floor - 2) % keyColors.length]!;
    const candidateDoor = doors[doors.length - 1]!;
    const reachableBeforeLock = bfsReachable(grid, startRoom.cx, startRoom.cy, candidateDoor.x, candidateDoor.y);
    const keySpots: [number, number][] = [];
    for (const k of reachableBeforeLock) {
      const parts = k.split(',');
      const kx = Number(parts[0]);
      const ky = Number(parts[1]);
      if (Math.hypot(kx - startRoom.cx, ky - startRoom.cy) >= 2.5 && getCell(grid, kx, ky) === 0) {
        keySpots.push([kx, ky]);
      }
    }
    if (keySpots.length > 0) {
      candidateDoor.tile = chosenKey.tile;
      candidateDoor.unlocked = false;
      setCell(grid, candidateDoor.x, candidateDoor.y, chosenKey.tile);
      const [kx, ky] = keySpots[Math.floor(rng() * keySpots.length)]!;
      addPickup(chosenKey.pickup, kx + 0.5, ky + 0.5);
    }
  }

  // 7. 探索武器寶箱（開局只有短劍與法杖：探索寶箱解鎖秘銀散射弩與雷霆魔導書）
  const middleRooms = rooms.filter((r) => r !== startRoom && r !== exitRoom);
  const chestRoom = middleRooms.length > 0 ? middleRooms[Math.floor(rng() * middleRooms.length)]! : exitRoom;
  if (!unlockedWeapons.crossbow && floor >= 1) {
    addPickup('chest_crossbow', chestRoom.cx + 0.5, chestRoom.cy + 0.5);
  } else if (unlockedWeapons.crossbow && !unlockedWeapons.grimoire && floor >= 2) {
    addPickup('chest_grimoire', chestRoom.cx + 0.5, chestRoom.cy + 0.5);
  } else if (middleRooms.length > 0) {
    addPickup('chest_loot', chestRoom.cx + 0.5, chestRoom.cy + 0.5);
  }

  // 8. 散落藥水、魔力水晶、騎士護甲
  for (const r of rooms) {
    if (r === startRoom) continue;
    if (rng() < 0.6) {
      const px = r.x + 0.5 + Math.floor(rng() * r.w);
      const py = r.y + 0.5 + Math.floor(rng() * r.h);
      if (!pickups.some((p) => Math.hypot(p.x - px, p.y - py) < 0.8)) {
        const roll = rng();
        const kind: PickupKind = roll < 0.45 ? 'hp' : roll < 0.8 ? 'mp' : 'armor';
        addPickup(kind, px, py);
      }
    }
  }

  // 9. 牆壁火把位置
  const torches: TorchPos[] = [];
  for (const r of rooms) {
    const spots: [number, number][] = [
      [r.x, r.y - 1],
      [r.x + r.w - 1, r.y - 1],
      [r.x, r.y + r.h],
      [r.x + r.w - 1, r.y + r.h],
    ];
    for (const [tx, ty] of spots) {
      const cell = getCell(grid, tx, ty);
      if (tx >= 0 && ty >= 0 && tx < width && ty < height && (cell === 1 || cell === 2)) {
        if (!torches.some((t) => t.x === tx && t.y === ty) && rng() < 0.65) {
          torches.push({ x: tx, y: ty });
        }
      }
    }
  }

  // 10. 生成奇幻怪物與「已逝勇者（失落英靈）」菁英怪
  const enemies: EnemyState[] = [];
  const heroPool = formerHeroes.length > 0 ? formerHeroes : FALLBACK_HEROES;
  const scale = 1 + (floor - 1) * 0.16;
  const totalEnemies = Math.min(20, 5 + floor * 2);
  const eliteCount = Math.min(3, 1 + Math.floor(floor / 3));

  const nonStartRooms = rooms.filter((r) => r !== startRoom);
  let heroIdx = (floor - 1) * 2;

  for (let i = 0; i < totalEnemies; i++) {
    const room = i === 0 ? exitRoom : (nonStartRooms[i % nonStartRooms.length] ?? exitRoom);
    const isElite = i < eliteCount;
    let ex = room.cx + 0.5;
    let ey = room.cy + 0.5;
    for (let tries = 0; tries < 10; tries++) {
      const cx = room.x + 0.5 + Math.floor(rng() * room.w);
      const cy = room.y + 0.5 + Math.floor(rng() * room.h);
      if (getCell(grid, Math.floor(cx), Math.floor(cy)) === 0 && !enemies.some((e) => Math.hypot(e.x - cx, e.y - cy) < 0.75)) {
        ex = cx;
        ey = cy;
        break;
      }
    }

    let kind: EnemyKind;
    let name: string;
    let sprite: string | undefined;

    if (isElite) {
      kind = 'fallen_hero';
      const hero = heroPool[(heroIdx++ + Math.floor(rng() * heroPool.length)) % heroPool.length]!;
      name = `☠ 失落英靈 · ${hero.name}`;
      sprite = hero.sprite;
    } else {
      const pool: EnemyKind[] =
        floor === 1
          ? ['slime', 'goblin', 'skeleton']
          : floor === 2
            ? ['slime', 'goblin', 'skeleton', 'gargoyle']
            : ['goblin', 'skeleton', 'gargoyle'];
      kind = pool[Math.floor(rng() * pool.length)] ?? 'slime';
      name = ENEMY_STATS[kind].name;
    }

    const base = ENEMY_STATS[kind];
    const maxHp = Math.round(base.hp * scale);
    enemies.push({
      id: nextId++,
      kind,
      name,
      sprite,
      x: ex,
      y: ey,
      hp: maxHp,
      maxHp,
      speed: base.speed * (1 + Math.min(0.35, (floor - 1) * 0.04)),
      damage: Math.round(base.damage * (1 + (floor - 1) * 0.12)),
      attackRange: base.attackRange,
      ranged: base.ranged,
      attackCooldown: 0.6 + rng() * 0.8,
      hurtTimer: 0,
      animT: rng() * 10,
      alert: false,
      dead: false,
      deathTimer: 0,
      elite: isElite,
    });
  }

  return {
    map: {
      floor,
      width,
      height,
      grid,
      explored,
      doors,
      torches,
      rooms,
      spawn,
      exit: exitPos,
      enemies,
      pickups,
    },
    nextId,
  };
}

/** BFS 取得從 (sx, sy) 出發可達的所有非牆格（可選排除某扇封鎖門）。 */
export function bfsReachable(
  grid: TileType[][],
  sx: number,
  sy: number,
  blockX = -1,
  blockY = -1,
): Set<string> {
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  const visited = new Set<string>();
  const queue: [number, number][] = [[sx, sy]];
  visited.add(`${sx},${sy}`);
  const dirs: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  while (queue.length > 0) {
    const [cx, cy] = queue.shift()!;
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (nx === blockX && ny === blockY) continue;
      if (isWallTile(getCell(grid, nx, ny))) continue;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      visited.add(key);
      queue.push([nx, ny]);
    }
  }
  return visited;
}

// 勇者地下城（S190）：純函式核心遊戲引擎（移動碰撞、開門、武器戰鬥、怪物 AI、道具、爬層與本機紀錄）

import { generateFloor } from './mapGen';
import type {
  DoorState,
  DungeonInput,
  DungeonRecord,
  DungeonRun,
  DungeonRunEntry,
  EnemyState,
  FormerHero,
  PickupState,
  WeaponId,
} from './types';
import {
  KEY_LABELS,
  MAX_ARMOR,
  MAX_HP,
  MAX_MP,
  PLAYER_RADIUS,
  WEAPONS,
  WEAPON_ORDER,
  doorKeyColor,
  isDoorTile,
  isWallTile,
} from './types';

const RECORD_STORAGE_KEY = 'iini.guild.dungeon.best';

export function loadRecord(): DungeonRecord {
  try {
    const raw = localStorage.getItem(RECORD_STORAGE_KEY);
    if (!raw) return { bestFloor: 1, bestKills: 0, totalRuns: 0, history: [] };
    const parsed = JSON.parse(raw);
    const history: DungeonRunEntry[] = Array.isArray(parsed?.history) ? parsed.history.slice(0, 20) : [];
    return {
      bestFloor: Math.max(1, Number(parsed?.bestFloor) || 1),
      bestKills: Math.max(0, Number(parsed?.bestKills) || 0),
      totalRuns: Math.max(history.length, Number(parsed?.totalRuns) || 0),
      history,
    };
  } catch {
    return { bestFloor: 1, bestKills: 0, totalRuns: 0, history: [] };
  }
}

export function saveRecord(record: DungeonRecord): void {
  try {
    localStorage.setItem(RECORD_STORAGE_KEY, JSON.stringify(record));
  } catch {
    /* 隱私模式寫入失敗不影響遊玩 */
  }
}

/** 結束一局（陣亡或撤退）時寫入異世界闖關紀錄（最多保留 20 筆）。 */
export function recordRunResult(run: DungeonRun, playerName: string, outcome: 'died' | 'retreat'): DungeonRecord {
  const cur = loadRecord();
  const entry: DungeonRunEntry = {
    playerName: playerName || '冒險者',
    floor: run.floor,
    kills: run.kills,
    durationSec: Math.max(1, Math.round(run.time)),
    outcome,
    at: new Date().toISOString(),
  };
  const nextHistory = [entry, ...(cur.history ?? [])].slice(0, 20);
  const next: DungeonRecord = {
    bestFloor: Math.max(cur.bestFloor, run.floor),
    bestKills: Math.max(cur.bestKills, run.kills),
    totalRuns: (cur.totalRuns ?? 0) + 1,
    history: nextHistory,
  };
  run.record = next;
  saveRecord(next);
  return next;
}

export function createRun(formerHeroes: FormerHero[], seed = Date.now(), record?: DungeonRecord): DungeonRun {
  // 規格：開局只有短劍與法杖，秘銀散射弩與雷霆魔導書靠探索寶箱解鎖
  const unlockedWeapons: Record<WeaponId, boolean> = {
    sword: true,
    staff: true,
    crossbow: false,
    grimoire: false,
  };
  const { map, nextId } = generateFloor({
    floor: 1,
    seed,
    formerHeroes,
    unlockedWeapons,
    nextIdStart: 1,
  });

  const rec = record ?? loadRecord();
  const run: DungeonRun = {
    seed,
    floor: 1,
    kills: 0,
    time: 0,
    map,
    player: {
      x: map.spawn.x,
      y: map.spawn.y,
      angle: map.spawn.angle,
      hp: MAX_HP,
      maxHp: MAX_HP,
      mp: 48,
      maxMp: MAX_MP,
      armor: 25,
      maxArmor: MAX_ARMOR,
      weapon: 'staff',
      unlockedWeapons,
      keys: { red: false, blue: false, gold: false },
      attackTimer: 0,
      attackAnim: 0,
      hurtFlash: 0,
      pickupFlash: 0,
      bobPhase: 0,
      bobAmount: 0,
      dead: false,
    },
    projectiles: [],
    effects: [],
    messages: [{ text: '踏入 B1F 勇者地下城！探索寶箱並尋找深淵傳送門', color: '#ffd86b', ttl: 4.5 }],
    sounds: [],
    formerHeroes,
    nextId,
    floorTransition: 0.45,
    record: { ...rec },
  };
  markExplored(run);
  return run;
}

export function advanceFloor(run: DungeonRun): void {
  const nextFloor = run.floor + 1;
  const { map, nextId } = generateFloor({
    floor: nextFloor,
    seed: run.seed,
    formerHeroes: run.formerHeroes,
    unlockedWeapons: run.player.unlockedWeapons,
    nextIdStart: run.nextId,
  });
  run.floor = nextFloor;
  run.map = map;
  run.nextId = nextId;
  run.projectiles = [];
  run.effects = [];
  run.player.x = map.spawn.x;
  run.player.y = map.spawn.y;
  run.player.angle = map.spawn.angle;
  run.player.keys = { red: false, blue: false, gold: false };
  // 過層小幅恢復狀態
  run.player.hp = Math.min(run.player.maxHp, run.player.hp + 20);
  run.player.mp = Math.min(run.player.maxMp, run.player.mp + 16);
  run.floorTransition = 0.55;
  run.sounds.push('stairs');
  pushMessage(run, `深入 B${nextFloor}F！回復 20 HP 與 16 MP`, '#ffd86b', 4);
  updateRecord(run);
  markExplored(run);
}

export function cycleWeapon(run: DungeonRun, dir: 1 | -1): void {
  const unlocked = WEAPON_ORDER.filter((w) => run.player.unlockedWeapons[w]);
  if (unlocked.length <= 1) return;
  const idx = unlocked.indexOf(run.player.weapon);
  const next = unlocked[(idx + dir + unlocked.length) % unlocked.length];
  if (next) run.player.weapon = next;
}

function updateRecord(run: DungeonRun): void {
  let changed = false;
  if (run.floor > run.record.bestFloor) {
    run.record.bestFloor = run.floor;
    changed = true;
  }
  if (run.kills > run.record.bestKills) {
    run.record.bestKills = run.kills;
    changed = true;
  }
  if (changed) saveRecord(run.record);
}

export function pushMessage(run: DungeonRun, text: string, color = '#fff3d6', ttl = 3.2): void {
  run.messages.unshift({ text, color, ttl });
  if (run.messages.length > 3) run.messages.length = 3;
}

export function findDoorAt(run: DungeonRun, tx: number, ty: number): DoorState | undefined {
  return run.map.doors.find((d) => d.x === tx && d.y === ty);
}

/** 該點是否被牆或未全開的門阻擋。 */
export function isBlocked(run: DungeonRun, x: number, y: number, radius = PLAYER_RADIUS): boolean {
  const { grid, width, height } = run.map;
  const corners: [number, number][] = [
    [-radius, -radius],
    [radius, -radius],
    [-radius, radius],
    [radius, radius],
  ];
  for (const [ox, oy] of corners) {
    const tx = Math.floor(x + ox);
    const ty = Math.floor(y + oy);
    if (tx < 0 || ty < 0 || tx >= width || ty >= height) return true;
    const t = grid[ty]?.[tx];
    if (t == null || isWallTile(t)) return true;
    if (isDoorTile(t)) {
      const door = findDoorAt(run, tx, ty);
      if (!door || door.open < 0.72) return true;
    }
  }
  return false;
}

/** 兩點間是否有視線（不穿牆、不穿關著的門）。 */
export function hasLineOfSight(run: DungeonRun, x0: number, y0: number, x1: number, y1: number): boolean {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.ceil(dist * 6);
  if (steps <= 1) return true;
  for (let i = 1; i < steps; i++) {
    const k = i / steps;
    const tx = Math.floor(x0 + (x1 - x0) * k);
    const ty = Math.floor(y0 + (y1 - y0) * k);
    const t = run.map.grid[ty]?.[tx];
    if (t == null || isWallTile(t)) return false;
    if (isDoorTile(t)) {
      const door = findDoorAt(run, tx, ty);
      if (!door || door.open < 0.5) return false;
    }
  }
  return true;
}

function markExplored(run: DungeonRun): void {
  const px = Math.floor(run.player.x);
  const py = Math.floor(run.player.y);
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const nx = px + dx;
      const ny = py + dy;
      const row = run.map.explored[ny];
      if (row && nx >= 0 && nx < run.map.width) {
        row[nx] = true;
      }
    }
  }
}

function moveWithSlide(run: DungeonRun, x: number, y: number, dx: number, dy: number, radius: number): [number, number] {
  let nx = x;
  let ny = y;
  if (!isBlocked(run, x + dx, y, radius)) nx = x + dx;
  if (!isBlocked(run, nx, y + dy, radius)) ny = y + dy;
  return [nx, ny];
}

/** 找玩家附近且可互動的未全開門（兼顧正面與貼近側身，確保走到門前提示與按 E 一致）。 */
export function findNearbyDoor(run: DungeonRun): DoorState | null {
  const p = run.player;
  let best: DoorState | null = null;
  let bestDist = 1.75;
  for (const door of run.map.doors) {
    if (door.open > 0.75) continue;
    const dx = door.x + 0.5 - p.x;
    const dy = door.y + 0.5 - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist >= bestDist) continue;
    const diff = Math.abs(normalizeAngle(Math.atan2(dy, dx) - p.angle));
    if (dist < 1.15 || diff < 1.25) {
      bestDist = dist;
      best = door;
    }
  }
  return best;
}

function tryInteract(run: DungeonRun): void {
  const p = run.player;
  // 1. 檢查是否在出口傳送門附近
  if (Math.hypot(p.x - run.map.exit.x, p.y - run.map.exit.y) < 1.5) {
    advanceFloor(run);
    return;
  }
  // 2. 檢查附近可開啟的門（與 HUD 提示共用同一個判定）
  const door = findNearbyDoor(run);
  if (!door) return;
  if (!door.unlocked) {
    const need = doorKeyColor(door.tile);
    if (need && !p.keys[need]) {
      run.sounds.push('locked');
      pushMessage(run, `需要 ${KEY_LABELS[need]} 才能開啟這扇符文門`, '#ff9c7a', 2.8);
      return;
    }
    door.unlocked = true;
    if (need) pushMessage(run, `使用 ${KEY_LABELS[need]} 解開了符文封印！`, '#ffd86b', 2.8);
  }
  door.opening = true;
  door.closeTimer = 5.0;
  run.sounds.push('door');
}

function performAttack(run: DungeonRun): void {
  const p = run.player;
  if (p.attackTimer > 0) return;
  const def = WEAPONS[p.weapon];
  if (def.mpCost > p.mp) {
    // 魔力不足時自動切回短劍提示
    pushMessage(run, `魔力不足！已切換回勇者短劍`, '#9ad8ff', 2.2);
    p.weapon = 'sword';
    return;
  }
  p.mp = Math.max(0, p.mp - def.mpCost);
  p.attackTimer = def.cooldown;
  p.attackAnim = 1;

  if (def.id === 'sword') {
    run.sounds.push('sword');
    // 近戰扇形判定（前方 ±42°、距離 <= range）
    let hitAny = false;
    for (const e of run.map.enemies) {
      if (e.dead) continue;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > def.range) continue;
      const diff = normalizeAngle(Math.atan2(dy, dx) - p.angle);
      if (Math.abs(diff) > 0.72) continue;
      if (!hasLineOfSight(run, p.x, p.y, e.x, e.y)) continue;
      damageEnemy(run, e, def.damage);
      hitAny = true;
    }
    if (hitAny) run.sounds.push('hit');
    return;
  }

  const projKind = def.id === 'staff' ? 'fireball' : def.id === 'crossbow' ? 'bolt' : 'thunder';
  run.sounds.push(def.id === 'staff' ? 'fireball' : def.id === 'crossbow' ? 'crossbow' : 'thunder');

  for (let i = 0; i < def.pellets; i++) {
    const offset = def.pellets === 1 ? 0 : ((i / (def.pellets - 1)) - 0.5) * def.spread;
    const ang = p.angle + offset;
    run.projectiles.push({
      id: run.nextId++,
      fromPlayer: true,
      kind: projKind,
      x: p.x + Math.cos(ang) * 0.35,
      y: p.y + Math.sin(ang) * 0.35,
      vx: Math.cos(ang) * def.speed,
      vy: Math.sin(ang) * def.speed,
      damage: def.damage,
      splash: def.splash,
      life: def.range / def.speed,
    });
  }
}

function damageEnemy(run: DungeonRun, e: EnemyState, dmg: number): void {
  if (e.dead) return;
  e.hp -= dmg;
  e.hurtTimer = 0.16;
  e.alert = true;
  run.effects.push({ x: e.x, y: e.y, kind: e.elite ? 'ghost' : 'spark', age: 0, duration: 0.3 });

  if (e.hp <= 0) {
    e.hp = 0;
    e.dead = true;
    e.deathTimer = 0.45;
    run.kills += 1;
    updateRecord(run);
    run.effects.push({ x: e.x, y: e.y, kind: 'smoke', age: 0, duration: 0.45 });

    if (e.elite) {
      run.sounds.push('eliteDie');
      const rawName = e.name.replace(/^☠\s*失落英靈\s*·\s*/, '');
      const dropKind = run.player.hp < 65 ? 'hp' : run.player.mp < 45 ? 'mp' : 'armor';
      const dropLabel = dropKind === 'hp' ? '生命藥水' : dropKind === 'mp' ? '魔力水晶' : '騎士護甲';
      run.map.pickups.push({ id: run.nextId++, kind: dropKind, x: e.x, y: e.y, collected: false });
      pushMessage(run, `淨化了 ${rawName} 的殘影！掉落 ${dropLabel}`, '#9ef0ff', 4.2);
    } else {
      run.sounds.push('enemyDie');
      // 一般怪物小機率掉魔力水晶，維持法杖續航
      if (run.kills % 3 === 0) {
        run.map.pickups.push({ id: run.nextId++, kind: 'mp', x: e.x, y: e.y, collected: false });
      }
    }
  }
}

function damagePlayer(run: DungeonRun, dmg: number): void {
  const p = run.player;
  if (p.dead) return;
  const absorbed = Math.min(p.armor, Math.round(dmg * 0.5));
  p.armor -= absorbed;
  p.hp = Math.max(0, p.hp - (dmg - absorbed));
  p.hurtFlash = 0.35;
  if (p.hp <= 0) {
    p.dead = true;
    run.sounds.push('gameOver');
    pushMessage(run, `你在 B${run.floor}F 倒下了…（共擊敗 ${run.kills} 隻魔物）`, '#ff7b7b', 6);
  } else {
    run.sounds.push('playerHurt');
  }
}

function collectPickup(run: DungeonRun, item: PickupState): void {
  const p = run.player;
  if (item.collected) return;

  switch (item.kind) {
    case 'hp':
      if (p.hp >= p.maxHp) return;
      p.hp = Math.min(p.maxHp, p.hp + 25);
      pushMessage(run, '飲用生命藥水 +25 HP', '#ff8c8c', 2.4);
      break;
    case 'mp':
      if (p.mp >= p.maxMp) return;
      p.mp = Math.min(p.maxMp, p.mp + 20);
      pushMessage(run, '吸收魔力水晶 +20 MP', '#8fd8ff', 2.4);
      break;
    case 'armor':
      if (p.armor >= p.maxArmor) return;
      p.armor = Math.min(p.maxArmor, p.armor + 25);
      pushMessage(run, '裝備騎士護甲 +25 ARMOR', '#ffe082', 2.4);
      break;
    case 'key_red':
      p.keys.red = true;
      pushMessage(run, '獲得 紅寶石鑰匙！', '#ff7b7b', 3.2);
      break;
    case 'key_blue':
      p.keys.blue = true;
      pushMessage(run, '獲得 藍寶石鑰匙！', '#7bc4ff', 3.2);
      break;
    case 'key_gold':
      p.keys.gold = true;
      pushMessage(run, '獲得 黃金鑰匙！', '#ffd86b', 3.2);
      break;
    case 'chest_crossbow':
      p.unlockedWeapons.crossbow = true;
      p.weapon = 'crossbow';
      p.mp = Math.min(p.maxMp, p.mp + 24);
      run.sounds.push('unlockWeapon');
      pushMessage(run, '開啟寶箱！解鎖【3 秘銀散射弩】(+24 MP)', '#ffd86b', 4.5);
      item.collected = true;
      p.pickupFlash = 0.35;
      return;
    case 'chest_grimoire':
      p.unlockedWeapons.grimoire = true;
      p.weapon = 'grimoire';
      p.mp = Math.min(p.maxMp, p.mp + 32);
      run.sounds.push('unlockWeapon');
      pushMessage(run, '開啟寶箱！解鎖【4 雷霆魔導書】(+32 MP)', '#ffd86b', 4.5);
      item.collected = true;
      p.pickupFlash = 0.35;
      return;
    case 'chest_loot':
      p.hp = Math.min(p.maxHp, p.hp + 30);
      p.mp = Math.min(p.maxMp, p.mp + 24);
      p.armor = Math.min(p.maxArmor, p.armor + 20);
      pushMessage(run, '開啟秘寶箱！HP/MP/護甲大幅回復', '#ffd86b', 3.5);
      break;
  }
  item.collected = true;
  p.pickupFlash = 0.25;
  run.sounds.push('pickup');
}

export function stepDungeon(run: DungeonRun, input: DungeonInput, dt: number): void {
  const clampedDt = Math.min(0.05, Math.max(0, dt));
  run.time += clampedDt;
  if (run.floorTransition > 0) run.floorTransition = Math.max(0, run.floorTransition - clampedDt);

  // 更新訊息
  for (let i = run.messages.length - 1; i >= 0; i--) {
    const msg = run.messages[i];
    if (!msg) continue;
    msg.ttl -= clampedDt;
    if (msg.ttl <= 0) run.messages.splice(i, 1);
  }

  // 更新特效
  for (let i = run.effects.length - 1; i >= 0; i--) {
    const fx = run.effects[i];
    if (!fx) continue;
    fx.age += clampedDt;
    if (fx.age >= fx.duration) run.effects.splice(i, 1);
  }

  const p = run.player;
  if (p.hurtFlash > 0) p.hurtFlash = Math.max(0, p.hurtFlash - clampedDt);
  if (p.pickupFlash > 0) p.pickupFlash = Math.max(0, p.pickupFlash - clampedDt);
  if (p.dead) return;

  // 切換武器
  if (input.selectWeapon && p.unlockedWeapons[input.selectWeapon]) {
    p.weapon = input.selectWeapon;
  }

  // 轉向與移動
  p.angle = normalizeAngle(p.angle + input.turn);
  const moveSpeed = 3.7;
  const fwdX = Math.cos(p.angle);
  const fwdY = Math.sin(p.angle);
  const rightX = -fwdY;
  const rightY = fwdX;
  let vx = fwdX * input.forward + rightX * input.strafe;
  let vy = fwdY * input.forward + rightY * input.strafe;
  const vLen = Math.hypot(vx, vy);
  if (vLen > 1) {
    vx /= vLen;
    vy /= vLen;
  }

  const [nx, ny] = moveWithSlide(run, p.x, p.y, vx * moveSpeed * clampedDt, vy * moveSpeed * clampedDt, PLAYER_RADIUS);
  const moved = Math.hypot(nx - p.x, ny - p.y);
  p.x = nx;
  p.y = ny;

  if (moved > 0.002) {
    p.bobPhase += clampedDt * 11;
    p.bobAmount = Math.min(1, p.bobAmount + clampedDt * 8);
    markExplored(run);
  } else {
    p.bobAmount = Math.max(0, p.bobAmount - clampedDt * 8);
  }

  // 冷卻與自然微幅回魔（每 2.5 秒 +1，避免完全卡死）
  if (p.attackTimer > 0) p.attackTimer = Math.max(0, p.attackTimer - clampedDt);
  if (p.attackAnim > 0) p.attackAnim = Math.max(0, p.attackAnim - clampedDt * 4.5);

  if (input.interact) tryInteract(run);
  if (input.attack) performAttack(run);

  // 撿取道具
  for (const item of run.map.pickups) {
    if (item.collected) continue;
    if (Math.hypot(item.x - p.x, item.y - p.y) < 0.62) {
      collectPickup(run, item);
    }
  }

  // 更新門動畫
  for (const door of run.map.doors) {
    if (door.opening) {
      door.open = Math.min(1, door.open + clampedDt * 2.4);
      if (door.open >= 1) {
        door.closeTimer -= clampedDt;
        const someoneInDoor =
          Math.hypot(p.x - (door.x + 0.5), p.y - (door.y + 0.5)) < 0.85 ||
          run.map.enemies.some((e) => !e.dead && Math.hypot(e.x - (door.x + 0.5), e.y - (door.y + 0.5)) < 0.85);
        if (door.closeTimer <= 0 && !someoneInDoor) door.opening = false;
      }
    } else if (door.open > 0) {
      door.open = Math.max(0, door.open - clampedDt * 2.0);
    }
  }

  // 更新投射物
  for (let i = run.projectiles.length - 1; i >= 0; i--) {
    const pr = run.projectiles[i];
    if (!pr) continue;
    pr.life -= clampedDt;
    const nextX = pr.x + pr.vx * clampedDt;
    const nextY = pr.y + pr.vy * clampedDt;

    let hitWall = false;
    if (isBlocked(run, nextX, nextY, 0.08)) {
      hitWall = true;
    } else {
      pr.x = nextX;
      pr.y = nextY;
    }

    let exploded = hitWall || pr.life <= 0;

    if (pr.fromPlayer) {
      for (const e of run.map.enemies) {
        if (e.dead) continue;
        if (Math.hypot(e.x - pr.x, e.y - pr.y) < 0.48) {
          damageEnemy(run, e, pr.damage);
          run.sounds.push('hit');
          exploded = true;
          break;
        }
      }
      if (exploded && pr.splash > 0) {
        for (const e of run.map.enemies) {
          if (e.dead) continue;
          const d = Math.hypot(e.x - pr.x, e.y - pr.y);
          if (d < pr.splash) {
            damageEnemy(run, e, Math.round(pr.damage * 0.55 * (1 - d / pr.splash)));
          }
        }
      }
    } else if (!exploded && Math.hypot(p.x - pr.x, p.y - pr.y) < 0.42) {
      damagePlayer(run, pr.damage);
      exploded = true;
    }

    if (exploded) {
      run.effects.push({
        x: pr.x,
        y: pr.y,
        kind: pr.kind === 'ghost_orb' ? 'ghost' : 'spark',
        age: 0,
        duration: 0.28,
      });
      run.projectiles.splice(i, 1);
    }
  }

  // 更新怪物 AI
  for (const e of run.map.enemies) {
    if (e.dead) {
      if (e.deathTimer > 0) e.deathTimer = Math.max(0, e.deathTimer - clampedDt);
      continue;
    }
    e.animT += clampedDt;
    if (e.hurtTimer > 0) e.hurtTimer = Math.max(0, e.hurtTimer - clampedDt);
    if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - clampedDt);

    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy);
    const sees = dist < 11 && hasLineOfSight(run, e.x, e.y, p.x, p.y);
    if (sees) e.alert = true;
    if (!e.alert) continue;

    // 攻擊或追擊
    if (sees && dist <= e.attackRange && e.attackCooldown <= 0) {
      if (e.ranged && dist > 1.3) {
        const ang = Math.atan2(dy, dx);
        const speed = e.elite ? 6.2 : 5.2;
        run.projectiles.push({
          id: run.nextId++,
          fromPlayer: false,
          kind: e.elite ? 'ghost_orb' : 'enemy_orb',
          x: e.x + Math.cos(ang) * 0.35,
          y: e.y + Math.sin(ang) * 0.35,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          damage: e.damage,
          splash: 0,
          life: 2.8,
        });
        e.attackCooldown = e.elite ? 1.55 : 1.9;
      } else if (dist <= 1.25) {
        damagePlayer(run, e.damage);
        e.attackCooldown = 1.1;
      }
    }

    const desiredStop = e.ranged ? 3.2 : 0.85;
    if (dist > desiredStop) {
      let mx = (dx / dist) * e.speed * clampedDt;
      let my = (dy / dist) * e.speed * clampedDt;
      // 輕微分離力避免怪物完全重疊
      for (const other of run.map.enemies) {
        if (other === e || other.dead) continue;
        const odx = e.x - other.x;
        const ody = e.y - other.y;
        const od = Math.hypot(odx, ody);
        if (od > 0.01 && od < 0.65) {
          mx += (odx / od) * 1.4 * clampedDt;
          my += (ody / od) * 1.4 * clampedDt;
        }
      }
      const [ex, ey] = moveWithSlide(run, e.x, e.y, mx, my, 0.26);
      e.x = ex;
      e.y = ey;
    }
  }
}

export function normalizeAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

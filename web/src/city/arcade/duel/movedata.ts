/** 對打機的招式資料（基礎值）。角色再用 `chars.ts` 的 `mods` 與傷害倍率調整。 */
export type MoveKey =
  | 'jab' | 'punch' | 'hpunch' | 'lkick' | 'kick' | 'hkick' | 'cpunch' | 'ckick' | 'jpunch' | 'jkick'
  | 'rising' | 'spin' | 'fireball' | 'quake' | 'rush' | 'throw';

export interface MoveData {
  startup: number; active: number; recover: number; dmg: number; reach: number; lo: number; hi: number;
  /** 'throw' 不能被防禦。 */
  level: 'high' | 'mid' | 'low' | 'throw'; stun: number; blockStun: number; push: number;
  launch?: boolean; advance?: number; rise?: number; invuln?: [number, number]; special?: boolean;
  /** 持續判定期間每隔幾格重新計算一次命中（連拳）。 */
  multi?: number;
  /** 飛行物速度。 */
  speed?: number;
}

export const MOVES: Record<MoveKey, MoveData> = {
  jab:     { startup: 3,  active: 2,  recover: 6,  dmg: 4,  reach: 52, lo: 62, hi: 100, level: 'mid',  stun: 12, blockStun: 7,  push: 1.8 },
  punch:   { startup: 4,  active: 3,  recover: 8,  dmg: 6,  reach: 56, lo: 62, hi: 100, level: 'mid',  stun: 15, blockStun: 9,  push: 2.4 },
  hpunch:  { startup: 8,  active: 3,  recover: 14, dmg: 11, reach: 78, lo: 60, hi: 104, level: 'mid',  stun: 22, blockStun: 12, push: 3.6 },
  lkick:   { startup: 5,  active: 3,  recover: 10, dmg: 5,  reach: 70, lo: 30, hi: 92,  level: 'mid',  stun: 13, blockStun: 8,  push: 2.2 },
  kick:    { startup: 7,  active: 4,  recover: 12, dmg: 9,  reach: 96, lo: 20, hi: 92,  level: 'mid',  stun: 19, blockStun: 11, push: 3.2 },
  hkick:   { startup: 11, active: 4,  recover: 18, dmg: 13, reach: 118, lo: 30, hi: 96, level: 'mid',  stun: 26, blockStun: 13, push: 4.5, launch: true },
  cpunch:  { startup: 4,  active: 3,  recover: 9,  dmg: 5,  reach: 52, lo: 24, hi: 56,  level: 'mid',  stun: 14, blockStun: 9,  push: 2 },
  ckick:   { startup: 8,  active: 4,  recover: 16, dmg: 8,  reach: 72, lo: 0,  hi: 24,  level: 'low',  stun: 20, blockStun: 11, push: 3, launch: true },
  jpunch:  { startup: 3,  active: 14, recover: 0,  dmg: 7,  reach: 62, lo: 20, hi: 80,  level: 'high', stun: 16, blockStun: 10, push: 2.4 },
  jkick:   { startup: 4,  active: 16, recover: 0,  dmg: 9,  reach: 76, lo: 0,  hi: 60,  level: 'high', stun: 18, blockStun: 11, push: 3 },
  rising:  { startup: 3,  active: 12, recover: 40, dmg: 15, reach: 50, lo: 10, hi: 150, level: 'mid',  stun: 30, blockStun: 14, push: 1, launch: true, rise: 12, invuln: [0, 12], special: true },
  spin:    { startup: 6,  active: 20, recover: 20, dmg: 11, reach: 68, lo: 10, hi: 90,  level: 'mid',  stun: 22, blockStun: 12, push: 4, advance: 4.4, special: true },
  fireball:{ startup: 12, active: 1,  recover: 22, dmg: 12, reach: 0,  lo: 0,  hi: 0,   level: 'mid',  stun: 20, blockStun: 10, push: 3.5, special: true, speed: 6.2 },
  quake:   { startup: 18, active: 1,  recover: 28, dmg: 14, reach: 0,  lo: 0,  hi: 0,   level: 'low',  stun: 24, blockStun: 12, push: 3.5, launch: true, special: true, speed: 3.6 },
  rush:    { startup: 6,  active: 22, recover: 18, dmg: 4,  reach: 70, lo: 40, hi: 100, level: 'mid',  stun: 16, blockStun: 8,  push: 1.2, advance: 3.4, multi: 7, special: true },
  throw:   { startup: 8,  active: 2,  recover: 22, dmg: 14, reach: 62, lo: 0,  hi: 120, level: 'throw', stun: 30, blockStun: 0, push: 3.4 },
};

/** 站著的普通拳腳：按鍵力道 1／2／3（輕／中／重）。 */
export const NORMALS = { punch: ['jab', 'punch', 'hpunch'], kick: ['lkick', 'kick', 'hkick'] } as const;
/** 打中後可以取消成必殺技的招式。 */
export const CANCELABLE: ReadonlySet<MoveKey> = new Set<MoveKey>(['jab', 'punch', 'hpunch', 'lkick', 'kick', 'hkick', 'cpunch', 'ckick']);

// 秘技變身巨大怪獸（S126，純函式）：走路時輸入「上上下下左左右右」變成 50 公尺的原創怪獸 KAIJU_SECONDS 秒。
// 外型不能是哥吉拉（東寶的角色），用 Quaternius 的 CC0 T-Rex 放大、加背鰭，見 kaijuModel.ts

export const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowLeft', 'ArrowRight', 'ArrowRight'];
// 反過來（右右左左下下上上）是召喚一隻電腦控制的怪獸（S129，使用者要求）
export const KONAMI_REVERSE = [...KONAMI].reverse();
export const KONAMI_GAP = 1.5; // 兩個鍵之間超過幾秒就重來
export const KAIJU_SECONDS = 300; // 一次扮演 5 分鐘（使用者決定）
export const KAIJU_HEIGHT = 50 / 3.75; // 50 公尺（1 單位約 3.75 公尺）
export const KAIJU_WALK = 3; // 走路每秒幾單位（約時速 40 公里，跨一步十幾公尺）
export const KAIJU_RUN = 7; // 按 Shift 跑
// 血量（S126 使用者要求：只有玩家的武器打得痛、NPC 打不痛，而且不太容易打死）：
// 一個人全力打約 2.5～3 分鐘、三個人約 1 分鐘；KAIJU_REGEN_DELAY 秒沒被打到開始回血
export const KAIJU_HP = 4000;
export const KAIJU_REGEN_DELAY = 8;
export const KAIJU_REGEN = 15; // 每秒回多少
export const KAIJU_DEATH = 3; // 打死後倒地動畫幾秒才變回人
// 每種武器打怪獸是原本傷害的幾倍：子彈打 50 公尺的怪獸刮痧，狙擊槍獎勵打得準，爆炸物全額；拳頭小刀夠不到
const KAIJU_TAKES: Record<string, number> = { punch: 0, knife: 0, pistol: 0.15, rifle: 0.08, minigun: 0.07, sniper: 0.4, rocket: 1, grenade: 1 };

/** 這一下打掉怪獸多少血（damage 是那把武器原本的傷害）。 */
export function kaijuDamage(weapon: string, damage: number): number {
  return damage * (KAIJU_TAKES[weapon] ?? 0);
}

/** 怪獸的身體（自己的座標：頭朝 +z，原點在腳下）：射擊、爆炸判斷打不打得到用。 */
export const KAIJU_BODY = { halfW: 2.6, back: 7.5, front: 6, top: 12 };

/** 世界座標換到怪獸自己的座標（x 往左右、z 往頭、y 離地）。 */
export function toKaiju(p: { x: number; y: number; z: number }, k: { x: number; y: number; z: number; heading: number }) {
  const dx = p.x - k.x;
  const dz = p.z - k.z;
  const c = Math.cos(k.heading);
  const s = Math.sin(k.heading);
  return { x: dx * c - dz * s, y: p.y - k.y, z: dx * s + dz * c };
}

/** 點離怪獸身體多遠（在身體裡是 0）。 */
export function kaijuDistance(p: { x: number; y: number; z: number }, k: { x: number; y: number; z: number; heading: number }) {
  const q = toKaiju(p, k);
  const b = KAIJU_BODY;
  const dx = Math.max(0, Math.abs(q.x) - b.halfW);
  const dz = Math.max(0, q.z - b.front, -b.back - q.z);
  const dy = Math.max(0, q.y - b.top, -q.y);
  return Math.hypot(dx, dy, dz);
}

/** 射線（eye 起、dir 單位向量）打到怪獸身體的距離；沒打到 null。slab 法。 */
export function rayKaiju(eye: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, k: { x: number; y: number; z: number; heading: number }, scale = 1): number | null {
  // scale：畫小的巨人（S234 森林小巨人）——起點換成縮放前的座標再量，距離乘回來
  const r = toKaiju(eye, k);
  const o = { x: r.x / scale, y: r.y / scale, z: r.z / scale };
  const c = Math.cos(k.heading);
  const s = Math.sin(k.heading);
  const d = { x: dir.x * c - dir.z * s, y: dir.y, z: dir.x * s + dir.z * c };
  const b = KAIJU_BODY;
  let lo = 0;
  let hi = Infinity;
  for (const [oa, da, min, max] of [[o.x, d.x, -b.halfW, b.halfW], [o.y, d.y, 0, b.top], [o.z, d.z, -b.back, b.front]] as const) {
    if (Math.abs(da) < 1e-9) {
      if (oa < min || oa > max) return null;
      continue;
    }
    const t1 = (min - oa) / da;
    const t2 = (max - oa) / da;
    lo = Math.max(lo, Math.min(t1, t2));
    hi = Math.min(hi, Math.max(t1, t2));
    if (lo > hi) return null;
  }
  return lo * scale;
}

// 吐息能量（S126 使用者要求）：滿的時候按住最多噴 BREATH_SECONDS 秒，放開才充能，0 到滿 BREATH_CHARGE 秒；用光要放開、充到 BREATH_MIN 才能再噴
export const BREATH_SECONDS = 5;
export const BREATH_CHARGE = 5;
export const BREATH_MIN = 0.05;

/** 走一格的能量（0～1）：噴的時候扣、沒噴的時候充。 */
export function stepEnergy(e: number, firing: boolean, dt: number): number {
  return Math.min(1, Math.max(0, firing ? e - dt / BREATH_SECONDS : e + dt / BREATH_CHARGE));
}

export const BREATH_RANGE = 90; // 光束最遠打多遠
export const BREATH_TICK = 0.12; // 每隔幾秒沿光束算一次拆樓
export const BREATH_BOOM = 0.35; // 終點每隔幾秒炸一次（人車照火箭算）
// 巨人（S188）：上上下下上上下下變身成人形巨人（2026-11-25 使用者：原本是變身秘技 10% 機率，改成自己一串；怪獸維持原本的秘技），
// 反過來（下下上上下下上上）叫出電腦巨人；變身落雷、以變身點為中心大爆炸；左鍵按住蓄力、放開蒸氣爆發
export const TITAN_CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown'];
export const TITAN_CODE_REVERSE = [...TITAN_CODE].reverse();
export const TITAN_WALK = 2; // 巨人走、跑每秒幾單位（2026-11-25 使用者：巨物移動要慢，怪獸是 3／7；步伐動畫照它算，titanModel.ts）
export const TITAN_RUN = 4.5;
export const TITAN_ARRIVAL_R = 22; // 變身爆炸半徑（約 80 公尺）
export const VENT_CHARGE = 2; // 蒸氣爆發蓄滿幾秒
export const VENT_MIN_R = 10; // 蓄力最少、最多時的爆炸半徑（2026-11-25 使用者要大一點：原本 7～16）
export const VENT_MAX_R = 28; // 比變身爆炸（TITAN_ARRIVAL_R 22）還大一點
export const VENT_MIN = 0.2; // 蓄力不到這麼多放開不算
export const VENT_COOLDOWN = 12; // 爆發後幾秒才能再蓄力（2026-11-25 使用者：原本 3 秒一直放，拿鉤索的人靠不近）
export const VENT_SHOW = 1.2; // 爆發後冒蒸氣幾秒（這段時間 kb 帶爆發中心，別人照它畫蒸氣）
/** 蓄力 charge（0～1）放開時的爆炸半徑 */
export const ventRadius = (charge: number) => VENT_MIN_R + (VENT_MAX_R - VENT_MIN_R) * Math.min(Math.max(charge, 0), 1);
export const TITAN_CAM = { back: 34, up: 9, look: 1.05 }; // 巨人是直立的、肩膀寬，鏡頭再遠再高，從頭上看出去（S188）
export const KAIJU_CAM = { back: 26, up: 5, look: 0.75 }; // 第三人稱鏡頭：往後、往上多少，看著身高的幾成

export interface KonamiBuffer {
  n: number; // 已經對了幾個
  at: number; // 上一個鍵的時間（秒）
}

/** 按了一個鍵：照順序對就往下走，錯了或隔太久重來（錯的那個鍵剛好是開頭就算第一個）；整串對完回 true 並歸零。 */
export function konami(buf: KonamiBuffer, code: string, now: number, seq = KONAMI): boolean {
  if (now - buf.at > KONAMI_GAP) buf.n = 0;
  buf.at = now;
  if (code === seq[buf.n]) buf.n++;
  // 對錯了：開頭兩個一樣的鍵多按了一個（上上上下…）時最後兩個還算數，其他從第一個重來
  else buf.n = code === seq[0] ? (buf.n === 2 ? 2 : 1) : 0;
  if (buf.n < seq.length) return false;
  buf.n = 0;
  return true;
}

/** 剩幾秒（until 是 Date.now 毫秒）；結束了是 0。 */
export function kaijuLeft(until: number, now: number): number {
  return Math.max(0, (until - now) / 1000);
}

/** m:ss */
export function kaijuClock(seconds: number): string {
  const s = Math.ceil(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// 電腦控制的怪獸（S129）：召喚的人的分頁算，狀態併在他的狀態裡送（nk），別人當成一位假的在線玩家怪獸畫，
// 編號用 npcKaijuId（負的，不會跟連線編號撞），打牠的打擊照這個編號送給召喚的人
export const NPC_KAIJU_NAME = '失控怪獸';
export const NPC_KAIJU_REACH = 40; // 離目標多近停下來噴
// 近身攻擊（2026-11-30 使用者：光束噴完就沒有攻擊方式了）：恐龍咬／甩尾、巨人揮拳，打在身前 CLAW_AHEAD；電腦怪獸能量用光就走近用它
export const CLAW_REACH = 11; // 電腦怪獸走到離目標多近開始近身攻擊
export const CLAW_AHEAD = 9; // 打在身前多遠
export const CLAW_COOLDOWN = 2.2;
export const CLAW_SHOW = 0.5; // 打出去的那一點在狀態裡帶多久（kc），讓合體機器人那台判得到
export const CLAW_R = 4; // 近身攻擊的爆炸半徑（倒樓、炸人車）
export const NPC_KAIJU_FOCUS = 20; // 盯同一個目標最多幾秒，到了換一個

export function npcKaijuId(owner: number): number {
  return -1000 - owner;
}

/** 召喚的人的連線編號；不是電腦怪獸的編號回 null。 */
export function npcKaijuOwner(id: number): number | null {
  return id <= -1000 ? -1000 - id : null;
}

/**
 * 挑下一個要打的（無差別）：先隨機挑一類（建築、行人、軍隊、玩家，空的不算），再從那類離怪獸最近的幾個裡隨機挑一個
 * （整座城隨機挑的話常常走到城的另一頭才打得到）。都沒有回 null。
 */
export function pickPrey<T extends { x: number; z: number }>(groups: T[][], from: { x: number; z: number }, rand: () => number, near = 6): T | null {
  const live = groups.filter((g) => g.length);
  if (!live.length) return null;
  const g = live[Math.floor(rand() * live.length)]!;
  const d = (t: T) => Math.hypot(t.x - from.x, t.z - from.z);
  const close = [...g].sort((a, b) => d(a) - d(b)).slice(0, near);
  return close[Math.floor(rand() * close.length)]!;
}

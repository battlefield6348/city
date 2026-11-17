// 會開的軍艦（S147，使用者要求；純函式，不碰 Three.js）。
// 使用者決定：一個人也能開也能打，但要自己跑位置——駕駛室舵輪開船（離開舵位放掉油門慢慢漂）、砲塔室瞄準鏡開火、砲塔室裡搬砲彈裝填（S147 第 2 版，見 warshipRooms.ts）；
// 砲塔只存 1 發，開完要裝填才能再開，所以人越多越輕鬆（一人開船閃海怪、一人開砲、一人裝填）。
// 開砲位按 G 發「需要裝填」、裝填位裝好自動（或按 G）發「已裝填」，船上的人都看得到。被海怪打會扣血，沉了 RESPAWN 秒後碼頭換一艘。
// 多人：狀態由車流主機算（同 S145 海怪的 seaLife），其他人只送自己的請求（掌舵、油門方向、開火、裝填、訊號），收主機的狀態畫。
import { stepBoat, toBoat, type BoatEnv, type BoatHandling, type BoatState } from './boat';
import { SHIP, SHIP_LEN, SHIP_SCALE, type Ship } from './port';
import type { Point } from './walk';

const K = SHIP_SCALE;
// 軍艦：很重、起步慢、轉得慢（boat.ts 的郵輪 top 5、turnRate 0.3）
export const WARSHIP: BoatHandling = { body: { len: SHIP_LEN / 2, w: SHIP.beam * K }, top: 3.6, accel: 0.32, brake: 0.45, reverse: 1.2, turnRate: 0.17, turnFull: 1.4, grip: 0.6, hp: 0 };
export const WARSHIP_RANGE = 300; // 軍艦往外海能開多遠（從海岸線量；小船 BOAT_RANGE 150；2026-11-16 使用者要開放大一點、至少開到地圖邊界）
export const WARSHIP_HP = 300; // 使用者回報太容易沉（2026-11-16）：100 → 300，單獨對利維坦（每 6 秒一發 15）約 2 分鐘
export const WARSHIP_TOP = 6; // 船身從水面往上多高打得到（含艦橋）
export const LOAD_SECONDS = 2; // 在彈藥艙口按住 E 多久裝好一發
export const RESPAWN_SECONDS = 60; // 沉了多久後碼頭換一艘
export const DOCK_SNAP = { dist: 1.5, speed: 0.35, heading: 0.2 }; // 夠靠近停靠位置、夠慢、方向對就吸回去停好（舷梯放下）
// 被海怪打（seaLife 的事件，主機照離船身多遠扣）：砲擊、拍浪、觸手抓、把船拖下去；海軍的砲彈（事件沒帶 monster）減半，同 S145 海軍打人
export const DAMAGE = { shell: 15, bat: 8, navyShell: 7, wave: 5, grab: 10, sink: 30 } as const; // bat：怪蝠撞上（2026-11-17，防空沒顧好時才不會沉太快）
export const WAVE_REACH = 14; // 拍浪多近算（同 CityScene.seaAction）
export const HIT_PAD = 0.8; // 砲擊落點離船身（長方形）多近算打中（原本用船身半長當圓的半徑，船旁 10 單位也算中，海軍散開的砲彈幾乎全中）

// 甲板上的入口（模型座標，未縮放）：後上層建築（艦橋那段，靠甲板那面在 z 5.3）前的兩個傳送點光圈（使用者選光圈），按 F 掌舵／進砲艙（房間在地圖底下，見 warshipRooms.ts）
// 2026-11-16 使用者：開船要在艦橋底下、開砲與裝填在一個砲塔空間（像《鐵巢重砲》），可以把人傳到地圖上看不到的地方
export const DOORS = {
  helm: { x: -1.6, z: 5.75 }, // 艦橋的門（左舷）：按 F 直接掌舵（駕駛室使用者要拿掉）
  turret: { x: 1.6, z: 5.75 }, // 砲塔艙口（右舷）
  aa: { x: 0, z: 11.5 }, // 防空砲手（後甲板中間；2026-11-17）
  reach: 1 // 離入口多近（世界單位）按 F 進得去
} as const;
export const DOOR_KINDS = ['helm', 'turret', 'aa'] as const;

export type SignalKind = 'need' | 'ready';
export interface Signal {
  seq: number;
  kind: SignalKind;
  from: number; // 誰發的（連線編號）
}
export interface WarshipState extends BoatState {
  hp: number;
  ammo: 0 | 1; // 砲膛裡有沒有砲彈
  casing: boolean; // 開完砲砲尾留著彈殼，要先退掉才能再裝（S147 第 2 版）
  docked: boolean;
  helm: number | null; // 掌舵的連線編號
  sunk: number | null; // 沉了還要幾秒換新的
  signals: Signal[]; // 最近的訊號（主機每則一個流水號）
  sigSeq: number;
}
/** 每個人送的：要不要掌舵、油門方向（掌舵時才有用）、開火／裝填／訊號各一個流水號（變了才算一次）。 */
export interface WarshipRequest {
  helm: boolean;
  throttle: number;
  steer: number;
  fire: number;
  load: number;
  eject: number;
  sig: number;
  sigKind: SignalKind;
  act: Act; // 正在做什麼（給隊友看：名牌、手上的砲彈）
  prog: number; // 送彈進度 0～1
  dmg: number; // 累計打了軍艦多少血（2026-11-17 使用者：玩家武器、載具要打得到軍艦）；主機照增加的量扣
  aimH: number; // 瞄的世界方向（弧度）與仰角（度）：act 是 sight 時是艦砲，別人照它轉砲塔；act 是 aa 時是從軍艦模型原點看瞄準點，別人照它轉防空砲座（2026-11-17 使用者：大家都看得到砲轉去哪）
  aimE: number;
  aimD: number; // 防空：瞄準點離軍艦模型原點多遠（八門砲照同一點瞄，距離不同角度就不同）
}
export type Act = 'none' | 'carry' | 'load' | 'sight' | 'helm' | 'aa';
const ACTS: Act[] = ['none', 'carry', 'load', 'sight', 'helm', 'aa']; // 線上照索引，只往後加
export const NO_REQUEST: WarshipRequest = { helm: false, throttle: 0, steer: 0, fire: 0, load: 0, eject: 0, sig: 0, sigKind: 'need', act: 'none', prog: 0, dmg: 0, aimH: 0, aimE: 0, aimD: 0 };
export type RequestSeen = { fire: number; load: number; eject: number; sig: number; dmg: number };
export const MAX_DMG_STEP = 100; // 一則最多算多少傷害（別人送的不可信）

/** 船身中心的姿態（BoatState，heading 是船頭）↔ 模型原點（Ship，heading 是模型 +z＝船尾）。 */
const Z_MID = (SHIP.zMin + SHIP.zMax) / 2;
export function shipPose(s: Pick<BoatState, 'x' | 'z' | 'heading'>): { x: number; z: number; heading: number } {
  const heading = s.heading + Math.PI;
  return { x: s.x - Math.sin(heading) * Z_MID * K, z: s.z - Math.cos(heading) * Z_MID * K, heading };
}
export function centerPose(ship: Pick<Ship, 'x' | 'z' | 'heading'>): { x: number; z: number; heading: number } {
  return { x: ship.x + Math.sin(ship.heading) * Z_MID * K, z: ship.z + Math.cos(ship.heading) * Z_MID * K, heading: ship.heading - Math.PI };
}

/** 停在碼頭的新船（dock 是 port.ts 算的停靠位置）。 */
export function freshWarship(dock: Pick<Ship, 'x' | 'z' | 'heading'>): WarshipState {
  return { ...centerPose(dock), speed: 0, slip: 0, hp: WARSHIP_HP, ammo: 1, casing: false, docked: true, helm: null, sunk: null, signals: [], sigSeq: 0 };
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * 主機每格：沉了就倒數換新的；掌舵的人給油門方向（沒人掌舵放掉油門漂）；在碼頭時油門一推就離開，夠靠近停靠位置又夠慢就吸回去停好。
 */
export function stepWarship(w: WarshipState, input: { throttle: number; steer: number }, dt: number, env: BoatEnv, dock: Pick<Ship, 'x' | 'z' | 'heading'>): WarshipState {
  if (w.sunk !== null) {
    const left = w.sunk - dt;
    return left > 0 ? { ...w, sunk: left, speed: 0, slip: 0 } : { ...freshWarship(dock), signals: w.signals, sigSeq: w.sigSeq };
  }
  const steering = w.helm !== null;
  if (w.docked && (!steering || Math.abs(input.throttle) < 0.01)) return { ...w, speed: 0, slip: 0 };
  const r = stepBoat(w, steering ? input : { throttle: 0, steer: 0 }, dt, WARSHIP, env);
  const home = centerPose(dock);
  const near = Math.hypot(r.x - home.x, r.z - home.z) < DOCK_SNAP.dist && Math.abs(r.speed) < DOCK_SNAP.speed && Math.abs(wrap(r.heading - home.heading)) < DOCK_SNAP.heading;
  // 剛推油門離開碼頭那幾格還在吸附範圍裡：只有放掉油門才吸回去
  if (near && Math.abs(input.throttle) < 0.01) return { ...w, ...home, speed: 0, slip: 0, docked: true };
  return { ...w, x: r.x, z: r.z, heading: r.heading, speed: r.speed, slip: r.slip, docked: false };
}

/** 主機處理一個人的請求（last 是上次處理到的流水號，回傳新的）。now 給訊號排序用不到，流水號就夠。 */
export function applyRequest(w: WarshipState, from: number, req: WarshipRequest, last: RequestSeen): { w: WarshipState; last: RequestSeen } {
  let next = w;
  const seen = { ...last };
  // 開火：砲膛裡有彈才算，打完砲尾留彈殼
  if (w.sunk === null && req.fire !== last.fire) {
    seen.fire = req.fire;
    if (next.ammo > 0) next = { ...next, ammo: 0, casing: true };
  }
  if (w.sunk === null && req.eject !== last.eject) {
    seen.eject = req.eject;
    next = { ...next, casing: false };
  }
  // 送彈：砲尾有彈殼裝不進去（先退）
  if (w.sunk === null && req.load !== last.load) {
    seen.load = req.load;
    if (!next.casing) next = { ...next, ammo: 1 };
  }
  // 玩家打軍艦：照累計值增加的量扣（一則最多 MAX_DMG_STEP），沉了就不再扣
  const hurt = Math.round(req.dmg) - Math.round(last.dmg);
  if (hurt !== 0) {
    seen.dmg = req.dmg;
    if (hurt > 0) next = damage(next, Math.min(MAX_DMG_STEP, hurt));
  }
  if (req.sig !== last.sig) {
    seen.sig = req.sig;
    const seq = next.sigSeq + 1;
    next = { ...next, sigSeq: seq, signals: [...next.signals, { seq, kind: req.sigKind, from }].slice(-6) };
  }
  return { w: next, last: seen };
}

/** 掌舵的人：原本的還要就留著，不然給要的人裡面編號最小的（沉了沒人能掌舵）。 */
export function pickHelm(w: WarshipState, wanting: number[]): number | null {
  if (w.sunk !== null) return null;
  if (w.helm !== null && wanting.includes(w.helm)) return w.helm;
  return wanting.length ? Math.min(...wanting) : null;
}

/** 海怪的攻擊打到船（主機算；e 是 seaLife 的事件：kind、落點）：回傳扣幾點血。 */
export function seaDamage(w: WarshipState, e: Point & { kind: string; monster?: string; bat?: boolean }, crewOwner: boolean): number {
  if (w.sunk !== null) return 0;
  const d = toBoat(e, w, WARSHIP.body); // 到船身長方形的距離（在船身上是 0）
  if (e.kind === 'wave') return d < WAVE_REACH ? DAMAGE.wave : 0;
  if (e.kind === 'shell') return d < HIT_PAD ? (e.bat ? DAMAGE.bat : e.monster ? DAMAGE.shell : DAMAGE.navyShell) : 0;
  if (e.kind === 'grab') return crewOwner && d < 6 ? DAMAGE.grab : 0;
  if (e.kind === 'sink') return crewOwner && d < 6 ? DAMAGE.sink : 0;
  return 0;
}

export function damage(w: WarshipState, n: number): WarshipState {
  if (n <= 0 || w.sunk !== null) return w;
  const hp = Math.max(0, w.hp - n);
  return hp > 0 ? { ...w, hp } : { ...w, hp: 0, sunk: RESPAWN_SECONDS, speed: 0, slip: 0, helm: null, ammo: 0, casing: false, docked: false };
}

// ---- 線上格式（別人送的不可信，壞掉整則不收） ----
const r2 = (n: number) => Math.round(n * 100) / 100;
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const KINDS: SignalKind[] = ['need', 'ready'];

export type HostWire = [number, number, number, number, number, number, number, number, number, number, number, [number, number, number][], number];
export function packHost(w: WarshipState): HostWire {
  return [r2(w.x), r2(w.z), r2(w.heading), r2(w.speed), r2(w.slip), w.hp, w.ammo, w.docked ? 1 : 0, w.helm ?? -1, w.sunk === null ? -1 : r2(w.sunk), w.sigSeq, w.signals.map((s) => [s.seq, KINDS.indexOf(s.kind), s.from]), w.casing ? 1 : 0];
}
export function parseHost(raw: unknown): WarshipState | null {
  if (!Array.isArray(raw) || raw.length !== 13 || !finite(raw[12])) return null;
  const n = raw.slice(0, 11);
  if (!n.every(finite) || n.slice(0, 5).some((v) => Math.abs(v as number) > 1e5)) return null;
  const [x, z, heading, speed, slip, hp, ammo, docked, helm, sunk, sigSeq] = n as number[];
  const sig = raw[11];
  if (!Array.isArray(sig) || sig.length > 6) return null;
  const signals: Signal[] = [];
  for (const s of sig) {
    if (!Array.isArray(s) || s.length !== 3 || !s.every(finite) || !KINDS[s[1] as number]) return null;
    signals.push({ seq: s[0] as number, kind: KINDS[s[1] as number]!, from: s[2] as number });
  }
  return { x: x!, z: z!, heading: heading!, speed: speed!, slip: slip!, hp: Math.max(0, Math.min(WARSHIP_HP, hp!)), ammo: ammo! > 0 ? 1 : 0, casing: raw[12] === 1, docked: docked === 1, helm: helm! >= 0 ? helm! : null, sunk: sunk! >= 0 ? sunk! : null, signals, sigSeq: sigSeq! };
}

export type RequestWire = [number, number, number, number, number, number, number, number, number, number, number, number, number, number];
export const packRequest = (q: WarshipRequest): RequestWire => [q.helm ? 1 : 0, r2(q.throttle), r2(q.steer), q.fire, q.load, q.sig, KINDS.indexOf(q.sigKind), q.eject, ACTS.indexOf(q.act), Math.round(q.prog * 100), Math.round(q.dmg), r2(q.aimH), Math.round(q.aimE * 10) / 10, Math.round(q.aimD)];
export function parseRequest(raw: unknown): WarshipRequest | null {
  // 舊版沒有第 11 欄 dmg、第 12～13 欄艦砲瞄準、第 14 欄防空距離，當 0
  if (!Array.isArray(raw) || ![10, 11, 13, 14].includes(raw.length) || !raw.every(finite)) return null;
  const [helm, throttle, steer, fire, load, sig, kind, eject, act, prog, dmg = 0, aimH = 0, aimE = 0, aimD = 0] = raw as number[];
  if (!KINDS[kind!] || !ACTS[act!]) return null;
  const c = (v: number) => Math.max(-1, Math.min(1, v));
  return { helm: helm === 1, throttle: c(throttle!), steer: c(steer!), fire: fire!, load: load!, eject: eject!, sig: sig!, sigKind: KINDS[kind!]!, act: ACTS[act!]!, prog: Math.max(0, Math.min(1, prog! / 100)), dmg: Math.max(0, dmg), aimH: wrap(aimH), aimE: Math.max(-10, Math.min(90, aimE)), aimD: Math.max(0, Math.min(1000, aimD)) };
}

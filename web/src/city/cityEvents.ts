import type { ElementCast, ClashHud } from './spells/elements';
import type { SpellKind } from './spells/wandSpell';
import type { SwimStatus } from './swimming';
import type { LootBag, OwnedLoot } from './costco';
import type { KnockCause, RushPhase } from './ps5Rush';
import type { ArcadeSession } from './arcade/cabinets';
import type { DiscoMode, HomeLightMode } from './costcoModel';
import type { RollCallPhase } from './laborFactory';
import type { PigFormKind } from './pigForm';
import type { LockWarn } from './lockOn';
import type { SignalKind } from './warship';
import type { Role } from './combiner';
import type { Quality } from './futureLook';
import type { HomeTvState } from './homeTv';
import type { Offset } from './rebuild';
import type { Building } from './layout';
import type { CarMod } from './carMod';
import type { LiftDir } from './garageHall';
import type { SummonKind } from './summonWheel';
import type { Kill } from './kills';
import type { PingKind } from './peers';
import type { SiteKind } from './suburbs';
import type { TrackKind } from './raceTrack';
import type { SpotId } from './rites';
import type { WheelPick, Gun, Weapon } from './combat';

// orbit 俯瞰；choose 按了「走進城市」、等著點地面選落腳處；walk 第一人稱行走
export type CityMode = 'orbit' | 'choose' | 'walk';

/** 賽道計時（S88-3）：第幾圈、這圈跑了多久（毫秒）、過了幾個檢查點、上一圈與這趟最佳（還沒有是 null）。 */
export interface LapTimer {
  kind: TrackKind;
  lap: number;
  time: number;
  gate: number;
  gates: number;
  last: number | null;
  best: number | null;
}

export interface CitySceneEvents {
  guardKills?: (total: number) => void;
  musou?: (charge: number, seconds: number) => void;
  restored?: () => void; // S250 魔法城這一輪的破壞復原了
  redStars?: (n: number) => void; // 魔法城擊破滿 50 名的紅星（噬光幽影）
  chill?: (level: number) => void; // 噬光幽影靠近，畫面變冷（0～1）
  element?: (data: ElementCast | { click: number }) => boolean;
  clash?: (state: ClashHud | null, result?: string) => void;
  spell?: (kind: SpellKind, cooldownLeft: number, needMana?: number) => void; // needMana：魔力不足沒放出去，需要百分之幾
  turnBook?: (direction: number) => void;
  spellLoaded?: (kind: SpellKind | null) => void; // 畫好等左鍵蓄力的招式；null 是發射了或取消
  starColor?: () => string | undefined;
  mana?: (percent: number, shield: boolean, barrage: boolean) => void; // 魔法城魔力（S229）
  combiner?: (view: { mine: Role | null; names: (string | null)[]; left: number | null; running: boolean; title: boolean }) => void; // 合體出擊報到名單與倒數（S207）
  combinerPilot?: (hud: PilotHud | null) => void; // 合體後駕駛中的 HUD（S207 第 3 段）；結束是 null
  hopNotice?: (text:string)=>void;
  homeToast?: (text: string) => void; // 住家的小提示（S200 沖水）
  qualityDrop?: (q: Quality) => void; // 走路太慢自動降了畫質（2026-12-04）
  hopCrash?: ()=>void;
  // 模型載入進度（S75）：done／total 組，載入失敗的也算完成；建構時就會開始發
  loading: (done: number, total: number) => void;
  // 點到建築（單號）；點到空白處給 null
  pick: (key: string | null) => void;
  // 滑過建築時給 tooltip 用的資料與容器內座標；離開建築給 null
  hover: (b: Building | null, x: number, y: number) => void;
  // 警方戰鬥機鎖你（S179）：0 沒在鎖、1 鎖定中、2 鎖上了、3 飛彈在追；有變才發
  policeLock?: (lv: LockWarn) => void;
  // 模式或游標鎖定變了（行走時 locked 為 false 代表要點一下畫面才能轉頭）
  mode: (mode: CityMode, locked: boolean) => void;
  // 上下車提示變了：enter 附近有車可以按 F 上車、drive 正在開車（按 F 下車）、null 都不是
  car: (hint: CarHint) => void;
  temple: (kind: SiteKind) => void; // 在郊區聖地的平台上按了 E（S38）
  jiaoLanded: () => void; // 自己擲的筊落地停穩了（S38：面板這時才揭曉結果）
  paperIn: () => void; // 自己燒的金紙進到金爐、火冒起來了（S38：面板這時才出聲）
  templeAway: () => void; // 面板開著時走離了那座聖地（S38：CityView 收起面板）
  cleaning: (state: { progress: number; left: number; tool: boolean; sweeping: boolean; wanted: boolean } | null) => void; // 在聖地打掃消通緝的進度（S50-7），不在打掃是 null
  lapTimer: (state: LapTimer | null) => void; // 賽道計時（S88-3）：開車順著方向衝過終點線開始，開出賽道範圍或下車給 null
  gossip?: () => void;
  civic?: () => void; // 市政大樓：俯瞰點大樓、2D 點廣場、走到大門口按 E（S130），CityView 開市政功能選單
  lab?: () => void; // 市郊高級實驗室（S193）：走到門口按 E，CityView 開實驗室課程
  school?: () => void; // 新人村訓練所（S247）：巨人城北門內側按 E，CityView 開必修課程
  flight?: (departure: CityDeparture) => void;
  springBoard?: () => void;
  beach: (near: boolean) => void; // 走到沙灘附近（S132，換成海浪環境音），離開給 false
  swim?: (status: SwimStatus | null) => void;
  seaAlert?: (kind:'warning'|'roar',monster:'kraken'|'leviathan') => void;
  seaDefeated?: (name:string,killer:number|null) => void;
  warshipSignal?: (kind: SignalKind, from: number) => void; // 軍艦（S147）：船上的人收到「需要裝填」「已裝填」
  seaSound?: (kind: 'cannon' | 'splash') => void;
  firework: (kind: 'launch' | 'boom', dist: number) => void;
  bell: (dist: number) => void; // 腳踏車按鈴（S158）：自己按的 dist 是 0，別人按的是離自己多遠 // 海上煙火升空／炸開（S137），dist 是離自己多遠（CityView 照它延遲、調音量）
  office?: (inside: boolean) => void; // 進出 OFFICE（S162）：HUD 收起武器
  ageGate?: () => void; // 第一次要進夜店（S195）：CityView 跳 18+ 年齡確認視窗，回答交給 answerAgeGate
  bouncer?: (what: 'busy' | 'shoved' | 'up') => void; // 保鏢（S195）：都在忙先擋著／被推倒了／爬起來了
  clubScreen?: (on: boolean) => void; // 夜店銀幕開關變了（S185）：手機的點歌分頁跟著顯示
  sanctuary: (kind: SiteKind | null) => void; // 走進、開進哪座聖地的平台（S38-6，環境音、收起武器的提示用），離開給 null
  // 死了（開始死亡畫面，S33）給怎麼死的（S36 跳傘摔死另外一種說法）、復活給 null
  death: (cause: DeathCause | null) => void;
  // 誰用什麼把自己弄死了（擊殺通知，CityView 送給大家）
  kill: (k: Kill) => void;
  // 血量變了（S35）：hurt 是這次是被打（畫面閃紅），回血、復活是 false
  hp: (hp: number, hurt: boolean) => void;
  // 手榴彈蓄力（S96）：0～1 是蓄到多少，null 是沒在蓄（投出或取消）；只給本地 HUD
  charge?: (power: number | null) => void;
  // 手上的武器或子彈變了（S35）：ammo 是每種槍彈匣裡剩幾發（S73 起備彈無限）、reloading 是正在換彈匣
  weapon: (weapon: Weapon, ammo: Partial<Record<Gun, number>>, reloading: boolean) => void;
  // 換槍選盤（S35-3）：按住 Tab 開著時 open，slot 是滑鼠指到的那格
  wheel: (open: boolean, slot: WheelPick | null) => void;
  // 標記輪盤（按住 Alt）：開著時 open，slot 是滑鼠指到的那格；放開選了一格就發 ping（位置是按下 Alt 那刻準心對到的）
  pingWheel?: (open: boolean, slot: PingKind | null) => void;
  ping?: (kind: PingKind, at: { x: number; y: number; z: number }) => void;
  // 狙擊鏡開關（S35-3，按住右鍵）
  scope: (on: boolean) => void;
  // 頂樓跳傘的提示變了（S36）
  tower: (hint: TowerHint) => void;
  // 打中人（S35 射擊回饋）：kill 是打完一秒內看到他倒地
  hitMarker: (kill: boolean) => void;
  // 跟隨別人的視角（S49）：開始給他的連線編號，停止（含他離開、自己走進城市）給 null
  follow: (id: number | null) => void;
  // 通緝星數變了、或開始／停止閃（S56）
  wanted: (stars: number, evading: boolean) => void;
  // 變身怪獸（S126）：剩幾秒（每秒一次），變回人給 null
  // 城裡的怪獸（自己或別人變的，S126）：剩幾秒、血量、是不是自己、誰；沒有怪獸給 null（有變才發）
  kaiju?: (s: { left: number; hp: number; mine: boolean; name: string; energy: number; npc: boolean; titan: boolean; cool: number } | null) => void;
  // 想變身但已經有人在變身（S126 使用者決定：同時只能一個人，不然太亂）
  kaijuBusy?: () => void;
  titanSlain?: () => void; // 自己砍倒了一隻巨人（S197 獎勵：解鎖調查兵團角色）
  raidAlarm?: (count: number) => void; // 巨人城來了新一波攻城巨人（S234，城牆上敲鐘）
  // 按 C 叫車（S131）：ok 叫到了、wait 冷卻中（還要幾秒）、blocked 這裡不能叫、full 身旁沒有空位
  // 自己按牆上開關切了舞廳燈（2026-11-23）：CityView 沒開「跟著音樂」時提示去手機開
  disco?: (mode: DiscoMode) => void;
  // 料理鏡頭開關（S186）：CityView 料理中不顯示「點一下繼續走」
  cookCam?: (on: boolean) => void;
  // 客廳電視的歌單自己換到下一首（S184）：CityView 收下並同步給大家，大家同一首同一個進度
  tv?: (s: HomeTvState) => void;
  clubTv?: (s: HomeTvState) => void;
  drink?: (n: number, name: string) => void; // 吧檯點了一杯（S185）：第幾杯（醉的程度取整）、什麼酒
  blackout?: (on: boolean) => void; // 喝到斷片（S185）：CityView 畫面漸黑，送回家床上時收掉 // 夜店的歌單自己換到下一首（S185），同上
  summon?: (r: 'ok' | 'ride' | 'wait' | 'blocked' | 'full' | 'lost' | 'busy' | 'none', left?: number) => void;
  /** 車庫改裝區（S201）：開車停在框裡（可以按 E）有變才發 */
  carModBay?: (on: boolean) => void;
  garageLift?: (dir: LiftDir | null) => void; // S222 站在（開車停在）升降平台上：按 E 往下／往上
  /** 車庫改裝區按 E（S201）：開改裝面板，給正在開的車款名稱 */
  carMod?: (vehicle: string, mods: Record<string, CarMod>) => void; // S224：每款車各一份，面板可以換車款
  summonWheel?: (open: boolean, slot: SummonKind | null) => void; // 叫車輪盤（S144）
  ps6?: () => void; // 打開電玩小屋的 PS6 / PS5《GTA 6》電視畫面（S160）
  work?: () => void; // 一樓遊戲室電腦：快逃.jpg
  arcade?: (session: ArcadeSession | null) => void;
  studyPc?: () => void; // 二樓書房電腦底部控制列（S193）
  lifeBook?: () => void;
  sofaBuddy?: () => void; // 二樓書房大書櫃發光的書《出社會要注意的大小事》
  wildlifeFeed?: (id: number) => void; // 非主機餵食街頭／串門子動物時通知主機跟隨
  pigReact?: (reaction: 'happy' | 'flee' | 'angry' | 'feed', message: string) => void; // 住家一樓寵物豬互動反應（S199）
  offboardingScroll?: () => void; // 住家連續攻擊家豬三次掉落神秘卷軸（不永久儲存）
  catReact?: (message: string) => void; // 住家窗邊 OIIA 貓咪互動反應（S199）
  homeLight?: (mode: HomeLightMode) => void; // 住家室內燈模式（關／暖黃氛圍／明亮主燈）
  homeCurtains?: (closed: boolean) => void; // 住家手動窗簾開關狀態
  pigForm?: (kind: PigFormKind | null) => void; // 目前變身大豬款式（顯示專屬按鍵提示）
  notebook?: () => void; // 一樓餐桌的筆記本（S171）
  quitCalc?: () => void; // 電競桌上的計算機：離職投資報酬率（S223）
  rebuild?: (hud: RebuildHud | null) => void; // 擺盪重蓋（S189）進行中：第幾層、剛剛完美或太歪；null 是結束
  rebuilt?: (key: string, offsets: Offset[]) => void; // 擺盪重蓋蓋完：每層相對下一層的錯開量
  resetRebuild?: (key: string) => void; // 準心對到重蓋過的大樓按 L（管理員重置，CityView 判斷權限與確認）
  loot?: (bag: LootBag, owned: OwnedLoot, notice?: string) => void; // 好市多戰利品狀態變更（S160）
  promptLabel?: (label: string | null, alone: boolean) => void; // 好市多／住家的動態提示文字變了（坐下、換台時 carHint 不變，畫面原本不會更新）；alone：AI 城捷運提示，沒有 carHint 也要顯示
  rush?: (info: RushHud | null) => void;
  rushHit?: (cause: KnockCause) => void; // 被打回起點了：是被什麼打的（S180）
  rushBell?: (at: number) => void; // 自己按了開賣鈴：電腦時間 at 開搶，CityView 送給大家 // PS5 開賣搶購賽（S180）：只給在賣場裡的人，沒事是 null
  ufoAbductToAiCity?: (mode: 'labor' | 'city') => void; // 電腦控制 UFO 把玩家吸走強制送往另一座城市或 AI 城勞改集中營
  ufoWarpCity?: () => void; // 駕駛 UFO 按 R 高速噴射躍遷至 AI 城市（或飛回原城市）
  ufoAbductPeer?: (targetConnId: number, toVoid: boolean) => void; // 駕駛 UFO 用光束吸走其他在線玩家，通知對方送勞改或異世界蟲洞
  laborStatus?: (info: LaborHud | null) => void; // AI 城勞改集中營服刑進度 HUD
  laborAlert?: (text: string, tone?: 'warn' | 'danger') => void; // 星際警衛 RPG 對話警示
  laborMineFx?: (fx: { gotOre: boolean; chancePct: number; mined: number; quota: number; seq: number }) => void; // 挖礦專屬遊戲畫面揮鎬回饋
  electricShock?: (durationMs: number) => void; // 集中營卡通高壓電擊 X 光骷髏畫面特效
  voidMode?: (info: { active: boolean; items: number; portalDist: number; purpleFlash?: boolean } | null) => void; // 異世界無重力垃圾場 HUD 與強烈紫光過場
}

export interface LaborHud {
  inmate: boolean;
  mined: number;
  quota: number;
  currentSwings: number;
  lastChancePct: number | null;
  mineCooldown: number;
  mineCooldownMax: number;
  pickaxeDurability: number;
  underSpotlight: boolean;
  rollCallPhase: RollCallPhase;
  rollCallLeft: number;
  forceDoorStrikes: number;
  maxStrikes: number;
  doorOpen: boolean;
  doorUnlocking: boolean;
  guardAggro: boolean;
  idleSec: number;
}

/** PS5 搶購賽的畫面資訊（S180）：winner 是連線編號、NPC 是負的，me 是自己的編號。 */
export interface RushHud {
  phase: RushPhase;
  left: number; // 集合：還有幾秒開跑；比賽中：還剩幾秒流標
  item: string | null;
  rank: number | null;
  total: number;
  winner: number | null;
  holder: number | null; // 生存模式：拿著 PS5 的人（同 winner 的編法）
  holderHp: number;
  holdLeft: number; // 再撐幾秒就贏
  me: number;
  dist: number;
}

// heli：直升機旁邊可以按 F 上機；pilot：開直升機中；ride：坐在別人開的直升機上（S35）
// plane：小飛機旁邊可以按 F 上機；flying：開飛機中（S40-3）
export interface RebuildHud { floor: number; total: number; flash: 'perfect' | 'miss' | null }

/** 駕駛中的 HUD（S207 第 3 段）：機器人血、必殺技能量、三人狀態燈（有人駕駛、按了 F）、自己管哪些部位、剩幾秒。 */
export interface PilotHud { hp: number; maxHp: number; foe: { hp: number; max: number; name: string } | null; energy: number; lights: { role: Role; name: string | null; f: boolean; online: boolean }[]; mine: Role[]; left: number }

export type CarHint = 'hop' | 'warship-aa' | 'aa-gun' | 'warship-helm' | 'warship-steer' | 'warship-load' | 'room' | 'room-exit' | 'room-helm' | 'room-sight' | 'room-rack' | 'room-breech' | 'room-carry' | 'cannon' | 'gunnery' | 'sea-monster' | 'civic' | 'lab' | 'school' | 'terminal' | 'coach' | 'ferry' | 'magic-portal' | 'city-gate' | 'combiner-pad' | 'combiner-wait' | 'combiner-run' | 'combiner-pilot' | 'home-door' | 'home-console' | 'home-bed' | 'home-desk' | 'home-calc' | 'home-life-book' | 'home-arcade' | 'home-notebook' | 'home-chair' | 'home-study-chair' | 'home-study-desk' | 'home-pig' | 'home-pig-bowl' | 'home-pig-pen' | 'home-pig-pen-gate' | 'labor-door' | 'labor-ore' | 'home-sofa-buddy' | 'home-upper-sofa' | 'wildlife' | 'home-cat' | 'home-use' | 'costco-door' | 'costco-lift' | 'rush-bell' | 'costco-ps5' | 'costco-gta6' | 'costco-snatch' | 'costco-checkout' | 'costco-hotdog' | 'army-drive' | 'army-fly' | 'gondola-board' | 'gondola-wait' | 'gondola-ride' | 'gondola-exit' | 'spring-board' | 'gossip' | 'enter' | 'drive' | 'heli' | 'pilot' | 'ride' | 'carride' | 'plane' | 'flying' | 'boat' | 'boating' | 'station' | 'platform' | 'transfer' | 'board' | 'train-stop' | 'temple' | `rite-${SpotId}` | 'tool' | 'sweep' | 'lounge' | 'cafe-seat' | 'lying' | 'office-door' | 'office-exit' | 'office-seat' | 'office-screen' | 'office-bar' | 'chair' | null;

// hit：被車撞、被打倒（S35 的朗讀都是「你倒下了」）；fall：跳傘摔死（S36）
export type DeathCause = 'hit' | 'fall' | 'drown';

// 電梯場景和 HUD 樓層動畫共用時長（秒）。
export const ELEVATOR_SECONDS = 1.6;

// door 站在能上頂樓的門口、up／down 搭電梯中、roof 在頂樓、fall 自由落體、chute 開傘了；floors 是那棟蓋好的層數（空中是 0）
export type TowerHint = { phase: 'door' | 'up' | 'down' | 'roof' | 'fall' | 'chute'; floors: number } | null;

export type CityDeparture = 'airport' | 'coach' | 'portal' | 'ferry'; // ferry：新人村碼頭渡船（S249）

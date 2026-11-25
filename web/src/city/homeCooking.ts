import { FOOD_BIN_REACH, ISLAND_PLATES_X, ISLAND_PLATES_Z, ISLAND_STAGING_X, ISLAND_STAGING_Z, KH, KITCHEN_BINS, KITCHEN_PAN, KITCHEN_STOVE_SPOT, kx, kz } from './homeKitchenLayout';
import { CookingGame, dishes, finishVerb, ingredients, orderDeadlineSeconds, type Ingredient, type KitchenStation, type Slot } from './homeCookingRules';
import type { Point } from './walk';

export const COOKING_START = { x: 0.71, z: -0.77 };
// S186：站位照 v2.18 原版錨點換算（homeKitchenLayout 的 kx／kz），砧板、暫放在中島南側（鏡頭那側，v2.18 前側光圈）；
// 出餐沿用城市長餐桌。取材不在這張表：站在八個食材籃（KITCHEN_BINS）哪一籃前就是哪一種，station() 回 supply。改這裡要一起改 Go api/internal/kitchen/room.go 的 cityStations。
export const COOKING_STATIONS = [
  { id: 'prep', name: '砧板', x: kx(-0.8), z: kz(0.98) },
  { id: 'stove', name: '煎鍋', ...KITCHEN_STOVE_SPOT }, // 爐區在東牆（使用者要求）
  { id: 'staging', name: '暫放區', x: kx(-1.88), z: kz(0.98) },
  { id: 'plate', name: '裝盤', x: kx(0.1), z: kz(0.98) },
  { id: 'table', name: '出餐', x: 1.67, z: 0.1 },
  { id: 'return', name: '髒盤回收', x: kx(-0.21), z: kz(-2.52) },
  { id: 'sink', name: '水槽', x: kx(-1.05), z: kz(-2.52) }
] as const satisfies readonly ({ id: KitchenStation; name: string } & Point)[];

const food = Object.keys(ingredients) as Ingredient[];

export class HomeCooking {
  readonly game = new CookingGame();
  active = false;
  get ground(): Point | null {
    const item = this.game.groundItems[0];
    return item?.x !== undefined && item.z !== undefined ? { x: item.x, z: item.z } : null;
  }
  set ground(p: Point | null) {
    const item = this.game.groundItems[0];
    if (!p) this.game.groundItems = [];
    else if (item) Object.assign(item, p);
  }
  toss: { item: Slot; from: Point; to: Point; at: number } | null = null;
  ingredientIndex = 0;
  stagingSlot = 0;
  /** 新手教學正在指的工作站（光圈變黃）；CityView 每 0.2 秒設。 */
  guide: KitchenStation | null = null;
  /** 這局結束、正在看結算（S186：結算一直停著、維持料理鏡頭，按「返回城市」或「再玩」才離開；原本 10 秒就收、鏡頭馬上切回）。 */
  showResult = false;
  /** 角色面向（v2.18 stationFocus 用）；CityScene 每格設，沒設就只看距離。 */
  facing: number | null = null;
  private focusLocked: KitchenStation | null = null;

  station(p: Point) {
    const bin = KITCHEN_BINS.map(bin => {
      // 從圈心到籃前是一段可操作區，貼近籃子不會穿過感應圈後失焦。
      const z = Math.max(bin.front.z - 0.12, Math.min(bin.front.z, p.z));
      return { bin, distance: Math.hypot(bin.front.x - p.x, z - p.z) };
    })
      .filter(candidate => candidate.distance <= FOOD_BIN_REACH)
      .sort((a, b) => a.distance - b.distance)[0]?.bin;
    if (bin) {
      this.ingredientIndex = food.indexOf(bin.kind);
      return { id: 'supply' as const, name: ingredients[bin.kind].name, ...bin.front };
    }
    // v2.18 selectStationFocus：範圍內照「距離／範圍 + 面向偏離 × 0.66」挑分數最低的；剛才對準的那站分數差 0.16 內照舊（兩站很近時不會跳來跳去）
    const range = 0.22;
    const ranked = COOKING_STATIONS.map(st => {
      const vx = st.x - p.x, vz = st.z - p.z;
      const distance = Math.hypot(vx, vz);
      const dot = this.facing === null || distance < 0.001 ? 1 : (vx * Math.sin(this.facing) + vz * Math.cos(this.facing)) / distance;
      return { st, distance, score: distance / range + (1 - Math.max(-1, Math.min(1, dot))) * 0.66 };
    }).filter(c => c.distance <= range).sort((a, b) => a.score - b.score);
    const best = ranked[0];
    const locked = ranked.find(c => c.st.id === this.focusLocked);
    const pick = locked && best && locked.score <= best.score + 0.16 ? locked : best;
    this.focusLocked = pick?.st.id ?? null;
    return pick?.st;
  }

  atStart(p: Point) {
    return Math.hypot(p.x - COOKING_START.x, p.z - COOKING_START.z) < 0.24;
  }

  use(id: KitchenStation) {
    const g = this.game;
    switch (id) {
      case 'supply': g.take(food[this.ingredientIndex]!); break;
      case 'prep': g.prepAction(); break;
      case 'stove': g.panAction(); break;
      case 'staging': g.stagingAction(this.stagingSlot); break;
      case 'plate': g.plateAction(); break;
      case 'table': g.tableAction(); break;
      case 'return': g.returnAction(); break;
      case 'sink': g.sinkAction(); break;
    }
  }

  hold(id: KitchenStation, dt: number) {
    if (id === 'prep') this.game.chop(dt);
    if (id === 'plate') this.game.assemble(dt);
    if (id === 'sink') this.game.wash(dt);
  }

  label(p: Point) {
    if (this.atStart(p) && !this.active) return '住家料理 · 打開手機（T）→ 廚房 開始';
    return null; // S186：料理中的動作提示、訂單、倒數都在料理 HUD（cookingHud）
  }


  summary() {
    const g = this.game;
    return `${g.score} 分／${g.completed} 單 · 淨盤 ${g.cleanPlates}${g.mode === 'challenge' ? ` · ${g.remainingSeconds} 秒` : ''}`;
  }
}

const STAGES = { raw: '原樣', chopped: '切好', cooked: '煎熟', burnt: '焦' } as const;
const slotName = (s: Slot | null) => (s ? `${ingredients[s.kind].name}（${STAGES[s.stage]}）` : null);
const ICONS = `${import.meta.env.BASE_URL}home-cooking/ui/`;

/** v2.18 hud.ts 的 requiredSteps：訂單食材要切、要煎、要裝盤。 */
function requiredSteps(s: Slot): ('cut' | 'cook' | 'plate')[] {
  if (s.stage === 'raw') return ['plate'];
  if (s.stage === 'chopped') return ['cut', 'plate'];
  if (s.stage === 'cooked') return ingredients[s.kind].chop ? ['cut', 'cook', 'plate'] : ['cook', 'plate'];
  return [];
}

/** 料理 HUD（S186，照 v2.18 App.vue 的版面）：單人與多人都從 game 讀（多人時 useHomeCookingRoom 把房間快照寫進 game）。 */
export interface CookingHudData {
  mode: 'casual' | 'challenge';
  finished: boolean;
  remaining: number;
  clockFraction: number;
  score: number;
  completed: number;
  failed: number;
  bestStreak: number;
  icons: string;
  orders: { id: string; name: string; finalModel: string; items: { kind: string; name: string; thumbnail: string; stages: string[]; done: boolean }[]; selected: boolean; progress: number; urgency: number; urgent: boolean }[];
  /** 站在工作站前時唯一的動作提示（v2.18 contextAction）。 */
  action: { key: 'E' | 'Space' | 'Q'; label: string } | null;
  atStaging: boolean;
  staging: [string | null, string | null];
  stagingSlot: number;
  /** 煎鍋提示（v2.18 cookingAlert）。 */
  alert: { kind: 'ready' | 'urgent' | 'burnt'; text: string } | null;
  message: string;
  messageOk: boolean;
  messageSerial: number;
  /** 新手教學這一步（只在還沒完成教學時給）；洗碗引導時 label 是「洗碗引導」。 */
  tutorial: (TutorialHint & { label: string }) | null;
  /** v2.18 缺盤提示（plateShortageNotice）。 */
  plateNotice: PlateNotice | null;
  /** 連擊與加分（v2.18 eventNotice）。 */
  streak: number;
  lastBonus: number;
  /** 操作失敗時的建議（v2.18 errorAdvice）。 */
  advice: string;
}

export function cookingHud(c: HomeCooking, p: Point | null, tutorial = false, washGuide = false): CookingHudData {
  const g = c.game;
  const left = g.orderRemainingSeconds;
  const station = p ? c.station(p) : undefined;
  const pan = g.pan;
  const cookedAt = pan ? ingredients[pan.kind].seconds : 0;
  const risk = pan?.stage === 'cooked' ? ((g.frying - cookedAt) / g.burnGraceSeconds) * 100 : 0;
  return {
    mode: g.mode === 'challenge' ? 'challenge' : 'casual',
    finished: g.phase === 'finished',
    remaining: g.remainingSeconds,
    clockFraction: g.mode === 'challenge' ? g.remainingSeconds / Math.max(1, g.roundDurationSeconds) : 1,
    score: g.score,
    completed: g.completed,
    failed: g.failed,
    bestStreak: g.bestStreak,
    icons: ICONS,
    orders: g.activeOrders.map((id, i) => {
      const dish = dishes.find(d => d.id === id)!;
      const plate = g.plateStates[i]!;
      const limit = orderDeadlineSeconds(dish);
      const remaining = left[i] ?? 0;
      return {
        id,
        name: dish.name,
        finalModel: dish.finalModel,
        items: dish.needs.map(n => ({
          kind: n.kind,
          name: ingredients[n.kind].name,
          thumbnail: `${ICONS}food-icons/${n.kind}_${n.stage}.png`,
          stages: requiredSteps(n),
          done: plate.items.some(it => it.kind === n.kind && it.stage === n.stage)
        })),
        selected: g.selectedOrderSlot === i,
        progress: plate.items.length,
        urgency: remaining ? Math.max(0, Math.min(100, (remaining / limit) * 100)) : 100,
        urgent: !!remaining && remaining <= 15
      };
    }),
    action: g.phase === 'playing' ? (p && groundNear(c, p) ? { key: 'E', label: '撿起食材' } : stationAction(c, station?.id, station?.name)) : null,
    atStaging: station?.id === 'staging',
    staging: [slotName(g.staging[0]), slotName(g.staging[1])],
    stagingSlot: c.stagingSlot,
    alert: !pan ? null : pan.stage === 'burnt' ? { kind: 'burnt', text: '鍋子燒焦！' } : pan.stage === 'cooked' && risk >= 65 ? { kind: 'urgent', text: '快燒焦！' } : pan.stage === 'cooked' ? { kind: 'ready', text: '煮熟了！' } : null,
    message: g.lastMessage,
    messageOk: g.lastOk,
    messageSerial: g.messageSerial,
    tutorial: g.phase !== 'playing' ? null : tutorial ? { ...tutorialHint(g), label: '新手引導' }
      : washGuide && (g.returningPlates.length > 0 || g.dirtyPlateHeld || g.dirtyPlates > 0)
        ? { station: g.dirtyPlateHeld ? 'sink' : 'return', title: '回收髒盤', detail: '窗邊回收區 E 取髒盤 → 水槽 E 放入 → Space 洗乾淨。', step: 5, label: '洗碗引導' } : null,
    plateNotice: plateShortageNotice(g),
    streak: g.streak,
    lastBonus: g.lastBonus,
    advice: errorAdvice(g.lastMessage, () => tutorialHint(g).title)
  };
}

/** 撿落地食材的距離（v2.18 0.26）。 */
export const GROUND_REACH = 0.26;
/** 兩手空著時找感應範圍內最近的落地食材；E 優先撿取，不給工作站。 */
export function groundIndexNear(c: HomeCooking, p: Point) {
  if (c.game.hand || c.game.plateHeld || c.game.dirtyPlateHeld) return -1;
  let best = -1, distance = GROUND_REACH;
  c.game.groundItems.forEach((item, i) => {
    if (item.x === undefined || item.z === undefined) return;
    const d = Math.hypot(p.x - item.x, p.z - item.z);
    if (d < distance) { best = i; distance = d; }
  });
  return best;
}
export function groundNear(c: HomeCooking, p: Point) {
  return groundIndexNear(c, p) >= 0;
}

/** v2.18 contextAction：站在工作站前只顯示一個動作；不在站前沒有提示。 */
function stationAction(c: HomeCooking, id: KitchenStation | undefined, name: string | undefined): CookingHudData['action'] {
  const g = c.game;
  if (!id) return c.ground && g.groundItem ? { key: 'E', label: '撿起食材' } : null;
  switch (id) {
    case 'supply': return { key: 'E', label: `拿${name}` };
    case 'prep': return g.prep ? (g.prep.stage === 'raw' && ingredients[g.prep.kind].chop ? { key: 'Space', label: '切菜' } : { key: 'E', label: '拿切好的食材' }) : { key: 'E', label: '放上砧板' };
    case 'stove': return !g.pan ? { key: 'E', label: '放入鍋子' } : g.pan.stage === 'burnt' ? { key: 'Q', label: '清除焦食' } : g.pan.stage === 'cooked' ? { key: 'E', label: '取出熟食' } : null;
    case 'staging': return { key: 'E', label: g.hand ? '放入選取格' : '取回選取格食材' };
    case 'plate': {
      if (g.cleanPlates === 0 && g.plate.length === 0) return null;
      if (g.assembled && !g.hand) return { key: 'E', label: '端起料理' };
      if (g.ingredientsReady && !g.assembled) return { key: 'Space', label: finishVerb(g.order) };
      return { key: 'E', label: '放入配料' };
    }
    case 'table': return { key: 'E', label: '出餐' };
    case 'return': return { key: 'E', label: '拿髒盤' };
    case 'sink': return g.washing ? { key: 'Space', label: '洗碗' } : { key: 'E', label: g.dirtyPlateHeld ? '放入髒盤' : '使用水槽' };
  }
}

/** v2.18 tutorial.ts 照搬：緊急的（快焦、燒焦）優先，其他一句短提示指下一步要去哪個工作站。 */
export interface TutorialHint { station: KitchenStation; title: string; detail: string; step: number }
export function tutorialHint(game: CookingGame): TutorialHint {
  if (game.pan?.stage === 'burnt') return { station: 'stove', title: '鍋子燒焦！按 Q 清除', detail: '到煎鍋清除焦食', step: 3 };
  if (game.pan?.stage === 'cooked') return { station: 'stove', title: '已煮熟！按 E 取出', detail: '避免燒焦', step: 3 };
  if (game.pan && game.frying >= ingredients[game.pan.kind].seconds * 0.8) return { station: 'stove', title: '鍋子快煮熟了', detail: '準備按 E 取出', step: 3 };
  if (game.dirtyPlateHeld) return { station: 'sink', title: '把髒盤送到水槽', detail: 'E 放入 → Space 洗碗', step: 5 };
  if (game.washing) return { station: 'sink', title: '長按 Space 洗碗', detail: '清洗至完成', step: 5 };
  if (game.cleanPlates === 0 && !game.plateInUse && game.dirtyPlates > 0) return { station: 'return', title: '乾淨盤子用完了', detail: '到窗邊回收區拿髒盤', step: 5 };
  if (game.cleanPlates === 0 && !game.plateInUse && game.sinkPlates > 0) return { station: 'sink', title: '先洗乾淨盤子', detail: '水槽 E → Space', step: 5 };
  if (game.plateHeld) return { station: 'table', title: '到餐桌按 E 出餐', detail: '完成訂單', step: 5 };
  if (game.order.assembly && game.ingredientsReady && !game.assembled) return { station: 'plate', title: `按住 Space ${finishVerb(game.order)}`, detail: '完成後 E 端起', step: 4 };
  if (game.ready) return { station: 'plate', title: '按 E 端起料理', detail: '送往餐桌', step: 4 };
  if (game.hand) {
    const item = game.hand;
    const need = game.order.needs.find(n => n.kind === item.kind);
    if (!need) {
      const another = game.pendingOrders.find(d => d.needs.some(n => n.kind === item.kind));
      return another ? { station: 'staging', title: '可先放暫放區', detail: `「${another.name}」會用到這個食材`, step: 1 } : { station: 'staging', title: '先放下手上食材', detail: '暫放區按 E 暫放', step: 1 };
    }
    if (item.stage === need.stage) return { station: 'plate', title: `把${ingredients[item.kind].name}放到裝盤區`, detail: 'E 加入配料', step: 4 };
    if (item.stage === 'raw' && ingredients[item.kind].chop) return { station: 'prep', title: `先切${ingredients[item.kind].name}`, detail: '砧板 E → Space', step: 2 };
    if (need.stage === 'cooked' && ingredients[item.kind].pan) return { station: 'stove', title: `先煎${ingredients[item.kind].name}`, detail: '煎鍋 E 放入', step: 3 };
    return { station: 'staging', title: '這份食材可先暫放', detail: '暫放區按 E', step: 1 };
  }
  if (game.prep) return game.prep.stage === 'raw' ? { station: 'prep', title: '長按 Space 切菜', detail: '切好再按 E 取出', step: 2 } : { station: 'prep', title: '按 E 拿取切好的食材', detail: '下一步加工或裝盤', step: 2 };
  if (game.pan) return { station: 'stove', title: '煎鍋正在加熱', detail: '熟了按 E 取出', step: 3 };
  if (game.staging.some(Boolean)) return { station: 'staging', title: '暫放區還有半成品', detail: '按 E 取回', step: 2 };
  if (game.cleanPlates === 0 && game.returningPlates.length) return { station: 'return', title: '等待髒盤返回', detail: '稍後再收盤', step: 5 };
  const missing = game.order.needs.find(n => !game.plate.some(p => p.kind === n.kind && p.stage === n.stage));
  return { station: 'supply', title: missing ? `去拿${ingredients[missing.kind].name}` : '前往食材區', detail: '走近食材籃按 E', step: 1 };
}

/** v2.18 plateNotice.ts 照搬：選中的訂單還沒拿到第一個乾淨盤子時才提示（三張單各自有盤子）。 */
export type PlateNotice = { title: string; detail: string; short: string; key: 'E' | 'Space' | null; station: 'return' | 'sink' | 'table' | null };
export function plateShortageNotice(g: CookingGame): PlateNotice | null {
  if (g.phase !== 'playing' || g.cleanPlates > 0) return null;
  if (g.plate.length > 0 && !g.dirtyPlateHeld) return null;
  if (g.dirtyPlateHeld) return { title: '沒有乾淨盤子', detail: '手上已有髒盤：到水槽按 E 放入，再長按 Space 清洗', short: '去水槽放盤', key: 'E', station: 'sink' };
  if (g.sinkPlates > 0) return { title: '沒有乾淨盤子', detail: g.washing ? '正在洗碗：繼續長按 Space 至完成' : '水槽有髒盤：按 E 開始，再長按 Space 清洗', short: g.washing ? '持續清洗' : '水槽洗碗', key: g.washing ? 'Space' : 'E', station: 'sink' };
  if (g.dirtyPlates > 0) return { title: '沒有乾淨盤子', detail: '到窗邊回收區按 E 拿髒盤，再放進水槽清洗', short: '去回收區拿盤', key: 'E', station: 'return' };
  if (g.returningPlates.length > 0) return { title: '沒有乾淨盤子', detail: '髒盤返回中；稍後到窗邊回收區拿取', short: '等待髒盤返回', key: null, station: 'return' };
  return { title: '沒有乾淨盤子', detail: '餐盤正在使用中；先完成並送出一道料理，再回收清洗', short: '先把料理出餐', key: null, station: 'table' };
}

/** v2.18 App.vue errorAdvice 照搬：操作失敗時給一句該怎麼做。 */
function errorAdvice(m: string, next: () => string): string {
  if (m.includes('距離') && m.includes('公尺')) return '靠近綠色工作站光圈，再按 E 互動；中央提示會顯示目標。';
  if (m.includes('不需要切菜')) return '這種食材不必切，可以直接煎或裝盤。';
  if (m.includes('不適合下鍋')) return '請改到裝盤區，或領取適合煎煮的食材。';
  if (m.includes('先將食材切好')) return '先到中央砧板放下食材，按住 Space 切菜。';
  if (m.includes('未符合目前訂單')) return '查看上方配方；必須是正確食材和加工狀態。';
  if (m.includes('手上已有')) return '先把手上食材放到正確工作站，或按 Q 丟棄。';
  if (m.includes('還在烹煮')) return '等待煎鍋顯示完成，再按 E 取出。';
  if (m.includes('乾淨餐盤')) return '請到窗邊水槽旁的回收區領取髒盤，再清洗。';
  if (m.includes('燒焦')) return '到煎鍋旁按 Q 清除燒焦食材。';
  if (m.includes('請先')) return next();
  return '請確認手持食材與工作站是否符合目前訂單。';
}

/**
 * v2.18 throwHeld 照搬（距離照 KH 換算）：沿角色正面輕度輔助瞄準——煎鍋、選中訂單的盤位、暫放區裡，
 * 距離 0.3～3.5 公尺、在正前方錐形內、偏離最小的那個；都沒有就落在前方 2.2 公尺的地上（夾在廚房裡）。
 */
export function throwTarget(c: HomeCooking, p: Point, facing: Point): { kind: 'pan' | 'plate' | 'staging' | 'ground'; to: Point } {
  const options = [
    { kind: 'pan' as const, pos: KITCHEN_PAN, radius: 0.72 },
    { kind: 'plate' as const, pos: { x: ISLAND_PLATES_X[c.game.selectedOrderSlot] ?? ISLAND_PLATES_X[0], z: ISLAND_PLATES_Z }, radius: 0.78 },
    { kind: 'staging' as const, pos: { x: ISLAND_STAGING_X, z: ISLAND_STAGING_Z }, radius: 0.8 }
  ];
  let best: { kind: 'pan' | 'plate' | 'staging'; to: Point; error: number } | null = null;
  for (const o of options) {
    const dx = o.pos.x - p.x, dz = o.pos.z - p.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.3 * KH || dist > 3.5 * KH) continue;
    const forward = (dx * facing.x + dz * facing.z) / dist;
    if (forward < 0.55) continue;
    const error = dist * Math.sqrt(Math.max(0, 1 - forward * forward));
    if (error > o.radius * KH) continue;
    if (!best || error < best.error) best = { kind: o.kind, to: o.pos, error };
  }
  if (best) return { kind: best.kind, to: best.to };
  return { kind: 'ground', to: { x: Math.min(kx(5.0), Math.max(kx(-5.2), p.x + facing.x * 2.2 * KH)), z: Math.min(kz(3.2), Math.max(kz(-2.9), p.z + facing.z * 2.2 * KH)) } };
}

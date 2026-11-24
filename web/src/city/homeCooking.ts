import { FOOD_BIN_REACH, KITCHEN_BINS, KITCHEN_STOVE_SPOT, kx, kz } from './homeKitchenLayout';
import { CookingGame, ingredients, type Ingredient, type KitchenStation, type Slot } from './homeCookingRules';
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
  ground: Point | null = null;
  toss: { item: Slot; from: Point; to: Point; at: number } | null = null;
  ingredientIndex = 0;
  stagingSlot = 0;

  station(p: Point) {
    let distance = 0.22;
    for (const bin of KITCHEN_BINS) {
      if (Math.hypot(bin.front.x - p.x, bin.front.z - p.z) <= FOOD_BIN_REACH) {
        this.ingredientIndex = food.indexOf(bin.kind);
        return { id: 'supply' as const, name: ingredients[bin.kind].name, ...bin.front };
      }
    }
    let station: { id: KitchenStation; name: string; x: number; z: number } | undefined;
    for (const candidate of COOKING_STATIONS) {
      const d = Math.hypot(candidate.x - p.x, candidate.z - p.z);
      if (d < distance) {
        station = candidate;
        distance = d;
      }
    }
    return station;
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
    if (this.atStart(p)) return !this.active && this.game.phase === 'finished' ? '結算 · ' + this.summary() + ' · E 再玩 · R 挑戰' : this.active ? '料理 · E 結算／離開 · ' + this.summary() : '住家料理 · E 悠閒料理 · R 四分鐘挑戰';
    if (!this.active) return null;
    const g = this.game;
    if (g.phase === 'finished') return '料理結算 · ' + this.summary() + ' · 回起點按 E 離開';
    const station = this.station(p);
    let action = station ? `${station.name} E` : '走近工作站光圈';
    if (station?.id === 'staging') action += ` · R 切換格位（${this.stagingSlot + 1}）`;
    if (station?.id === 'prep' || station?.id === 'plate' || station?.id === 'sink') action += ' · 長按空白鍵加工';
    if (!station && this.ground && Math.hypot(p.x - this.ground.x, p.z - this.ground.z) < 0.26) action = 'E 撿起食材';
    const stages = { raw: '原樣', chopped: '切好', cooked: '煎熟', burnt: '焦' };
    if (station?.id === 'stove' && g.pan) action += ` · ${ingredients[g.pan.kind].name}（${stages[g.pan.stage]}）`;
    if (station?.id === 'prep' && g.prep) action += ` · 切菜 ${Math.round(Math.min(1, g.chopping / 1.6) * 100)}%`;
    if (station?.id === 'plate' && g.ingredientsReady && !g.assembled) action += ` · 組裝 ${Math.round(g.assemblyProgress * 100)}%`;
    if (station?.id === 'sink' && g.washing) action += ` · 洗碗 ${Math.round(g.washingProgress / g.washSeconds * 100)}%`;
    if (station?.id === 'return') action += ` · 髒盤 ${g.dirtyPlates}`;
    const needs = g.order.needs.map(item => `${g.plate.some(p => p.kind === item.kind && p.stage === item.stage) ? '✓' : ''}${ingredients[item.kind].name}（${stages[item.stage]}）`).join('、');
    const hand = g.hand ? `${ingredients[g.hand.kind].name}（${stages[g.hand.stage]}）` : g.plateHeld ? '料理' : g.dirtyPlateHeld ? '髒盤' : '空手';
    return `${action} · 1–3 選單 · ${g.selectedOrderSlot + 1}. ${g.order.name}：${needs} · 手上：${hand} · ${this.summary()} · ${g.lastMessage}`;
  }

  summary() {
    const g = this.game;
    return `${g.score} 分／${g.completed} 單 · 淨盤 ${g.cleanPlates}${g.mode === 'challenge' ? ` · ${g.remainingSeconds} 秒` : ''}`;
  }
}

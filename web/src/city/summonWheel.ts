// 叫車輪盤（S144，使用者要求）：按住 C 開輪盤、滑鼠往那格拖、放開叫那一台；沒拖（在中間）放開照舊叫手機「我的車」選的那台。
// 特殊載具各一格，一般私家車合成一格隨機挑（使用者決定）；格子照角度排一圈，判斷同武器選盤（combat.ts 的 wheelSlot）
export const SUMMON_SLOTS = [
  { kind: 'supercar', label: '🏎️ 跑車' },
  { kind: 'tank', label: '🪖 坦克' },
  { kind: 'heli', label: '🚁 直升機' },
  { kind: 'jet', label: '✈️ 戰鬥機' },
  { kind: 'plane', label: '🛩️ 飛機' },
  { kind: 'ufo', label: '🛸 UFO', note: '自由飛行' },
  { kind: 'car', label: '🚗 私家車', note: '隨機一款' },
  { kind: 'moto', label: '🏍️ 我的機車', note: '手機選的' } // S226：中間放開是我的車，這格是我的機車
] as const;
// 調查兵團角色（S197）多一格馬，排在最後
export const HORSE_SLOT = { kind: 'horse', label: '🐎 馬' } as const;
const BROOM_SLOT = { kind: 'broom', label: '🧹 飛天掃把' } as const;
export type SummonKind = (typeof SUMMON_SLOTS)[number]['kind'] | 'horse' | 'broom';
type SummonItem = { kind: SummonKind; label: string; note?: string };
// 巨人城（S233，`titan`）只有馬；S229：extras false（魔法城）拿掉 UFO 那格，格數變了角度跟著重排
export const summonSlots = (horse: boolean, titan = false, extras = true, helicopters = true, broom = false): readonly SummonItem[] => {
  if (broom) return [BROOM_SLOT];
  if (titan) return [HORSE_SLOT];
  const base = extras && helicopters ? SUMMON_SLOTS : SUMMON_SLOTS.filter((slot) => (extras || slot.kind !== 'ufo') && (helicopters || slot.kind !== 'heli'));
  return horse ? [...base, HORSE_SLOT] : base;
};

// 「一般私家車」那格從這幾款隨機挑（名稱同場景的 VEHICLES）；計程車、貨車、警車不是私家車，超跑、AE86、機車不算一般
export const RANDOM_CARS = ['sedan', 'suv', 'van', 'hatchback-sports'] as const;

const DEAD = 20; // 滑鼠離中心這麼多像素內不選（放開就叫「我的車」）

export const summonAngle = (i: number, n: number = SUMMON_SLOTS.length) => (i * 2 * Math.PI) / n;

/** 滑鼠累計移動的方向 → 指到哪一格；0 是正上方、順時針。 */
export function summonSlot(dx: number, dy: number, slots: readonly SummonItem[] = SUMMON_SLOTS): SummonKind | null {
  if (Math.hypot(dx, dy) < DEAD) return null;
  const n = slots.length;
  const k = Math.round(Math.atan2(dx, -dy) / ((2 * Math.PI) / n));
  return slots[(k + n) % n]!.kind;
}

export function randomCar(random = Math.random): (typeof RANDOM_CARS)[number] {
  return RANDOM_CARS[Math.min(RANDOM_CARS.length - 1, Math.floor(random() * RANDOM_CARS.length))]!;
}

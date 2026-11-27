/** 亂鬥機人物的外觀：每個英雄對應哪組真實精靈條，以及遊戲狀態如何挑動畫格。 */
import { frameAt, frameOfPhase, frameOfProgress, strip, type Clip } from '../sprites';
import atlas from '../duel/atlas.json';
import type { HeroId } from './heroes';

export type Anim = 'idle' | 'walk' | 'run' | 'a1' | 'a2' | 'a3' | 'dash' | 'air' | 'jump' | 'fall' | 'hurt' | 'lie' | 'death';

export interface Rig {
  clips: Record<Anim, Clip>;
  scale: number;            // 畫面倍率（相對於素材原尺寸）
  hue?: number;             // 色相旋轉：用來做隱藏人物與敵人變色
  /** 左右各用一組素材拼成一個人（元素融合者：左赤燼、右寒潮）。 */
  alt?: Record<Anim, Clip>;
  altHue?: number;
  /** 素材本身有的額外動作（Puffolotti 格鬥家）：防禦、起身、蹲下撿東西、施放、升龍。沒有的照舊用替代畫法。 */
  extra?: Partial<Record<Extra, Clip>>;
}
export type Extra = 'guard' | 'getup' | 'use' | 'cast' | 'rising';


const MH = (hero: 1 | 2, ax: number, ay: number, a3: 'attack1' | 'attack2'): Record<Anim, Clip> => {
  const p = (f: string) => `heroes/martial-hero-${hero}/${f}.png`;
  const n = hero === 1 ? { idle: 8, run: 8, a1: 6, a2: 6, hit: 4, death: 6 } : { idle: 4, run: 8, a1: 4, a2: 4, hit: 3, death: 7 };
  const idle = strip(p('idle'), 200, 200, n.idle, hero === 1 ? 9 : 7, ax, ay);
  const run = strip(p('run'), 200, 200, n.run, 16, ax, ay);
  const walk = strip(p('run'), 200, 200, n.run, 10, ax, ay);
  // 揮出去（劍與劍光伸到最前面）的格：第一代在最後兩格，第二代在第 3（4）格
  const fallen = hero === 1 ? strip(p('down'), 200, 200, 8, 60, ax, ay) : strip(p('death'), 200, 200, n.death, 60, ax, ay);
  const pk = hero === 1 ? { a1: [4, 5], a2: [4, 5] } as const : { a1: [2, 2], a2: [2, 3] } as const;
  const a1 = strip(p('attack1'), 200, 200, n.a1, 60, ax, ay, [...pk.a1]), a2 = strip(p('attack2'), 200, 200, n.a2, 60, ax, ay, [...pk.a2]);
  return {
    idle, walk, run, a1, a2, a3: a3 === 'attack1' ? a1 : a2, dash: a2, air: a1,
    jump: strip(p('jump'), 200, 200, 2, 6, ax, ay), fall: strip(p('fall'), 200, 200, 2, 6, ax, ay),
    // 第一代原檔 Death 只跪倒：down.png 是接上躺平格的衍生條（scripts/arcade_mh1_down.py）
    hurt: strip(p('hit'), 200, 200, n.hit, 60, ax, ay), lie: fallen, death: fallen,
  };
};

function mh3(): Record<Anim, Clip> {
  const p = (f: string) => `heroes/martial-hero-3/${f}.png`, ax = 67, ay = 82;
  const a = (f: string, n: number, peak?: [number, number]) => strip(p(f), 126, 126, n, 60, ax, ay, peak);
  const death = a('death', 11);
  return {
    idle: strip(p('idle'), 126, 126, 10, 10, ax, ay), walk: strip(p('run'), 126, 126, 8, 10, ax, ay), run: strip(p('run'), 126, 126, 8, 16, ax, ay),
    a1: a('attack1', 7, [4, 5]), a2: a('attack2', 6, [3, 3]), a3: a('attack3', 9, [6, 7]), dash: a('attack3', 9, [6, 7]), air: a('attack2', 6, [3, 3]),
    jump: strip(p('up'), 126, 126, 3, 8, ax, ay), fall: strip(p('down'), 126, 126, 3, 8, ax, ay),
    hurt: a('hit', 3), lie: death, death,
  };
}

type Who = keyof typeof atlas;
/** 對打機的 Puffolotti 圖集（duel/<who>.png，一列一個動作）；fps 只影響循環動作，攻擊照招式時間播。 */
function puff(who: Who, map: Record<Anim | Extra, string>, fps: Partial<Record<Anim | Extra, number>> = {}): { clips: Record<Anim, Clip>; extra: Record<Extra, Clip> } {
  const a = atlas[who] as { cell: number[]; anchor: number[]; anims: Record<string, { row: number; n: number; peak?: number[] }> };
  const clip = (k: Anim | Extra): Clip => {
    const an = a.anims[map[k]]!;
    return { path: `duel/${who}.png`, fw: a.cell[0]!, fh: a.cell[1]!, n: an.n, fps: fps[k] ?? 60, ax: a.anchor[0]!, ay: a.anchor[1]!, row: an.row, peak: an.peak as [number, number] | undefined };
  };
  const all = Object.fromEntries(Object.keys(map).map(k => [k, clip(k as Anim | Extra)])) as Record<Anim | Extra, Clip>;
  const { guard, getup, use, cast, rising, ...clips } = all;
  return { clips, extra: { guard, getup, use, cast, rising } };
}
const FIST = { idle: 'idle', walk: 'walk', run: 'walk', a1: 'jab', a2: 'punch', a3: 'hpunch', dash: 'kick', air: 'jkick', jump: 'jump', fall: 'jump',
  hurt: 'hit', lie: 'down', death: 'down', guard: 'block', getup: 'getup', use: 'crouch', cast: 'cast', rising: 'rising' } as const;
const PACE = { idle: 10, walk: 14, run: 24 };

export const rigs: Record<HeroId, Rig> = {
  ember: { clips: MH(1, 94, 122, 'attack2'), scale: 1.5 },
  tide: { clips: MH(2, 97, 128, 'attack1'), scale: 1.45 },
  cloud: { clips: mh3(), scale: 1.75 },
  stone: { ...puff('woman', { ...FIST, a3: 'hkick' }, PACE), scale: 0.95 },
  mist: { clips: MH(2, 97, 128, 'attack2'), scale: 1.45, hue: 330 },
  awake: { clips: mh3(), scale: 1.9, hue: 38 },
  fusion: { clips: MH(1, 94, 122, 'attack2'), alt: MH(2, 97, 128, 'attack1'), scale: 1.8 },
  thug: { ...puff('proto', FIST, PACE), scale: 0.85 },
  brute: { ...puff('meany', { ...FIST, a3: 'hpunch', dash: 'rush' }, PACE), scale: 1.0 },
};

/** 各英雄用到的所有圖，供載入。 */
export const assetPaths = (): string[] => {
  const s = new Set<string>();
  for (const r of Object.values(rigs)) for (const c of [...Object.values(r.clips), ...Object.values(r.extra ?? {})]) s.add(c.path);
  return [...s];
};

export { frameAt, frameOfPhase, frameOfProgress };

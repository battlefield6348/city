/** 亂鬥機人物的外觀：每個英雄對應哪組真實精靈條，以及遊戲狀態如何挑動畫格。 */
import { frameAt, frameOfProgress, strip, type Clip } from '../sprites';
import type { HeroId } from './heroes';

export type Anim = 'idle' | 'walk' | 'run' | 'a1' | 'a2' | 'a3' | 'dash' | 'air' | 'jump' | 'fall' | 'hurt' | 'lie' | 'death';

export interface Rig {
  clips: Record<Anim, Clip>;
  scale: number;            // 畫面倍率（相對於素材原尺寸）
  hue?: number;             // 色相旋轉：用來做隱藏人物與敵人變色
  /** 沒有倒地動畫的素材：用受傷格轉躺下。 */
  lieRotation?: number;
  /** 受傷與攻擊每個階段的重播速度。 */
}

const MH = (hero: 1 | 2, ax: number, ay: number, a3: 'attack1' | 'attack2'): Record<Anim, Clip> => {
  const p = (f: string) => `heroes/martial-hero-${hero}/${f}.png`;
  const n = hero === 1 ? { idle: 8, run: 8, a1: 6, a2: 6, hit: 4, death: 6 } : { idle: 4, run: 8, a1: 4, a2: 4, hit: 3, death: 7 };
  const idle = strip(p('idle'), 200, 200, n.idle, hero === 1 ? 9 : 7, ax, ay);
  const run = strip(p('run'), 200, 200, n.run, 16, ax, ay);
  const walk = strip(p('run'), 200, 200, n.run, 10, ax, ay);
  const a1 = strip(p('attack1'), 200, 200, n.a1, 60, ax, ay), a2 = strip(p('attack2'), 200, 200, n.a2, 60, ax, ay);
  return {
    idle, walk, run, a1, a2, a3: a3 === 'attack1' ? a1 : a2, dash: a2, air: a1,
    jump: strip(p('jump'), 200, 200, 2, 6, ax, ay), fall: strip(p('fall'), 200, 200, 2, 6, ax, ay),
    hurt: strip(p('hit'), 200, 200, n.hit, 60, ax, ay), lie: strip(p('death'), 200, 200, n.death, 60, ax, ay), death: strip(p('death'), 200, 200, n.death, 60, ax, ay),
  };
};

function mh3(): Record<Anim, Clip> {
  const p = (f: string) => `heroes/martial-hero-3/${f}.png`, ax = 67, ay = 82;
  const a = (f: string, n: number) => strip(p(f), 126, 126, n, 60, ax, ay);
  const death = a('death', 11);
  return {
    idle: strip(p('idle'), 126, 126, 10, 10, ax, ay), walk: strip(p('run'), 126, 126, 8, 10, ax, ay), run: strip(p('run'), 126, 126, 8, 16, ax, ay),
    a1: a('attack1', 7), a2: a('attack2', 6), a3: a('attack3', 9), dash: a('attack3', 9), air: a('attack2', 6),
    jump: strip(p('up'), 126, 126, 3, 8, ax, ay), fall: strip(p('down'), 126, 126, 3, 8, ax, ay),
    hurt: a('hit', 3), lie: death, death,
  };
}

const girl = (): Record<Anim, Clip> => {
  const p = (f: string) => `streets/brawler-girl/${f}.png`, ax = 44, ay = 63;
  const c = (f: string, n: number, fps = 60) => strip(p(f), 96, 63, n, fps, ax, ay);
  return {
    idle: c('idle', 4, 6), walk: c('walk', 10, 12), run: c('walk', 10, 22),
    a1: c('jab', 3), a2: c('punch', 3), a3: c('kick', 5), dash: c('dive_kick', 5), air: c('jump_kick', 3),
    jump: c('jump', 4, 8), fall: c('jump', 4, 8), hurt: c('hurt', 2), lie: c('hurt', 2), death: c('hurt', 2),
  };
};

const punk = (): Record<Anim, Clip> => {
  const p = (f: string) => `streets/enemy-punk/${f}.png`, ax = 44, ay = 63;
  const c = (f: string, n: number, fps = 60) => strip(p(f), 96, 63, n, fps, ax, ay);
  return {
    idle: c('idle', 4, 6), walk: c('walk', 4, 7), run: c('walk', 4, 12),
    a1: c('punch', 3), a2: c('punch', 3), a3: c('punch', 3), dash: c('punch', 3), air: c('punch', 3),
    jump: c('idle', 4, 6), fall: c('idle', 4, 6), hurt: c('hurt', 4), lie: c('hurt', 4), death: c('hurt', 4),
  };
};

export const rigs: Record<HeroId, Rig> = {
  ember: { clips: MH(1, 94, 122, 'attack2'), scale: 1.5 },
  tide: { clips: MH(2, 97, 128, 'attack1'), scale: 1.45 },
  cloud: { clips: mh3(), scale: 1.75 },
  stone: { clips: girl(), scale: 1.65, lieRotation: Math.PI / 2 },
  mist: { clips: MH(2, 97, 128, 'attack2'), scale: 1.45, hue: 330 },
  thug: { clips: punk(), scale: 1.6, lieRotation: Math.PI / 2 },
  brute: { clips: punk(), scale: 2.0, hue: 120, lieRotation: Math.PI / 2 },
};

/** 各英雄用到的所有圖，供載入。 */
export const assetPaths = (): string[] => {
  const s = new Set<string>();
  for (const r of Object.values(rigs)) for (const c of Object.values(r.clips)) s.add(c.path);
  return [...s];
};

export { frameAt, frameOfProgress };

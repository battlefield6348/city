/**
 * 對打機六位角色，每位都是自己的一套精靈圖（不是同一個人換色）：
 * Tasen Defender 女／男兩位，加上 Puffolotti 的女格鬥家、外星女忍者、外星壯漢、原型街頭摔角手。
 * 差異在體型、速度、血量、出招速度與距離、傷害，以及三組方向輸入各自放出的必殺技。
 */
import type { DuelMoveId } from './moves';
import type { VoiceId } from '../sounds';
import { MOVES, type MoveData, type MoveKey } from './movedata';

export type CharId = 'tasen' | 'gang' | 'yan' | 'lan' | 'oni' | 'tetsu';
/** 圖集名稱（`public/arcade/duel/<who>.png`，格數與錨點在 atlas.json）。 */
export type Who = 'tasen' | 'male-tasen' | 'woman' | 'ninja' | 'meany' | 'proto';
export interface CharData {
  id: CharId; name: string; role: string; blurb: string; who: Who;
  /** 叫聲用哪一組聲線（scripts/arcade-audio.py 的 VOICES）。 */
  voice: VoiceId;
  hp: number; walk: number; back: number; jump: number; jumpX: number;
  /** 全部招式的傷害倍率。 */
  dmg: number;
  /** 三組方向輸入（↓↘→＋拳、→↓↘＋拳、↓↙←＋腳）各自放出哪一招。 */
  specials: Record<DuelMoveId, MoveKey>;
  names: Record<DuelMoveId, string>;
  /** 個別招式覆蓋的數值。 */
  mods: Partial<Record<MoveKey, Partial<MoveData>>>;
}

export const chars: Record<CharId, CharData> = {
  tasen: {
    id: 'tasen', voice: 'f2', name: '塔森', role: '綜合武術型', blurb: '各項均衡・霓光彈遠攻、升龍閃反擊、旋風腿突進', who: 'tasen',
    hp: 100, walk: 2.7, back: 2.1, jump: 11.4, jumpX: 3.4, dmg: 1,
    specials: { fireball: 'fireball', rising: 'rising', spin: 'spin' },
    names: { fireball: '霓光彈', rising: '升龍閃', spin: '旋風腿' },
    mods: {},
  },
  gang: {
    id: 'gang', voice: 'm', name: '塔剛', role: '力量壓制型', blurb: '拳重血厚・地裂波貼地壓制、昇龍拳、動作慢', who: 'male-tasen',
    hp: 115, walk: 2.3, back: 1.9, jump: 10.8, jumpX: 3, dmg: 1.15,
    specials: { fireball: 'quake', rising: 'rising', spin: 'spin' },
    names: { fireball: '地裂波', rising: '昇龍拳', spin: '大旋風' },
    mods: {
      throw: { dmg: 17 }, hpunch: { startup: 9, dmg: 13 }, rising: { dmg: 18 },
      spin: { startup: 8, recover: 24, dmg: 13 }, jab: { startup: 4 },
    },
  },
  yan: {
    id: 'yan', voice: 'f3', name: '疾燕', role: '高速連擊型', blurb: '移動最快・出拳最快、迅雷連拳突進、飛膝對空、傷害較低', who: 'woman',
    hp: 90, walk: 3.4, back: 2.7, jump: 12.2, jumpX: 3.9, dmg: 0.88,
    specials: { fireball: 'rush', rising: 'rising', spin: 'spin' },
    names: { fireball: '迅雷連拳', rising: '燕飛膝', spin: '疾風側翻' },
    mods: {
      jab: { startup: 2, recover: 5 }, punch: { startup: 3, recover: 6 }, lkick: { startup: 4, recover: 8 },
      rush: { dmg: 4.4, startup: 4 }, spin: { startup: 4, recover: 15 }, rising: { dmg: 12 },
    },
  },
  lan: {
    id: 'lan', voice: 'f1', name: '赤嵐', role: '忍術遠距型', blurb: '腳長・踢技距離最遠、暗器槍又快、雙紅刃護身、拳弱', who: 'ninja',
    hp: 95, walk: 2.8, back: 2.4, jump: 12, jumpX: 3.7, dmg: 1,
    specials: { fireball: 'fireball', rising: 'rising', spin: 'spin' },
    names: { fireball: '暗器槍', rising: '雙刃旋', spin: '颶風腿' },
    mods: {
      jab: { dmg: 3 }, punch: { dmg: 5 }, hpunch: { dmg: 9 },
      lkick: { reach: 82, dmg: 6 }, kick: { reach: 110, dmg: 10 }, hkick: { reach: 138, dmg: 15 },
      fireball: { speed: 8.6, dmg: 10, startup: 10 }, spin: { advance: 5.4, dmg: 13, reach: 76 },
    },
  },
  oni: {
    id: 'oni', voice: 'mlo', name: '骸王', role: '巨體重砲型', blurb: '最重最硬・肩炮慢但痛、滾球衝撞、一拳很重、又大又慢', who: 'meany',
    hp: 130, walk: 1.9, back: 1.6, jump: 10, jumpX: 2.7, dmg: 1.25,
    specials: { fireball: 'fireball', rising: 'rising', spin: 'spin' },
    names: { fireball: '骸骨肩炮', rising: '巨臂上勾', spin: '滾球衝撞' },
    mods: {
      jab: { startup: 5 }, punch: { startup: 6, reach: 64 }, hpunch: { startup: 11, reach: 88, dmg: 15 },
      fireball: { speed: 4.6, dmg: 16, startup: 16, recover: 28 }, spin: { advance: 5, startup: 9, recover: 26, dmg: 14 },
      rising: { dmg: 17, startup: 5 },
    },
  },
  tetsu: {
    id: 'tetsu', voice: 'mhi', name: '阿鐵', role: '街頭摔角型', blurb: '投技又遠又痛・連環拳逼近、跳躍上勾、金剛臂旋轉', who: 'proto',
    hp: 110, walk: 2.5, back: 2, jump: 11, jumpX: 3.2, dmg: 1.05,
    specials: { fireball: 'rush', rising: 'rising', spin: 'spin' },
    names: { fireball: '連環拳', rising: '跳躍上勾', spin: '金剛臂' },
    mods: {
      throw: { dmg: 22, reach: 74, startup: 7 }, rush: { dmg: 4, multi: 8 },
      spin: { advance: 2.6, active: 26, dmg: 12 }, rising: { dmg: 14 },
    },
  },
};

export const charIds: CharId[] = ['tasen', 'gang', 'yan', 'lan', 'oni', 'tetsu'];

/** 這位角色的整份招式表（基礎值＋覆蓋＋傷害倍率）。 */
export function movesFor(id: CharId): Record<MoveKey, MoveData> {
  const c = chars[id];
  const out = {} as Record<MoveKey, MoveData>;
  for (const key of Object.keys(MOVES) as MoveKey[]) {
    const m = { ...MOVES[key], ...c.mods[key] };
    if (!c.mods[key]?.dmg) m.dmg = Math.round(m.dmg * c.dmg * 10) / 10;
    out[key] = m;
  }
  return out;
}

// 擊殺通知（使用者要像 CS 那樣）：死掉的人自己的分頁判定死亡（S33 起都是），所以由他送一則 { kill } 給大家，純函式不碰 Three.js。
// 別人送的是不可信資料：認得的死法、整數的連線編號才收。
import { WEAPON_LABELS, type BlastCause, type Weapon } from './combat';

// 怎麼死的：武器，或被車撞、摔死、墜機、被倒下的樓壓死、跳下軌道被列車撞
export type KillHow = Weapon | BlastCause | 'nape' | 'car' | 'fall' | 'crash' | 'collapse' | 'train' | 'sunk' | 'drown' | 'deathnote' | 'swat' | 'stomp' | 'guard-magic' | 'broom-crash' | 'wraith'; // swat／stomp：被攻城巨人拍死、踩扁（S235）
// by：誰幹的（連線編號）；null 是沒有人（車流的車、摔死、墜機、被自己的火箭炸到）
export interface Kill {
  by: number | null;
  how: KillHow;
}

export const KILL_LABELS: Record<KillHow, string> = { ...WEAPON_LABELS, beam: '怪獸光束', titan: '巨人爆炸', shell: '砲彈', missile: '飛彈', blast: '爆炸', 'spell-lightning': '閃電落雷', 'spell-fire': '火球', 'spell-water': '水球', 'spell-barrage': '星光轟炸', 'spell-slash': '斬擊', 'spell-direct': '魔法直擊', 'spell-push': '推飛', 'spell-light': '光明', 'spell-frost': '冰霜', 'spell-wind': '旋風', 'spell-void': '黑洞', 'spell-repulse': '神羅天征', 'guard-magic': '魔法兵光彈', 'broom-crash': '掃把墜落', wraith: '被噬光幽影吸乾', nape: '砍斷後頸', car: '撞死', fall: '摔死', crash: '墜機', collapse: '壓死', train: '列車撞死', sunk: '隨艦沉沒', drown: '溺水', deathnote: '被死神帶走', swat: '被巨人拍死', stomp: '被巨人踩扁' };

/** 線上格式：{ kill: { w: 死法, b?: 誰幹的 } }（沒有人時不帶 b）。 */
export function packKill(k: Kill) {
  return { kill: k.by === null ? { w: k.how } : { w: k.how, b: k.by } };
}

/** data 是擊殺通知就回 Kill，不是或壞掉回 null。 */
export function parseKill(data: unknown): Kill | null {
  const k = (data as { kill?: unknown } | null)?.kill;
  if (typeof k !== 'object' || k === null) return null;
  const { w, b } = k as { w?: unknown; b?: unknown };
  if (typeof w !== 'string' || !Object.prototype.hasOwnProperty.call(KILL_LABELS, w)) return null; // 不用 in：'toString' 也在物件上
  if (b !== undefined && !(typeof b === 'number' && Number.isInteger(b) && b >= 0 && b < 2 ** 31)) return null;
  return { by: b === undefined ? null : b, how: w as KillHow };
}

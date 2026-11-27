/** 格鬥機人物外觀：Tasen Defender（P1）與 Male Tasen Defender（P2）的真實精靈圖集。 */
import atlas from './atlas.json';
import { frameAt, frameOfProgress, type Clip } from '../sprites';

export type DuelAnim = keyof typeof atlas.tasen.anims;
export type Who = 'tasen' | 'male-tasen';
export const WHO: [Who, Who] = ['tasen', 'male-tasen'];
/** 兩位選手原圖配色相同：P2 轉色相，雙方一眼分得出來。 */
export const HUE: [number, number] = [0, 150];
export const SCALE = 1.65;

export const clipOf = (who: Who, anim: DuelAnim): Clip => {
  const a = atlas[who], an = a.anims[anim];
  return { path: `duel/${who}.png`, fw: a.cell[0]!, fh: a.cell[1]!, n: an.n, fps: 60, ax: a.anchor[0]!, ay: a.anchor[1]!, row: an.row };
};
export const assetPaths = () => WHO.map(w => `duel/${w}.png`);
export { frameAt, frameOfProgress };

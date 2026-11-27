/** 格鬥機人物外觀：每位角色一張自己的精靈圖集（Tasen 兩位、Puffolotti 四位），體型差異在打包時就照比例縮好。 */
import atlas from './atlas.json';
import { frameAt, frameOfPhase, frameOfProgress, type Clip } from '../sprites';
import { chars, type CharId, type Who } from './chars';

export type DuelAnim = keyof typeof atlas.tasen.anims;
export type { Who };
export const SCALE = 1.65;

export const clipOf = (who: Who, anim: DuelAnim): Clip => {
  const a = atlas[who], an = a.anims[anim] as { row: number; n: number; peak?: number[] };
  return { path: `duel/${who}.png`, fw: a.cell[0]!, fh: a.cell[1]!, n: an.n, fps: 60, ax: a.anchor[0]!, ay: a.anchor[1]!, row: an.row, peak: an.peak as [number, number] | undefined };
};
export const whoOf = (id: CharId): Who => chars[id].who;
export const assetPaths = () => [...new Set(Object.values(chars).map(c => c.who))].map(w => `duel/${w}.png`);
export { frameAt, frameOfPhase, frameOfProgress };

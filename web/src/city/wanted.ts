// 通緝等級（S56，純函式）：犯罪加星、警察看不到你一陣子就消；死掉、回俯瞰由場景直接清掉（WANTED_NONE）。

export type Crime = 'gunfire' | 'carjack' | 'resident' | 'player' | 'copHit' | 'police';
export const MAX_STARS = 3;
// 警察看不到你多久就消星（照現在幾顆星）；看不到的這段時間星星閃
export const EVADE_SECONDS = [0, 15, 25, 35];

export interface Wanted {
  stars: number;
  hidden: number; // 警察已經多久沒看到你（秒）
}

export const WANTED_NONE: Wanted = { stars: 0, hidden: 0 };

/** 犯了一次罪：開槍、搶車沒星時變 1 星；打倒居民加 1（從 0 是 1）；打倒別的玩家至少 2；打中警察（copHit）至少 2；打倒警察、炸爛警車、打下直升機（police）至少 2 再加 1（使用者決定：連發不會瞬間 3 星）；最多 MAX_STARS。犯罪當下算被看到。 */
export function commit(w: Wanted, crime: Crime): Wanted {
  const s = w.stars;
  const next = {
    gunfire: Math.max(s, 1),
    carjack: Math.max(s, 1),
    resident: s + 1,
    player: Math.max(s, 2),
    copHit: Math.max(s, 2),
    police: Math.max(s + 1, 2)
  }[crime];
  return { stars: Math.min(MAX_STARS, next), hidden: 0 };
}

/** 每格：警察看得到（seen）就歸零，看不到就累計，躲滿 EVADE_SECONDS 清掉。 */
export function tickWanted(w: Wanted, dt: number, seen: boolean): Wanted {
  if (!w.stars) return w;
  if (seen) return w.hidden ? { ...w, hidden: 0 } : w;
  const hidden = w.hidden + dt;
  return hidden >= EVADE_SECONDS[w.stars]! ? WANTED_NONE : { ...w, hidden };
}

/** 星星要不要閃（有星、而且警察看不到你）。 */
export const evading = (w: Wanted) => w.stars > 0 && w.hidden > 0;

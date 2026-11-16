// 通緝等級（S56，純函式）：犯罪加星、警察看不到你一陣子就消；死掉、回俯瞰由場景直接清掉（WANTED_NONE）。

export type Crime = 'seaAttack' | 'navalCollision' | 'gunfire' | 'carjack' | 'resident' | 'player' | 'copHit' | 'police' | 'trespass';
export const MAX_STARS = 3;
// 警察看不到你多久就消星（照現在幾顆星）；看不到的這段時間星星閃
export const EVADE_SECONDS = [0, 15, 25, 35];
// 警察還沒找到你之前不算躲：大城市警車從 30～45 外沿路開過來常超過 15 秒，原本 1 星還沒見到警察就消了（線上回報）。
// 一直沒找到（卡在路上）這麼久才放棄
export const FIND_SECONDS = 60;

export interface Wanted {
  stars: number;
  hidden: number; // 警察已經多久沒看到你（秒）；還沒找到你時是從犯罪起算多久
  spotted: boolean; // 這次通緝警察看到過你沒
}

export const WANTED_NONE: Wanted = { stars: 0, hidden: 0, spotted: false };

/** 犯了一次罪：開槍、搶車沒星時變 1 星；打倒居民加 1（從 0 是 1）；打倒別的玩家至少 2；打中警察（copHit）至少 2；打倒警察、炸爛警車、打下直升機（police）至少 2 再加 1（使用者決定：連發不會瞬間 3 星）；最多 MAX_STARS。犯罪當下算被看到。 */
export function commit(w: Wanted, crime: Crime): Wanted {
  const s = w.stars;
  const next = {
    seaAttack: s + 1,
    navalCollision: Math.max(2, s + 1),
    gunfire: Math.max(s, 1),
    carjack: Math.max(s, 1),
    resident: s + 1,
    player: Math.max(s, 2),
    copHit: Math.max(s, 2),
    police: Math.max(s + 1, 2),
    trespass: Math.max(s, 2) // 闖進軍事基地（S128）：至少 2 星
  }[crime];
  return { stars: Math.min(MAX_STARS, next), hidden: 0, spotted: w.spotted };
}

/** 每格：警察看得到（seen）就歸零，看不到就累計，躲滿 EVADE_SECONDS 清掉；警察還沒找到過你時改等 FIND_SECONDS。 */
export function tickWanted(w: Wanted, dt: number, seen: boolean): Wanted {
  if (!w.stars) return w;
  if (seen) return w.hidden || !w.spotted ? { ...w, hidden: 0, spotted: true } : w;
  const hidden = w.hidden + dt;
  return hidden >= (w.spotted ? EVADE_SECONDS[w.stars]! : FIND_SECONDS) ? WANTED_NONE : { ...w, hidden };
}

/** 星星要不要閃（警察找到過你、現在看不到你）。 */
export const evading = (w: Wanted) => w.stars > 0 && w.spotted && w.hidden > 0;

/**
 * 同一台載具上的共犯（2026-11-06 使用者要求：駕駛、乘客都算）：同車的人星星比自己多，就跟著變成那麼多。
 * 只在「剛同車」或「對方又加星」時跟：對方慢慢消星不跟，不然兩個人互相抄、永遠消不掉。
 * crew 是這一格同車的人（連線編號 → 幾顆星）；seen 是上一格的，會被改成這一格的（下車的人清掉，再上車重新算）。
 */
export function shareStars(w: Wanted, crew: Map<number, number>, seen: Map<number, number>): Wanted {
  let stars = w.stars;
  for (const [id, s] of crew) if (s > (seen.get(id) ?? 0)) stars = Math.max(stars, s);
  seen.clear();
  for (const [id, s] of crew) seen.set(id, s);
  return stars > w.stars ? { stars: Math.min(MAX_STARS, stars), hidden: 0, spotted: w.spotted } : w;
}

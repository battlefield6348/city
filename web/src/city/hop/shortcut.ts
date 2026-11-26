import { distance, type Position, type Route } from './roads';

/** 世界回答「車能不能從 a 直直開到 b」：可以就回中間每約 1 單位一點（含貼地高度、不含 a、最後一點約在 b），不行回 null。 */
export type Offroad = (a: Position, b: Position) => Position[] | null;

export const OFFROAD_SPEED = 3; // 抄捷徑那段的速度（之後照阿伯倍率放大）
export const SHORTCUT_TURN = 1.5; // 轉角超過 TURN_ANGLE 的點限速，跟路口轉彎一樣
const TURN_ANGLE = 0.55; // 約 31 度
const MAX_CUT = 80; // 一次最多抄多遠（城裡被建築擋住自然短；郊外草地可以抄很遠）
const MIN_SAVE = 0.4; // 至少省這麼多才抄（路口切斜角大約省 0.5～1）
const TRIES = 14;
const STEP = 3; // 每個起點最多問幾次世界

/**
 * 阿伯走捷徑：沿原本的道路路線，從每個點往後找最遠、直線開得過去而且比較短的點，中間改成直線
 * （切路口斜角、壓人行道、穿過空地與郊外草地）。路線還是同一條的起訖，只是被拉直。
 */
export function shortcut(route: Route, offroad: Offroad): Route {
  if (route.points.length < 2) return route;
  // 長直路只有頭尾兩點，補到每 STEP 一點才有地方下手
  const pts: Route['points'] = [{ ...route.points[0]! }];
  for (let k = 1; k < route.points.length; k++) {
    const a = route.points[k - 1]!, b = route.points[k]!, n = Math.ceil(distance(a, b) / STEP);
    for (let s = 1; s <= n; s++) pts.push({ x: a.x + (b.x - a.x) * s / n, y: a.y + (b.y - a.y) * s / n, z: a.z + (b.z - a.z) * s / n, speed: s < n ? a.speed : b.speed });
  }
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + distance(pts[i - 1]!, pts[i]!));
  const out: Route['points'] = [{ ...pts[0]! }];
  let i = 0;
  while (i < pts.length - 1) {
    let best = -1, path: Position[] | null = null, tries = 0;
    for (let j = pts.length - 1; j > i + 1 && tries < TRIES; j--) {
      const straight = distance(pts[i]!, pts[j]!);
      if (straight > MAX_CUT || cum[j]! - cum[i]! - straight < MIN_SAVE) continue;
      tries++;
      const p = offroad(pts[i]!, pts[j]!);
      if (p) { best = j; path = p; break; }
    }
    if (best < 0 || !path) { out.push({ ...pts[i + 1]! }); i++; continue; }
    out[out.length - 1]!.speed = Math.min(out[out.length - 1]!.speed, OFFROAD_SPEED);
    for (const p of path.slice(0, -1)) out.push({ ...p, speed: OFFROAD_SPEED });
    out.push({ ...pts[best]! });
    i = best;
  }
  // 抄完的折角要減速，不然直線全速衝進轉角
  for (let k = 1; k < out.length - 1; k++) {
    const a = out[k - 1]!, b = out[k]!, c = out[k + 1]!;
    const h1 = Math.atan2(b.x - a.x, b.z - a.z), h2 = Math.atan2(c.x - b.x, c.z - b.z);
    if (Math.abs(Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1))) > TURN_ANGLE) b.speed = Math.min(b.speed, SHORTCUT_TURN);
  }
  let length = 0, seconds = 0;
  for (let k = 1; k < out.length; k++) { const d = distance(out[k - 1]!, out[k]!); length += d; seconds += d / out[k - 1]!.speed; }
  return { points: out, length, seconds };
}

// 新人村（S247）：新人（角色 newcomer）結業前只能待在新人村（主題巨人的團隊城市）的城牆裡；
// 必修課與結業由後端 /api/me/training 算（api/internal/user/training.go），這裡只決定去哪座城、能不能出城。
import type { Role, TeamTheme } from '@/api/types';
import type { Point } from './walk';
import { WALL_T, type TitanWall } from './titanWall';

const INSIDE_PAD = 0.3; // 牆內側再留一點才算「還在城裡」（站上牆、門洞都算出城）
const DROP_IN = 1.5; // 拉回時放在牆內側再往裡這麼遠

/** 主題巨人、id 最小的團隊；沒有就 null（沒有新人村就不擋新人） */
export function newcomerCity(teams: readonly { id: number; theme: TeamTheme }[]): number | null {
  const ids = teams.filter((t) => t.theme === 'titan').map((t) => t.id);
  return ids.length ? Math.min(...ids) : null;
}

/** 進城市要去哪座：新人結業前一律新人村，其他人照 wanted（網址或自己的團隊） */
export function cityFor(user: { role: Role } | null | undefined, teams: readonly { id: number; theme: TeamTheme }[], wanted: number | null): number | null {
  if (user?.role !== 'newcomer') return wanted;
  return newcomerCity(teams) ?? wanted;
}

/** 能不能出城（城門、驛馬車站、碼頭）：只有還沒結業的新人不行 */
export const canLeave = (user: { role: Role } | null | undefined) => user?.role !== 'newcomer';

/** 新人跑到牆上、門洞或牆外（鉤索翻牆、跟著別人穿過開著的城門）時拉回城內的位置；還在城裡回 null */
export function pullBack(w: TitanWall, p: Point): Point | null {
  const edge = WALL_T / 2 + INSIDE_PAD;
  const { minX, maxX, minZ, maxZ } = w.line;
  if (p.x > minX + edge && p.x < maxX - edge && p.z > minZ + edge && p.z < maxZ - edge) return null;
  const pad = WALL_T + DROP_IN;
  return { x: Math.min(maxX - pad, Math.max(minX + pad, p.x)), z: Math.min(maxZ - pad, Math.max(minZ + pad, p.z)) };
}

/** 還沒完成的必修課 id（照必修順序） */
export const missingLessons = (t: { lessons: readonly { lesson: string; complete: boolean }[] }) =>
  t.lessons.filter((l) => !l.complete).map((l) => l.lesson);

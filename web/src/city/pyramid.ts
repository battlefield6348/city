// 金字塔（S38-5）：從正面的入口通道走進中間的墓室。互動都跟單有關、只讀：
// 石碑（象形文字）刻專案統計、墓室陳列很久沒動、可以考慮結掉的老單、秤心（拿一張工單的「心」跟真理之羽比重）。純函式，不碰 Three.js。
import type { IssueStatus, IssueSummary } from '@/api/issues';
import { SPRINT_TYPES } from '@/api/sprints';
import { sumPoints } from '@/sprints/points';

import { idleDays } from './sansa';
import type { Box } from './walk';

// 配置（建築自己的座標：x 左右、z 前後，+z 是正面〔入口〕，原點是 siteCenter；1 ≈ 3.75 公尺）。模型與擋人的牆都照這份
export const PYRAMID = {
  half: 5, // 底邊半寬（SITE_SIZE.pyramid）
  h: 6.4, // 高（約 24 公尺）
  hall: 0.55, // 通道半寬（約 4 公尺寬）
  hallH: 0.85, // 通道高
  mouth: 5.4, // 入口門框最前面
  portal: 0.9, // 門框外緣半寬
  chamber: { x: 2, back: -2.4, front: 1.6, h: 1.5 }, // 墓室內部
  wall: 0.2,
  tomb: { x: 0.15, z0: -0.95, z1: -0.27, h: 0.22 }, // 石棺：約 1.1 × 2.5 公尺、高 0.8 公尺（原本 3 × 5 公尺、比人大太多，使用者回報比例不對）
  stele: { x: 1.94, z: -0.4, half: 0.3 }, // 兩側牆前的石碑
  obelisk: { x: 2.2, z: 6.6, r: 0.25 } // 入口兩側的方尖碑
} as const;

const rect = (x0: number, x1: number, z0: number, z1: number): Box => ({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });

/** 擋人的牆：整個底面扣掉通道與墓室（留入口）；外面的小東西（門框伸出底邊那段、方尖碑），開車也擋。 */
export function pyramidParts(): { walls: Box[]; props: Box[] } {
  const { half: H, hall, chamber: c, tomb, stele, portal, mouth, obelisk: o } = PYRAMID;
  return {
    walls: [
      rect(-H, -c.x, -H, H),
      rect(c.x, H, -H, H),
      rect(-c.x, c.x, -H, c.back),
      rect(-c.x, -hall, c.front, H),
      rect(hall, c.x, c.front, H),
      rect(-tomb.x, tomb.x, tomb.z0, tomb.z1),
      rect(-c.x, -stele.x + 0.06, stele.z - stele.half, stele.z + stele.half),
      rect(stele.x - 0.06, c.x, stele.z - stele.half, stele.z + stele.half)
    ],
    props: [
      rect(-portal, -hall, H, mouth),
      rect(hall, portal, H, mouth),
      rect(-o.x - o.r, -o.x + o.r, o.z - o.r, o.z + o.r),
      rect(o.x - o.r, o.x + o.r, o.z - o.r, o.z + o.r)
    ]
  };
}

const open = (i: IssueSummary) => i.status !== 'done' && !i.deleted_at && i.type !== 'epic';

export const TOMB_DAYS = 30; // 幾天沒動算進墓室
export const TOMB_SHOW = 30; // 墓室最多陳列幾張

/** 墓室：還沒結、TOMB_DAYS 天以上沒更新的工單，最久的在前；me 給了只看自己負責的。 */
export function tombIssues(issues: IssueSummary[], me: number | null, now = Date.now()): IssueSummary[] {
  return issues
    .filter((i) => open(i) && (me === null || i.assignee_id === me) && idleDays(i, now) >= TOMB_DAYS)
    .sort((a, b) => Date.parse(a.updated_at) - Date.parse(b.updated_at));
}

export interface Stele {
  total: number; // 不含 Epic
  done: number;
  byStatus: Record<IssueStatus, number>;
  mineOpen: number;
  tomb: number;
  weekDone: number; // 這週（週一起）全隊結掉的（清單沒有結案時間，用 Done 加更新時間近似）
  oldest: { issue: IssueSummary; days: number } | null;
  sprint: { name: string; total: number; done: number } | null;
}

/** 石碑上的專案統計。sprint 是進行中的 Sprint（沒有給 null）。 */
export function steleStats(issues: IssueSummary[], me: number | null, sprint: { id: number; name: string } | null, now = new Date()): Stele {
  const live = issues.filter((i) => !i.deleted_at && i.type !== 'epic');
  const byStatus: Record<IssueStatus, number> = { todo: 0, idea: 0, in_progress: 0, in_review: 0, done: 0 };
  for (const i of live) byStatus[i.status]++;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7)).getTime();
  const tomb = tombIssues(issues, null, now.getTime());
  const types: readonly string[] = SPRINT_TYPES;
  return {
    total: live.length,
    done: byStatus.done,
    byStatus,
    mineOpen: live.filter((i) => me !== null && i.assignee_id === me && i.status !== 'done').length,
    tomb: tomb.length,
    weekDone: live.filter((i) => i.status === 'done' && Date.parse(i.updated_at) >= monday).length,
    oldest: tomb[0] ? { issue: tomb[0], days: idleDays(tomb[0], now.getTime()) } : null,
    sprint: sprint ? { name: sprint.name, ...sumPoints(live.filter((i) => i.sprint_id === sprint.id && types.includes(i.type))) } : null
  };
}

// 秤心（古埃及的審判：心放在天秤一邊、真理之羽放另一邊）：單拖得越久、卡得越多，心越重
export const FEATHER = 3;
export type Verdict = 'light' | 'even' | 'heavy';
export const VERDICT_TEXT: Record<Verdict, string> = {
  light: '比羽毛輕：這張工單狀態清楚，繼續前進。',
  even: '跟羽毛差不多：還算健康，記得更新進度。',
  heavy: '比羽毛重：拖太久或卡太多了，考慮拆小、改期，或乾脆結掉。'
};

export function weighHeart(i: IssueSummary, now = Date.now()): { weight: number; reasons: string[]; verdict: Verdict } {
  const reasons: string[] = [];
  let w = 0;
  const idle = idleDays(i, now);
  if (idle >= 14) {
    w += idle / 14;
    reasons.push(`${idle} 天沒動`);
  }
  if (i.due_date && Date.parse(i.due_date) + 86400000 <= now) {
    w += 2;
    reasons.push(`已過期限 ${i.due_date}`);
  }
  if (i.story_points == null && (SPRINT_TYPES as readonly string[]).includes(i.type)) {
    w += 1;
    reasons.push('還沒估點數');
  }
  const left = (i.children_total ?? 0) - (i.children_done ?? 0);
  if (left > 0) {
    w += Math.min(3, left * 0.5);
    reasons.push(`還有 ${left} 個 Sub-task 沒完成`);
  }
  if (i.status === 'idea') {
    w += 0.5;
    reasons.push('還停在 Idea');
  }
  if (i.status === 'todo' && (i.priority === 'highest' || i.priority === 'high')) {
    w += 1;
    reasons.push('高優先卻還沒開始');
  }
  if (i.assignee_id === null) {
    w += 1;
    reasons.push('沒有負責人');
  }
  const weight = Math.round(w * 10) / 10;
  return { weight, reasons, verdict: weight <= 1 ? 'light' : weight <= FEATHER ? 'even' : 'heavy' };
}

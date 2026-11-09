// 城市手機的任務清單（純函式，不碰 Three.js）
import type { IssueStatus, IssueSummary } from '@/api/issues';
import type { Building } from './layout';
import type { Point } from './walk';

export const METERS_PER_UNIT = 3.75;

// 手機上的排序：手上在做的先，IDEA 最後；Done 不列
const STATUS_ORDER: IssueStatus[] = ['in_progress', 'in_review', 'todo', 'idea'];

export interface PhoneTask {
  key: string;
  summary: string;
  status: IssueStatus;
  points: number | null;
  district: string;
  // 到建築中心的距離（公尺，四捨五入到 10）；不知道人在哪時是 null
  meters: number | null;
}

const keyNumber = (key: string) => Number(key.slice(key.indexOf('-') + 1));

/** 指派給 me、還沒 Done、城市裡有建築的工單；依狀態排，同狀態由近到遠（沒有位置時照單號）。 */
export function myTasks(issues: IssueSummary[], me: number | null, from: Point | null, buildings: Building[]): PhoneTask[] {
  if (me === null) return [];
  const byKey = new Map(issues.map((i) => [i.key, i]));
  const rows = buildings.flatMap((b) => {
    const i = byKey.get(b.key);
    if (!i || i.assignee_id !== me || i.status === 'done') return [];
    const units = from ? Math.hypot(b.x - from.x, b.z - from.z) : null;
    const district = b.districtKey ? (byKey.get(b.districtKey)?.summary ?? b.districtKey) : '未分類';
    return [{ i, units, district }];
  });
  rows.sort(
    (a, b) =>
      STATUS_ORDER.indexOf(a.i.status) - STATUS_ORDER.indexOf(b.i.status) ||
      (a.units ?? 0) - (b.units ?? 0) ||
      keyNumber(a.i.key) - keyNumber(b.i.key)
  );
  return rows.map(({ i, units, district }) => ({
    key: i.key,
    summary: i.summary,
    status: i.status,
    points: i.story_points,
    district,
    meters: units === null ? null : Math.round((units * METERS_PER_UNIT) / 10) * 10
  }));
}

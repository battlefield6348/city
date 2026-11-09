// 山寺的儀式（S38-2b，使用者決定：韓式山寺，跟媽祖廟分開不混）：合掌三拜、108 念珠、木魚。
// 工單只讀：念珠每撥一顆回顧一張自己最久沒動的工單；沒有工單也照樣能撥。純函式，不碰 Three.js。
import type { IssueSummary } from '@/api/issues';
import type { Box } from './walk';

export const BEADS = 108;

/** 自己負責、還沒結的工單，最久沒更新的排前面（念珠照順序一顆一張，撥完一輪從頭）。 */
export function staleIssues(issues: IssueSummary[], me: number | null): IssueSummary[] {
  return issues
    .filter((i) => me !== null && i.assignee_id === me && i.status !== 'done' && !i.deleted_at)
    .sort((a, b) => Date.parse(a.updated_at) - Date.parse(b.updated_at));
}

/** 多久沒動（天，無條件捨去）。 */
export const idleDays = (i: IssueSummary, now = Date.now()) => Math.max(0, Math.floor((now - Date.parse(i.updated_at)) / 86400000));

// 沒有工單可以回顧時，撥珠子輪流顯示
export const BEAD_WORDS = ['吸氣，吐氣', '放下手邊的事', '此刻就在這裡', '一次只做一件事', '慢慢來，比較快', '感謝今天的自己'];

// 可步入的正殿：建築自身座標，正面 +z、原點在地面中央；純資料供模型與碰撞共用。

export const SANSA_HALL = { w: 6.2, back: -2.4, front: 1.6, wall: 0.2, h: 2.3, doorW: 1.2, doorH: 1.7, floor: 0 };
export const SANSA_ALTAR = { x: 0, z: -1.65, w: 2, d: 0.6, h: 0.45 };
const hall = SANSA_HALL;
const altar = SANSA_ALTAR;
export const SANSA_INTERIOR: { walls: Box[]; props: Box[] } = {
  walls: [
    { minX: -hall.w / 2, maxX: -hall.w / 2 + hall.wall, minZ: hall.back, maxZ: hall.front },
    { minX: hall.w / 2 - hall.wall, maxX: hall.w / 2, minZ: hall.back, maxZ: hall.front },
    { minX: -hall.w / 2, maxX: hall.w / 2, minZ: hall.back, maxZ: hall.back + hall.wall },
    { minX: -hall.w / 2, maxX: -hall.doorW / 2, minZ: hall.front - hall.wall, maxZ: hall.front },
    { minX: hall.doorW / 2, maxX: hall.w / 2, minZ: hall.front - hall.wall, maxZ: hall.front }
  ],
  props: [{ minX: altar.x - altar.w / 2, maxX: altar.x + altar.w / 2, minZ: altar.z - altar.d / 2, maxZ: altar.z + altar.d / 2 }]
};

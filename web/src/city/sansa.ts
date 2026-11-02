// 山寺的儀式（S38-2b，使用者決定：韓式山寺，跟媽祖廟分開不混）：合掌三拜、108 念珠、木魚。
// 工單只讀：念珠每撥一顆回顧一張自己最久沒動的單；沒有單也照樣能撥。純函式，不碰 Three.js。
import type { IssueSummary } from '@/api/issues';

export const BEADS = 108;

/** 自己負責、還沒結的單，最久沒更新的排前面（念珠照順序一顆一張，撥完一輪從頭）。 */
export function staleIssues(issues: IssueSummary[], me: number | null): IssueSummary[] {
  return issues
    .filter((i) => me !== null && i.assignee_id === me && i.status !== 'done' && !i.deleted_at)
    .sort((a, b) => Date.parse(a.updated_at) - Date.parse(b.updated_at));
}

/** 多久沒動（天，無條件捨去）。 */
export const idleDays = (i: IssueSummary, now = Date.now()) => Math.max(0, Math.floor((now - Date.parse(i.updated_at)) / 86400000));

// 沒有單可以回顧時，撥珠子輪流顯示
export const BEAD_WORDS = ['吸氣，吐氣', '放下手邊的事', '此刻就在這裡', '一次只做一件事', '慢慢來，比較快', '感謝今天的自己'];

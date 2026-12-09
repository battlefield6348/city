// 團隊城市（S225）：照負責人所在團隊把工單分到各隊城市；teamId null 是預設城市（沒負責人或負責人沒團隊的單）。
import type { IssueSummary } from '@/api/issues';
import type { Team } from '@/api/types';
import { themeOf } from './cityThemes';

export function cityTeamFromQuery(query: string | null | (string | null)[] | undefined, ownTeam: number | null | undefined): number | null {
  if (query === undefined) return ownTeam ?? null;
  const id = Number(query);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function resolveTeamCity(teams: readonly Pick<Team, 'id' | 'theme' | 'name'>[], cityTeam: number | null) {
  return {
    theme: themeOf(teams.find(team => team.id === cityTeam)?.theme),
    aiCityTeamId: teams.find(team => team.theme === 'cyberpunk')?.id
      ?? teams.find(team => /\bAI\b|AI\s*城|未來城|賽博/i.test(team.name))?.id
      ?? null,
  };
}

// 建築（Story／Task 等）看自己的負責人；子任務跟著父單；Epic 只在這座城市有它的建築時才留（不蓋空街區）
export function teamIssues(issues: IssueSummary[], teamOf: Map<number, number | null>, teamId: number | null): IssueSummary[] {
  const team = (i: IssueSummary) => (i.assignee_id == null ? null : (teamOf.get(i.assignee_id) ?? null));
  const mine = new Set(issues.filter((i) => i.type !== 'epic' && i.type !== 'subtask' && team(i) === teamId).map((i) => i.key));
  const epics = new Set(issues.filter((i) => mine.has(i.key) && i.parent_key).map((i) => i.parent_key!));
  return issues.filter((i) =>
    i.type === 'epic' ? epics.has(i.key) : i.type === 'subtask' ? i.parent_key != null && mine.has(i.parent_key) : mine.has(i.key)
  );
}

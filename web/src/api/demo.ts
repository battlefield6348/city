// 靜態展示版（`VITE_STATIC=on`，GitHub Pages）：沒有後端，client.ts 把所有請求轉到這裡。
// 工單、成員每次開頁面隨機生成（城市建築跟著隨機），改動只留在記憶體，重新整理就換一座新城市。
import type { IssuePriority, IssueStatus, IssueSummary, IssueType } from './issues';
import type { Sprint } from './sprints';
import type { Team, User } from './types';

export const STATIC = import.meta.env.VITE_STATIC === 'on';

const now = new Date().toISOString();
const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]!;
const int = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));

const NAMES = ['小明', '阿華', '美玲', '志豪', '雅婷', '建宏', '淑芬', '家豪', '怡君', '俊傑'];
const people = NAMES.map((name, i) => ({
  id: i + 1,
  username: `user${i + 1}`,
  display_name: name,
  active: true,
  assignable: true,
  removed: false,
  assigned_count: 0,
  color: null as string | null
}));
const teams: Team[] = [
  { id: 2, name: 'AI Team', theme: 'cyberpunk' },
  { id: 3, name: '巨人城', theme: 'titan' },
  { id: 4, name: '魔法學院城', theme: 'magic' }
];
/** 城市右上角「城市風格」選單（CityView）：key 是網址 ?team=，0＝預設城市 */
export const DEMO_CITIES = [{ key: 0, label: '一般城市' }, ...teams.map((t) => ({ key: t.id, label: t.name }))];
// 展示版沒有資料庫分隊：大家都算在目前網址那座城（?team=），換風格時整批工單跟著過去，每座城都蓋滿
const withCityTeam = <T>(p: T) => {
  const id = Number(new URLSearchParams(location.search).get('team'));
  return { ...p, team_id: Number.isSafeInteger(id) && id > 0 ? id : null };
};

let me: User = { id: 1, username: 'demo', display_name: '訪客', email: null, role: 'admin', active: true, avatar: null, color: null, team_id: null, created_at: now, updated_at: now };

const sprints: Sprint[] = [{ id: 1, name: 'Sprint 1', goal: '', state: 'active', start_date: now.slice(0, 10), end_date: null, completed_at: null, created_at: now, updated_at: now }];

const VERBS = ['新增', '修正', '重構', '優化', '串接', '調整', '移除', '設計'];
const NOUNS = ['登入流程', '報表匯出', '通知中心', '搜尋功能', '付款頁', '權限設定', '快取機制', '首頁版面', '排程任務', '檔案上傳', '多語系', '暗色模式'];
const AREAS = ['會員系統', '後台管理', '行動版', '金流', '數據平台', '客服中心', '基礎建設', '行銷活動'];
const STATUSES: IssueStatus[] = ['todo', 'idea', 'in_progress', 'in_review', 'done', 'done', 'done'];
const PRIORITIES: IssuePriority[] = ['highest', 'high', 'medium', 'medium', 'low', 'lowest'];
const TYPES: IssueType[] = ['story', 'story', 'task', 'bug', 'feature'];

function issue(n: number, type: IssueType, summary: string, parent: string | null, assignee: number | null): IssueSummary {
  return {
    key: `IINI-${n}`, type, summary, parent_key: parent, assignee_id: assignee, reporter_id: 1, labels: [],
    status: type === 'epic' ? 'in_progress' : pick(STATUSES), priority: pick(PRIORITIES), due_date: null,
    sprint_id: type === 'epic' || type === 'subtask' ? null : 1,
    story_points: type === 'epic' || type === 'subtask' ? null : pick([null, 1, 2, 3, 5, 8, 13]),
    created_at: now, updated_at: now, deleted_at: null
  };
}

function generate(): IssueSummary[] {
  const list: IssueSummary[] = [];
  let n = 1;
  for (const area of AREAS.slice(0, int(4, AREAS.length))) {
    const epic = issue(n++, 'epic', area, null, null);
    list.push(epic);
    for (let i = int(3, 12); i > 0; i--) list.push(issue(n++, pick(TYPES), `${pick(VERBS)}${pick(NOUNS)}`, epic.key, pick(people).id));
  }
  for (let i = int(0, 4); i > 0; i--) list.push(issue(n++, pick(TYPES), `${pick(VERBS)}${pick(NOUNS)}`, null, pick(people).id));
  return list;
}
const issues = generate();

function detail(i: IssueSummary) {
  const parent = issues.find((p) => p.key === i.parent_key);
  return { ...i, parent_summary: parent?.summary, description: '這是展示版隨機產生的工單。', children: issues.filter((c) => c.parent_key === i.key), links: [] };
}

/** 照 method + path 回假資料；不支援的功能丟錯，讓畫面照原本的錯誤處理顯示。 */
export function demoApi(method: string, rawPath: string, body: unknown): unknown {
  const path = rawPath.split('?')[0]!;
  const b = (body ?? {}) as Record<string, unknown>;
  const key = /^\/issues\/([^/]+)$/.exec(path)?.[1];
  if (method === 'GET') {
    if (path === '/me') return me;
    if (path === '/people') return people.map(withCityTeam);
    if (path === '/users') return people.map((p) => withCityTeam({ ...me, ...p, email: null, role: 'member' }));
    if (path === '/teams') return teams;
    if (path === '/issues') return issues;
    if (path === '/sprints') return sprints;
    if (path === '/labels/colors') return {};
    if (path === '/city/gossip') return { total: 0, items: [], next: null };
    if (key) {
      const i = issues.find((x) => x.key === key);
      if (i) return detail(i);
    }
    if (/^\/issues\/[^/]+\/(comments|attachments|deployments|environments)$/.test(path) || ['/city/rebuilds', '/city/notebook', '/tokens', '/city/brawl/records'].includes(path)) return [];
  } else {
    if (path === '/auth/login') return { token: 'demo', user: me };
    if (path === '/auth/logout') return undefined;
    if (path === '/me/avatar') return (me = { ...me, avatar: b.avatar as string | null });
    if (path === '/me/color') return (me = { ...me, color: b.color as string | null });
    if (path === '/me/age-gate') return (me = { ...me, age_gate: (b.age_gate ?? undefined) as User['age_gate'] });
    if (path === '/me/titan-slain') return (me = { ...me, titan_slayer: true });
    if (method === 'PATCH' && key) {
      const i = issues.find((x) => x.key === key);
      if (i) return detail(Object.assign(i, b, { updated_at: new Date().toISOString() }));
    }
  }
  throw new Error('展示版沒有後端，這個功能無法使用');
}

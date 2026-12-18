import { createRouter, createWebHistory } from 'vue-router';

import { useAuthStore } from '@/stores/auth';
import { isChunkLoadError, shouldReload } from './chunkReload';

declare module 'vue-router' {
  interface RouteMeta {
    // 不需登入即可進入
    public?: boolean;
    // 只有 admin 能進入
    admin?: boolean;
    // 檢視者不能進入（城市，2026-11-04 使用者決定），導回首頁；城市單號連結改開詳情
    writer?: boolean;
    // 頁面自己填滿頁首以下整個視窗（S75 城市），App 不加內距
    bleed?: boolean;
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    // 展示版（GitHub Pages）首頁直接進城市
    import.meta.env.VITE_STATIC === 'on' ? { path: '/', redirect: '/city' } : { path: '/', name: 'home', component: () => import('@/views/HomeView.vue') },
    { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue'), meta: { public: true } },
    { path: '/issues', name: 'issues', component: () => import('@/views/IssueListView.vue') },
    // 同一個頁面，網址帶單號時打開詳細面板
    { path: '/issues/:key', name: 'issue', component: () => import('@/views/IssueListView.vue') },
    { path: '/issues/:key/full', name: 'issue-full', component: () => import('@/views/IssueFullView.vue') },
    { path: '/board', name: 'board', component: () => import('@/views/BoardView.vue') },
    { path: '/board/:key', name: 'board-issue', component: () => import('@/views/BoardView.vue') },
    { path: '/backlog', name: 'backlog', component: () => import('@/views/BacklogView.vue') },
    { path: '/backlog/:key', name: 'backlog-issue', component: () => import('@/views/BacklogView.vue') },
    { path: '/sprint-history', name: 'sprint-history', component: () => import('@/views/SprintHistoryView.vue') }, // S220 查舊 Sprint，對照每月工時表
    { path: '/city', name: 'city', component: () => import('@/views/CityView.vue'), meta: { bleed: true, writer: true } },
    { path: '/city/:key', name: 'city-issue', component: () => import('@/views/CityView.vue'), meta: { bleed: true, writer: true } },
    { path: '/members', name: 'members', component: () => import('@/views/MembersView.vue'), meta: { admin: true } },
    // S120 統計頁（進度追蹤），只給管理員（API 也擋）
    { path: '/stats', name: 'stats', component: () => import('@/views/StatsView.vue'), meta: { admin: true } },
    // S148 我的績效：檢視者沒有（meta.writer 導回首頁，API 也擋）
    { path: '/reviews', name: 'reviews', component: () => import('@/views/ReviewView.vue'), meta: { writer: true } },
    // S149 績效評核：只有管理員（API 也擋）
    { path: '/reviews/admin', name: 'reviews-admin', component: () => import('@/views/ReviewAdminView.vue'), meta: { admin: true } },
    { path: '/tokens', name: 'tokens', component: () => import('@/views/TokensView.vue') },
    { path: '/deployments', name: 'deployments', component: () => import('@/views/DeploymentsView.vue') },
    { path: '/lab/records', name: 'lab-records', component: () => import('@/views/LabRecordsView.vue') }, // S239 學習紀錄（自己的；管理員看全部）
    { path: '/gesture-lab', name: 'gesture-lab', component: () => import('@/lab/gesture/GestureLab.vue') }, // S229 鏡頭手勢測試頁（不在導覽列）
    { path: '/lab/:lesson?/:step?', name: 'lab', component: () => import('@/views/LabView.vue'), meta: { bleed: true } }, // S193 實驗室課程
    { path: '/guide', name: 'guide', component: () => import('@/views/GuideView.vue') },
    { path: '/guide/:article', name: 'guide-article', component: () => import('@/views/GuideView.vue') },
    { path: '/api-docs', name: 'api-docs', component: () => import('@/views/ApiDocsView.vue') }
  ]
});

const CITY_ROUTES = ['city', 'city-issue'];

router.beforeEach(async (to, from) => {
  const auth = useAuthStore();
  await auth.ensureUser();
  // 從別頁進城市先重讀自己屬於哪一隊（S225：進哪座城市照 team_id 決定，頁面開著時被分隊不重讀會進預設城市）；城市內開關單不重讀
  if (from.name && CITY_ROUTES.includes(String(to.name)) && !CITY_ROUTES.includes(String(from.name))) await auth.refreshUser(); // 第一次載入 ensureUser 剛讀過
  if (to.meta.public) {
    return auth.user && to.name === 'login' ? { name: 'home' } : true;
  }
  if (!auth.user) {
    return { name: 'login', query: { redirect: to.fullPath } };
  }
  if (to.meta.admin && !auth.isAdmin) {
    return { name: 'home' };
  }
  if (to.meta.writer && !auth.canEdit) {
    // 別人分享的城市單號連結改開那張工單的詳情
    return to.name === 'city-issue' ? { name: 'issue', params: { key: to.params.key } } : { name: 'home' };
  }
  return true;
});

// 頁面開很久、期間重新部署過，點導覽會因為舊版程式檔不見而沒反應：整頁重新載入到要去的網址（見 chunkReload.ts）
const RELOAD_KEY = 'iini.chunkReload';
router.onError((error, to) => {
  if (!isChunkLoadError(error)) return;
  // 記得上次重新載入的時間是唯一的防無限重新載入保護：讀或寫 sessionStorage 任何一個失敗（私密模式、封鎖網站資料）
  // 就不自動重新載入——寧可維持「點了沒反應」，也不要伺服器真的壞掉時一直重新載入
  let last: number | null = null;
  try {
    const saved = sessionStorage.getItem(RELOAD_KEY);
    last = saved === null ? null : Number(saved);
  } catch {
    return;
  }
  if (!shouldReload(Date.now(), last)) return; // 剛重新載入過還是失敗：伺服器有別的問題，不要一直重新載入
  try {
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return;
  }
  window.location.assign(to.fullPath);
});

export default router;

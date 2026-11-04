import { createRouter, createWebHistory } from 'vue-router';

import { useAuthStore } from '@/stores/auth';

declare module 'vue-router' {
  interface RouteMeta {
    // 不需登入即可進入
    public?: boolean;
    // 只有 admin 能進入
    admin?: boolean;
    // 頁面自己填滿頁首以下整個視窗（S75 城市），App 不加內距
    bleed?: boolean;
  }
}

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: () => import('@/views/HomeView.vue') },
    { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue'), meta: { public: true } },
    { path: '/issues', name: 'issues', component: () => import('@/views/IssueListView.vue') },
    // 同一個頁面，網址帶單號時打開詳細面板
    { path: '/issues/:key', name: 'issue', component: () => import('@/views/IssueListView.vue') },
    { path: '/issues/:key/full', name: 'issue-full', component: () => import('@/views/IssueFullView.vue') },
    { path: '/board', name: 'board', component: () => import('@/views/BoardView.vue') },
    { path: '/board/:key', name: 'board-issue', component: () => import('@/views/BoardView.vue') },
    { path: '/backlog', name: 'backlog', component: () => import('@/views/BacklogView.vue') },
    { path: '/backlog/:key', name: 'backlog-issue', component: () => import('@/views/BacklogView.vue') },
    { path: '/city', name: 'city', component: () => import('@/views/CityView.vue'), meta: { bleed: true } },
    { path: '/city/:key', name: 'city-issue', component: () => import('@/views/CityView.vue'), meta: { bleed: true } },
    { path: '/members', name: 'members', component: () => import('@/views/MembersView.vue'), meta: { admin: true } },
    { path: '/tokens', name: 'tokens', component: () => import('@/views/TokensView.vue') },
    { path: '/api-docs', name: 'api-docs', component: () => import('@/views/ApiDocsView.vue') }
  ]
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  await auth.ensureUser();
  if (to.meta.public) {
    return auth.user && to.name === 'login' ? { name: 'home' } : true;
  }
  if (!auth.user) {
    return { name: 'login', query: { redirect: to.fullPath } };
  }
  if (to.meta.admin && !auth.isAdmin) {
    return { name: 'home' };
  }
  return true;
});

export default router;

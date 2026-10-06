import { createRouter, createWebHistory } from 'vue-router';

import { useAuthStore } from '@/stores/auth';

declare module 'vue-router' {
  interface RouteMeta {
    // 不需登入即可進入
    public?: boolean;
    // 只有 admin 能進入
    admin?: boolean;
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
    { path: '/members', name: 'members', component: () => import('@/views/MembersView.vue'), meta: { admin: true } }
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

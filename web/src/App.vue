<script setup lang="ts">
import { computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NConfigProvider,
  NGlobalStyle,
  NLayout,
  NLayoutHeader,
  NLayoutContent,
  NMessageProvider,
  NTooltip,
  darkTheme,
  dateZhTW,
  zhTW,
  type GlobalThemeOverrides
} from 'naive-ui';

import GuideAnnouncement from '@/guide/GuideAnnouncement.vue';
import { useGuideAnnouncement } from '@/guide/useGuideAnnouncement';
import GuideTourHost from '@/guide/GuideTourHost.vue';
import { STATIC } from '@/api/demo';
import UserMenu from '@/components/UserMenu.vue';
import MentionBell from '@/components/MentionBell.vue';
import CompletionPrompt from '@/issues/CompletionPrompt.vue';
import SummonPrompt from '@/components/SummonPrompt.vue';
import * as realtime from '@/realtime';
import { useAuthStore } from '@/stores/auth';
import { THEME_LABELS, useThemeStore } from '@/stores/theme';

// 全站標籤（狀態、優先度、Sprint 狀態、標籤…所有 n-tag）用小圓角，參考 Notion 的選項標籤；預設 3px 偏方
const themeOverrides: GlobalThemeOverrides = {
  Tag: { borderRadius: '5px' },
  Select: { peers: {
    InternalSelection: { fontSizeMedium: '13px' },
    InternalSelectMenu: { optionFontSizeMedium: '13px' }
  } }
};

const auth = useAuthStore();
const guideAnnouncement = useGuideAnnouncement();
// 外部展示版（VITE_STATIC）只玩城市：不畫頁首，城市頁照頁首高度 0 填滿整個視窗
if (STATIC) document.documentElement.style.setProperty('--iini-header-h', '0px');
const router = useRouter();
const route = useRoute();
const theme = useThemeStore();

// 深色：naive-ui 元件換 darkTheme；自己寫的樣式用 <html data-theme> 切換下面 :root 的顏色變數
watch(
  () => theme.isDark,
  (dark) => (document.documentElement.dataset.theme = dark ? 'dark' : 'light'),
  { immediate: true }
);
const themeIcon = computed(() => ({ system: '◐', light: '☀', dark: '☾' })[theme.mode]);

// 任何 API 回 401 會清掉登入狀態；這時若停在需登入的頁面就導回登入頁
// 即時同步跟著登入狀態開關
watch(
  () => auth.token,
  (token) => {
    if (token) realtime.start(token);
    else realtime.stop();
    const route = router.currentRoute.value;
    if (!token && !route.meta.public) {
      router.replace({ name: 'login', query: { redirect: route.fullPath } });
    }
  },
  { immediate: true }
);
</script>

<template>
  <n-config-provider :locale="zhTW" :date-locale="dateZhTW" :theme="theme.isDark ? darkTheme : null" :theme-overrides="themeOverrides">
    <!-- body 的底色與字色跟著主題 -->
    <n-global-style />
    <n-message-provider>
      <completion-prompt />
      <summon-prompt />
      <guide-tour-host v-if="!STATIC" />
      <guide-announcement v-if="!STATIC" />
      <n-layout class="app">
        <n-layout-header v-if="!STATIC" bordered class="header">
          <nav class="nav" data-tour="main-nav">
            <router-link to="/" class="brand">IINI City</router-link>
            <template v-if="auth.user">
              <!-- 檢視者看不到城市（2026-11-04 使用者決定），路由也擋 -->
              <router-link v-if="auth.canEdit" :to="{ name: 'city' }">城市</router-link>
              <router-link :to="{ name: 'board' }">看板</router-link>
              <router-link :to="{ name: 'backlog' }">Backlog</router-link>
              <router-link :to="{ name: 'sprint-history' }">Sprint 紀錄</router-link>
              <router-link :to="{ name: 'issues' }">工單</router-link>
              <router-link :to="{ name: 'deployments' }">部署追蹤</router-link>
              <router-link :to="{ name: 'lab' }">實驗室</router-link>
              <!-- 統計（S120）只有管理員看得到，路由與 API 也擋 -->
              <router-link v-if="auth.isAdmin" :to="{ name: 'stats' }">統計</router-link>
              <!-- 我的績效（S148）檢視者沒有，路由與 API 也擋 -->
              <router-link v-if="auth.canEdit" :to="{ name: 'reviews' }">我的績效</router-link>
              <!-- 績效評核（S149）只有管理員看得到，路由與 API 也擋 -->
              <router-link v-if="auth.isAdmin" :to="{ name: 'reviews-admin' }">績效評核</router-link>
            </template>
          </nav>
          <div class="header-right">
            <mention-bell v-if="auth.user" :key="auth.user.id" />
            <n-tooltip v-if="auth.user">
              <template #trigger>
                <n-button quaternary circle aria-label="工作指南" data-tour="guide-entry" @click="router.push({ name: 'guide' })">
                  <span class="guide-icon"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5.5C9 3.5 5.5 3.5 3 4.5v15c2.5-1 6-1 9 1 3-2 6.5-2 9-1v-15c-2.5-1-6-1-9 1Z" /><path d="M12 5.5v15M6 8h3M6 11h3M15 8h3M15 11h3" /></svg><span v-if="guideAnnouncement.visible" class="guide-new-dot" aria-hidden="true" /></span>
                </n-button>
              </template>
              工作指南
            </n-tooltip>
            <n-tooltip>
              <template #trigger>
                <n-button
                  quaternary
                  circle
                  class="theme-toggle"
                  :aria-label="`外觀：${THEME_LABELS[theme.mode]}，點一下切換`"
                  data-testid="theme-toggle"
                  @click="theme.cycle()"
                >
                  {{ themeIcon }}
                </n-button>
              </template>
              外觀：{{ THEME_LABELS[theme.mode] }}（點一下切換）
            </n-tooltip>
            <user-menu v-if="auth.user" />
          </div>
        </n-layout-header>
        <n-layout-content :content-style="route.meta.bleed ? 'padding: 0' : 'padding: 24px'">
          <router-view />
        </n-layout-content>
      </n-layout>
    </n-message-provider>
  </n-config-provider>
</template>

<style>
.guide-icon { position: relative; display: inline-flex; align-items: center; }
.guide-new-dot { position: absolute; top: -3px; right: -4px; width: 6px; height: 6px; border-radius: 50%; background: var(--iini-accent); border: 1px solid var(--iini-card); }
/* 自己寫的樣式一律用這些變數，不寫死顏色；深色的值配合 naive-ui darkTheme（頁面底 #101014） */
:root {
  /* 列表類畫面（Backlog 列、詳情子任務列、選單）的固定欄寬（S72）：狀態標籤與優先度寬度不一，不固定寬度前後的欄位會左右跳。
     最寬的是 In Progress（狀態）與 Highest（優先度）加上內距與下拉箭頭；改狀態、優先度的名稱要回來看這幾個數字，各頁不要再自己寫死。
     這些不分深淺色，放在這個 :root 就好（深色的 :root[data-theme] 不用重複） */
  --iini-col-status: 108px;
  --iini-col-priority: 98px;
  --iini-col-points: 36px;
  --iini-col-assignee: 90px;
  --iini-col-assignee-editor: 140px;
  --iini-header-h: 52px; /* 頁首高度（S75：城市頁照它填滿下面的視窗） */
  --iini-page: #ffffff; /* 頁面底色（看板固定的欄位標題列要跟它一樣） */
  --iini-card: #ffffff; /* 卡片、列、浮動提示 */
  --iini-sunken: #f4f5f7; /* 看板欄、Backlog 區塊、程式碼區塊 */
  --iini-border: #e5e7eb;
  --iini-text-muted: #888888;
  --iini-text-key: #666666; /* 單號 */
  --iini-text-strong: #2f3a45;
  --iini-type-story: #287a3c;
  --iini-type-task: #216db0;
  --iini-type-feature: #7952b8;
  --iini-type-bug: #a56510;
  --iini-type-epic: #b13170;
  --iini-type-subtask: #586579;
  --iini-accent: #18a058; /* 跟 naive-ui 的 primary 一致 */
  --iini-error: #d03050;
  --iini-shadow: rgba(0, 0, 0, 0.12);
  --iini-overlay: rgba(255, 255, 255, 0.92); /* 疊在 3D 城市上的圖例 */
  --iini-label-blue-bg: #e0eefc; --iini-label-blue-fg: #1d5fa8;
  --iini-label-sky-bg: #dcf3fb; --iini-label-sky-fg: #0d7391;
  --iini-label-teal-bg: #d9f3ee; --iini-label-teal-fg: #0f7a6c;
  --iini-label-green-bg: #e0f4e3; --iini-label-green-fg: #25803a;
  --iini-label-lime-bg: #eef6d3; --iini-label-lime-fg: #5c7a14;
  --iini-label-purple-bg: #eadffa; --iini-label-purple-fg: #6b3fb5;
  --iini-label-indigo-bg: #e3e6fb; --iini-label-indigo-fg: #3f4bb0;
  --iini-label-pink-bg: #fbe0ee; --iini-label-pink-fg: #b02a74;
  --iini-label-brown-bg: #efe4da; --iini-label-brown-fg: #7a5230;
  --iini-label-gray-bg: #e9ebee; --iini-label-gray-fg: #566070;
  color-scheme: light;
}
:root[data-theme='dark'] {
  --iini-page: #101014;
  --iini-card: #26262b;
  --iini-sunken: #18181c;
  --iini-border: #2e2e35;
  --iini-text-muted: #8c8c96;
  --iini-text-key: #a3a3ad;
  --iini-text-strong: #dfe3e8;
  --iini-type-story: #83d697;
  --iini-type-task: #83bfff;
  --iini-type-feature: #c2a3ff;
  --iini-type-bug: #f3c16b;
  --iini-type-epic: #f394c0;
  --iini-type-subtask: #b2bfd2;
  --iini-accent: #63e2b7;
  --iini-error: #e88080;
  --iini-shadow: rgba(0, 0, 0, 0.45);
  --iini-overlay: rgba(16, 16, 20, 0.86);
  --iini-label-blue-bg: #1c3249; --iini-label-blue-fg: #8cc3ff;
  --iini-label-sky-bg: #173540; --iini-label-sky-fg: #7fd3ea;
  --iini-label-teal-bg: #153a35; --iini-label-teal-fg: #7fdccd;
  --iini-label-green-bg: #1d3a25; --iini-label-green-fg: #8fd9a0;
  --iini-label-lime-bg: #323c17; --iini-label-lime-fg: #c3dc6e;
  --iini-label-purple-bg: #2e2447; --iini-label-purple-fg: #c7aaf5;
  --iini-label-indigo-bg: #25294f; --iini-label-indigo-fg: #aab3f5;
  --iini-label-pink-bg: #45233a; --iini-label-pink-fg: #f2a0cc;
  --iini-label-brown-bg: #3a2e24; --iini-label-brown-fg: #dcb894;
  --iini-label-gray-bg: #2f3238; --iini-label-gray-fg: #b9c0cb;
  color-scheme: dark;
}
body {
  margin: 0;
}
.app {
  min-height: 100vh;
}
/* naive-ui 的 overflow hidden 會讓外框變成捲動容器、頁首 sticky 失效；clip 一樣切掉溢出但不是捲動容器 */
.app,
.app > .n-layout-scroll-container {
  overflow: clip;
}
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
  min-height: var(--iini-header-h); /* 窄螢幕擠不下時寧可長高、不切掉 */
  padding: 0 24px;
  /* 長工單捲到底也能直接換頁：頁首黏在視窗頂端 */
  position: sticky;
  top: 0;
  z-index: 10;
}
@media (max-width: 600px) {
  .header {
    padding: 0 12px;
  }
  /* 手機直向：導覽一排橫向捲動，換行的話頁首吃掉半個畫面（城市頁尤其明顯） */
  .nav {
    flex: 1;
    min-width: 0;
    gap: 0 12px;
    overflow-x: auto;
    white-space: nowrap;
    scrollbar-width: none;
  }
}
.nav {
  display: flex;
  align-items: center;
  gap: 24px;
}
.nav a {
  color: inherit;
  text-decoration: none;
  white-space: nowrap;
}
.nav a.router-link-active:not(.brand) {
  color: var(--iini-accent);
  font-weight: 600;
}
.brand {
  font-size: 18px;
  font-weight: 600;
  color: inherit;
  text-decoration: none;
}
.header-right {
  display: flex;
  align-items: center;
  gap: 4px;
}
.theme-toggle {
  font-size: 16px;
}
.theme-toggle:focus-visible {
  outline: 2px solid var(--iini-accent);
  outline-offset: 2px;
}
</style>

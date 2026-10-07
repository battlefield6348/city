<script setup lang="ts">
import { watch } from 'vue';
import { useRouter } from 'vue-router';
import { NConfigProvider, NLayout, NLayoutHeader, NLayoutContent, NMessageProvider, dateZhTW, zhTW } from 'naive-ui';

import UserMenu from '@/components/UserMenu.vue';
import * as realtime from '@/realtime';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const router = useRouter();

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
  <n-config-provider :locale="zhTW" :date-locale="dateZhTW">
    <n-message-provider>
      <n-layout class="app">
        <n-layout-header bordered class="header">
          <nav class="nav">
            <router-link to="/" class="brand">IINI City</router-link>
            <template v-if="auth.user">
              <router-link :to="{ name: 'city' }">城市</router-link>
              <router-link :to="{ name: 'board' }">看板</router-link>
              <router-link :to="{ name: 'backlog' }">Backlog</router-link>
              <router-link :to="{ name: 'issues' }">單</router-link>
            </template>
          </nav>
          <user-menu v-if="auth.user" />
        </n-layout-header>
        <n-layout-content content-style="padding: 24px">
          <router-view />
        </n-layout-content>
      </n-layout>
    </n-message-provider>
  </n-config-provider>
</template>

<style>
body {
  margin: 0;
}
.app {
  min-height: 100vh;
}
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 24px;
}
.nav {
  display: flex;
  align-items: center;
  gap: 24px;
}
.nav a {
  color: inherit;
  text-decoration: none;
}
.nav a.router-link-active:not(.brand) {
  color: #18a058;
  font-weight: 600;
}
.brand {
  font-size: 18px;
  font-weight: 600;
  color: inherit;
  text-decoration: none;
}
</style>

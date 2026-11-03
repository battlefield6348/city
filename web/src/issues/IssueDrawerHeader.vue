<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router';
import { NButton } from 'naive-ui';

defineProps<{ issueKey: string }>();

const route = useRoute();
const router = useRouter();

function openFullPage(issueKey: string) {
  router.push({
    name: 'issue-full',
    params: { key: issueKey },
    query: { from: typeof route.name === 'string' ? route.name : 'issue' }
  });
}
</script>

<template>
  <div class="drawer-header-actions">
    <div id="issue-drawer-back" class="drawer-header-back" />
    <n-button quaternary circle size="small" aria-label="全頁面開啟工單" title="全頁面開啟工單" @click="openFullPage(issueKey)">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5" />
      </svg>
    </n-button>
  </div>
</template>

<style scoped>
.drawer-header-actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  width: 100%;
}
.drawer-header-back { flex: 1; min-width: 0; }
</style>

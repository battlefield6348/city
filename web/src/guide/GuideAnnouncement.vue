<script setup lang="ts">
import { watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton } from 'naive-ui';
import { useAuthStore } from '@/stores/auth';
import { useGuideAnnouncement } from './useGuideAnnouncement';
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const announcement = useGuideAnnouncement();
watch(() => [route.name, auth.user?.id], () => {
  if (route.name === 'guide' || route.name === 'guide-article') announcement.acknowledge();
}, { immediate: true });
async function viewGuide() {
  await router.push({ name: 'guide' });
  announcement.acknowledge();
}
</script>
<template>
  <aside v-if="announcement.visible" class="guide-announcement" role="status" aria-label="新增工作指南" data-testid="guide-announcement">
    <strong>新增工作指南</strong>
    <p>不知道怎麼開單、分工或操作？從這裡開始。</p>
    <div class="announcement-actions"><n-button size="small" type="primary" @click="viewGuide">查看指南</n-button><n-button size="small" quaternary @click="announcement.acknowledge">知道了</n-button></div>
  </aside>
</template>
<style scoped>
.guide-announcement { position: fixed; right: 20px; bottom: 20px; z-index: 1000; width: 340px; max-width: calc(100vw - 24px); box-sizing: border-box; padding: 16px; border: 1px solid var(--iini-border); border-radius: 10px; background: var(--iini-card); color: var(--iini-text-strong); box-shadow: 0 4px 20px var(--iini-shadow); }
.guide-announcement strong { font-size: 15px; }
.guide-announcement p { margin: 6px 0 14px; color: var(--iini-text-muted); font-size: 13px; line-height: 1.7; }
.announcement-actions { display: flex; align-items: center; justify-content: flex-end; gap: 8px; }
@media (max-width: 600px) { .guide-announcement { right: 12px; bottom: 12px; } }
</style>

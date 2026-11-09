<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';

import PageHeading from '@/components/PageHeading.vue';
import { requestIntroduction } from '@/guide/tourState';

const status = ref<'checking' | 'ok' | 'error'>('checking');

onMounted(async () => {
  try {
    const res = await fetch('/healthz');
    status.value = res.ok ? 'ok' : 'error';
  } catch {
    status.value = 'error';
  }
});
</script>

<template>
  <section class="welcome">
    <page-heading title="第一次使用？從這裡開始" />
    <p>找工作、看進度、寫清楚一張工單。跟著教學看一次，或隨時查工作指南。</p>
    <n-button type="primary" @click="requestIntroduction">帶我認識系統</n-button>
    <router-link to="/guide">查看工作指南</router-link>
  </section>
  <p>
    API 狀態：
    <n-tag v-if="status === 'checking'">檢查中</n-tag>
    <n-tag v-else-if="status === 'ok'" type="success">正常</n-tag>
    <n-tag v-else type="error">無法連線</n-tag>
  </p>
</template>

<style scoped>
.welcome { max-width: 700px; padding: 20px; border: 1px solid var(--iini-border); border-radius: 8px; margin-bottom: 24px; }

.welcome p { color: var(--iini-text-muted); line-height: 1.7; }
.welcome a { margin-left: 16px; color: var(--iini-accent); white-space: nowrap; }
</style>

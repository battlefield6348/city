<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import IssueDetailPanel from '@/issues/IssueDetail.vue';

const route = useRoute();
const router = useRouter();
const issueKey = computed(() => route.params.key as string);

function open(key: string) {
  router.push({ name: 'issue-full', params: { key }, query: route.query.from ? { from: route.query.from } : {} });
}
</script>

<template>
  <main class="issue-page">
    <issue-detail-panel :issue-key="issueKey" @open="open" @deleted="router.push({ name: 'issues' })" />
  </main>
</template>

<style scoped>
.issue-page {
  width: min(100%, 1120px);
  margin: 0 auto;
}
</style>

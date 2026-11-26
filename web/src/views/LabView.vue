<script setup lang="ts">
// 實驗室（S193）：步驟式教學課程的網頁入口，網址 /lab/:lesson/:step（step 從 1 算），換步驟同步網址、可以直接分享某一步。
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import LabCourse from '@/lab/LabCourse.vue';
import { LESSONS, lessonById } from '@/lab/lessons';

const route = useRoute();
const router = useRouter();
const lessonId = computed(() => (lessonById(String(route.params.lesson ?? '')) ?? LESSONS[0]!).id);
const step = computed(() => Math.max(0, (Number(route.params.step) || 1) - 1));
const go = (id: string, i: number) => router.replace({ name: 'lab', params: { lesson: id, step: String(i + 1) } });
</script>

<template>
  <LabCourse class="lab-page" :lesson-id="lessonId" :step="step" @go="go" />
</template>

<style scoped>
.lab-page { min-height: calc(100vh - var(--iini-header-h, 56px)); }
</style>

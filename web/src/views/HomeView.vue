<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { NTag } from 'naive-ui';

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
  <p>
    API 狀態：
    <n-tag v-if="status === 'checking'">檢查中</n-tag>
    <n-tag v-else-if="status === 'ok'" type="success">正常</n-tag>
    <n-tag v-else type="error">無法連線</n-tag>
  </p>
</template>

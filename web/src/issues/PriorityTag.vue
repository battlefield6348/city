<script setup lang="ts">
import { NTag } from 'naive-ui';
import type { IssuePriority } from '@/api/issues';
import { priorityMeta } from './issueMeta';

// 工單優先度的唯一外觀（S66）：顏色與名稱來自 issueMeta。
withDefaults(defineProps<{ priority: IssuePriority; size?: 'tiny' | 'small'; bordered?: boolean }>(), { size: 'small', bordered: false });
</script>

<template>
  <n-tag :size="size" :type="priorityMeta(priority).tone" :bordered="bordered">{{ priorityMeta(priority).label }}</n-tag>
</template>

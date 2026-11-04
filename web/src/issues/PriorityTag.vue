<script setup lang="ts">
import { NTag } from 'naive-ui';
import type { IssuePriority } from '@/api/issues';
import { PRIORITY_META } from './issueMeta';

// 工單優先度的唯一外觀（S66）：顏色與名稱來自 issueMeta。
withDefaults(defineProps<{ priority: IssuePriority; size?: 'tiny' | 'small'; bordered?: boolean }>(), { size: 'small', bordered: false });
</script>

<template>
  <n-tag :size="size" :type="PRIORITY_META[priority].tone" :bordered="bordered">{{ PRIORITY_META[priority].label }}</n-tag>
</template>

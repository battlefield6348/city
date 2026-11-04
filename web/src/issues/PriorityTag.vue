<script setup lang="ts">
import { NTag } from 'naive-ui';
import type { IssuePriority } from '@/api/issues';
import { priorityMeta } from './issueMeta';

// 工單優先度的唯一外觀（S66）：顏色與名稱來自 issueMeta。
// 一律無邊框（淡底），跟狀態、點數、工單標籤同一種風格。
withDefaults(defineProps<{ priority: IssuePriority; size?: 'tiny' | 'small' }>(), { size: 'small' });
</script>

<template>
  <n-tag :size="size" :type="priorityMeta(priority).tone" :bordered="false">{{ priorityMeta(priority).label }}</n-tag>
</template>

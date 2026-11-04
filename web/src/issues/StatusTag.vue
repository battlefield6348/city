<script setup lang="ts">
import { NTag } from 'naive-ui';
import type { IssueStatus } from '@/api/issues';
import { STATUS_META } from './issueMeta';

// 工單狀態的唯一外觀（S66）：顏色與名稱來自 issueMeta。要顯示狀態一律用它，不要自己對應顏色。
// bordered 預設沒有邊框；單清單分組標題、看板泳道標題、詳情子任務列原本有邊框，沿用時傳 bordered。
withDefaults(defineProps<{ status: IssueStatus; size?: 'tiny' | 'small'; bordered?: boolean }>(), { size: 'small', bordered: false });
</script>

<template>
  <n-tag :size="size" :type="STATUS_META[status].tone" :bordered="bordered">{{ STATUS_META[status].label }}</n-tag>
</template>

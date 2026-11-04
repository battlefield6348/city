<script setup lang="ts">
import { NTag } from 'naive-ui';
import type { IssueStatus } from '@/api/issues';
import { statusMeta } from './issueMeta';

// 工單狀態的唯一外觀（S66）：顏色與名稱來自 issueMeta。要顯示狀態一律用它，不要自己對應顏色。
// 一律無邊框（淡底），跟優先度、點數、工單標籤同一種風格；沒有 bordered 這個選項，全站不會再出現有框與無框兩套。
withDefaults(defineProps<{ status: IssueStatus; size?: 'tiny' | 'small' }>(), { size: 'small' });
</script>

<template>
  <n-tag :size="size" :type="statusMeta(status).tone" :bordered="false">{{ statusMeta(status).label }}</n-tag>
</template>

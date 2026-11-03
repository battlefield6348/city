<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { NTag } from 'naive-ui';
import { NEEDS_CONFIRM } from '@/sprints/filter';
import { useLabelColorsStore } from '@/stores/labelColors';
import { labelColorVars } from './issueLabelColors';

// 標籤的統一外觀：顏色照 `labelColors` store（有人設過用設的，否則預設灰色）；待確認是 S42 既有的醒目標籤（warning 加粗），不走色票
const props = defineProps<{ label: string; size?: 'tiny' | 'small' }>();
const store = useLabelColorsStore();
onMounted(() => { store.ensure().catch(() => {}); });
const id = computed(() => store.colorOf(props.label));
const confirm = computed(() => props.label === NEEDS_CONFIRM);
</script>

<template>
  <n-tag :size="size ?? 'small'" :bordered="false" :strong="confirm" :type="confirm ? 'warning' : undefined"
    :color="id ? labelColorVars(id) : undefined" :theme-overrides="{ borderRadius: size === 'tiny' ? '4px' : '5px' }">{{ label }}</n-tag>
</template>

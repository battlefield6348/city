<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { NTag } from 'naive-ui';
import { useLabelColorsStore } from '@/stores/labelColors';
import { labelColorVars } from './issueLabelColors';

// 標籤的統一外觀：顏色照 `labelColors` store（有人設過用設的，否則自動配色），每個標籤一視同仁
const props = defineProps<{ label: string; size?: 'tiny' | 'small' }>();
const store = useLabelColorsStore();
onMounted(() => { store.ensure().catch(() => {}); });
const id = computed(() => store.colorOf(props.label));
</script>

<template>
  <n-tag :size="size ?? 'small'" :bordered="false" :color="labelColorVars(id)">{{ label }}</n-tag>
</template>

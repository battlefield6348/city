<script setup lang="ts">
import { ref, watch } from 'vue';
import { NButton, NDatePicker, NModal, NSpace, useMessage } from 'naive-ui';

import { api } from '@/api/client';
import type { Sprint } from '@/api/sprints';
import { useSprintsStore } from '@/stores/sprints';
import { defaultStartRange } from './dates';

const show = defineModel<boolean>('show', { required: true });
const props = defineProps<{ sprint: Sprint }>();
const emit = defineEmits<{ started: [] }>();
const message = useMessage();

// 打開時預設今天起、沿用原計畫長度（使用者決定：開始時可調整）
const range = ref<[string, string] | null>(defaultStartRange(props.sprint));
const saving = ref(false);
// 自己改了 Sprint（開始、結束）：詳情與新增單用的 Sprint 清單要跟著更新（自己造成的 realtime 通知會被擋掉）
const sprintStore = useSprintsStore();
watch(show, (v) => {
  if (v) range.value = defaultStartRange(props.sprint);
});

async function start() {
  if (!range.value) {
    message.error('請選擇日期區間');
    return;
  }
  saving.value = true;
  try {
    await api('POST', `/sprints/${props.sprint.id}/start`, { start_date: range.value[0], end_date: range.value[1] });
    message.success(`${props.sprint.name} 已開始`);
    show.value = false;
    void sprintStore.refresh();
    emit('started');
  } catch (e) {
    message.error((e as Error).message);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <n-modal v-model:show="show" preset="card" :title="`開始 ${sprint.name}`" style="max-width: 420px">
    <n-space vertical>
      <span>Sprint 期間：</span>
      <n-date-picker v-model:formatted-value="range" value-format="yyyy-MM-dd" type="daterange" data-testid="start-range" />
      <n-button type="primary" block :loading="saving" @click="start">開始 Sprint</n-button>
    </n-space>
  </n-modal>
</template>

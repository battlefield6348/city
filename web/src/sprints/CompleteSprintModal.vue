<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NButton, NModal, NSelect, NSpace, useMessage } from 'naive-ui';

import { api } from '@/api/client';
import { BACKLOG, toSprintId, type Sprint } from '@/api/sprints';
import { useSprintsStore } from '@/stores/sprints';

const show = defineModel<boolean>('show', { required: true });
const props = defineProps<{ sprint: Sprint; sprints: Sprint[]; unfinished: number }>();
const emit = defineEmits<{ completed: [] }>();
const message = useMessage();

// 預設移回 Backlog（使用者決定：結束時由操作者選）
const moveTo = ref<number | typeof BACKLOG>(BACKLOG);
const saving = ref(false);
// 自己改了 Sprint（開始、結束）：詳情與新增單用的 Sprint 清單要跟著更新（自己造成的 realtime 通知會被擋掉）
const sprintStore = useSprintsStore();
watch(show, (v) => {
  if (v) moveTo.value = BACKLOG;
});

const options = computed(() => [
  { label: 'Backlog', value: BACKLOG as number | typeof BACKLOG },
  ...props.sprints.filter((s) => s.state === 'future').map((s) => ({ label: s.name, value: s.id as number | typeof BACKLOG }))
]);

async function complete() {
  saving.value = true;
  try {
    const res = await api<{ moved: number }>('POST', `/sprints/${props.sprint.id}/complete`, { move_to: toSprintId(moveTo.value) });
    message.success(`已結束 ${props.sprint.name}，移動 ${res.moved} 張未完成的工單`);
    show.value = false;
    void sprintStore.refresh();
    emit('completed');
  } catch (e) {
    message.error((e as Error).message);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <n-modal v-model:show="show" preset="card" :title="`結束 ${sprint.name}`" style="max-width: 420px">
    <n-space vertical>
      <span v-if="unfinished > 0">還有 {{ unfinished }} 張工單沒有 Done，要移到：</span>
      <span v-else>所有工單都已 Done。</span>
      <n-select v-if="unfinished > 0" v-model:value="moveTo" :options="options" />
      <n-button type="primary" block :loading="saving" @click="complete">結束 Sprint</n-button>
    </n-space>
  </n-modal>
</template>

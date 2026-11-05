<script setup lang="ts">
import { ref } from 'vue';
import { useMessage } from 'naive-ui';
import { api } from '@/api/client';
import type { IssueDetail, IssueStatus } from '@/api/issues';
import { useAuthStore } from '@/stores/auth';
import { confirmCompletion } from './confirmCompletion';
import IssueStatusMenu from './IssueStatusMenu.vue';
const props = defineProps<{ issueKey: string; status: IssueStatus }>();
const emit = defineEmits<{ updated: [issue: IssueDetail] }>();
const auth = useAuthStore();
const message = useMessage();
const saving = ref(false);
async function change(status: IssueStatus) {
 if (saving.value || !auth.canEdit) return;
 saving.value = true;
 try {
  if (status === 'done' && !(await confirmCompletion(props.issueKey))) return;
  const updated = await api<IssueDetail>('PATCH', `/issues/${props.issueKey}`, { status });
  emit('updated', updated);
  message.success('狀態已儲存');
 } catch(e) { message.error((e as Error).message); }
 finally { saving.value = false; }
}
</script>
<template>
 <span @click.stop @dblclick.stop @pointerdown.stop @keydown.stop>
  <issue-status-menu :issue-key="issueKey" :status="status" :editable="auth.canEdit" :saving="saving" @change="change" />
 </span>
</template>

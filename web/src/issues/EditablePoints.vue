<script setup lang="ts">
import { nextTick, ref } from 'vue';
import { useMessage } from 'naive-ui';
import { api } from '@/api/client';
import type { IssueDetail } from '@/api/issues';
import { useAuthStore } from '@/stores/auth';
import PointsBadge from './PointsBadge.vue';
import { childPointsCheck } from '@/sprints/points';
const props = withDefaults(defineProps<{ points: number | null | undefined; issueKey: string; applicable?: boolean }>(), { applicable: true });
const emit = defineEmits<{ updated: [issue: IssueDetail] }>();
const auth = useAuthStore();
const message = useMessage();
const editing = ref(false), saving = ref(false), draft = ref('');
const input = ref<HTMLInputElement>();
async function edit() {
 draft.value = props.points == null ? '' : String(props.points); editing.value = true;
 await nextTick(); input.value?.focus(); input.value?.select();
}
async function save() {
 if (!editing.value || saving.value) return;
 const value = draft.value.trim() === '' ? null : Number(draft.value);
 if (value !== null && (!Number.isFinite(value) || value < 0 || value > 999 || Math.abs(value * 10 - Math.round(value * 10)) > 1e-9)) { message.error('點數要是 0～999 的數字，最多一位小數'); return; }
 if (value === (props.points ?? null)) { editing.value = false; return; }
 saving.value = true;
 try {
  const updated = await api<IssueDetail>('PATCH', `/issues/${props.issueKey}`, { story_points: value });
  emit('updated', updated);
  editing.value = false;
  const check = childPointsCheck(updated.story_points, updated.children);
  if (check && !check.matches) {
   message.warning(`${updated.key} 已儲存：本工單${updated.story_points == null ? '未估點' : ` ${updated.story_points} 點`}，Sub-task 合計 ${check.total} 點，尚未一致。`, { duration: 4500, closable: true });
  } else {
   message.success('點數已儲存');
  }
 }
 catch (e) { message.error(`${(e as Error).message}，請按 Enter 重試`); }
 finally { saving.value = false; }
}
</script>
<template>
 <span v-if="applicable !== false" class="points-editor" @click.stop @dblclick.stop @pointerdown.stop @keydown.stop>
 <input v-if="editing" ref="input" v-model="draft" aria-label="點數" title="Enter 儲存 · Esc 取消 · 清空設為未估" inputmode="decimal" :disabled="saving" @keydown.enter.prevent="save" @keydown.esc.prevent="editing = false" @blur="save" />
 <button v-else-if="auth.canEdit" type="button" :aria-label="`修改點數：${points ?? '未估'}`" title="點擊修改點數" @click="edit"><PointsBadge :points="points" /></button>
 <PointsBadge v-else :points="points" />
 </span>
</template>
<style scoped>
.points-editor { display: inline-flex; align-items: center; }
button { padding: 0; border: 0; background: transparent; cursor: pointer; border-radius: 10px; }
button:hover { outline: 2px solid var(--iini-border); }
input { width: 64px; height: 26px; box-sizing: border-box; border: 1px solid var(--iini-border); border-radius: 5px; background: var(--iini-sunken); color: var(--iini-text-strong); text-align: center; }
</style>

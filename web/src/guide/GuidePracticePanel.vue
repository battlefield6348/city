<script setup lang="ts">
import WorkExamples from './WorkExamples.vue';
import { computed, ref, watch } from 'vue';
import { NButton, NInput, NSelect } from 'naive-ui';
import { TYPE_LABELS, STATUS_LABELS, toOptions, type IssueType } from '@/api/issues';
import { ISSUE_HELP, parentHelp, FEATURE_NOTE } from './issueTypes';
// No API imports: this exercise only changes these local refs.
const props = defineProps<{ kind: 'types' | 'create' | 'update' }>();
const type = ref<IssueType>('story');
const summary = ref('');
const parent = ref<string | null>(null);
const status = ref('todo');
const assignee = ref('me');
const comment = ref('');
const feedback = ref('');
const help = computed(() => ISSUE_HELP[type.value]);
watch(type, () => { parent.value = null; feedback.value = ''; });
function create() {
  feedback.value = !summary.value.trim() ? '先寫一個清楚的標題，再試一次。' : type.value === 'subtask' && !parent.value ? '子任務要先選父工單。' : '練習完成！真正建立後，可以點開工單補上描述與完成條件。';
}
</script>
<template>
  <section class="practice" aria-label="教學練習">
    <strong>練習區 · 內容不會送出</strong>
    <template v-if="kind === 'types' || kind === 'create'">
      <label>工單類型<n-select :to="false" v-model:value="type" :options="toOptions(TYPE_LABELS)" aria-label="練習工單類型" /></label>
      <p>{{ help.meaning }}</p><work-examples v-if="kind === 'types'" :type="type" />
      <ul v-if="kind === 'types'"><li v-for="question in help.questions" :key="question">{{ question }}</li></ul>
      <p v-if="type === 'feature'">{{ FEATURE_NOTE }}</p>
      <template v-if="kind === 'create'">
        <label>標題<n-input v-model:value="summary" :input-props="{ 'aria-label': '練習標題' }" :placeholder="help.example" /></label>
        <label v-if="type !== 'epic'">{{ type === 'subtask' ? '父工單（必填）' : '所屬專案（選填）' }}<n-select :to="false" v-model:value="parent" :options="type === 'subtask' ? [{ label: '範例：會員重新設定密碼', value: 'demo-parent' }] : [{ label: '會員服務專案（大型工作）', value: 'demo-project' }]" aria-label="練習父工單" clearable /></label>
        <p>{{ parentHelp(type) }}</p>
        <n-button size="small" @click="create">練習建立</n-button>
      </template>
    </template>
    <template v-else>
      <p>範例工單：讓會員可以重新設定密碼</p>
      <label>狀態<n-select :to="false" v-model:value="status" :options="toOptions(STATUS_LABELS)" aria-label="練習狀態" /></label>
      <label>負責人<n-select :to="false" v-model:value="assignee" :options="[{ label: '我（範例）', value: 'me' }, { label: '合作夥伴（範例）', value: 'partner' }]" aria-label="練習負責人" /></label>
      <label>留言<n-input v-model:value="comment" type="textarea" :autosize="{ minRows: 2, maxRows: 3 }" :input-props="{ 'aria-label': '練習留言' }" placeholder="目前做到哪裡？需要什麼協助？" /></label>
      <n-button size="small" @click="feedback = comment.trim() ? '練習完成！你已試過更新進度及留言，真實工單沒有改變。' : '試著寫一句目前進度，再按一次。'">練習回報進度</n-button>
    </template>
    <p v-if="feedback" role="status" class="practice-feedback">{{ feedback }}</p>
  </section>
</template>
<style scoped>
.practice { padding: 12px; margin: 12px 0; border-radius: 6px; background: var(--iini-sunken); font-size: 13px; line-height: 1.65; }
.practice label { display: block; margin-top: 10px; }
.practice p { margin: 8px 0; }
.practice ul { margin: 8px 0; padding-left: 20px; }
.practice-example { color: var(--iini-text-muted); }
.practice-feedback { color: var(--iini-accent); }
</style>

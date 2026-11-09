<script setup lang="ts">
// 「子任務負責人也算」開關（看板、Backlog 共用，放在 FilterBar 的 view slot 裡、ViewOptions 的最後一個）。
// 值是個人偏好 assigneePrefs.includeSubtasks（兩頁共用、依帳號記住、清除篩選不重設）。
// 只有負責人篩選選了人（我的或某人）才有作用；沒選、或只選「未指派」（未指派只看工單本身）時停用變淡，滑過去說明原因，
// 不然切了畫面沒變化，會以為壞掉。停用時一律畫成關（淡綠色看起來像「開著」，使用者反映看不懂），偏好本身不動，選了人就恢復原本的開或關。
import { computed } from 'vue';
import { NSwitch } from 'naive-ui';
import type { AssigneeFilter } from './filter';

const props = defineProps<{ selected: AssigneeFilter }>();
const value = defineModel<boolean>('value', { required: true });
const active = computed(() => props.selected.some((v) => v !== 'none'));
const title = computed(() =>
  active.value
    ? '負責人篩選也算 Sub-task 的負責人：Story 不是你、底下有你的 Sub-task 時，這張 Story 也會出現（關掉就只看工單本身的負責人）。個人偏好，Backlog 與看板共用。'
    : '負責人篩選選了人才有作用（「未指派」只看工單本身）'
);
</script>

<template>
  <label class="view-option" :class="{ 'view-option--idle': !active }" :title="title">
    <n-switch :value="active && value" size="small" :disabled="!active" data-testid="subtask-switch" @update:value="(v: boolean) => (value = v)" />
    Sub-task 負責人也算
  </label>
</template>

<style scoped>
/* ViewOptions 的 :slotted(.view-option) 權重較高（0,3,0），要寫成 .view-option.view-option--idle 才蓋得過游標 */
.view-option.view-option--idle { opacity: 0.55; cursor: default; }
</style>

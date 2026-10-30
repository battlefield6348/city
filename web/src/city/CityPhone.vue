<script setup lang="ts">
// 城市裡按 T 打開的遊戲內手機（S31）：任務、Sprint、圖例（S33）三個分頁；資料由 CityView 算好傳進來
import { ref } from 'vue';
import { NButton, NEmpty, NTag } from 'naive-ui';

import { STATUS_LABELS, STATUS_TAG } from '@/api/issues';
import { daysLeftLabel, type Sprint } from '@/api/sprints';
import CityLegend from './CityLegend.vue';
import type { PhoneTask } from './phone';

defineProps<{
  tasks: PhoneTask[];
  // 進行中的 Sprint；沒有時是 null
  sprint: Sprint | null;
  // 我在這個 Sprint 的點數（子任務不算，跟看板一樣）
  myPoints: { total: number; done: number };
  canEdit: boolean;
  // 在小地圖上閃爍標記的那張（S33）
  selected: string | null;
}>();
const emit = defineEmits<{ open: [key: string]; travel: [key: string]; select: [key: string]; close: [] }>();

const tab = ref<'tasks' | 'sprint' | 'legend'>('tasks');
const distance = (m: number | null) => (m === null ? '' : m >= 1000 ? `${(m / 1000).toFixed(1)} 公里` : `${m} 公尺`);
</script>

<template>
  <div class="phone" role="dialog" aria-label="手機" data-testid="city-phone">
    <div class="phone-head">
      <span class="phone-title">手機</span>
      <n-button text size="small" @click="emit('close')">關閉（T）</n-button>
    </div>
    <div class="phone-tabs" role="tablist">
      <button role="tab" :aria-selected="tab === 'tasks'" :class="{ active: tab === 'tasks' }" data-testid="phone-tab-tasks" @click="tab = 'tasks'">
        任務{{ canEdit ? ` ${tasks.length}` : '' }}
      </button>
      <button role="tab" :aria-selected="tab === 'sprint'" :class="{ active: tab === 'sprint' }" data-testid="phone-tab-sprint" @click="tab = 'sprint'">Sprint</button>
      <button role="tab" :aria-selected="tab === 'legend'" :class="{ active: tab === 'legend' }" data-testid="phone-tab-legend" @click="tab = 'legend'">圖例</button>
    </div>

    <div v-if="tab === 'tasks'" class="phone-body">
      <p v-if="!canEdit" class="muted">檢視者不會被指派單，這裡沒有任務。可以用「單」頁或篩選負責人看大家的進度。</p>
      <n-empty v-else-if="!tasks.length" description="沒有指派給你、還沒完成的單" />
      <template v-else>
        <!-- 點卡片（不是按鈕）選它，小地圖上那棟閃爍；再點一次取消 -->
        <div
          v-for="t in tasks"
          :key="t.key"
          class="task"
          :class="{ selected: t.key === selected }"
          role="button"
          tabindex="0"
          :aria-pressed="t.key === selected"
          data-testid="phone-task"
          @click="emit('select', t.key)"
          @keydown.enter.self="emit('select', t.key)"
        >
          <div class="task-top">
            <span class="task-key">{{ t.key }}</span>
            <n-tag size="small" :type="STATUS_TAG[t.status]" :bordered="false">{{ STATUS_LABELS[t.status] }}</n-tag>
          </div>
          <div class="task-summary">{{ t.summary }}</div>
          <div class="task-meta">
            {{ t.points === null ? '未估' : `${t.points} 點` }} · {{ t.district }}<template v-if="t.meters !== null"> · {{ distance(t.meters) }}</template>
          </div>
          <div class="task-actions">
            <span v-if="t.key === selected" class="task-marked">小地圖標記中</span>
            <n-button size="tiny" @click.stop="emit('open', t.key)">開單</n-button>
            <n-button size="tiny" type="primary" data-testid="phone-travel" @click.stop="emit('travel', t.key)">前往</n-button>
          </div>
        </div>
      </template>
    </div>

    <div v-else-if="tab === 'sprint'" class="phone-body">
      <n-empty v-if="!sprint" description="現在沒有進行中的 Sprint" />
      <template v-else>
        <div class="sprint-name">{{ sprint.name }}</div>
        <div v-if="sprint.goal" class="muted">{{ sprint.goal }}</div>
        <div class="sprint-row"><span>時間</span><span>{{ daysLeftLabel(sprint) ?? '沒有結束日' }}</span></div>
        <div class="sprint-row">
          <span>我的點數</span><span>{{ myPoints.done }} / {{ myPoints.total }} 點完成</span>
        </div>
      </template>
    </div>

    <div v-else class="phone-body phone-legend">
      <city-legend />
    </div>
  </div>
</template>

<style scoped>
/* 直立的手機外框，靠右下；畫面暗、手機亮，像拿起手機 */
.phone {
  position: absolute;
  z-index: 4;
  right: 24px;
  bottom: 24px;
  width: 300px;
  height: min(520px, calc(100% - 48px));
  display: flex;
  flex-direction: column;
  background: var(--iini-card);
  border: 6px solid var(--iini-text-strong);
  border-radius: 28px;
  box-shadow: 0 10px 30px var(--iini-shadow);
  overflow: hidden;
}
.phone-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px 6px;
}
.phone-title {
  font-weight: 600;
}
.phone-tabs {
  display: flex;
  gap: 4px;
  padding: 0 12px 8px;
  border-bottom: 1px solid var(--iini-border);
}
.phone-tabs button {
  flex: 1;
  border: none;
  border-radius: 6px;
  padding: 4px 0;
  background: transparent;
  color: var(--iini-text-muted);
  cursor: pointer;
  font: inherit;
  font-size: 13px;
}
.phone-tabs button.active {
  background: var(--iini-sunken);
  color: var(--iini-text-strong);
  font-weight: 600;
}
.phone-body {
  flex: 1;
  overflow-y: auto;
  padding: 10px 12px;
}
.task {
  padding: 8px 10px;
  margin-bottom: 8px;
  border-radius: 10px;
  background: var(--iini-sunken);
  border: 2px solid transparent;
  cursor: pointer;
}
.task.selected {
  border-color: #ffd400;
}
.task-marked {
  margin-right: auto;
  align-self: center;
  color: var(--iini-text-muted);
  font-size: 12px;
}
.task-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.task-key {
  font-family: monospace;
  font-size: 12px;
  color: var(--iini-text-key);
}
.task-summary {
  font-weight: 600;
  margin: 2px 0;
}
.task-meta,
.muted {
  color: var(--iini-text-muted);
  font-size: 12px;
}
.task-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  margin-top: 6px;
}
.phone-legend {
  font-size: 13px;
  line-height: 1.9;
}
.sprint-name {
  font-weight: 600;
  font-size: 16px;
  margin-bottom: 4px;
}
.sprint-row {
  display: flex;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px solid var(--iini-border);
  font-size: 13px;
}
</style>

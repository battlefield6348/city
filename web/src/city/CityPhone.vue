<script setup lang="ts">
// 城市裡按 T 打開的遊戲內手機（S31）：任務、Sprint、圖例（S34）、賽車（S88-4，內容由 CityView 的 race slot 放）四個分頁；資料由 CityView 算好傳進來
import { ref } from 'vue';
import { NButton, NEmpty } from 'naive-ui';

import StatusTag from '@/issues/StatusTag.vue';
import PointsBadge from '@/issues/PointsBadge.vue';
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
  // 在小地圖上閃爍標記的那張（S34）
  selected: string | null;
}>();
const emit = defineEmits<{ open: [key: string]; travel: [key: string]; select: [key: string]; close: [] }>();

const tab = ref<'tasks' | 'sprint' | 'legend' | 'race'>('tasks');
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
      <button v-if="$slots.race" role="tab" :aria-selected="tab === 'race'" :class="{ active: tab === 'race' }" data-testid="phone-tab-race" @click="tab = 'race'">賽車</button>
    </div>

    <div v-if="tab === 'tasks'" class="phone-body">
      <p v-if="!canEdit" class="muted">檢視者不會被指派工單，這裡沒有任務。可以用「工單」頁或篩選負責人看大家的進度。</p>
      <n-empty v-else-if="!tasks.length" description="沒有指派給你、還沒完成的工單" />
      <template v-else>
        <!-- 點卡片（不是按鈕）選它，小地圖上那棟閃爍；再點一次取消。卡片不當按鈕（裡面有按鈕），鍵盤用「標記」 -->
        <div v-for="t in tasks" :key="t.key" class="task" :class="{ selected: t.key === selected }" data-testid="phone-task" @click="emit('select', t.key)">
          <div class="task-top">
            <span class="task-key">{{ t.key }}</span>
            <status-tag :status="t.status" />
          </div>
          <div class="task-summary">{{ t.summary }}</div>
          <div class="task-meta">
            <points-badge :points="t.points" />
            <span>{{ t.district }}<template v-if="t.meters !== null"> · {{ distance(t.meters) }}</template></span>
          </div>
          <div class="task-actions">
            <n-button size="tiny" :aria-pressed="t.key === selected" data-testid="phone-select" @click.stop="emit('select', t.key)">
              {{ t.key === selected ? '取消標記' : '標記' }}
            </n-button>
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

    <div v-else-if="tab === 'race'" class="phone-body">
      <slot name="race" />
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
  box-shadow: 0 0 0 1px #1b1f24;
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
.task-meta {
  display: flex;
  align-items: center;
  gap: 8px;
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

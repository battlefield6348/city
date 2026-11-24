<script setup lang="ts">
// 城市裡按 T 打開的遊戲內手機：每次打開先進首頁，圖示＋文字進入各功能。資料由 CityView 傳入。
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
  gossipUnread?: boolean;
}>();
const emit = defineEmits<{ open: [key: string]; travel: [key: string]; select: [key: string]; close: [] }>();

type PhoneApp = 'tasks' | 'sprint' | 'legend' | 'race' | 'gossip' | 'garage' | 'tv' | 'kitchen';
const tab = ref<'home' | PhoneApp>('home');
const apps: { id: PhoneApp; name: string; paths: string[]; color: string }[] = [
  { id: 'tasks', name: '任務', paths: ['M8 5H6a2 2 0 0 0-2 2v13h16V7a2 2 0 0 0-2-2h-2', 'M8 3h8v5H8z', 'm8 14 2 2 5-5'], color: '#567b65' },
  { id: 'sprint', name: 'Sprint', paths: ['M5 20V4', 'M5 5h14l-4 4 4 4H5'], color: '#6886a2' },
  { id: 'legend', name: '圖例', paths: ['m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z', 'M9 3v15m6-12v15'], color: '#aa8654' },
  { id: 'gossip', name: '八卦板', paths: ['M4 4h16v12H9l-5 4V4Z', 'M8 8h8M8 12h5'], color: '#8f7959' },
  { id: 'tv', name: '電視', paths: ['M3 6h18v11H3Z', 'M8 20h8', 'M12 17v3', 'M10 9.5v4l3.5-2Z'], color: '#c2410c' },
  { id: 'garage', name: '我的車', paths: ['M5 17h14v-5l-2-5H7l-2 5v5Z', 'M5 12h14', 'M7.5 17v2m9-2v2', 'M8 14.5h1m6 0h1'], color: '#5b7f97' },
  { id: 'kitchen', name: '廚房', paths: ['M5 3v6a3 3 0 0 0 6 0V3M8 3v18M17 3v18m0-18c-3 2-3 8 0 9h3V3z'], color: '#578363' },
  { id: 'race', name: '賽車', paths: ['m5 9 2-5h10l2 5', 'M3 9h18v9H3z', 'M5 18v3m14-3v3M6 13h2m8 0h2'], color: '#a96958' }
];
const distance = (m: number | null) => (m === null ? '' : m >= 1000 ? `${(m / 1000).toFixed(1)} 公里` : `${m} 公尺`);
</script>

<template>
  <div class="phone" role="dialog" aria-label="手機" data-testid="city-phone">
    <div class="phone-head">
      <button v-if="tab !== 'home'" type="button" class="phone-home-back" aria-label="回手機首頁" @click="tab = 'home'">‹ 首頁</button>
      <span class="phone-title">{{ tab === 'home' ? '手機' : apps.find(a => a.id === tab)?.name }}</span>
      <n-button text size="small" @click="emit('close')">關閉（T）</n-button>
    </div>
    <div v-if="tab === 'home'" class="phone-home" data-testid="phone-home">
      <div class="phone-home-heading"><span>IINI CITY</span><p>今天想做點什麼？</p></div>
      <div class="phone-apps">
        <template v-for="app in apps" :key="app.id">
          <button v-if="(app.id !== 'race' || $slots.race) && (app.id !== 'gossip' || $slots.gossip) && (app.id !== 'garage' || $slots.garage) && (app.id !== 'tv' || $slots.tv) && (app.id !== 'kitchen' || $slots.kitchen)" type="button" class="phone-app" :data-testid="`phone-tab-${app.id}`" @click="tab = app.id">
            <span class="app-icon" :style="{ '--app-color': app.color }"><svg width="29" height="29" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path v-for="(d, i) in app.paths" :key="i" :d="d" /></svg><span v-if="app.id === 'gossip' && gossipUnread" class="app-unread" role="img" aria-label="有未讀八卦" /><span v-if="app.id === 'tasks' && canEdit && tasks.length" class="app-count">{{ tasks.length }}</span></span>
            <span>{{ app.name }}</span>
          </button>
        </template>
      </div>
    </div>
    <div v-else-if="tab === 'tasks'" class="phone-body">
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

    <div v-else-if="tab === 'gossip'" class="phone-body"><slot name="gossip" /></div>

    <div v-else-if="tab === 'garage'" class="phone-body"><slot name="garage" /></div>
    <div v-else-if="tab === 'tv'" class="phone-body"><slot name="tv" /></div>

    <div v-else-if="tab === 'kitchen'" class="phone-body"><slot name="kitchen" /></div>

    <div v-else-if="tab === 'race'" class="phone-body">
      <slot name="race" />
    </div>

    <div v-else-if="tab === 'legend'" class="phone-body phone-legend">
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
.phone-home { flex: 1; overflow-y: auto; padding: 22px 22px; background: radial-gradient(ellipse at 10% 0%, color-mix(in srgb, var(--iini-accent) 8%, transparent), transparent 75%); }
.phone-home-heading > span { font-size: 10px; letter-spacing: .18em; color: var(--iini-text-muted); }
.phone-home-heading p { margin: 7px 0 28px; font-size: 17px; font-weight: 600; color: var(--iini-text-strong); }
.phone-apps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px 12px; }
.phone-app { display: flex; align-items: center; flex-direction: column; gap: 9px; padding: 0; border: 0; background: transparent; color: var(--iini-text-strong); font: inherit; font-size: 12px; cursor: pointer; }
.app-icon { position: relative; display: grid; place-items: center; width: 54px; height: 54px; border-radius: 15px; background: var(--app-color); color: white; box-shadow: inset 0 1px 0 #ffffff30, 0 3px 7px #0001; transition: transform .15s; }
.phone-app:hover .app-icon { transform: translateY(-2px); }
.phone-app:focus-visible { outline: 2px solid var(--iini-accent); outline-offset: 5px; border-radius: 5px; }
.app-unread { position: absolute; right: -3px; top: -3px; width: 10px; height: 10px; border: 2px solid var(--iini-card); border-radius: 50%; background: var(--iini-error); }
.app-count { position: absolute; right: -5px; top: -5px; padding: 1px 5px; min-width: 12px; border-radius: 12px; background: var(--iini-error); color: white; font-size: 10px; line-height: 16px; }
.phone-home-back { padding: 2px 0; border: 0; background: transparent; color: var(--iini-text-muted); font: inherit; font-size: 12px; cursor: pointer; }
@media (prefers-reduced-motion: reduce) { .app-icon { transition: none; } }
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

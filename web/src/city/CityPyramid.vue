<script setup lang="ts">
// 金字塔（S38-5）：走進墓室按 E 打開。打坐（看著沙漠計時）、石碑（專案統計刻成碑文）、墓室（很久沒動、可以考慮結掉的老單）、秤心（拿一張工單的心跟真理之羽比重）。
// 都只讀，點了單 emit open
import { NButton, NSelect } from 'naive-ui';
import { computed, onBeforeUnmount, ref } from 'vue';

import { STATUS_LABELS, type IssueStatus, type IssueSummary } from '@/api/issues';

import CityBless from './CityBless.vue';
import { playSacred } from './sacredSound';
import { FEATHER, steleStats, TOMB_DAYS, TOMB_SHOW, tombIssues, VERDICT_TEXT, weighHeart } from './pyramid';
import { idleDays } from './sansa';

const props = defineProps<{ issues: IssueSummary[]; me: number | null; sprint: { id: number; name: string } | null; blessLeft: number }>();
const emit = defineEmits<{ tomb: []; bless: []; pose: [kind: 'bow' | 'sit']; go: [spot: string]; stop: []; open: [key: string]; close: [] }>();

type Tab = 'sit' | 'stele' | 'tomb' | 'heart';
const TABS: [Tab, string][] = [
  ['sit', '打坐'],
  ['stele', '石碑'],
  ['tomb', '墓室'],
  ['heart', '秤心']
];
const tab = ref<Tab>('sit');

// 打坐（設計 S38-5）：開始後計時、輪流顯示一句風景，結束時顯示坐了多久；只在面板裡
const VIEWS = ['風吹過沙丘，留下細細的紋路。', '遠方的城市安靜地閃著光。', '太陽慢慢移過塔尖，影子跟著轉。', '一隻鷹在高空盤旋。', '沙子從指縫間流下去。'];
const sitFrom = ref<number | null>(null);
const sat = ref<number | null>(null);
const now = ref(Date.now());
const tick = setInterval(() => (now.value = Date.now()), 1000);
onBeforeUnmount(() => clearInterval(tick));
const clock = (ms: number) => {
  const sec = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
};
const view = computed(() => VIEWS[Math.floor((sitFrom.value === null ? 0 : now.value - sitFrom.value) / 8000) % VIEWS.length]!);
function meditate() {
  if (sitFrom.value === null) {
    sitFrom.value = Date.now();
    sat.value = null;
    playSacred('chime', { gain: 0.5 });
    emit('go', 'view'); // 到入口外面對沙漠（S38）
    emit('pose', 'sit'); // 盤坐打坐（S38，大家看得到）
    return;
  }
  sat.value = Date.now() - sitFrom.value;
  sitFrom.value = null;
  emit('bless'); // 打坐起身補血（S38-6）
  emit('stop');
  playSacred('chime');
}

const stats = computed(() => steleStats(props.issues, props.me, props.sprint));
const STATUS_ORDER: IssueStatus[] = ['idea', 'todo', 'in_progress', 'in_review', 'done'];
const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);

// 墓室：推開石棺才看得到；預設看全隊，可以只看自己的
const opened = ref(false);
const onlyMine = ref(false);
const tomb = computed(() => tombIssues(props.issues, onlyMine.value ? props.me : null));
function openTomb() {
  emit('go', 'tomb'); // 先走到那個東西前面（S38）
  opened.value = true;
  emit('tomb');
}

// 秤心：預設列自己負責、還沒結的工單，也可以搜全部還沒結的
const heartFor = ref<string | null>(null);
const heartOptions = computed(() => {
  const open = props.issues.filter((i) => i.status !== 'done' && !i.deleted_at && i.type !== 'epic');
  const mine = open.filter((i) => props.me !== null && i.assignee_id === props.me);
  const rest = open.filter((i) => !mine.includes(i));
  return [...mine, ...rest].map((i) => ({ label: `${mine.includes(i) ? '' : '（別人）'}${i.key} ${i.summary}`, value: i.key }));
});
const weighed = ref<{ issue: IssueSummary; result: ReturnType<typeof weighHeart> } | null>(null);
function weigh() {
  emit('go', 'tomb'); // 先走到那個東西前面（S38）
  const issue = props.issues.find((i) => i.key === heartFor.value);
  if (issue) weighed.value = { issue, result: weighHeart(issue) };
}
// 天秤傾斜：心比羽毛重往心那邊（左）沉，最多 20 度
const tilt = computed(() => (weighed.value ? Math.max(-20, Math.min(20, (weighed.value.result.weight - FEATHER) * 6)) : 0));
</script>

<template>
  <div class="pyramid" role="dialog" aria-label="金字塔" data-testid="city-pyramid">
    <div class="pyramid-head">
      <span class="pyramid-title">金字塔</span>
      <NButton size="small" quaternary @click="emit('close')">關閉（Esc）</NButton>
    </div>
    <CityBless :left="blessLeft" how="打坐之後起身" />
    <div class="pyramid-tabs" role="tablist">
      <button v-for="[t, label] in TABS" :key="t" type="button" role="tab" :aria-selected="tab === t" :class="['pyramid-tab', { on: tab === t }]" :data-testid="`pyramid-tab-${t}`" @click="tab = t">
        {{ label }}
      </button>
    </div>

    <section v-if="tab === 'sit'" class="pyramid-body" data-testid="pyramid-sit">
      <p>在塔前坐下，看著沙漠。</p>
      <div v-if="sitFrom !== null" class="sit-clock">{{ clock(now - sitFrom) }}</div>
      <p v-if="sitFrom !== null" class="sit-view">{{ view }}</p>
      <p v-else-if="sat !== null">你靜靜坐了 {{ clock(sat) }}。</p>
      <NButton type="primary" data-testid="pyramid-meditate" @click="meditate">{{ sitFrom === null ? '開始打坐' : '起身' }}</NButton>
    </section>

    <section v-else-if="tab === 'stele'" class="pyramid-body">
      <p>墓室牆上的象形文字，刻著這座城市的紀錄。</p>
      <div class="stele" data-testid="pyramid-stele">
        <div class="stele-big">
          <b>{{ stats.total }}</b> 張工單 · 完工 <b>{{ pct(stats.done, stats.total) }}%</b>
        </div>
        <div class="bars">
          <div v-for="s in STATUS_ORDER" :key="s" class="bar-row">
            <span class="bar-label">{{ STATUS_LABELS[s] }}</span>
            <span class="bar"><span class="bar-fill" :style="{ width: `${pct(stats.byStatus[s], stats.total)}%` }" /></span>
            <span class="bar-n">{{ stats.byStatus[s] }}</span>
          </div>
        </div>
        <dl class="stele-list">
          <template v-if="stats.sprint">
            <dt>{{ stats.sprint.name }}</dt>
            <dd>{{ stats.sprint.done }} / {{ stats.sprint.total }} 點</dd>
          </template>
          <dt>本週全隊結案</dt>
          <dd>{{ stats.weekDone }} 張</dd>
          <dt>我負責還沒結</dt>
          <dd>{{ stats.mineOpen }} 張</dd>
          <dt>沉睡 {{ TOMB_DAYS }} 天以上</dt>
          <dd>{{ stats.tomb }} 張</dd>
          <template v-if="stats.oldest">
            <dt>最古老的</dt>
            <dd>
              <button type="button" class="link" @click="emit('open', stats.oldest.issue.key)">{{ stats.oldest.issue.key }}</button>
              {{ stats.oldest.days }} 天沒動
            </dd>
          </template>
        </dl>
      </div>
    </section>

    <section v-else-if="tab === 'tomb'" class="pyramid-body">
      <p>石棺裡沉睡著 {{ TOMB_DAYS }} 天以上沒動、還沒結的工單。看看哪些可以結掉、刪掉，或喚醒它。</p>
      <NButton v-if="!opened" type="primary" data-testid="pyramid-open" @click="openTomb">推開石棺</NButton>
      <template v-else>
        <div class="row">
          <button type="button" :class="['chip', { on: !onlyMine }]" @click="onlyMine = false">全隊</button>
          <button type="button" :class="['chip', { on: onlyMine }]" :disabled="me === null" @click="onlyMine = true">只看我的</button>
          <span class="muted">共 {{ tomb.length }} 張</span>
        </div>
        <ul v-if="tomb.length" class="tomb" data-testid="pyramid-tomb">
          <li v-for="i in tomb.slice(0, TOMB_SHOW)" :key="i.key">
            <button type="button" class="link" @click="emit('open', i.key)">{{ i.key }}</button>
            <span class="tomb-summary">{{ i.summary }}</span>
            <span class="muted">{{ STATUS_LABELS[i.status] }} · {{ idleDays(i) }} 天</span>
          </li>
        </ul>
        <div v-else class="muted">墓室是空的，沒有沉睡的工單。</div>
        <div v-if="tomb.length > TOMB_SHOW" class="muted">只列最久的 {{ TOMB_SHOW }} 張。</div>
      </template>
    </section>

    <section v-else class="pyramid-body">
      <p>把一張工單的「心」放上天秤，跟真理之羽比重：拖越久、卡越多，心就越重。</p>
      <NSelect v-model:value="heartFor" :options="heartOptions" size="small" filterable placeholder="選一張還沒結的工單" data-testid="pyramid-heart-for" />
      <NButton type="primary" :disabled="!heartFor" data-testid="pyramid-weigh" @click="weigh">放上天秤</NButton>
      <template v-if="weighed">
        <div class="scale" aria-hidden="true">
          <div class="scale-beam" :style="{ transform: `rotate(${-tilt}deg)` }">
            <span class="pan">心</span>
            <span class="pan">羽</span>
          </div>
          <div class="scale-post" />
        </div>
        <div class="verdict" :class="weighed.result.verdict" data-testid="pyramid-verdict">
          <button type="button" class="link" @click="emit('open', weighed.issue.key)">{{ weighed.issue.key }}</button>
          重 {{ weighed.result.weight }}（羽毛 {{ FEATHER }}）
          <div>{{ VERDICT_TEXT[weighed.result.verdict] }}</div>
          <ul v-if="weighed.result.reasons.length">
            <li v-for="r in weighed.result.reasons" :key="r">{{ r }}</li>
          </ul>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.pyramid {
  position: absolute;
  z-index: 4;
  top: 50%;
  right: 16px;
  width: min(420px, calc(100% - 32px));
  max-height: calc(100% - 32px);
  overflow: auto;
  transform: translateY(-50%); /* 靠右：中間留給角色的參拜動作（S38） */
  background: var(--iini-card);
  border: 1px solid var(--iini-border);
  border-radius: 12px;
  box-shadow: 0 10px 30px var(--iini-shadow);
  padding: 12px 16px 16px;
}
.pyramid-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.pyramid-title {
  font-weight: 600;
  font-size: 16px;
}
.pyramid-tabs {
  display: flex;
  gap: 4px;
  margin: 8px 0;
}
.pyramid-tab {
  flex: 1;
  padding: 4px 0;
  border: 1px solid var(--iini-border);
  border-radius: 6px;
  background: none;
  color: inherit;
  cursor: pointer;
}
/* 砂岩金 */
.pyramid-tab.on {
  background: #a8822e;
  border-color: #a8822e;
  color: #fff;
}
.pyramid-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.pyramid-body p {
  margin: 0;
}
.muted {
  font-size: 12px;
  color: var(--iini-text-muted);
}
.row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.link {
  padding: 0;
  border: none;
  background: none;
  color: var(--iini-link, #2f7de1);
  cursor: pointer;
  text-align: left;
}
.stele {
  padding: 10px 12px;
  border-radius: 8px;
  background: #efe0bb;
  color: #3a2a12;
  font-size: 13px;
}
.stele-big {
  font-size: 15px;
  margin-bottom: 6px;
}
.stele-big b {
  font-size: 18px;
}
.bars {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.bar-row {
  display: grid;
  grid-template-columns: 76px 1fr 32px;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}
.bar {
  height: 8px;
  border-radius: 4px;
  background: #d8c495;
  overflow: hidden;
}
.bar-fill {
  display: block;
  height: 100%;
  background: #2f5f8a;
}
.bar-n {
  text-align: right;
}
.stele-list {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 2px 10px;
  margin: 8px 0 0;
}
.stele-list dt {
  font-weight: 600;
}
.stele-list dd {
  margin: 0;
}
.stele .link {
  color: #2f5f8a;
}
.chip {
  padding: 2px 10px;
  border: 1px solid var(--iini-border);
  border-radius: 12px;
  background: none;
  color: inherit;
  cursor: pointer;
  font-size: 12px;
}
.chip.on {
  background: #a8822e;
  border-color: #a8822e;
  color: #fff;
}
.tomb {
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 13px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 240px;
  overflow: auto;
}
.tomb li {
  display: flex;
  gap: 6px;
  align-items: baseline;
}
.tomb-summary {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.scale {
  position: relative;
  height: 64px;
}
.scale-beam {
  position: absolute;
  left: 15%;
  right: 15%;
  top: 14px;
  height: 4px;
  background: #a8822e;
  border-radius: 2px;
  transition: transform 0.8s cubic-bezier(0.3, 1.6, 0.5, 1);
}
.pan {
  position: absolute;
  top: 6px;
  width: 34px;
  height: 24px;
  line-height: 24px;
  text-align: center;
  border-radius: 0 0 17px 17px;
  background: #e8c24a;
  color: #3a2a12;
  font-size: 12px;
}
.pan:first-child {
  left: -17px;
}
.pan:last-child {
  right: -17px;
}
.scale-post {
  position: absolute;
  left: calc(50% - 3px);
  top: 10px;
  width: 6px;
  height: 54px;
  background: #a8822e;
}
.verdict {
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--iini-sunken);
  font-size: 13px;
}
.verdict.heavy {
  border-left: 4px solid #b3261e;
}
.verdict.even {
  border-left: 4px solid #d9a730;
}
.verdict.light {
  border-left: 4px solid #2f8a5a;
}
.verdict ul {
  margin: 4px 0 0;
  padding-left: 18px;
}
@media (prefers-reduced-motion: reduce) {
  .scale-beam {
    transition: none;
  }
}
.sit-clock {
  font-size: 28px;
  font-variant-numeric: tabular-nums;
  text-align: center;
}
.sit-view {
  font-style: italic;
  text-align: center;
}
</style>

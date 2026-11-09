<script setup lang="ts">
// 神社（S38-4，使用者決定）：參拜（淨手、投賽錢、搖鈴、二拜二拍手一拜）、御神籤、繪馬。站在平台上按 E 打開。
// 工單只讀：御神籤照運勢指一張自己的工單；繪馬挑一張自己的工單當本週目標（只存在這台電腦的瀏覽器，之後要跨電腦再存資料庫）
import { NButton, NInput, NSelect } from 'naive-ui';
import { computed, ref } from 'vue';

import type { IssueSummary } from '@/api/issues';

import CityBless from './CityBless.vue';
import { playSacred } from './sacredSound';

import { BOW_DONE, BOW_STEPS, drawOmikuji, EMA_MAX, EMA_WISH, loadEmas, OMIKUJI, omikujiPick, saveEmas, type Ema } from './shrine';

const props = defineProps<{ issues: IssueSummary[]; me: number | null; blessLeft: number }>();
const emit = defineEmits<{ rite: [act: 'bell' | 'coin' | 'tie']; pose: [kind: 'bow' | 'palms']; go: [spot: string]; ema: [count: number]; bless: []; open: [key: string]; close: [] }>();

type Tab = 'bow' | 'kuji' | 'ema';
const TABS: [Tab, string][] = [
  ['bow', '參拜'],
  ['kuji', '御神籤'],
  ['ema', '繪馬']
];
const tab = ref<Tab>('bow');

// 參拜：照 BOW_STEPS 一步一步，走完是 BOW_STEPS.length
const step = ref(0);
const claps = ref(0);
function bow() {
  if (step.value >= BOW_STEPS.length) {
    step.value = 0;
    return;
  }
  const s = BOW_STEPS[step.value]!;
  emit('go', step.value === 0 ? 'temizuya' : 'box'); // 淨手在手水舍，其他在賽錢箱前（S38）
  if (s.act) emit('rite', s.act);
  // 音效（S38-7）：搖鈴、拍手、投賽錢
  if (s.act === 'bell') playSacred('shrineBell');
  else if (s.act === 'coin') playSacred('bead', { gain: 0.7 });
  // 角色動作（S38，大家看得到）：拜是鞠躬、拍手是合掌
  if (s.button.includes('拜')) emit('pose', 'bow');
  if (s.button === '拍手') {
    emit('pose', 'palms');
    claps.value++;
    playSacred('clap');
  }
  step.value++;
  if (step.value === BOW_STEPS.length) emit('bless'); // 參拜走完補血（S38-6）
}
const bowText = computed(() => (step.value >= BOW_STEPS.length ? BOW_DONE : BOW_STEPS[step.value]!.text));

// 御神籤：抽到時一併挑好指的工單（之後單變了也不換）
const kuji = ref<{ no: number; pick: ReturnType<typeof omikujiPick>; tied: boolean } | null>(null);
const fortune = computed(() => (kuji.value ? OMIKUJI[kuji.value.no]! : null));
function drawKuji() {
  emit('go', 'kuji'); // 先走到那個東西前面（S38）
  playSacred('sticks');
  const no = drawOmikuji();
  kuji.value = { no, pick: omikujiPick(props.issues, props.me, OMIKUJI[no]!.luck), tied: false };
}
function tie() {
  emit('go', 'kuji'); // 先走到那個東西前面（S38）
  if (!kuji.value || kuji.value.tied) return;
  kuji.value.tied = true;
  emit('rite', 'tie');
}

// 繪馬：自己負責、還沒結的工單挑一張，加一句願望
const emas = ref<Ema[]>(loadEmas(props.me));
const mine = computed(() => props.issues.filter((i) => props.me !== null && i.assignee_id === props.me && i.status !== 'done' && !i.deleted_at && i.type !== 'epic'));
const emaFor = ref<string | null>(null);
const wish = ref('');
const emaOptions = computed(() => mine.value.filter((i) => !emas.value.some((e) => e.key === i.key)).map((i) => ({ label: `${i.key} ${i.summary}`, value: i.key })));
const statusOf = (key: string) => props.issues.find((i) => i.key === key)?.status;
function store(list: Ema[]) {
  emas.value = list;
  saveEmas(props.me, list);
  emit('ema', list.length);
}
function hang() {
  emit('go', 'ema'); // 先走到那個東西前面（S38）
  const i = mine.value.find((x) => x.key === emaFor.value);
  if (!i || emas.value.length >= EMA_MAX) return;
  store([...emas.value, { key: i.key, summary: i.summary, wish: wish.value.trim().slice(0, EMA_WISH), at: Date.now() }]);
  emaFor.value = null;
  wish.value = '';
}
function takeDown(key: string) {
  store(emas.value.filter((e) => e.key !== key));
}
</script>

<template>
  <div class="shrine" role="dialog" aria-label="神社" data-testid="city-shrine">
    <div class="shrine-head">
      <span class="shrine-title">神社</span>
      <NButton size="small" quaternary @click="emit('close')">關閉（Esc）</NButton>
    </div>
    <CityBless :left="blessLeft" how="參拜走完" />
    <div class="shrine-tabs" role="tablist">
      <button v-for="[t, label] in TABS" :key="t" type="button" role="tab" :aria-selected="tab === t" :class="['shrine-tab', { on: tab === t }]" :data-testid="`shrine-tab-${t}`" @click="tab = t">
        {{ label }}
      </button>
    </div>

    <section v-if="tab === 'bow'" class="shrine-body">
      <ol class="steps" aria-label="參拜順序">
        <li v-for="(s, i) in BOW_STEPS" :key="i" :class="{ done: i < step, now: i === step }">{{ s.button }}</li>
      </ol>
      <p data-testid="shrine-bow-text">{{ bowText }}</p>
      <div v-if="claps" :key="claps" class="clap" aria-hidden="true">啪</div>
      <NButton type="primary" data-testid="shrine-bow" @click="bow">{{ step >= BOW_STEPS.length ? '再參拜一次' : BOW_STEPS[step]!.button }}</NButton>
    </section>

    <section v-else-if="tab === 'kuji'" class="shrine-body">
      <template v-if="!fortune || !kuji">
        <p>投一點初穗料，搖籤筒抽一支御神籤。</p>
        <NButton type="primary" data-testid="shrine-draw" @click="drawKuji">抽御神籤</NButton>
      </template>
      <template v-else>
        <div class="kuji" data-testid="shrine-fortune">
          <div class="kuji-luck">{{ fortune.luck }}</div>
          <div class="kuji-words">
            <div v-for="w in fortune.words" :key="w">{{ w }}</div>
          </div>
          <p class="kuji-plain">{{ fortune.plain }}</p>
          <dl class="kuji-items">
            <dt>工作</dt>
            <dd>{{ fortune.work }}</dd>
            <dt>願望</dt>
            <dd>{{ fortune.wish }}</dd>
          </dl>
        </div>
        <div class="pick">
          <div class="muted">神籤指引的工單</div>
          <template v-if="kuji.pick">
            <button type="button" class="pick-issue" data-testid="shrine-pick" @click="emit('open', kuji.pick.issue.key)">{{ kuji.pick.issue.key }} {{ kuji.pick.issue.summary }}</button>
            <div class="muted">{{ kuji.pick.why }}</div>
          </template>
          <div v-else class="muted">你現在沒有還沒結的工單，好好休息。</div>
        </div>
        <div class="row">
          <NButton size="small" :disabled="kuji.tied" data-testid="shrine-tie" @click="tie">{{ kuji.tied ? '已綁在籤架上' : '綁在籤架上' }}</NButton>
          <NButton size="small" @click="drawKuji">再抽一支</NButton>
        </div>
      </template>
    </section>

    <section v-else class="shrine-body">
      <p>在繪馬寫下這週的目標：挑一張自己的工單，掛到繪馬架上。</p>
      <template v-if="me !== null">
        <NSelect v-model:value="emaFor" :options="emaOptions" size="small" filterable placeholder="選一張自己的工單" data-testid="shrine-ema-for" />
        <NInput v-model:value="wish" size="small" :maxlength="EMA_WISH" placeholder="願望（可以不寫）" data-testid="shrine-ema-wish" />
        <NButton type="primary" :disabled="!emaFor || emas.length >= EMA_MAX" data-testid="shrine-hang" @click="hang">
          {{ emas.length >= EMA_MAX ? `這週最多 ${EMA_MAX} 塊` : '掛上繪馬' }}
        </NButton>
      </template>
      <ul v-if="emas.length" class="emas" data-testid="shrine-emas">
        <li v-for="e in emas" :key="e.key">
          <span class="ema-tag" aria-hidden="true" />
          <div class="ema-text">
            <button type="button" class="link" @click="emit('open', e.key)">{{ e.key }}</button> {{ e.summary }}
            <span v-if="statusOf(e.key) === 'done'" class="ema-done">已達成</span>
            <div v-if="e.wish" class="muted">「{{ e.wish }}」</div>
          </div>
          <NButton size="tiny" quaternary @click="takeDown(e.key)">取下</NButton>
        </li>
      </ul>
      <div v-else class="muted">這週還沒有掛繪馬。</div>
      <div class="muted">繪馬只存在這台電腦的瀏覽器，每週一重新開始。</div>
    </section>
  </div>
</template>

<style scoped>
.shrine {
  position: absolute;
  z-index: 4;
  top: 50%;
  right: 16px;
  width: min(400px, calc(100% - 32px));
  max-height: calc(100% - 32px);
  overflow: auto;
  transform: translateY(-50%); /* 靠右：中間留給角色的參拜動作（S38） */
  background: var(--iini-card);
  border: 1px solid var(--iini-border);
  border-radius: 12px;
  box-shadow: 0 10px 30px var(--iini-shadow);
  padding: 12px 16px 16px;
}
.shrine-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.shrine-title {
  font-weight: 600;
  font-size: 16px;
}
.shrine-tabs {
  display: flex;
  gap: 4px;
  margin: 8px 0;
}
.shrine-tab {
  flex: 1;
  padding: 4px 0;
  border: 1px solid var(--iini-border);
  border-radius: 6px;
  background: none;
  color: inherit;
  cursor: pointer;
}
/* 鳥居的朱紅 */
.shrine-tab.on {
  background: #c7372f;
  border-color: #c7372f;
  color: #fff;
}
.shrine-body {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.shrine-body p {
  margin: 0;
}
.muted {
  font-size: 12px;
  color: var(--iini-text-muted);
}
.row {
  display: flex;
  gap: 8px;
}
.steps {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 12px;
}
.steps li {
  padding: 1px 6px;
  border-radius: 10px;
  border: 1px solid var(--iini-border);
  color: var(--iini-text-muted);
}
.steps li.done {
  background: #c7372f;
  border-color: #c7372f;
  color: #fff;
}
.steps li.now {
  border-color: #c7372f;
  color: inherit;
}
.clap {
  position: absolute;
  right: 8px;
  top: 30px;
  font-size: 20px;
  font-weight: 700;
  color: #c7372f;
  animation: clap 0.5s ease-out forwards;
}
@keyframes clap {
  from {
    transform: scale(1.4);
  }
  to {
    transform: scale(1);
    opacity: 0;
  }
}
.kuji {
  padding: 10px 12px;
  border-radius: 8px;
  background: #fbf6ec;
  color: #3a2a1a;
  border-left: 4px solid #c7372f;
}
.kuji-luck {
  font-size: 22px;
  font-weight: 700;
  color: #b3261e;
}
.kuji-words {
  font-size: 15px;
  line-height: 1.6;
  letter-spacing: 2px;
  margin: 4px 0;
}
.kuji-plain {
  font-size: 13px;
}
.kuji-items {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 2px 8px;
  margin: 6px 0 0;
  font-size: 12px;
}
.kuji-items dt {
  font-weight: 600;
}
.kuji-items dd {
  margin: 0;
}
.pick {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.pick-issue,
.link {
  padding: 0;
  border: none;
  background: none;
  color: var(--iini-link, #2f7de1);
  cursor: pointer;
  text-align: left;
}
.pick-issue {
  padding: 6px 8px;
  border-radius: 6px;
  background: var(--iini-sunken);
}
.emas {
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 13px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.emas li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
/* 繪馬：五角形的木牌 */
.ema-tag {
  flex: none;
  width: 18px;
  height: 14px;
  margin-top: 2px;
  background: #d9b87a;
  clip-path: polygon(50% 0, 100% 30%, 100% 100%, 0 100%, 0 30%);
}
.ema-text {
  flex: 1;
}
.ema-done {
  margin-left: 4px;
  font-size: 11px;
  color: #2f8a5a;
}
</style>

<script setup lang="ts">
// 媽祖廟（S38-2，使用者決定）：參拜（請香、拜三拜、插香）、擲筊、求籤、金爐、光明燈。站在平台上按 E 打開。
// 工單只讀：求籤附「今日宜處理」、金爐燒本週結掉的工單、光明燈可以替單或 Sprint 祈福；不綁工單也照樣能拜
// S38-6／7：插香、擲筊算完成一次參拜（補血），每個動作都有合成的音效
import { NButton, NSelect } from 'naive-ui';
import { computed, ref, watch } from 'vue';

import type { IssueSummary } from '@/api/issues';

import CityBless from './CityBless.vue';
import { JIAO_LABELS, JIAO_MEANING, LAMP_LABEL, MAX_LAMPS, QIAN, QIAN_CONFIRM, drawQian, type Jiao } from './mazu';
import { jiaoOf, newSeed, type RiteKind } from './rites';
import { playSacred } from './sacredSound';

const props = defineProps<{
  pick: IssueSummary | null; // 今日宜處理（CityView 照自己負責、還沒結的工單挑）
  done: IssueSummary[]; // 本週結掉的工單
  mine: IssueSummary[]; // 光明燈可以選的工單（自己負責、還沒結）
  sprints: { id: number; name: string }[];
  lamps: { name: string; label: string }[];
  blessLeft: number; // 補血冷卻還剩幾秒（S38-6）
  landed: number; // 自己擲的筊落地幾次了（場景的 jiaoLanded，S38）
  paperIn: number; // 自己燒的金紙進爐幾次了（場景的 paperIn，S38）
}>();
// rite：角色做參拜動作（S38，大家看得到）；擲筊的 seed 決定結果，面板顯示的跟落地的一樣；bless：完成一次參拜（插香、擲筊），CityView 交給 scene.blessed 補血
const emit = defineEmits<{ incense: []; paper: []; lamp: [label: string]; rite: [kind: RiteKind, seed?: number, n?: number]; go: [spot: string]; bless: []; open: [key: string]; close: [] }>();

type Tab = 'pray' | 'jiao' | 'qian' | 'paper' | 'lamp';
const TABS: [Tab, string][] = [
  ['pray', '參拜'],
  ['jiao', '擲筊'],
  ['qian', '求籤'],
  ['paper', '金爐'],
  ['lamp', '光明燈']
];
const tab = ref<Tab>('pray');

// 參拜：0 還沒請香、1～3 拜到第幾拜、4 可以插香、5 插好了
const step = ref(0);
const STEP_BUTTON = ['請香（點三支香）', '一拜', '二拜', '三拜', '插香'];
function pray() {
  emit('go', 'censer'); // 先走到那個東西前面（S38）
  if (step.value >= 1 && step.value <= 3) emit('rite', 'incense', undefined, 1);
  if (step.value === 4) {
    emit('incense');
    emit('rite', 'bow');
    emit('bless');
    playSacred('bell');
  } else if (step.value === 0 || step.value >= 5) playSacred('fire', { duration: 0.6, gain: 0.6 });
  else playSacred('chime');
  step.value = step.value >= 5 ? 1 : step.value + 1;
}
const prayText = computed(
  () =>
    [
      '在天公爐前點三支香，雙手持香。',
      '默念姓名、住址與想請媽祖保佑的事，拜第一拜。',
      '拜第二拜。',
      '拜第三拜。',
      '把香插進天公爐。',
      '香插好了。可以擲筊問事，或到「求籤」抽一支籤。'
    ][step.value]
);

// 擲筊：每次重擲兩片都換新的 key，動畫重播
const jiao = ref<{ jiao: Jiao; flat: [boolean, boolean]; n: number } | null>(null);
// 筊還在空中（S38，使用者要有互動感）：擲出去後等場景裡的筊落地（landed 變了）才揭曉結果、出聲
const flying = ref(false);
watch(
  () => props.paperIn,
  () => playSacred('fire', { duration: 6 }) // 跟場景金爐冒火的 PAPER_BURN 一樣長
);
let onLand: (() => void) | null = null;
watch(
  () => props.landed,
  () => {
    if (!flying.value) return;
    flying.value = false;
    playSacred('jiao');
    onLand?.();
    onLand = null;
  }
);
function toss() {
  emit('go', 'jiao'); // 先走到那個東西前面（S38）
  const seed = newSeed();
  jiao.value = { ...jiaoOf(seed), n: (jiao.value?.n ?? 0) + 1 };
  emit('rite', 'jiao', seed);
  flying.value = true;
  return jiao.value.jiao;
}
function askJiao() {
  emit('go', 'jiao'); // 先走到那個東西前面（S38）
  if (flying.value) return;
  toss();
  onLand = () => emit('bless');
}

// 求籤：抽到後擲筊確認，聖筊才算；QIAN_CONFIRM 次都沒聖筊要重抽
const qian = ref<{ no: number; tries: Jiao[]; ok: boolean } | null>(null);
function draw() {
  emit('go', 'jiao'); // 先走到那個東西前面（S38）
  playSacred('sticks');
  qian.value = { no: drawQian(), tries: [], ok: false };
  jiao.value = null;
}
function confirmQian() {
  emit('go', 'jiao'); // 先走到那個東西前面（S38）
  const q = qian.value;
  if (!q || q.ok || q.tries.length >= QIAN_CONFIRM || flying.value) return;
  const j = toss();
  onLand = () => {
    q.tries.push(j);
    q.ok = j === 'holy';
  };
}
const poem = computed(() => (qian.value?.ok ? QIAN[qian.value.no]! : null));

const burned = ref(false);
function burn() {
  emit('go', 'kiln'); // 先走到那個東西前面（S38）
  burned.value = true;
  emit('paper'); // 場景裡人物把金紙送進金爐，進爐那一刻（paperIn）才冒火、出聲
}

const lampFor = ref<string>('');
const lampOptions = computed(() => [
  { label: '不綁工單，單純祈福', value: '' },
  ...props.sprints.map((s) => ({ label: `Sprint：${s.name}`, value: `Sprint ${s.name}` })),
  ...props.mine.map((i) => ({ label: `${i.key} ${i.summary}`, value: `${i.key} ${i.summary}` }))
]);
function light() {
  emit('go', 'lamp'); // 先走到那個東西前面（S38）
  playSacred('chime', { gain: 0.6 });
  emit('lamp', lampFor.value.slice(0, LAMP_LABEL));
  emit('rite', 'bow');
  lampFor.value = '';
}
</script>

<template>
  <div class="temple" role="dialog" aria-label="媽祖廟" data-testid="city-temple">
    <div class="temple-head">
      <span class="temple-title">媽祖廟</span>
      <NButton size="small" quaternary @click="emit('close')">關閉（Esc）</NButton>
    </div>
    <div class="temple-tabs" role="tablist">
      <button v-for="[t, label] in TABS" :key="t" type="button" role="tab" :aria-selected="tab === t" :class="['temple-tab', { on: tab === t }]" :data-testid="`temple-tab-${t}`" @click="tab = t">
        {{ label }}
      </button>
    </div>
    <CityBless :left="blessLeft" how="插香或擲筊" />

    <section v-if="tab === 'pray'" class="temple-body">
      <p>{{ prayText }}</p>
      <NButton type="primary" data-testid="temple-pray" @click="pray">{{ step >= 5 ? '再拜一次' : STEP_BUTTON[step] }}</NButton>
    </section>

    <section v-else-if="tab === 'jiao'" class="temple-body">
      <p>心裡默念想問的事（例如「這張工單今天先做好嗎」），再擲筊。</p>
      <p v-if="flying" class="muted" data-testid="temple-jiao-flying">筊擲出去了……</p>
      <div v-else-if="jiao" :key="jiao.n" class="jiao" data-testid="temple-jiao-result">
        <span v-for="(f, i) in jiao.flat" :key="i" :class="['jiao-block', f ? 'flat' : 'round']" />
        <div class="jiao-text">
          <b>{{ JIAO_LABELS[jiao.jiao] }}</b>：{{ JIAO_MEANING[jiao.jiao] }}
        </div>
      </div>
      <NButton type="primary" :disabled="flying" data-testid="temple-toss" @click="askJiao">擲筊</NButton>
    </section>

    <section v-else-if="tab === 'qian'" class="temple-body">
      <template v-if="!qian">
        <p>搖籤筒抽一支籤，再擲筊請示媽祖是不是這支。</p>
        <NButton type="primary" data-testid="temple-draw" @click="draw">抽籤</NButton>
      </template>
      <template v-else-if="!poem">
        <p>抽到第 {{ qian.no + 1 }} 籤。擲筊請示（最多 {{ QIAN_CONFIRM }} 次，要聖筊才算）。</p>
        <p v-if="flying" class="muted">筊擲出去了……</p>
        <div v-else-if="jiao" :key="jiao.n" class="jiao">
          <span v-for="(f, i) in jiao.flat" :key="i" :class="['jiao-block', f ? 'flat' : 'round']" />
          <div class="jiao-text"><b>{{ JIAO_LABELS[jiao.jiao] }}</b></div>
        </div>
        <NButton v-if="qian.tries.length < QIAN_CONFIRM" type="primary" :disabled="flying" data-testid="temple-confirm" @click="confirmQian">擲筊確認（{{ qian.tries.length + 1 }}／{{ QIAN_CONFIRM }}）</NButton>
        <template v-else>
          <p>沒有聖筊，媽祖說不是這支。</p>
          <NButton type="primary" @click="draw">重新抽籤</NButton>
        </template>
      </template>
      <template v-else>
        <div class="qian" data-testid="temple-poem">
          <div class="qian-head">第 {{ qian.no + 1 }} 籤 · {{ poem.luck }}</div>
          <div class="qian-poem">
            <div v-for="line in poem.poem" :key="line">{{ line }}</div>
          </div>
          <p class="qian-plain">{{ poem.plain }}</p>
        </div>
        <div class="today">
          <div class="today-label">今日宜處理</div>
          <button v-if="pick" type="button" class="today-issue" data-testid="temple-pick" @click="emit('open', pick.key)">{{ pick.key }} {{ pick.summary }}</button>
          <div v-else class="muted">你現在沒有還沒結的工單，今天輕鬆一點。</div>
        </div>
        <NButton size="small" @click="draw">再求一支</NButton>
      </template>
    </section>

    <section v-else-if="tab === 'paper'" class="temple-body">
      <p>把金紙投進金爐燒給媽祖。</p>
      <div v-if="burned" class="paper" data-testid="temple-burned">
        <template v-if="done.length">
          <div>這週結掉的 {{ done.length }} 張工單化作金紙，謝謝媽祖保佑：</div>
          <ul>
            <li v-for="i in done" :key="i.key">
              <button type="button" class="link" @click="emit('open', i.key)">{{ i.key }}</button> {{ i.summary }}
            </li>
          </ul>
        </template>
        <div v-else class="muted">這週還沒有結掉的工單，金紙照樣燒，祈求順利結案。</div>
      </div>
      <NButton type="primary" data-testid="temple-burn" @click="burn">燒金紙</NButton>
    </section>

    <section v-else class="temple-body">
      <p>點一盞光明燈，在城裡的人都看得到；大家都離開城市後燈就熄了。</p>
      <NSelect v-model:value="lampFor" :options="lampOptions" size="small" filterable data-testid="temple-lamp-for" />
      <NButton type="primary" :disabled="lamps.length >= MAX_LAMPS" data-testid="temple-light" @click="light">
        {{ lamps.length >= MAX_LAMPS ? '燈架滿了' : '點燈' }}
      </NButton>
      <ul v-if="lamps.length" class="lamps" data-testid="temple-lamps">
        <li v-for="(l, i) in lamps" :key="i">
          <span class="lamp-dot" /><b>{{ l.name }}</b> {{ l.label || '祈福' }}
        </li>
      </ul>
      <div v-else class="muted">還沒有人點燈。</div>
    </section>
  </div>
</template>

<style scoped>
.temple {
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
.temple-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.temple-title {
  font-weight: 600;
  font-size: 16px;
}
.temple-tabs {
  display: flex;
  gap: 4px;
  margin: 8px 0;
}
.temple-tab {
  flex: 1;
  padding: 4px 0;
  border: 1px solid var(--iini-border);
  border-radius: 6px;
  background: none;
  color: inherit;
  cursor: pointer;
}
.temple-tab.on {
  background: #b8241c;
  border-color: #b8241c;
  color: #fff;
}
.temple-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.temple-body p {
  margin: 0;
}
.muted {
  font-size: 12px;
  color: var(--iini-text-muted);
}
.jiao {
  display: flex;
  align-items: center;
  gap: 10px;
  animation: drop 0.4s ease-out;
}
/* 筊：紅色半月，平面朝上是切面在上、凸面朝上是圓弧在上 */
.jiao-block {
  width: 34px;
  height: 17px;
  background: #b8241c;
}
.jiao-block.flat {
  border-radius: 0 0 17px 17px;
}
.jiao-block.round {
  border-radius: 17px 17px 0 0;
}
@keyframes drop {
  from {
    transform: translateY(-14px) rotate(-20deg);
    opacity: 0;
  }
}
.qian {
  padding: 10px 12px;
  border-radius: 8px;
  background: #fbf1dc;
  color: #4a2a12;
}
.qian-head {
  font-weight: 600;
  margin-bottom: 6px;
}
.qian-poem {
  font-size: 16px;
  line-height: 1.6;
  letter-spacing: 2px;
}
.qian-plain {
  margin: 8px 0 0;
  font-size: 13px;
}
.today {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.today-label {
  font-size: 12px;
  color: var(--iini-text-muted);
}
.today-issue,
.link {
  padding: 0;
  border: none;
  background: none;
  color: var(--iini-link, #2f7de1);
  cursor: pointer;
  text-align: left;
}
.today-issue {
  padding: 6px 8px;
  border-radius: 6px;
  background: var(--iini-sunken);
}
.paper ul,
.lamps {
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
  font-size: 13px;
}
.lamps li {
  display: flex;
  align-items: center;
  gap: 6px;
}
.lamp-dot {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  background: #ffd25a;
  box-shadow: 0 0 6px #ffb020;
}
</style>

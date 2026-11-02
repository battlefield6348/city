<script setup lang="ts">
// 教堂（S38-3）：獻燭（城裡的人都看得到，可以借別人的火）、坐長椅祈禱、
// 鴿子（寫下煩惱放飛，不送出也不存）。站在教堂平台上或教堂裡按 E 打開。教堂不碰工單
import { NButton, NInput } from 'naive-ui';
import { computed, onBeforeUnmount, ref } from 'vue';

import CityBless from './CityBless.vue';
import { playSacred } from './sacredSound';
import { CANDLE_LABEL, CANDLE_LIFE, MAX_CANDLES } from './church';

const props = defineProps<{
  candles: { name: string; label: string; mine: boolean }[];
  blessLeft: number;
}>();
const emit = defineEmits<{ candle: [label: string]; sit: []; stand: []; stop: []; pose: [kind: 'bow' | 'palms' | 'pew' | 'pewpray' | 'pray']; go: [spot: string]; dove: []; bless: []; close: [] }>();

type Tab = 'candle' | 'pray' | 'dove';
const TABS: [Tab, string][] = [
  ['candle', '獻燭'],
  ['pray', '祈禱'],
  ['dove', '鴿子']
];
const tab = ref<Tab>('candle');

const full = computed(() => props.candles.length >= MAX_CANDLES);
const lit = ref('');
function light(label: string, said: string) {
  emit('go', 'votive'); // 走到獻燭台前（S38）
  emit('pose', 'palms');
  playSacred('fire', { duration: 0.4, gain: 0.4 });
  emit('candle', label.slice(0, CANDLE_LABEL));
  lit.value = said;
}

// 祈禱（使用者要跟坐長椅分開）：坐不坐長椅自己決定，祈禱站著或坐著都可以；結束時顯示祈禱了多久
const seated = ref(false);
const prayFrom = ref<number | null>(null);
const prayed = ref<number | null>(null);
const now = ref(Date.now());
const tick = setInterval(() => (now.value = Date.now()), 1000);
onBeforeUnmount(() => clearInterval(tick));
const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};
function toggleSeat() {
  if (seated.value) {
    seated.value = false;
    emit('stand'); // 起身退到走道
    if (prayFrom.value !== null) emit('pose', 'pray'); // 還在祈禱就站著繼續
    return;
  }
  emit('sit');
  seated.value = true;
  emit('pose', prayFrom.value !== null ? 'pewpray' : 'pew'); // 坐在長椅上（S38，大家看得到）
}
function pray() {
  if (prayFrom.value === null) {
    prayFrom.value = Date.now();
    prayed.value = null;
    emit('pose', seated.value ? 'pewpray' : 'pray'); // 合掌低頭
    return;
  }
  prayed.value = Date.now() - prayFrom.value;
  prayFrom.value = null;
  emit('bless'); // 祈禱結束補血（S38-6）
  playSacred('churchBell');
  if (seated.value) emit('pose', 'pew');
  else emit('stop');
}

// 鴿子：放飛時把字收起來、播一次飛走的動畫（key 換新的重播）
const worry = ref('');
const doves = ref(0);
function release() {
  if (!worry.value.trim()) return;
  worry.value = '';
  doves.value++;
  emit('go', 'door'); // 走到門外放鴿子，3D 裡飛走（S38，只有自己看得到）
  emit('dove');
}
</script>

<template>
  <div class="church" role="dialog" aria-label="教堂" data-testid="city-church">
    <div class="church-head">
      <span class="church-title">教堂</span>
      <NButton size="small" quaternary @click="emit('close')">關閉（Esc）</NButton>
    </div>
    <CityBless :left="blessLeft" how="坐下祈禱，阿們之後" />
    <div class="church-tabs" role="tablist">
      <button v-for="[t, label] in TABS" :key="t" type="button" role="tab" :aria-selected="tab === t" :class="['church-tab', { on: tab === t }]" :data-testid="`church-tab-${t}`" @click="tab = t">
        {{ label }}
      </button>
    </div>

    <section v-if="tab === 'candle'" class="church-body">
      <p>在門邊的獻燭台點一根蠟燭，城裡的人都看得到；燒 {{ CANDLE_LIFE / 60 }} 分鐘，大家都離開城市後就熄了。</p>
      <NButton type="primary" :disabled="full" data-testid="church-light" @click="light('', '你從火種點了一根蠟燭。')">{{ full ? '燭台滿了' : '從火種點一根' }}</NButton>
      <div v-if="lit" class="muted" data-testid="church-lit">{{ lit }}</div>
      <ul v-if="candles.length" class="candles" data-testid="church-candles">
        <li v-for="(c, i) in candles" :key="i">
          <span class="candle-dot" /><b>{{ c.name }}</b> <span class="grow">{{ c.label || '祈禱' }}</span>
          <NButton v-if="!c.mine && !full" size="tiny" @click="light(`借${c.name}的火`, `你借了 ${c.name} 的火。`)">借火</NButton>
        </li>
      </ul>
      <div v-else class="muted">還沒有人點蠟燭。</div>
    </section>

    <section v-else-if="tab === 'pray'" class="church-body">
      <p>{{ prayFrom !== null ? '祈禱中…' : seated ? '你坐在長椅上，面向祭壇。' : '站著或找一張長椅坐下，安靜地祈禱。' }}</p>
      <div v-if="prayFrom !== null" class="clock" data-testid="church-clock">{{ clock(now - prayFrom) }}</div>
      <div v-else-if="prayed !== null" class="muted" data-testid="church-prayed">你祈禱了 {{ clock(prayed) }}。願你平安。</div>
      <NButton type="primary" data-testid="church-pray" @click="pray">{{ prayFrom === null ? '開始祈禱' : '阿們（結束）' }}</NButton>
      <NButton data-testid="church-sit" @click="toggleSeat">{{ seated ? '起身' : '坐到長椅上' }}</NButton>
    </section>


    <section v-else class="church-body">
      <p>把煩惱寫下來，化成鴿子飛走。不會送出，也不會存起來。</p>
      <NInput v-model:value="worry" type="textarea" :maxlength="100" :autosize="{ minRows: 2, maxRows: 4 }" placeholder="寫下你的煩惱…" data-testid="church-worry" />
      <div class="sky">
        <svg v-if="doves" :key="doves" class="dove" viewBox="0 0 40 24" aria-hidden="true" data-testid="church-dove">
          <path d="M2 14 C10 4 16 6 20 12 C24 4 32 2 38 6 C30 8 26 12 24 16 C20 20 12 20 6 18 Z" fill="#fff" stroke="#9aa4b2" stroke-width="1" />
        </svg>
      </div>
      <div v-if="doves" class="muted center">煩惱化成鴿子飛走了。</div>
      <NButton type="primary" :disabled="!worry.trim()" data-testid="church-release" @click="release">放飛</NButton>
    </section>
  </div>
</template>

<style scoped>
.church {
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
.church-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.church-title {
  font-weight: 600;
  font-size: 16px;
}
.church-tabs {
  display: flex;
  gap: 4px;
  margin: 8px 0;
}
.church-tab {
  flex: 1;
  padding: 4px 0;
  border: 1px solid var(--iini-border);
  border-radius: 6px;
  background: none;
  color: inherit;
  cursor: pointer;
}
/* 彩色玻璃的深藍 */
.church-tab.on {
  background: #2b4a8a;
  border-color: #2b4a8a;
  color: #fff;
}
.church-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.church-body p {
  margin: 0;
}
.muted {
  font-size: 12px;
  color: var(--iini-text-muted);
}
.center {
  text-align: center;
}
.candles {
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
  font-size: 13px;
}
.candles li {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 24px;
}
.grow {
  flex: 1;
}
.candle-dot {
  width: 6px;
  height: 10px;
  border-radius: 50% 50% 40% 40%;
  background: #ffb347;
  box-shadow: 0 0 6px #ff9a1f;
}
.clock {
  font-size: 28px;
  font-variant-numeric: tabular-nums;
  text-align: center;
}
.sky {
  position: relative;
  height: 48px;
  overflow: hidden;
}
.dove {
  position: absolute;
  left: 45%;
  bottom: 0;
  width: 40px;
  animation: fly 2.4s ease-in forwards;
}
@keyframes fly {
  to {
    transform: translate(140px, -60px) scale(0.5);
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .dove {
    animation-duration: 0.01s;
  }
}
</style>

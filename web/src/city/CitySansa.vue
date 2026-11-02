<script setup lang="ts">
// 山寺（S38-2b，使用者決定）：參拜（合掌、三拜）、108 念珠、木魚。站在平台上按 E 打開。
// 念珠每撥一顆回顧一張自己最久沒動的單（只讀，點了 emit open）；沒有單也照樣能撥
// S38-6／7：三拜圓滿、敲木魚算完成一次參拜（emit bless 補血），每個動作都有合成的音效
import { NButton } from 'naive-ui';
import { computed, ref } from 'vue';

import type { IssueSummary } from '@/api/issues';

import CityBless from './CityBless.vue';
import type { RiteKind } from './rites';
import { playSacred } from './sacredSound';
import { BEAD_WORDS, BEADS, idleDays } from './sansa';

const props = defineProps<{ stale: IssueSummary[]; blessLeft: number }>();
// rite：角色做參拜動作（S38，大家看得到）；bless：參拜完成，CityView 交給 scene.blessed 補血
const emit = defineEmits<{ open: [key: string]; rite: [kind: RiteKind, n?: number]; go: [spot: string]; tap: []; bless: []; close: [] }>();

type Tab = 'bow' | 'beads' | 'moktak';
const TABS: [Tab, string][] = [
  ['bow', '參拜'],
  ['beads', '念珠'],
  ['moktak', '木魚']
];
const tab = ref<Tab>('bow');

// 參拜：0 還沒合掌、1 合掌了、2～4 拜到第幾拜
const step = ref(0);
const BOW_BUTTON = ['合掌', '一拜', '二拜', '三拜'];
const BOW_TEXT = ['在大雄寶殿前站好，雙手合掌於胸前。', '合掌，微微低頭，準備行三拜。', '第一拜：跪下、額頭觸地、雙手掌心朝上。', '第二拜。', '三拜圓滿，起身合掌致意。'];
let seated: 'beads' | 'moktak' | null = null; // 坐下來在撥念珠還是敲木魚
function bow() {
  seated = null; // 參拜要站起來拜
  emit('go', 'mat'); // 先走到那個東西前面（S38）
  // 合掌、再拜一次是合掌致意；一～三拜是跪下拜一拜
  emit('rite', step.value >= 1 && step.value <= 3 ? 'kneel' : 'palms', 1);
  step.value = step.value >= 4 ? 1 : step.value + 1;
  if (step.value === 4) {
    playSacred('bell');
    emit('bless');
  } else playSacred('chime', { gain: step.value === 1 ? 0.5 : 0.8 });
}

// 念珠：撥到第幾顆；撥滿 BEADS 是一輪
const bead = ref(0);
const rounds = ref(0);
function pull() {
  emit('go', 'mat'); // 先走到那個東西前面（S38）
  if (seated !== 'beads') {
    seated = 'beads';
    emit('rite', 'beads'); // 盤坐撥念珠（S38，大家看得到）
  }
  emit('tap');
  bead.value++;
  if (bead.value >= BEADS) {
    bead.value = 0;
    rounds.value++;
    playSacred('chime');
  } else playSacred('bead');
}
const pulled = computed(() => bead.value + BEADS * rounds.value);
const current = computed(() => (pulled.value && props.stale.length ? props.stale[(pulled.value - 1) % props.stale.length]! : null));
const word = computed(() => BEAD_WORDS[pulled.value % BEAD_WORDS.length]);
// 108 顆排成一圈，撥過的變深
const dots = Array.from({ length: BEADS }, (_, i) => {
  const a = (i / BEADS) * Math.PI * 2 - Math.PI / 2;
  return { x: 50 + Math.cos(a) * 44, y: 50 + Math.sin(a) * 44 };
});

// 木魚：每敲一下 key 加一，動畫重播
const knocks = ref(0);
function knock() {
  emit('go', 'mat'); // 先走到那個東西前面（S38）
  if (seated !== 'moktak') {
    seated = 'moktak';
    emit('rite', 'moktak'); // 盤坐敲木魚（S38，大家看得到）
  }
  emit('tap');
  knocks.value++;
  playSacred('moktak');
  emit('bless');
}
</script>

<template>
  <div class="sansa" role="dialog" aria-label="山寺" data-testid="city-sansa">
    <div class="sansa-head">
      <span class="sansa-title">山寺</span>
      <NButton size="small" quaternary @click="emit('close')">關閉（Esc）</NButton>
    </div>
    <div class="sansa-tabs" role="tablist">
      <button v-for="[t, label] in TABS" :key="t" type="button" role="tab" :aria-selected="tab === t" :class="['sansa-tab', { on: tab === t }]" :data-testid="`sansa-tab-${t}`" @click="tab = t">
        {{ label }}
      </button>
    </div>
    <CityBless :left="blessLeft" how="三拜圓滿或敲木魚" />

    <section v-if="tab === 'bow'" class="sansa-body">
      <p>{{ BOW_TEXT[step] }}</p>
      <NButton type="primary" data-testid="sansa-bow" @click="bow">{{ step >= 4 ? '再拜一次' : BOW_BUTTON[step] }}</NButton>
    </section>

    <section v-else-if="tab === 'beads'" class="sansa-body">
      <div class="beads">
        <svg viewBox="0 0 100 100" class="beads-ring" aria-hidden="true">
          <circle v-for="(d, i) in dots" :key="i" :cx="d.x" :cy="d.y" r="1.5" :class="i < bead ? 'done' : ''" />
        </svg>
        <div class="beads-count" data-testid="sansa-count">
          <b>{{ bead }}</b> / {{ BEADS }}
          <div v-if="rounds" class="muted">已圓滿 {{ rounds }} 輪</div>
        </div>
      </div>
      <div v-if="current" class="review" data-testid="sansa-review">
        <div class="muted">回顧：{{ idleDays(current) }} 天沒動</div>
        <button type="button" class="review-issue" @click="emit('open', current.key)">{{ current.key }} {{ current.summary }}</button>
      </div>
      <div v-else class="muted review-word">{{ pulled ? word : '撥一顆念珠，回顧一張很久沒動的單；沒有單也照樣撥。' }}</div>
      <NButton type="primary" data-testid="sansa-pull" @click="pull">撥一顆</NButton>
    </section>

    <section v-else class="sansa-body">
      <p>敲木魚，跟著節奏靜下心來。</p>
      <div class="moktak-wrap">
        <button :key="knocks" type="button" :class="['moktak', { hit: knocks > 0 }]" data-testid="sansa-moktak" aria-label="敲木魚" @click="knock" />
      </div>
      <div class="muted center" data-testid="sansa-knocks">{{ knocks ? `已敲 ${knocks} 下` : '點木魚敲一下' }}</div>
    </section>
  </div>
</template>

<style scoped>
.sansa {
  position: absolute;
  z-index: 4;
  top: 50%;
  right: 16px;
  width: min(380px, calc(100% - 32px));
  max-height: calc(100% - 32px);
  overflow: auto;
  transform: translateY(-50%); /* 靠右：中間留給角色的參拜動作（S38） */
  background: var(--iini-card);
  border: 1px solid var(--iini-border);
  border-radius: 12px;
  box-shadow: 0 10px 30px var(--iini-shadow);
  padding: 12px 16px 16px;
}
.sansa-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.sansa-title {
  font-weight: 600;
  font-size: 16px;
}
.sansa-tabs {
  display: flex;
  gap: 4px;
  margin: 8px 0;
}
.sansa-tab {
  flex: 1;
  padding: 4px 0;
  border: 1px solid var(--iini-border);
  border-radius: 6px;
  background: none;
  color: inherit;
  cursor: pointer;
}
/* 丹青的青綠 */
.sansa-tab.on {
  background: #2f7a6a;
  border-color: #2f7a6a;
  color: #fff;
}
.sansa-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.sansa-body p {
  margin: 0;
}
.muted {
  font-size: 12px;
  color: var(--iini-text-muted);
}
.center {
  text-align: center;
}
.beads {
  position: relative;
  width: 160px;
  height: 160px;
  margin: 0 auto;
}
.beads-ring {
  width: 100%;
  height: 100%;
}
.beads-ring circle {
  fill: #d8c7a4;
}
.beads-ring circle.done {
  fill: #6b3f1f;
}
.beads-count {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-size: 13px;
}
.beads-count b {
  font-size: 22px;
}
.review {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.review-issue {
  padding: 6px 8px;
  border: none;
  border-radius: 6px;
  background: var(--iini-sunken);
  color: var(--iini-link, #2f7de1);
  text-align: left;
  cursor: pointer;
}
.review-word {
  text-align: center;
  min-height: 18px;
}
.moktak-wrap {
  display: flex;
  justify-content: center;
  padding: 8px 0;
}
/* 木魚：扁圓的紅褐色木頭，前面一道開口 */
.moktak {
  position: relative;
  width: 110px;
  height: 80px;
  border: none;
  border-radius: 50% 50% 46% 46%;
  background: radial-gradient(circle at 35% 30%, #c0763a, #7a3d17 70%);
  cursor: pointer;
}
.moktak::after {
  content: '';
  position: absolute;
  left: 18%;
  right: 18%;
  top: 58%;
  height: 6px;
  border-radius: 3px;
  background: #3a1a08;
}
.moktak.hit {
  animation: knock 0.18s ease-out;
}
@keyframes knock {
  40% {
    transform: scale(0.94, 0.9);
  }
}
</style>

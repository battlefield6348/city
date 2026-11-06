<script setup lang="ts">
// 多人競賽的畫面（S88-4）：邀請、報名名單、倒數、比賽中的圈數與名次、成績表；狀態在 useCityRace
import { computed } from 'vue';
import { NButton } from 'naive-ui';
import type { TrackKind } from './raceTrack';
import type { useCityRace } from './useCityRace';

const props = defineProps<{
  race: ReturnType<typeof useCityRace>;
  kinds: TrackKind[]; // 每條賽道是汽車還是越野
  me: number | null;
  nameOf: (conn: number) => string;
}>();

const r = props.race;
const trackName = (tr: number) => (props.kinds[tr] === 'moto' ? '越野賽道' : '汽車賽道');
const time = (ms: number) => `${Math.floor(ms / 60000)}:${((ms % 60000) / 1000).toFixed(1).padStart(4, '0')}`;
const w = computed(() => r.mine.value?.w ?? null);
const isHost = computed(() => !!r.hosting.value);
// 倒數：還沒開跑是 3、2、1，開跑後 0.8 秒內顯示「開跑！」
const countdown = computed(() => {
  const go = r.goAt.value;
  if (go === null || !r.started.value) return null;
  const left = go - r.now.value;
  return left > 0 ? String(Math.min(3, Math.ceil(left / 1000))) : left > -800 ? '開跑！' : null;
});
const live = computed(() => {
  const x = w.value;
  const go = r.goAt.value;
  if (!x || x.ph !== 'r' || !r.started.value || go === null || r.now.value < go) return null;
  const rows = x.p ?? [];
  const mine = rows.find((s) => s.c === props.me);
  return { lap: Math.min((mine?.l ?? 0) + 1, x.n), rank: rows.findIndex((s) => s.c === props.me) + 1, time: mine?.f ?? r.now.value - go, rows, end: x.e };
});
</script>

<template>
  <div v-if="r.invite.value" class="race-panel race-invite" data-testid="race-invite">
    <div>
      <b>{{ nameOf(r.invite.value.host) }}</b> 發起{{ trackName(r.invite.value.w.tr) }}比賽（{{ r.invite.value.w.n }} 圈）
    </div>
    <div class="muted">加入後開車到賽道上，主持人按開始時在賽道上的人才會上起跑格</div>
    <div class="actions">
      <n-button size="small" type="primary" data-testid="race-join" @click="r.join(r.invite.value.w.i)">加入（Y）</n-button>
      <n-button size="small" @click="r.dismiss(r.invite.value.w.i)">略過（N）</n-button>
    </div>
  </div>

  <div v-else-if="w && w.ph === 'l'" class="race-panel" data-testid="race-lobby">
    <div class="title">{{ trackName(w.tr) }} · {{ w.n }} 圈 · 報名中</div>
    <ol class="list">
      <li v-for="c in w.c" :key="c">
        {{ nameOf(c) }}
        <span v-if="isHost" class="muted">{{ r.ready.value.includes(c) ? '已在賽道上' : '還沒開到' }}</span>
      </li>
    </ol>
    <div v-if="!isHost" class="muted">開車到{{ trackName(w.tr) }}，等主持人開始</div>
    <div class="actions">
      <n-button v-if="isHost" size="small" type="primary" data-testid="race-start" @click="r.start()">開始（Y）</n-button>
      <n-button size="small" @click="r.leave()">{{ isHost ? '取消比賽' : '退出' }}</n-button>
    </div>
  </div>

  <div v-if="countdown" class="race-countdown" aria-live="assertive" data-testid="race-countdown">{{ countdown }}</div>

  <div v-if="live && !r.result.value" class="race-panel race-live" data-testid="race-live">
    <div class="title">第 {{ live.lap }} / {{ w!.n }} 圈 · 第 {{ live.rank }} 名</div>
    <div class="big">{{ time(live.time) }}</div>
    <ol class="list">
      <li v-for="s in live.rows" :key="s.c" :class="{ me: s.c === me }">
        {{ nameOf(s.c) }} <span class="muted">{{ s.f !== null ? time(s.f) : `${s.l} 圈` }}</span>
      </li>
    </ol>
    <div v-if="live.end !== undefined" class="muted">{{ Math.ceil(live.end / 1000) }} 秒後結束</div>
  </div>

  <div v-if="r.result.value" class="race-panel race-result" data-testid="race-result">
    <div class="title">{{ trackName(r.result.value.tr) }} · {{ r.result.value.n }} 圈 · 成績</div>
    <ol class="list">
      <li v-for="s in r.result.value.rows" :key="s.c" :class="{ me: s.c === me }">
        {{ nameOf(s.c) }} <span class="muted">{{ s.f !== null ? time(s.f) : '未完成' }}</span>
      </li>
    </ol>
    <div class="actions">
      <n-button size="small" type="primary" data-testid="race-close" @click="r.leave()">關閉（Y）</n-button>
    </div>
  </div>
</template>

<style scoped>
.race-panel {
  position: absolute;
  top: 110px;
  left: 50%;
  transform: translateX(-50%);
  min-width: 240px;
  padding: 10px 14px;
  border-radius: 10px;
  background: var(--iini-overlay);
  font-size: 13px;
  line-height: 1.6;
  z-index: 3;
}
.race-live {
  left: auto;
  right: 12px;
  top: 160px;
  transform: none;
  min-width: 180px;
  pointer-events: none;
  font-variant-numeric: tabular-nums;
}
.title {
  font-weight: 600;
}
.big {
  font-size: 22px;
  font-weight: 700;
}
.muted {
  color: var(--iini-text-muted);
}
.list {
  margin: 4px 0;
  padding-left: 20px;
}
.list .me {
  font-weight: 700;
}
.actions {
  display: flex;
  gap: 8px;
  margin-top: 6px;
}
.race-countdown {
  position: absolute;
  top: 38%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: 96px;
  font-weight: 800;
  color: #fff;
  text-shadow: 0 4px 16px rgba(0, 0, 0, 0.6);
  pointer-events: none;
  z-index: 3;
}
</style>

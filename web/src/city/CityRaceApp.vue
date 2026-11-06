<script setup lang="ts">
// 手機的「賽車」App（S88-4）：選賽道與圈數發起比賽；已經在一場裡就顯示是哪場與退出
import { ref } from 'vue';
import { NButton, NRadioButton, NRadioGroup } from 'naive-ui';
import type { TrackKind } from './raceTrack';
import { MAX_LAPS } from './raceSync';
import type { useCityRace } from './useCityRace';

const props = defineProps<{ race: ReturnType<typeof useCityRace>; kinds: TrackKind[]; online: boolean }>();
const tr = ref(0);
const n = ref(3);
const name = (k: TrackKind | undefined) => (k === 'moto' ? '越野賽道（機車）' : '汽車賽道');
</script>

<template>
  <div v-if="race.joined.value" class="muted">
    你在一場比賽裡（看畫面上方的名單）。
    <n-button size="small" @click="race.leave()">{{ race.hosting.value ? '取消比賽' : '退出' }}</n-button>
  </div>
  <div v-else class="app">
    <p class="muted">發起一場比賽，城市裡的人都會收到邀請。大家自己開車到賽道，你按開始時在賽道上的人一起起跑；成績不保存。</p>
    <div class="label">賽道</div>
    <n-radio-group v-model:value="tr" size="small">
      <n-radio-button v-for="(k, i) in props.kinds" :key="i" :value="i">{{ name(k) }}</n-radio-button>
    </n-radio-group>
    <div class="label">圈數</div>
    <n-radio-group v-model:value="n" size="small">
      <n-radio-button v-for="k in MAX_LAPS" :key="k" :value="k">{{ k }}</n-radio-button>
    </n-radio-group>
    <n-button type="primary" block :disabled="!online || !kinds.length" data-testid="race-host" @click="race.host(tr, n)">發起比賽</n-button>
    <p v-if="!online" class="muted">連線中斷，暫時不能發起</p>
  </div>
</template>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.label {
  font-weight: 600;
}
.muted {
  color: var(--iini-text-muted);
  font-size: 12px;
}
</style>

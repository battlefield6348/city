<script setup lang="ts">
// 機場航廈的景點航線（S205）：先選路線，再坐上靠窗位、視角固定在機窗，看窗外從起飛、穿雲到抵達景點上空。
// 只有自己看得到、不同步；Esc 由 CityView 收。
import { onBeforeUnmount, ref, shallowRef, watch, nextTick } from 'vue';
import { FlightView } from './flight/flightScene';
import { PHASE_LABEL, ROUTES, type FlightPhase, type FlightRoute } from './flight/route';

const emit = defineEmits<{ close: [] }>();
const route = ref<FlightRoute | null>(null);
const phase = ref<FlightPhase>('boarding');
const stage = ref<HTMLElement | null>(null);
const view = shallowRef<FlightView | null>(null);

watch(route, async (r) => {
  view.value?.dispose();
  view.value = null;
  if (!r) return;
  await nextTick();
  if (stage.value) view.value = new FlightView(stage.value, (p) => (phase.value = p));
});
onBeforeUnmount(() => view.value?.dispose());
</script>

<template>
  <div class="flight" data-testid="city-flight">
    <div v-if="!route" class="flight-pick" role="dialog" aria-label="選擇景點航線">
      <h3>✈ IINI 機場 · 景點航線</h3>
      <p class="flight-sub">選一條航線，坐在靠窗位欣賞窗外。</p>
      <button v-for="r in ROUTES" :key="r.id" type="button" class="flight-route" :data-testid="`flight-route-${r.id}`" @click="route = r">
        <strong>{{ r.name }}</strong>
        <span>{{ r.blurb }}</span>
      </button>
      <button type="button" class="flight-leave" @click="emit('close')">離開航廈（Esc）</button>
    </div>
    <template v-else>
      <div ref="stage" class="flight-stage" />
      <div class="flight-window" aria-hidden="true" />
      <div class="flight-hud">
        <span class="flight-phase" data-testid="flight-phase">{{ route.name }}航線 · {{ PHASE_LABEL[phase] }}</span>
        <button v-if="phase !== 'arrive' && phase !== 'view'" type="button" @click="view?.skip()">直接看{{ route.name }}</button>
        <button type="button" @click="emit('close')">✕ 下飛機（Esc）</button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.flight { position: absolute; inset: 0; z-index: 40; background: #0e1116; }
.flight-pick { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 16px; background: var(--iini-page); color: var(--iini-text-strong); }
.flight-pick h3 { margin: 0; font-size: 22px; }
.flight-sub { margin: 0 0 8px; color: var(--iini-text-muted); }
.flight-route { display: flex; flex-direction: column; gap: 4px; width: min(420px, 100%); padding: 14px 18px; text-align: left; border: 1px solid var(--iini-border); border-radius: 10px; background: var(--iini-card); color: inherit; font: inherit; cursor: pointer; }
.flight-route:hover, .flight-route:focus-visible { border-color: var(--iini-accent); }
.flight-route span { color: var(--iini-text-muted); font-size: 13px; }
.flight-leave { margin-top: 8px; border: 1px solid var(--iini-border); background: transparent; color: inherit; border-radius: 8px; padding: 6px 14px; font: inherit; cursor: pointer; }
.flight-stage { position: absolute; inset: 0; }
.flight-stage :deep(canvas) { display: block; width: 100%; height: 100%; }
/* 機艙壁與圓角機窗：中間挖空，外面一大圈陰影當牆 */
.flight-window { position: absolute; left: 50%; top: 50%; width: min(78vw, 64vh); height: min(96vw, 82vh); transform: translate(-50%, -50%); border-radius: 46% / 40%; box-shadow: 0 0 0 200vmax #d8d4cc, inset 0 0 0 14px #ece9e3, inset 0 0 0 18px #bdb8ae, inset 0 0 40px 22px rgba(0, 0, 0, 0.35); pointer-events: none; }
.flight-hud { position: absolute; top: 14px; left: 16px; right: 16px; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: flex-end; }
.flight-phase { margin-right: auto; padding: 6px 12px; border-radius: 8px; background: rgba(20, 24, 32, 0.78); color: #fff; font-weight: 600; }
.flight-hud button { border: 0; border-radius: 8px; padding: 6px 12px; background: rgba(20, 24, 32, 0.78); color: #fff; font: inherit; cursor: pointer; }
</style>

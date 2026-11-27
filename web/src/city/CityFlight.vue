<script setup lang="ts">
// 機場航廈的景點航線（S205）：先選路線，再坐上右側靠窗位（鎖定滑鼠直接轉頭環顧機艙），看起飛、穿雲、富士山從旁經過，
// 約 5 分鐘降落回機場、停妥後自動下飛機。只有自己看得到、不同步；Esc 由 CityView 收。
import { onBeforeUnmount, ref, shallowRef, watch, nextTick } from 'vue';
import { FlightView } from './flight/flightScene';
import { PHASE_LABEL, ROUTES, type FlightPhase, type FlightRoute } from './flight/route';

const emit = defineEmits<{ close: [] }>();
const route = ref<FlightRoute | null>(null);
const phase = ref<FlightPhase>('boarding');
const seenFuji = ref(false); // 看過富士山就不再顯示「直接看富士山」
const stage = ref<HTMLElement | null>(null);
const view = shallowRef<FlightView | null>(null);
const muted = ref(false);
const pip = ref(false); // 子母畫面：椅背的動態地圖同時顯示在右下角
const pipBox = ref<HTMLElement | null>(null);

watch(muted, (m) => { if (view.value) view.value.muted = m; });
// 椅背螢幕的 canvas 本身就是貼圖來源，直接搬進 DOM 顯示（同一張，不另外畫）
watch([pip, view, pipBox], ([on, v, box]) => {
  const c = v?.screenCanvas;
  if (!c) return;
  if (on && box) box.appendChild(c);
  else c.remove();
});

watch(route, async (r) => {
  view.value?.dispose();
  view.value = null;
  if (!r) return;
  await nextTick();
  seenFuji.value = false;
  if (stage.value) {
    view.value = new FlightView(stage.value, (p) => { phase.value = p; if (p === 'fuji') seenFuji.value = true; }, () => emit('close'));
    view.value.muted = muted.value;
  }
});
onBeforeUnmount(() => view.value?.dispose());
</script>

<template>
  <div class="flight" data-testid="city-flight">
    <div v-if="!route" class="flight-pick" role="dialog" aria-label="選擇景點航線">
      <h3>✈ IINI 機場 · 景點航線</h3>
      <p class="flight-sub">選一條航線，坐在靠窗位欣賞窗外。</p>
      <button v-for="r in ROUTES" :key="r.id" type="button" class="flight-route" :data-testid="`flight-route-${r.id}`" @click="route = r">
        <strong>{{ r.title }}</strong>
        <span>{{ r.blurb }}</span>
      </button>
      <button type="button" class="flight-leave" @click="emit('close')">離開航廈（Esc）</button>
    </div>
    <template v-else>
      <div ref="stage" class="flight-stage" />
      <div class="flight-hud">
        <span class="flight-phase" data-testid="flight-phase">{{ route.name }}航線 · {{ PHASE_LABEL[phase] }}</span>
        <button v-if="!seenFuji" type="button" @click="view?.skip()">直接看{{ route.name }}</button>
        <button type="button" @click="view?.lookOut()">看窗外</button>
        <button type="button" :aria-pressed="muted" data-testid="flight-mute" @click="muted = !muted">{{ muted ? '🔇 取消靜音' : '🔊 靜音' }}</button>
        <button type="button" :aria-pressed="pip" data-testid="flight-pip" @click="pip = !pip">{{ pip ? '關閉子母畫面' : '🗺 子母畫面' }}</button>
        <button type="button" @click="emit('close')">✕ 下飛機（Esc）</button>
      </div>
      <p class="flight-tip">移動滑鼠轉頭 · 滾輪拉近拉遠 · Esc 放開滑鼠（點畫面再鎖定）</p>
      <div v-show="pip" ref="pipBox" class="flight-pip" data-testid="flight-pip-view" />
      <p class="flight-credit">地形・航空写真：国土地理院</p>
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
.flight-tip, .flight-credit { position: absolute; margin: 0; padding: 4px 10px; border-radius: 6px; background: rgba(20, 24, 32, 0.6); color: #fff; font-size: 12px; pointer-events: none; }
.flight-tip { bottom: 14px; left: 50%; transform: translateX(-50%); }
.flight-credit { bottom: 14px; right: 16px; }
.flight-hud { position: absolute; top: 14px; left: 16px; right: 16px; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: flex-end; }
.flight-phase { margin-right: auto; padding: 6px 12px; border-radius: 8px; background: rgba(20, 24, 32, 0.78); color: #fff; font-weight: 600; }
.flight-pip { position: absolute; right: 16px; bottom: 44px; width: min(360px, 40vw); aspect-ratio: 16 / 10; border: 3px solid #1a1c21; border-radius: 8px; overflow: hidden; box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45); pointer-events: none; }
.flight-pip :deep(canvas) { display: block; width: 100%; height: 100%; }
.flight-hud button[aria-pressed='true'] { background: rgba(60, 90, 150, 0.9); }
.flight-hud button { border: 0; border-radius: 8px; padding: 6px 12px; background: rgba(20, 24, 32, 0.78); color: #fff; font: inherit; cursor: pointer; }
</style>

<script setup lang="ts">
// 機場航廈的景點航線（S205）：先選路線，再坐上右側靠窗位（鎖定滑鼠直接轉頭環顧機艙），看起飛、穿雲、富士山從旁經過，
// 約 5 分鐘降落回機場、停妥後自動下飛機。只有自己看得到、不同步；Esc 由 CityView 收。
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch, nextTick } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '@/api/client';
import type { Team } from '@/api/types';
import type { CityDeparture } from './cityEvents';
import CitySeatMap from './CitySeatMap.vue';
import { ferryCities } from './ferry';
import { DEFAULT_SEAT } from './flight/cabin';
import { FlightView, type Backdrop } from './flight/flightScene';
import { phaseLabel, ROUTES, type FlightPhase, type FlightRoute } from './flight/route';

// backdrop：起降時窗外畫城市（CityView 給城市場景的 flightBackdrop）；team：現在在哪座團隊城市（S225，null 是預設城市）
// 驛馬車站、魔法傳送門、渡船碼頭（S249）只列其他城市。
const props = defineProps<{ backdrop?: Backdrop; team: number | null; departure: CityDeparture }>();
const departures = {
  airport: { title: '✈ IINI 機場 · 景點航線', description: '選一條航線，坐在靠窗位欣賞窗外。', leave: '離開航廈' },
  coach: { title: '🐎 驛馬車站', description: '搭馬車前往其他團隊的城市（會重新載入）', leave: '離開車站' },
  portal: { title: '魔法傳送門', description: '選擇要傳送到的城市（會重新載入）', leave: '離開傳送門' },
  ferry: { title: '⛵ 渡船碼頭', description: '搭船渡海到其他城市（出港約 10 秒後重新載入）', leave: '離開碼頭' }
};
const departureInfo = computed(() => departures[props.departure]);

// 飛往別隊城市（S225）：整頁重新載入那座城市（等於重新讀檔），不放航程動畫
const router = useRouter();
const teams = ref<Team[]>([]);
onMounted(() => api<Team[]>('GET', '/teams').then((t) => (teams.value = t)).catch(() => {}));
const cities = computed(() => ferryCities(teams.value, props.team));
// 渡船（S249）：交給 CityView 先播船出港，再整頁載入
const flyTo = (id: number) => {
  if (props.departure === 'ferry') return emit('sail', id, cities.value.find((c) => c.id === id)?.name ?? '');
  window.location.assign(router.resolve({ name: 'city', query: { team: id } }).href);
};
const emit = defineEmits<{ close: []; sail: [team: number, name: string] }>();
const route = ref<FlightRoute | null>(null);
const phase = ref<FlightPhase>('boarding');
const seenSight = ref(false); // 看過地標就不再顯示「直接看〇〇」
const stage = ref<HTMLElement | null>(null);
const view = shallowRef<FlightView | null>(null);
const muted = ref(false);
const seatMenu = ref(false); // 換座位選單
const seat = ref(DEFAULT_SEAT.id);
function pickSeat(id: string) {
  seat.value = id;
  view.value?.setSeat(id);
  seatMenu.value = false;
}
// 子母畫面（同城市 S185 的做法）：錄機窗畫面塞進隱藏影片、開瀏覽器的子母畫面，切到別的視窗也看得到（只能看不能操作）
const pipSupported = typeof document !== 'undefined' && document.pictureInPictureEnabled;
const pip = ref(false);
let pipVideo: HTMLVideoElement | null = null;
function closePip() {
  if (!pipVideo) return;
  const v = pipVideo;
  pipVideo = null;
  (v.srcObject as MediaStream | null)?.getTracks().forEach((t) => t.stop());
  if (document.pictureInPictureElement === v) void document.exitPictureInPicture();
  v.remove();
  pip.value = false;
}
async function togglePip() {
  if (pipVideo) return closePip();
  if (!view.value) return;
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none';
  document.body.appendChild(v);
  v.srcObject = view.value.pipStream();
  v.addEventListener('leavepictureinpicture', closePip);
  pipVideo = v;
  try {
    await v.play();
    await v.requestPictureInPicture();
    pip.value = true;
  } catch {
    closePip();
  }
}

watch(muted, (m) => { if (view.value) view.value.muted = m; });

watch(route, async (r) => {
  closePip();
  view.value?.dispose();
  view.value = null;
  if (!r) return;
  await nextTick();
  seenSight.value = false;
  if (stage.value) {
    view.value = new FlightView(stage.value, r, (p) => { phase.value = p; if (p === 'sight') seenSight.value = true; }, () => emit('close'), props.backdrop);
    view.value.muted = muted.value;
    view.value.setSeat(seat.value);
  }
});
onBeforeUnmount(() => {
  closePip(); // 下飛機（含到站自動下）小視窗一起收
  view.value?.dispose();
});
</script>

<template>
  <div class="flight" :class="{ flying: !!route }" data-testid="city-flight">
    <div v-if="!route" class="flight-pick" role="dialog" :aria-label="departure === 'airport' ? '選擇景點航線' : '選擇要前往的城市'">
      <h3>{{ departureInfo.title }}</h3>
      <p class="flight-sub">{{ departureInfo.description }}</p>
      <p v-if="departure !== 'airport' && !cities.length" class="flight-sub">目前沒有其他團隊的城市。</p>
      <template v-if="departure === 'airport'">
        <button v-for="r in ROUTES" :key="r.id" type="button" class="flight-route" :data-testid="`flight-route-${r.id}`" @click="route = r">
          <strong>{{ r.title }}</strong>
          <span>{{ r.blurb }}</span>
        </button>
      </template>
      <template v-if="cities.length">
        <p v-if="departure === 'airport'" class="flight-sub">飛往其他團隊的城市（會重新載入）</p>
        <button v-for="c in cities" :key="c.id" type="button" class="flight-route" :data-testid="`flight-city-${c.id}`" @click="flyTo(c.id)">
          <strong>前往{{ c.name }}</strong>
        </button>
      </template>
      <button type="button" class="flight-leave" @click="emit('close')">{{ departureInfo.leave }}（Esc）</button>
    </div>
    <template v-else>
      <div ref="stage" class="flight-stage" />
      <div class="flight-hud">
        <span class="flight-phase" data-testid="flight-phase">{{ route.name }}航線 · {{ phaseLabel(route, phase) }}</span>
        <button v-if="!seenSight" type="button" @click="view?.skip()">直接看{{ route.name }}</button>
        <button type="button" @click="view?.lookOut()">看窗外</button>
        <div class="flight-seat">
          <button type="button" :aria-expanded="seatMenu" data-testid="flight-seat" @click="seatMenu = !seatMenu">💺 換座位（{{ seat }}）</button>
          <CitySeatMap v-if="seatMenu" class="flight-seatmap" :seat="seat" @pick="pickSeat" />
        </div>
        <button type="button" :aria-pressed="muted" data-testid="flight-mute" @click="muted = !muted">{{ muted ? '🔇 取消靜音' : '🔊 靜音' }}</button>
        <button v-if="pipSupported" type="button" :aria-pressed="pip" data-testid="flight-pip" @click="togglePip">{{ pip ? '子母畫面：開' : '子母畫面' }}</button>
        <button type="button" @click="emit('close')">✕ 下飛機（Esc）</button>
      </div>
      <p class="flight-tip">移動滑鼠轉頭 · 滾輪拉近拉遠 · Esc 放開滑鼠（點畫面再鎖定）</p>
      <p class="flight-credit">{{ route.credit }}</p>
    </template>
  </div>
</template>

<style scoped>
.flight { position: absolute; inset: 0; z-index: 40; background: #0e1116; }
.flight.flying { background: transparent; } /* 起降時機艙畫布透明，看得到底下城市畫布畫的城市 */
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
.flight-hud button[aria-pressed='true'] { background: rgba(60, 90, 150, 0.9); }
.flight-seat { position: relative; }
.flight-seatmap { position: absolute; top: calc(100% + 6px); right: 0; z-index: 1; }
.flight-hud button { border: 0; border-radius: 8px; padding: 6px 12px; background: rgba(20, 24, 32, 0.78); color: #fff; font: inherit; cursor: pointer; }
</style>

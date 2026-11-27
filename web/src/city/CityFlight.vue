<script setup lang="ts">
// 機場航廈的景點航線（S205）：先選路線，再坐上右側靠窗位（鎖定滑鼠直接轉頭環顧機艙），看起飛、穿雲、富士山從旁經過，
// 約 5 分鐘降落回機場、停妥後自動下飛機。只有自己看得到、不同步；Esc 由 CityView 收。
import { onBeforeUnmount, ref, shallowRef, watch, nextTick } from 'vue';
import { DEFAULT_SEAT, SEATS } from './flight/cabin';
import { FlightView } from './flight/flightScene';
import { PHASE_LABEL, ROUTES, type FlightPhase, type FlightRoute } from './flight/route';

const emit = defineEmits<{ close: [] }>();
const route = ref<FlightRoute | null>(null);
const phase = ref<FlightPhase>('boarding');
const seenFuji = ref(false); // 看過富士山就不再顯示「直接看富士山」
const stage = ref<HTMLElement | null>(null);
const view = shallowRef<FlightView | null>(null);
const muted = ref(false);
const seatMenu = ref(false); // 換座位選單
const seat = ref(DEFAULT_SEAT.id);
// 座位圖：每排一欄，K（右窗）在上、A（左窗）在下（機頭朝左看下去，右手邊在上）
const seatRows = Array.from(new Set(SEATS.map((s) => s.row))).map((row) => ({ row, k: SEATS.find((s) => s.row === row && s.side === 1)!, a: SEATS.find((s) => s.row === row && s.side === -1)!, wing: SEATS.find((s) => s.row === row)!.overWing }));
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
  seenFuji.value = false;
  if (stage.value) {
    view.value = new FlightView(stage.value, (p) => { phase.value = p; if (p === 'fuji') seenFuji.value = true; }, () => emit('close'));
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
        <div class="flight-seat">
          <button type="button" :aria-expanded="seatMenu" data-testid="flight-seat" @click="seatMenu = !seatMenu">💺 換座位（{{ seat }}）</button>
          <div v-if="seatMenu" class="flight-seatmap" role="menu" aria-label="選靠窗座位">
            <p class="flight-seatmap-tip">◀ 機頭　·　K 右窗（富士山這側）／A 左窗　·　藍底是機翼旁</p>
            <div class="flight-seatmap-rows">
              <div v-for="r in seatRows" :key="r.row" class="flight-seatmap-col" :class="{ wing: r.wing }">
                <button v-for="s in [r.k, r.a]" :key="s.id" type="button" role="menuitemradio" :aria-checked="seat === s.id" :aria-label="`${s.id} ${s.side > 0 ? '右窗' : '左窗'}`" :data-testid="`flight-seat-${s.id}`" @click="pickSeat(s.id)">{{ s.id.slice(-1) }}</button>
                <span>{{ r.row }}</span>
              </div>
            </div>
          </div>
        </div>
        <button type="button" :aria-pressed="muted" data-testid="flight-mute" @click="muted = !muted">{{ muted ? '🔇 取消靜音' : '🔊 靜音' }}</button>
        <button v-if="pipSupported" type="button" :aria-pressed="pip" data-testid="flight-pip" @click="togglePip">{{ pip ? '子母畫面：開' : '子母畫面' }}</button>
        <button type="button" @click="emit('close')">✕ 下飛機（Esc）</button>
      </div>
      <p class="flight-tip">移動滑鼠轉頭 · 滾輪拉近拉遠 · Esc 放開滑鼠（點畫面再鎖定）</p>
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
.flight-hud button[aria-pressed='true'] { background: rgba(60, 90, 150, 0.9); }
.flight-seat { position: relative; }
.flight-seatmap { position: absolute; top: calc(100% + 6px); right: 0; z-index: 1; width: min(720px, calc(100vw - 32px)); padding: 10px; border-radius: 10px; background: rgba(20, 24, 32, 0.94); color: #fff; }
.flight-seatmap-tip { margin: 0 0 8px; font-size: 12px; color: #b9c4d8; }
.flight-seatmap-rows { display: flex; gap: 3px; overflow-x: auto; padding-bottom: 4px; }
.flight-seatmap-col { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 3px 2px; border-radius: 6px; }
.flight-seatmap-col.wing { background: rgba(80, 130, 220, 0.35); }
.flight-seatmap-col span { font-size: 10px; color: #b9c4d8; }
.flight-hud .flight-seatmap-col button { width: 24px; height: 24px; padding: 0; font-size: 11px; background: #3b4252; border-radius: 4px; }
.flight-hud .flight-seatmap-col button:hover, .flight-hud .flight-seatmap-col button:focus-visible { background: #5a6478; }
.flight-hud .flight-seatmap-col button[aria-checked='true'] { background: #ffd23f; color: #1a1c21; font-weight: 700; }
.flight-hud button { border: 0; border-radius: 8px; padding: 6px 12px; background: rgba(20, 24, 32, 0.78); color: #fff; font: inherit; cursor: pointer; }
</style>

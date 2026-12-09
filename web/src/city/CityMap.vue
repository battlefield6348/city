<script setup lang="ts">
// 走路、開車時按 M 打開的全螢幕地圖（S34）：整座城市塞滿畫面、上方固定是 −z；點建築跳出小卡
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { NButton } from 'naive-ui';

import StatusTag from '@/issues/StatusTag.vue';
import CityLegend from './CityLegend.vue';
import type { CityScene } from './CityScene';
import { gondolaMapRoute } from './gondola';
import { HELI_CLIMB, HELI_SPEED } from './heli';
import { CORNER } from './highway';
import type { Route } from './hop/roads';
import { timeAirFlight, type AirPad } from './airPads';
import type { Point } from './walk';
import type { Destination } from './hop/service';
import { ROAD, type CityLayout } from './layout';
import { MAP_OUTSIDE, PEER, TASK, outerBase, paintBase, peerDot, placePin, pulseRing, selfIcon, taskFrame, type MapBase } from './mapDraw';
import { railPose } from './rail';
import { mapRailRoute, type MapRailLeg } from './mapRailRoute';
import { mapRenderSnapshot } from './mapRenderSnapshot';
import { buildingAt, fitView, fromMap, toMap } from './minimap';

const props = defineProps<{
  scene: CityScene | null;
  neon?: boolean;
  layout: CityLayout;
  dimmed: Set<string>;
  // 跟小地圖共用的底圖（CityView 算一次）
  base: MapBase;
  tasks: string[];
  selected: string | null;
  destination?: string | null;
  airTarget?: AirPad['id'] | '';
}>();
const emit = defineEmits<{ open: [key: string]; travel: [key: string]; select: [key: string]; destination: [key: string | null]; airTarget: [id: AirPad['id'] | '']; assist: [id: AirPad['id']]; ar: []; close: [] }>();

const MARGIN = 16;
const CARD_W = 240;
const CARD_H = 130;

const wrap = ref<HTMLDivElement | null>(null);
const canvas = ref<HTMLCanvasElement | null>(null);
const size = ref({ w: 0, h: 0 });
const fittedView = computed(() => fitView({ width: props.layout.width + ROAD * 2, depth: props.layout.depth + ROAD * 2 }, size.value.w, size.value.h, MARGIN));

const zoom = ref(1);
const showRail = ref(true);
const showGondola = ref(true);
const showHighway = ref(true);
const showAirPads = ref(true);
const airPads = shallowRef<readonly AirPad[]>([]);
const airTarget = computed({ get: () => props.airTarget ?? '', set: (id) => emit('airTarget', id) });
const airRoute = shallowRef<ReturnType<CityScene['mapSkyCarRoute']>>(null);
const airDuration = computed(() => Math.ceil(
  timeAirFlight(airRoute.value ?? [], HELI_SPEED, HELI_CLIMB).reduce((sum, leg) => sum + leg.seconds, 0),
));
let airRouteAt = -Infinity;
watch(airTarget, () => {
  airRouteAt = -Infinity;
  airRoute.value = null;
});
const center = ref({ x: 0, z: 0 });
const view = computed(() => ({ ...fittedView.value, ...center.value, scale: fittedView.value.scale * zoom.value }));

function changeZoom(factor: number) {
  zoom.value = Math.max(1, Math.min(8, zoom.value * factor));
  picked.value = null;
}

function centerOnPlayer() {
  const player = props.scene?.mapView();
  if (player) center.value = { x: player.x, z: player.z };
  picked.value = null;
}

let drag: { id: number; x: number; y: number; moved: boolean } | null = null;
let ignoreClick = false;
function startDrag(event: PointerEvent) {
  if (!props.neon || !event.isPrimary || event.button !== 0) return;
  ignoreClick = false;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  canvas.value?.setPointerCapture(event.pointerId);
}

function moveDrag(event: PointerEvent) {
  if (!drag || drag.id !== event.pointerId) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 5) return;
  center.value = fromMap({ x: -dx, y: -dy }, view.value);
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: true };
  picked.value = null;
}

function stopDrag(event: PointerEvent) {
  if (!drag || drag.id !== event.pointerId) return;
  ignoreClick = drag.moved && event.type === 'pointerup';
  drag = null;
}

const byKey = computed(() => new Map(props.layout.buildings.map((x) => [x.key, x])));

// 點到的建築與小卡位置（容器內座標）；城市重建後建築可能移位，收起來
const picked = ref<{ key: string; x: number; y: number } | null>(null);
watch(
  () => props.layout,
  () => {
    picked.value = null;
    center.value = { x: 0, z: 0 };
    zoom.value = 1;
  }
);
const pickedBuilding = computed(() => (picked.value ? (byKey.value.get(picked.value.key) ?? null) : null));
const destinations = shallowRef<readonly Destination[]>([]);
const selectedDestination = computed(() => destinations.value.find((place) => place.id === props.destination));
const landmarkQuery = ref('');
const visibleLandmarks = computed(() => {
  const query = landmarkQuery.value.trim();
  return destinations.value.filter((place) =>
    !place.id.startsWith('building:') && place.id !== 'office' && place.name.includes(query));
});
const destinationDistance = ref<number | null>(null);
const cardStyle = computed(() => {
  if (!picked.value) return {};
  const { x, y } = picked.value;
  const left = Math.max(Math.min(x + 12, size.value.w - CARD_W - 8), 8);
  const top = y + 12 + CARD_H > size.value.h ? y - 12 - CARD_H : y + 12;
  return { left: `${left}px`, top: `${Math.max(top, 8)}px`, width: `${CARD_W}px` };
});
// 地點標記超出畫面就夾到邊緣（留標籤的寬高：寬 48、上方標籤約 28）
function clampPin(m: { x: number; y: number }, w: number, h: number) {
  const maxW = w / 2 - 48;
  const maxH = h / 2 - 28;
  return { x: Math.max(-maxW, Math.min(maxW, m.x)), y: Math.max(-maxH, Math.min(maxH, m.y)) };
}

function onClick(e: MouseEvent) {
  if (ignoreClick) {
    ignoreClick = false;
    return;
  }
  const rect = canvas.value!.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const mx = x - size.value.w / 2;
  const my = y - size.value.h / 2;
  const spots = props.scene?.specialSpots();
  if (spots?.home) {
    const hm = clampPin(toMap(spots.home, view.value), size.value.w, size.value.h); // 同畫的位置：超出範圍夾到邊緣
    if (Math.hypot(mx - hm.x, my - (hm.y - 12)) < 36) {
      props.scene?.goToHome();
      emit('close');
      return;
    }
  }
  if (spots?.costco) {
    const cm = toMap(spots.costco, view.value);
    const maxW = size.value.w / 2 - 48;
    const maxH = size.value.h / 2 - 28;
    const cx = Math.max(-maxW, Math.min(maxW, cm.x));
    const cy = Math.max(-maxH, Math.min(maxH, cm.y));
    if (Math.hypot(mx - cx, my - (cy - 12)) < 36) {
      props.scene?.goToCostco();
      emit('close');
      return;
    }
  }
  const p = fromMap({ x: mx, y: my }, view.value);
  // 篩選掉的建築跟 3D 一樣點不到
  const b = buildingAt(p, props.layout.buildings.filter((bd) => !props.dimmed.has(bd.key)));
  picked.value = b ? { key: b.key, x, y } : null;
}

function drawRail(ctx: CanvasRenderingContext2D, scale: number) {
  if (!props.neon || !showRail.value) return;
  const lines = props.scene?.mapRailLines() ?? [];
  ctx.save();
  ctx.lineWidth = 2 / scale;
  for (const [index, line] of lines.entries()) {
    if (!line || line.pts.length === 0) continue;
    const color = index === 0 ? '#76efff' : '#ffc876';
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.setLineDash(index === 0 ? [] : [6 / scale, 4 / scale]);
    ctx.beginPath();
    for (const [pointIndex, point] of line.pts.entries()) {
      if (pointIndex === 0) ctx.moveTo(point.x, point.z);
      else ctx.lineTo(point.x, point.z);
    }
    ctx.closePath();
    ctx.stroke();
    for (const station of line.stations) {
      const point = railPose(line, station.s);
      ctx.beginPath();
      ctx.arc(point.x, point.z, 3 / scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawGondola(ctx: CanvasRenderingContext2D, scale: number) {
  const gondola = props.neon && showGondola.value ? props.scene?.mapGondola() : null;
  if (!gondola || gondola.poles.length < 2) return;
  ctx.save();
  ctx.lineWidth = 2 / scale;
  ctx.strokeStyle = '#eab4ff';
  ctx.fillStyle = '#eab4ff';
  ctx.setLineDash([2 / scale, 4 / scale]);
  ctx.beginPath();
  for (const [index, pole] of gondola.poles.entries()) {
    if (index === 0) ctx.moveTo(pole.x, pole.z);
    else ctx.lineTo(pole.x, pole.z);
  }
  ctx.stroke();
  const half = 3 / scale;
  for (const stop of gondola.stops) {
    ctx.fillRect(stop.x - half, stop.z - half, half * 2, half * 2);
  }
  ctx.restore();
}

function drawHighway(ctx: CanvasRenderingContext2D, scale: number) {
  const highway = props.neon && showHighway.value ? props.scene?.mapHighway() : null;
  if (!highway) return;
  ctx.save();
  ctx.strokeStyle = '#a3d998';
  ctx.lineWidth = 2 / scale;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.roundRect(-highway.hx, -highway.hz, highway.hx * 2, highway.hz * 2, CORNER);
  ctx.stroke();
  for (const ribbon of highway.ribbons) {
    if (ribbon.kind !== 'ramp' && ribbon.kind !== 'trunk') continue;
    ctx.beginPath();
    for (const [index, point] of ribbon.pts.entries()) {
      if (index === 0) ctx.moveTo(point.x, point.z);
      else ctx.lineTo(point.x, point.z);
    }
    ctx.stroke();
  }
  ctx.restore();
}

const roadRoute = shallowRef<Route | null>(null);
const walkRoute = shallowRef<Point[] | null>(null);
const routeMode = ref('road');
const railRoute = shallowRef<MapRailLeg[]>([]);
const cableRoute = shallowRef<ReturnType<typeof gondolaMapRoute>>(null);
const transitAccess = shallowRef<{ start: Point[] | null; end: Point[] | null } | null>(null);
let routeAt = -Infinity;
watch([() => props.destination, () => props.layout, () => props.scene, routeMode], () => {
  routeAt = -Infinity;
  roadRoute.value = null;
  walkRoute.value = null;
  railRoute.value = [];
  cableRoute.value = null;
  transitAccess.value = null;
});

function drawGroundRoute(ctx: CanvasRenderingContext2D, scale: number, now: number) {
  if (!props.neon || !props.destination) return;
  if (now - routeAt >= 1500) {
    routeAt = now;
    if (routeMode.value === 'walk') walkRoute.value = props.scene?.mapWalkingRoute(props.destination) ?? null;
    else if (routeMode.value === 'rail') {
      const player = props.scene?.mapView();
      const destination = selectedDestination.value;
      const lines = props.scene?.mapRailLines() ?? [];
      const legs = player && destination ? mapRailRoute(lines, player, destination.entry) : [];
      railRoute.value = legs;
      const first = legs[0];
      const last = legs[legs.length - 1];
      const sharedEntry = lines[0]?.stations.find((station) => station.transfer === 'stairs')?.entry;
      if (props.scene && player && destination && first && last) {
        const start = first.from.transfer === 'platform' ? sharedEntry : first.from.entry;
        const end = last.to.transfer === 'platform' ? sharedEntry : last.to.entry;
        transitAccess.value = {
          start: start ? props.scene.mapWalkBetween(player, start) : null,
          end: end ? props.scene.mapWalkBetween(end, destination.entry) : null,
        };
      } else transitAccess.value = null;
    } else if (routeMode.value === 'gondola') {
      const scene = props.scene;
      const player = scene?.mapView();
      const gondola = scene?.mapGondola();
      const destination = selectedDestination.value;
      const route = player && gondola && destination ? gondolaMapRoute(gondola, player, destination.entry) : null;
      cableRoute.value = route;
      transitAccess.value = route && scene && player && destination ? {
        start: scene.mapWalkBetween(player, route.start),
        end: scene.mapWalkBetween(route.end, destination.entry),
      } : null;
    } else roadRoute.value = props.scene?.mapGroundRoute(props.destination) ?? null;
  }
  const paths = routeMode.value === 'rail' ? railRoute.value.map((leg) => leg.points) :
    [routeMode.value === 'gondola' ? cableRoute.value?.points : routeMode.value === 'walk' ? walkRoute.value : roadRoute.value?.points];
  ctx.save();
  ctx.lineWidth = 3 / scale;
  ctx.strokeStyle = '#f2b4ff';
  ctx.lineJoin = 'round';
  const connections = transitAccess.value
    ? [transitAccess.value.start, transitAccess.value.end] : [];
  for (const [index, points] of [...paths, ...connections].entries()) {
    ctx.setLineDash(index >= paths.length ? [4 / scale, 5 / scale] : []);
    if (!points?.length) continue;
    ctx.beginPath();
    for (const [index, point] of points.entries()) {
      if (index === 0) ctx.moveTo(point.x, point.z);
      else ctx.lineTo(point.x, point.z);
    }
    ctx.stroke();
  }
  ctx.restore();
}

let raf = 0;
function frame(now: number) {
  raf = requestAnimationFrame(frame);
  const el = canvas.value;
  const { w, h } = size.value;
  if (!el || !w || !h) return;
  const v = view.value;
  const dpr = window.devicePixelRatio || 1;
  const { world, peers, spots, player: me } = mapRenderSnapshot(props.scene);
  if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
    el.width = Math.round(w * dpr);
    el.height = Math.round(h * dpr);
  }
  const ctx = el.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = MAP_OUTSIDE;
  ctx.fillRect(0, 0, w, h);
  paintBase(ctx, props.base, v, dpr, w / 2, h / 2, outerBase(world));
  drawHighway(ctx, v.scale);
  drawRail(ctx, v.scale);
  drawGondola(ctx, v.scale);
  if (props.neon && props.scene) destinations.value = props.scene.mapDestinations();
  drawGroundRoute(ctx, v.scale, now);
  for (const key of props.tasks) {
    const b = byKey.value.get(key);
    if (b) taskFrame(ctx, b, key === props.selected, v.scale);
  }

  ctx.setTransform(dpr, 0, 0, dpr, (dpr * w) / 2, (dpr * h) / 2);
  const sel = props.selected ? byKey.value.get(props.selected) : undefined;
  if (sel && props.tasks.includes(sel.key)) {
    const m = toMap(sel, v);
    pulseRing(ctx, m.x, m.y, now);
  }
  for (const p of peers) {
    const m = toMap(p, v);
    peerDot(ctx, m.x, m.y);
  }
  // 地圖上的住家用一般住宅色；好市多維持賣場標記
  if (spots?.home) {
    // 住家在城市南邊外圍道路外側，常常超出地圖範圍（使用者回報標籤被切掉一半）：同好市多夾到邊緣
    const hm = clampPin(toMap(spots.home, v), w, h);
    placePin(ctx, hm.x, hm.y, '住家', '#d6c3a1', '#78716c', '#1c1917');
  }
  if (spots?.costco) {
    const cm = toMap(spots.costco, v);
    const maxW = w / 2 - 48;
    const maxH = h / 2 - 28;
    const cx = Math.max(-maxW, Math.min(maxW, cm.x));
    const cy = Math.max(-maxH, Math.min(maxH, cm.y));
    placePin(ctx, cx, cy, '🛒 好市多', '#14532d', '#4ade80', '#ecfdf5');
  }
  // OFFICE 側門（S162，使用者要隱密一點）：不寫字、不加圖示，只有一個小小的粉紅霓虹圈慢慢呼吸
  if (spots?.office) {
    const om = toMap(spots.office, v);
    const breath = 0.55 + 0.25 * Math.sin(performance.now() / 600);
    ctx.save();
    ctx.globalAlpha = breath;
    ctx.strokeStyle = '#ff5fd2';
    ctx.shadowColor = '#ff5fd2';
    ctx.shadowBlur = 6;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(om.x, om.y, 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (props.neon) {
    const pads = props.scene?.airPads() ?? [];
    if (pads.length !== airPads.value.length || pads.some((pad, index) => pad !== airPads.value[index])) airPads.value = pads;
    if (airTarget.value && now - airRouteAt >= 1500) {
      airRouteAt = now;
      airRoute.value = props.scene?.mapSkyCarRoute(airTarget.value) ?? null;
    }
    if (airRoute.value) {
      ctx.save();
      ctx.strokeStyle = '#ffdc87';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      for (const [index, point] of airRoute.value.entries()) {
        const marker = toMap(point, v);
        if (index === 0) ctx.moveTo(marker.x, marker.y);
        else ctx.lineTo(marker.x, marker.y);
      }
      ctx.stroke();
      ctx.restore();
    }
  }
  if (props.neon && showAirPads.value) {
    for (const pad of airPads.value) {
      const marker = toMap(pad, v);
      placePin(ctx, marker.x, marker.y, pad.label, '#263b3e', '#d6cf8d', '#fff6bf');
    }
  }
  const destination = selectedDestination.value;
  if (props.neon && destination) {
    const marker = clampPin(toMap(destination.entry, v), w, h);
    placePin(ctx, marker.x, marker.y, destination.id.startsWith('building:') ? destination.id.slice(9) : destination.name, '#492361', '#f2b4ff', '#fff5ff');
    destinationDistance.value = me ? Math.round(Math.hypot(me.x - destination.entry.x, me.z - destination.entry.z)) : null;
  } else {
    destinationDistance.value = null;
  }
  if (me) {
    const m = toMap(me, v);
    // 上方是 −z：面對 (sin h, cos h) 在畫面上就是 (sin h, cos h)
    selfIcon(ctx, m.x, m.y, Math.atan2(Math.sin(me.heading), -Math.cos(me.heading)), me.driving);
  }
}

let observer: ResizeObserver | null = null;
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    const r = entry!.contentRect;
    size.value = { w: r.width, h: r.height };
    picked.value = null;
  });
  observer.observe(wrap.value!);
  raf = requestAnimationFrame(frame);
});
onBeforeUnmount(() => {
  cancelAnimationFrame(raf);
  observer?.disconnect();
});
</script>

<template>
  <div class="map" :class="{ 'map--neon': neon }" role="dialog" aria-modal="true" aria-label="地圖" data-testid="city-map">
    <div ref="wrap" class="map-canvas">
      <canvas ref="canvas" :style="{ width: `${size.w}px`, height: `${size.h}px` }" @click="onClick" @pointerdown="startDrag" @pointermove="moveDrag" @pointerup="stopDrag" @pointercancel="stopDrag" @lostpointercapture="stopDrag" />
      <div v-if="pickedBuilding" class="card" :style="cardStyle" data-testid="map-card">
        <div class="card-top">
          <span class="card-key">{{ pickedBuilding.key }}</span>
          <status-tag :status="pickedBuilding.status" />
        </div>
        <div class="card-summary">{{ pickedBuilding.summary }}</div>
        <div class="card-actions">
          <n-button v-if="tasks.includes(pickedBuilding.key)" size="tiny" data-testid="map-select" @click="emit('select', pickedBuilding.key)">
            {{ pickedBuilding.key === selected ? '取消標記' : '標記' }}
          </n-button>
          <n-button v-if="neon" size="tiny" @click="emit('destination', 'building:' + pickedBuilding.key)">
            設為目的地
          </n-button>
          <n-button size="tiny" @click="emit('open', pickedBuilding.key)">開單</n-button>
          <n-button size="tiny" type="primary" data-testid="map-travel" @click="emit('travel', pickedBuilding.key)">前往</n-button>
        </div>
      </div>
    </div>
    <aside class="map-side">
      <div class="map-head">
        <span class="map-title">地圖</span>
        <n-button text size="small" @click="emit('close')">關閉（M）</n-button>
      </div>
      <div v-if="neon" class="map-tools">
        <n-button size="small" :disabled="zoom <= 1" aria-label="縮小地圖" @click="changeZoom(1 / 1.5)">−</n-button>
        <n-button size="small" :disabled="zoom >= 8" aria-label="放大地圖" @click="changeZoom(1.5)">＋</n-button>
        <n-button size="small" @click="centerOnPlayer">回到玩家</n-button>
        <n-button size="small" @click="emit('ar')">開啟 PeachOS AR</n-button>
      </div>
      <label v-if="neon" class="map-note">
        <input v-model="showRail" type="checkbox" />
        捷運（青色環狀線、橘色虛線 B 線）
      </label>
      <label v-if="neon" class="map-note">
        <input v-model="showGondola" type="checkbox" />
        纜車（紫色點線）
      </label>
      <label v-if="neon" class="map-note">
        <input v-model="showHighway" type="checkbox" />
        快速道路（淺綠色）
      </label>
      <label v-if="neon" class="map-note">
        <input v-model="showAirPads" type="checkbox" />
        飛天車起降坪
      </label>
      <div v-if="neon && airPads.length" class="map-note">
        <label>飛天車目的地
          <select v-model="airTarget">
            <option value="">選擇起降坪</option>
            <option v-for="pad in airPads" :key="pad.id" :value="pad.id">{{ pad.label }}</option>
          </select>
        </label>
        <div v-if="airRoute">巡航高度 {{ Math.round(airRoute[1]!.y * 3.75) }} m（城市基準面） · 依標準速度約 {{ airDuration }} 秒</div>
        <div v-else-if="airTarget">駕駛飛天車且有可用航段時顯示航線</div>
        <n-button v-if="airRoute && airTarget" size="small" @click="emit('assist', airTarget)">輔助飛行與降落</n-button>
      </div>
      <div v-if="neon && selectedDestination" class="map-note">
        目的地 {{ selectedDestination.name }}
        <span v-if="destinationDistance !== null"> · 直線 {{ destinationDistance }} 城市單位</span>
        <n-button text size="small" @click="emit('destination', null)">清除</n-button>
        <label>導航方式
          <select v-model="routeMode">
            <option value="road">地面車輛</option>
            <option value="walk">步行（附近）</option>
            <option value="rail">捷運</option>
            <option value="gondola">纜車</option>
          </select>
        </label>
        <template v-if="routeMode === 'walk'">
          <div>{{ walkRoute ? '步行路線' : '目前無可用步行路線' }}</div>
        </template>
        <template v-else-if="routeMode === 'rail'">
          <div v-for="leg in railRoute" :key="leg.line">{{ leg.line === 0 ? '環狀線' : 'B 線' }} · {{ leg.from.name }} → {{ leg.to.name }}</div>
          <div v-if="!railRoute.length">目前無需搭乘捷運或沒有可用路線</div>
        </template>
        <template v-else-if="routeMode === 'gondola'">
          <div v-if="cableRoute">{{ cableRoute.from === 0 ? '山腳站 → 山頂站' : '山頂站 → 山腳站' }}</div>
          <div v-else>目前無需搭乘纜車或沒有可用路線</div>
        </template>
        <div v-else-if="roadRoute">地面車輛路線 · {{ Math.round(roadRoute.length) }} 城市單位</div>
        <div v-else>目前無可用地面車輛路線</div>
        <div v-if="transitAccess && (!transitAccess.start || !transitAccess.end)">部分站外路段找不到附近步行路線</div>
        <div v-if="transitAccess?.start || transitAccess?.end">虛線為站外步行</div>
      </div>
      <div class="map-note">點建築可以開單、前往</div>
      <div v-if="neon && destinations.length" class="map-quick-spots">
        <label>搜尋地標 <input v-model="landmarkQuery" type="search" /></label>
        <select aria-label="設定地標為目的地" :value="selectedDestination?.id ?? ''"
          @change="emit('destination', ($event.target as HTMLSelectElement).value || null)">
          <option value="">選擇地標</option>
          <option v-for="place in visibleLandmarks" :key="place.id" :value="place.id">{{ place.name }}</option>
        </select>
      </div>
      <div class="legend-title">特色地點（點擊直接前往）</div>
      <div class="map-quick-spots">
        <n-button size="small" type="primary" secondary block data-testid="map-go-home" @click="props.scene?.goToHome(); emit('close')">
          前往住家（城市邊陲）
        </n-button>
        <n-button size="small" type="primary" secondary block data-testid="map-go-costco" @click="props.scene?.goToCostco(); emit('close')">
          🛒 前往郊區好市多（Costco）
        </n-button>
      </div>
      <div class="legend-title">記號</div>
      <div class="legend-row"><span class="mark mark--me" />你</div>
      <div class="legend-row"><span class="mark mark--home" />住家（東南邊陲路邊）</div>
      <div class="legend-row"><span class="mark mark--costco" />🛒 好市多（外環道路旁）</div>
      <div class="legend-row"><span class="mark mark--task" />我的任務（標記的會閃）</div>
      <div class="legend-row"><span class="mark mark--peer" />在線的人</div>
      <city-legend />
    </aside>
  </div>
</template>

<style scoped>
.map--neon canvas {
  touch-action: none;
  cursor: grab;
}
.map--neon canvas:active {
  cursor: grabbing;
}
.map-tools {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

/* 蓋住整個城市畫面（z-index 同手機，兩個不會同時開） */
.map {
  position: absolute;
  z-index: 4;
  inset: 0;
  display: flex;
  background: v-bind(MAP_OUTSIDE);
}
.map-canvas {
  position: relative;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}
.map-canvas canvas {
  display: block;
  cursor: pointer;
}
.map-side {
  width: 220px;
  flex: none;
  padding: 12px 14px;
  overflow-y: auto;
  background: var(--iini-card);
  font-size: 12px;
  line-height: 1.8;
}
.map-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.map-title {
  font-weight: 600;
  font-size: 14px;
}
.map-note {
  color: var(--iini-text-muted);
  margin-bottom: 4px;
}
.legend-title {
  font-weight: 700;
  color: var(--iini-text-strong);
  margin-top: 4px;
}
.legend-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.mark {
  width: 14px;
  height: 14px;
  flex: none;
}
/* 白色箭頭放在地圖底色上，淺色主題的白底面板才看得到 */
.mark--me {
  position: relative;
  background: v-bind(MAP_OUTSIDE);
  border-radius: 3px;
}
.mark--me::after {
  content: '';
  position: absolute;
  inset: 2px;
  background: #ffffff;
  clip-path: polygon(50% 0, 100% 100%, 50% 75%, 0 100%);
}
/* 深色描邊：淺色主題的白底面板上黃框才看得到 */
.mark--task {
  border: 2px solid v-bind(TASK);
  border-radius: 2px;
  outline: 1px solid v-bind(MAP_OUTSIDE);
}
.mark--peer {
  width: 8px;
  height: 8px;
  margin: 0 3px;
  border-radius: 50%;
  background: v-bind(PEER);
}
.mark--home {
  width: 10px;
  height: 10px;
  margin: 0 2px;
  border-radius: 3px;
  background: #d6c3a1;
  border: 2px solid #78716c;
}
.mark--costco {
  width: 10px;
  height: 10px;
  margin: 0 2px;
  border-radius: 3px;
  background: #14532d;
  border: 2px solid #4ade80;
}
.map-quick-spots {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 4px 0 8px;
}
.card {
  position: absolute;
  background: var(--iini-card);
  border-radius: 8px;
  padding: 8px 10px;
  box-shadow: 0 4px 14px var(--iini-shadow);
  font-size: 13px;
}
.card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.card-key {
  font-family: monospace;
  font-size: 12px;
  color: var(--iini-text-key);
}
.card-summary {
  font-weight: 600;
  margin: 2px 0 6px;
}
.card-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}
</style>

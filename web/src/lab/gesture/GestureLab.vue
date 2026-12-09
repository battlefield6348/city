<script setup lang="ts">
// S229 鏡頭手勢測試頁（/gesture-lab，不在導覽列）：確認網路攝影機即時辨識「食指在空中畫圖形」準不準、延遲能不能接受，之後才接進 3D 城市。
// 影像只在本機跑 MediaPipe HandLandmarker，不上傳；wasm 與模型自架在 public/mediapipe/（內網部署不依賴外部 CDN）。
import { NButton, NTag } from 'naive-ui';
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue';
import type { HandLandmarker } from '@mediapipe/tasks-vision';

import PageHeading from '@/components/PageHeading.vue';
import { isTap, recognize, type SpellShape } from '@/city/spells/recognizer';
import { initialTrailState, stepTrail, type HandPose, type TrailPoint } from './handTrail';

/** 軌跡點（畫面高度＝1）換成辨識器吃的像素單位：辨識器的「點一下」門檻是像素（約 24），這裡當作 600 像素高的畫面 */
const RECOGNIZE_SCALE = 600;
const HISTORY_MAX = 30;
const BASE = import.meta.env.BASE_URL;

const SHAPE_LABEL: Record<SpellShape, string> = { line: '直線', circle: '圓圈', zigzag: '閃電（Z 字）', triangle: '三角形', star: '星星', spiral: '螺旋', diamond: '菱形', infinity: '∞', shield: '盾牌', heart: '愛心', cee: 'C', uncee: '反向 C' };
const POSE_LABEL: Record<HandPose, string> = { point: '伸食指（畫筆落下）', fist: '握拳', other: '其他手勢（畫筆抬起）', none: '沒看到手' };

type Phase = 'idle' | 'loading' | 'running' | 'error';
interface Attempt {
  id: number;
  at: string;
  label: string;
  score: number;
  points: TrailPoint[];
  ms: number;
}

const secure = window.isSecureContext;
const origin = window.location.origin;
const phase = ref<Phase>('idle');
const errorKind = ref<'denied' | 'nocam' | 'busy' | 'model' | 'other' | null>(null);
const errorDetail = ref('');
const pose = ref<HandPose>('none');
const penDown = ref(false);
const inferMs = ref(0);
const fps = ref(0);
const last = ref<Attempt | null>(null);
const history = ref<Attempt[]>([]);

const video = ref<HTMLVideoElement | null>(null);
const canvas = ref<HTMLCanvasElement | null>(null);
const landmarker = shallowRef<HandLandmarker | null>(null);
let connections: { start: number; end: number }[] = [];
let stream: MediaStream | null = null;
let raf = 0;
let trail = initialTrailState();
let lastVideoTime = -1;
let nextId = 1;
const inferSamples: number[] = [];
const frameTimes: number[] = [];

const aspect = computed(() => (video.value && video.value.videoHeight ? video.value.videoWidth / video.value.videoHeight : 4 / 3));

async function start() {
  if (!secure) return;
  phase.value = 'loading';
  errorKind.value = null;
  errorDetail.value = '';
  try {
    if (!landmarker.value) {
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
      connections = HandLandmarker.HAND_CONNECTIONS;
      const fileset = await FilesetResolver.forVisionTasks(`${BASE}mediapipe/wasm`);
      landmarker.value = await HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: `${BASE}mediapipe/hand_landmarker.task`, delegate: 'GPU' },
        runningMode: 'VIDEO',
        numHands: 1
      });
    }
  } catch (e) {
    fail('model', e);
    return;
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false });
  } catch (e) {
    const name = e instanceof DOMException ? e.name : '';
    fail(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'nocam' : name === 'NotReadableError' ? 'busy' : 'other', e);
    return;
  }
  const v = video.value!;
  v.srcObject = stream;
  await v.play();
  trail = initialTrailState();
  lastVideoTime = -1;
  phase.value = 'running';
  raf = requestAnimationFrame(loop);
}

function fail(kind: NonNullable<typeof errorKind.value>, e: unknown) {
  errorKind.value = kind;
  errorDetail.value = e instanceof Error ? `${e.name}：${e.message}` : String(e);
  stop();
  phase.value = 'error';
}

function stop() {
  cancelAnimationFrame(raf);
  raf = 0;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  if (video.value) video.value.srcObject = null;
  if (phase.value === 'running') phase.value = 'idle';
  pose.value = 'none';
  penDown.value = false;
}

function loop() {
  raf = requestAnimationFrame(loop);
  const v = video.value;
  const lm = landmarker.value;
  if (!v || !lm || v.readyState < 2 || v.currentTime === lastVideoTime) return;
  lastVideoTime = v.currentTime;
  const now = performance.now();
  const t0 = performance.now();
  const result = lm.detectForVideo(v, now);
  record(inferSamples, performance.now() - t0);
  record(frameTimes, now);
  inferMs.value = inferSamples.reduce((a, b) => a + b, 0) / inferSamples.length;
  if (frameTimes.length > 1) fps.value = ((frameTimes.length - 1) * 1000) / (frameTimes[frameTimes.length - 1]! - frameTimes[0]!);

  const hand = result.landmarks[0] ?? null;
  const r = stepTrail(trail, hand, now, { aspect: aspect.value });
  trail = r.state;
  pose.value = trail.pose;
  penDown.value = trail.penDown;
  if (r.event?.type === 'end') finishStroke(r.event.points);
  draw(hand);
}

function record(buf: number[], value: number) {
  buf.push(value);
  if (buf.length > 30) buf.shift();
}

function finishStroke(points: TrailPoint[]) {
  const scaled = points.map((p) => ({ x: p.x * RECOGNIZE_SCALE, y: p.y * RECOGNIZE_SCALE }));
  const ms = points.length > 1 ? points[points.length - 1]!.t - points[0]!.t : 0;
  let label: string;
  let score = 0;
  if (isTap(scaled)) label = '點一下';
  else {
    const res = recognize(scaled);
    score = res.score;
    label = res.shape ? SHAPE_LABEL[res.shape] : '認不出來';
  }
  const attempt: Attempt = { id: nextId++, at: new Date().toLocaleTimeString('zh-TW', { hour12: false }), label, score, points, ms };
  last.value = attempt;
  history.value = [attempt, ...history.value].slice(0, HISTORY_MAX);
}

// 滑鼠畫板（使用者 2026-12-08 還不能測鏡頭、想先用滑鼠測）：按住左鍵畫、放開辨識，座標同樣換成畫面高度＝1
const pad = ref<HTMLCanvasElement | null>(null);
let padPoints: TrailPoint[] | null = null;

function padPoint(e: PointerEvent): TrailPoint {
  const r = pad.value!.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.height, y: (e.clientY - r.top) / r.height, t: performance.now() };
}

function padDown(e: PointerEvent) {
  const c = pad.value;
  if (!c || e.button !== 0) return;
  c.setPointerCapture(e.pointerId);
  const r = c.getBoundingClientRect();
  c.width = r.width;
  c.height = r.height;
  padPoints = [padPoint(e)];
}

function padMove(e: PointerEvent) {
  const c = pad.value;
  if (!c || !padPoints) return;
  const p = padPoint(e);
  const prev = padPoints[padPoints.length - 1]!;
  padPoints.push(p);
  const ctx = c.getContext('2d')!;
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.shadowColor = '#ffb300';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(prev.x * c.height, prev.y * c.height);
  ctx.lineTo(p.x * c.height, p.y * c.height);
  ctx.stroke();
}

function padUp() {
  if (!padPoints) return;
  const points = padPoints;
  padPoints = null;
  finishStroke(points);
}

function draw(hand: { x: number; y: number }[] | null) {
  const c = canvas.value;
  const v = video.value;
  if (!c || !v) return;
  const w = v.videoWidth;
  const h = v.videoHeight;
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const ctx = c.getContext('2d')!;
  // 鏡頭畫面左右翻轉成照鏡子的樣子，跟軌跡的使用者視角一致
  ctx.save();
  ctx.translate(w, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(v, 0, 0, w, h);
  ctx.restore();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(0, 0, w, h);

  if (hand) {
    const px = (p: { x: number; y: number }) => [(1 - p.x) * w, p.y * h] as const;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 2;
    for (const { start, end } of connections) {
      const a = hand[start];
      const b = hand[end];
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(...px(a));
      ctx.lineTo(...px(b));
      ctx.stroke();
    }
    hand.forEach((p, i) => {
      ctx.fillStyle = i === 8 ? '#ffd54a' : '#4fc3f7';
      ctx.beginPath();
      ctx.arc(...px(p), i === 8 ? 6 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // 光痕：軌跡座標單位是畫面高度，兩軸都乘 h
  const pts = trail.points;
  if (pts.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#7cf3ff';
    ctx.shadowBlur = 18;
    for (const [width, color] of [[10, 'rgba(124, 243, 255, 0.45)'], [4, '#ffffff']] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(pts[0]!.x * h, pts[0]!.y * h);
      for (const p of pts) ctx.lineTo(p.x * h, p.y * h);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** 歷史紀錄的小縮圖：軌跡等比縮進 60×60 */
function thumb(points: TrailPoint[]): string {
  if (points.length < 2) return '';
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const size = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY, 1e-6);
  return points.map((p) => `${(4 + ((p.x - minX) / size) * 52).toFixed(1)},${(4 + ((p.y - minY) / size) * 52).toFixed(1)}`).join(' ');
}

onBeforeUnmount(() => {
  stop();
  landmarker.value?.close();
});
</script>

<template>
  <div class="gesture-lab">
    <page-heading title="鏡頭手勢測試">
      S229 畫符施法的第二種輸入：對著鏡頭伸出食指在空中畫，握拳結束一筆。影像只在這台電腦辨識，不會上傳。
      <template #actions>
        <n-button v-if="phase !== 'running'" type="primary" :disabled="!secure" :loading="phase === 'loading'" data-testid="gesture-start" @click="start">開啟鏡頭</n-button>
        <n-button v-else data-testid="gesture-stop" @click="stop">關閉鏡頭</n-button>
      </template>
    </page-heading>

    <div v-if="!secure" class="notice" data-testid="gesture-insecure">
      <strong>這個網址開不了鏡頭</strong>
      <p>瀏覽器只允許 https 或 localhost 的網頁使用網路攝影機，目前的網址是 <code>{{ origin }}</code>（http）。</p>
      <ul>
        <li>正式環境：請改用 https 網址開這一頁。</li>
        <li>開發測試：改用 <code>http://localhost:&lt;埠號&gt;</code> 開。</li>
        <li>只想暫時在這台電腦試：Chrome 打開 <code>chrome://flags/#unsafely-treat-insecure-origin-as-secure</code>，把 <code>{{ origin }}</code> 加進去後重開瀏覽器（只影響這台電腦）。</li>
      </ul>
    </div>

    <div v-else-if="phase === 'error'" class="notice" data-testid="gesture-error">
      <template v-if="errorKind === 'denied'">
        <strong>鏡頭權限被拒絕了</strong>
        <p>點網址列左邊的鎖頭或鏡頭圖示，把「攝影機」改成「允許」，再按「開啟鏡頭」。之前選過「封鎖」的話，瀏覽器不會再跳出詢問，一定要從這裡改。</p>
      </template>
      <template v-else-if="errorKind === 'nocam'">
        <strong>找不到網路攝影機</strong>
        <p>確認鏡頭有接上、系統的隱私權設定允許瀏覽器使用攝影機。</p>
      </template>
      <template v-else-if="errorKind === 'busy'">
        <strong>鏡頭被別的程式佔用</strong>
        <p>關掉正在用鏡頭的程式（視訊會議、另一個分頁）再試一次。</p>
      </template>
      <template v-else-if="errorKind === 'model'">
        <strong>手部辨識模型載入失敗</strong>
        <p>模型與 wasm 放在網站的 <code>/mediapipe/</code>，請確認部署時有一起帶上。</p>
      </template>
      <template v-else>
        <strong>開啟鏡頭失敗</strong>
      </template>
      <p class="detail">{{ errorDetail }}</p>
    </div>

    <div class="body">
      <div class="stage">
        <video ref="video" class="video" playsinline muted />
        <canvas v-show="phase === 'running'" ref="canvas" class="canvas" data-testid="gesture-canvas" />
        <div v-if="phase !== 'running'" class="placeholder">
          {{ phase === 'loading' ? '載入手部辨識模型、開啟鏡頭中…' : '按「開啟鏡頭」開始' }}
        </div>
      </div>

      <aside class="side">
        <section class="card">
          <div class="row"><span class="k">手勢</span><n-tag :type="pose === 'point' ? 'success' : pose === 'fist' ? 'warning' : 'default'" size="small" data-testid="gesture-pose">{{ POSE_LABEL[pose] }}</n-tag></div>
          <div class="row"><span class="k">畫筆</span><span>{{ penDown ? '落下' : '抬起' }}</span></div>
          <div class="row"><span class="k">每幀推論</span><span data-testid="gesture-ms">{{ phase === 'running' ? `${inferMs.toFixed(1)} ms` : '—' }}</span></div>
          <div class="row"><span class="k">FPS</span><span>{{ phase === 'running' ? fps.toFixed(0) : '—' }}</span></div>
        </section>

        <section class="card">
          <div class="k">上一筆結果</div>
          <div v-if="last" class="result" data-testid="gesture-result">
            <span class="shape">{{ last.label }}</span>
            <span class="score">分數 {{ last.score.toFixed(2) }}</span>
            <span class="meta">{{ last.points.length }} 點、{{ (last.ms / 1000).toFixed(1)}} 秒</span>
          </div>
          <div v-else class="muted">還沒畫</div>
        </section>

        <section class="card help">
          <div class="k">怎麼畫</div>
          <ol>
            <li>只伸出食指（其他手指握起來）＝畫筆落下</li>
            <li>張開手掌＝筆暫時抬起，這一筆還沒結束</li>
            <li>握拳＝結束這一筆，右邊出現辨識結果</li>
          </ol>
          <p class="muted">可畫：直線、圓圈、閃電（Z 字）、三角形、星星；很短的一筆算「點一下」。</p>
        </section>
      </aside>
    </div>

    <section class="card mouse-pad">
      <div class="k">滑鼠畫板（不用開鏡頭）</div>
      <p class="muted">按住左鍵畫一筆，放開就辨識，結果顯示在上面的「上一筆結果」與下面的歷史紀錄。</p>
      <canvas ref="pad" class="pad" data-testid="gesture-mouse-pad" @pointerdown="padDown" @pointermove="padMove" @pointerup="padUp" @pointercancel="padUp" />
    </section>

    <section class="history">
      <div class="history-head">
        <span class="k">歷史紀錄（最近 {{ HISTORY_MAX }} 筆）</span>
        <n-button v-if="history.length" size="tiny" quaternary @click="history = []">清除</n-button>
      </div>
      <div v-if="!history.length" class="muted">還沒有紀錄</div>
      <ul v-else class="history-list">
        <li v-for="a in history" :key="a.id" class="history-item">
          <svg viewBox="0 0 60 60" width="60" height="60"><polyline :points="thumb(a.points)" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" /></svg>
          <div>
            <div class="shape">{{ a.label }}</div>
            <div class="muted">分數 {{ a.score.toFixed(2) }}・{{ a.points.length }} 點・{{ a.at }}</div>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.gesture-lab { max-width: 1200px; margin: 0 auto; }
.notice { border: 1px solid var(--iini-border); border-left: 4px solid var(--iini-accent); background: var(--iini-card); border-radius: 6px; padding: 12px 16px; margin-bottom: 12px; }
.notice p, .notice ul { margin: 6px 0 0; }
.notice .detail { color: var(--iini-text-muted); font-size: 12px; }
.notice code { background: var(--iini-sunken); padding: 0 4px; border-radius: 3px; }
.body { display: flex; gap: 16px; align-items: flex-start; flex-wrap: wrap; }
.stage { position: relative; flex: 1 1 560px; aspect-ratio: 4 / 3; max-width: 800px; background: var(--iini-sunken); border: 1px solid var(--iini-border); border-radius: 8px; overflow: hidden; }
.video { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; } /* 不能 display:none，部分瀏覽器會停止解碼影格 */
.canvas { width: 100%; height: 100%; object-fit: contain; display: block; }
.placeholder { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: var(--iini-text-muted); }
.side { flex: 0 1 300px; display: flex; flex-direction: column; gap: 12px; min-width: 240px; }
.card { background: var(--iini-card); border: 1px solid var(--iini-border); border-radius: 8px; padding: 10px 14px; }
.row { display: flex; justify-content: space-between; align-items: center; padding: 3px 0; }
.k { color: var(--iini-text-muted); font-size: 12px; }
.muted { color: var(--iini-text-muted); font-size: 12px; }
.result { display: flex; flex-direction: column; gap: 2px; margin-top: 4px; }
.result .shape { font-size: 22px; font-weight: 600; color: var(--iini-text-strong); }
.score, .meta { font-size: 13px; }
.help ol { margin: 6px 0; padding-left: 20px; font-size: 13px; }
.help p { margin: 0; }
.mouse-pad { margin-top: 16px; }
.pad { display: block; width: 100%; max-width: 800px; aspect-ratio: 4 / 3; margin-top: 8px; background: #14122a; border-radius: 8px; cursor: crosshair; touch-action: none; }
.history { margin-top: 16px; }
.history-head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.history-list { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 8px; }
.history-item { display: flex; gap: 10px; align-items: center; background: var(--iini-card); border: 1px solid var(--iini-border); border-radius: 8px; padding: 6px 10px; color: var(--iini-accent); }
.history-item .shape { color: var(--iini-text-strong); font-weight: 600; }
</style>

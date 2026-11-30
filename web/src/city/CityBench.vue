<script setup lang="ts">
// 效能基準面板（S209）：網址帶 ?bench 時跑固定情境、量完把結果列在左上角，可以下載或複製 JSON。
// 只在開發環境或建置時 VITE_BENCH=on 出現（CityView 判斷）。結果也放在 window.__cityBench 給 tools/bench-city.mjs 讀。
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { copyText } from '@/clipboard';
import { parseClock } from './atmosphere';
import { parseSeason } from './season';
import { BenchAborted, parseScenarios, runBench, type BenchReport, type BenchTarget, type BenchWeather } from './bench';

const props = defineProps<{ scene: BenchTarget; query: Record<string, unknown>; view2d: boolean }>();

const step = ref('等城市載完');
const report = ref<BenchReport | null>(null);
const error = ref('');
const copied = ref('');
// 離開城市頁時中止，不再碰已經收掉的場景、也不留按住的鍵
const abort = new AbortController();
onBeforeUnmount(() => abort.abort());
type BenchWindow = { __cityBench?: BenchReport; __cityBenchError?: string };

function fail(message: string) {
  error.value = message;
  (window as unknown as BenchWindow).__cityBenchError = message; // tools/bench-city.mjs 看到就不再等
}

function text(key: string): string | null {
  const v = props.query[key];
  return typeof v === 'string' ? v : null;
}

/** 秒數參數；沒給或看不懂用預設（`Number(null)` 是 0，不先擋的話沒給就變成量 0 秒） */
function seconds(key: string, fallback: number): number {
  const t = text(key);
  const n = t === null || t.trim() === '' ? NaN : Number(t);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

const WEATHERS: readonly BenchWeather[] = ['clear', 'rain', 'snow'];

onMounted(async () => {
  const scenarios = parseScenarios(text('bench') ?? '');
  if (!scenarios) {
    fail('?bench= 看不懂：要寫 all，或逗號分開的「模式-地點」，例如 3d-center,2d-center（模式 3d／2d，地點 orbit／center／home）');
    return;
  }
  const weather = text('weather');
  try {
    const r = await runBench(
      props.scene,
      {
        scenarios,
        season: parseSeason(text('season') ?? '') ?? 'summer',
        minute: parseClock(text('time') ?? '') ?? 720,
        weather: WEATHERS.find((w) => w === weather) ?? null,
        warmupMs: seconds('warmup', 3) * 1000,
        sampleMs: seconds('sample', 10) * 1000,
        soakS: seconds('soak', 0)
      },
      props.view2d,
      (s) => (step.value = s),
      abort.signal
    );
    report.value = r;
    (window as unknown as BenchWindow).__cityBench = r;
  } catch (e) {
    if (!(e instanceof BenchAborted)) fail(e instanceof Error ? e.message : String(e));
  }
});

function json(): string {
  return JSON.stringify(report.value, null, 2);
}

function download() {
  const url = URL.createObjectURL(new Blob([json()], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `city-bench-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '')}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

async function copy() {
  copied.value = (await copyText(json())) ? '已複製' : '複製失敗，請改用下載';
}
</script>

<template>
  <div class="bench" data-testid="city-bench">
    <strong>效能基準</strong>
    <p v-if="error" class="bench-error">{{ error }}</p>
    <p v-else-if="!report">量測中：{{ step }}（不要動滑鼠鍵盤、不要切分頁）</p>
    <template v-else>
      <p>
        載入 {{ report.loadMs }} ms · {{ report.env.gpu ?? '顯示卡名稱拿不到' }} · {{ report.env.width }}×{{ report.env.height }} @{{ report.env.dpr }}x
      </p>
      <table>
        <thead>
          <tr><th>情境</th><th>FPS</th><th>每格 P50／P95 ms</th><th>模擬 ms</th><th>繪製 ms</th><th>繪製呼叫</th><th>三角形</th></tr>
        </thead>
        <tbody>
          <tr v-for="r in report.results" :key="`${r.scenario.view}-${r.scenario.place}`">
            <td>{{ r.scenario.view }} {{ r.scenario.place }}</td>
            <template v-if="r.skipped"><td colspan="6">略過：{{ r.skipped }}</td></template>
            <template v-else>
              <td>{{ r.fps }}</td>
              <td>{{ r.frameMs.p50 }}／{{ r.frameMs.p95 }}</td>
              <td>{{ r.simMs.p50 }}</td>
              <td>{{ r.renderMs.p50 }}</td>
              <td>{{ r.calls.p50 }}</td>
              <td>{{ Math.round(r.triangles.p50 / 1000) }}k</td>
            </template>
          </tr>
        </tbody>
      </table>
      <p v-for="n in report.notes" :key="n">{{ n }}</p>
      <div class="bench-actions">
        <button type="button" @click="download">下載 JSON</button>
        <button type="button" @click="copy">複製 JSON</button>
        <span>{{ copied }}</span>
      </div>
    </template>
  </div>
</template>

<style scoped>
.bench {
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 40;
  max-width: min(720px, calc(100% - 24px));
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(16, 16, 20, 0.88);
  color: #f4f4f5;
  font: 12px/1.5 ui-monospace, monospace;
}
.bench p {
  margin: 4px 0;
}
.bench-error {
  color: #fca5a5;
}
.bench table {
  border-collapse: collapse;
  margin: 6px 0;
}
.bench th,
.bench td {
  padding: 2px 8px;
  text-align: right;
  white-space: nowrap;
}
.bench th:first-child,
.bench td:first-child {
  text-align: left;
}
.bench-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}
.bench-actions button {
  font: inherit;
  padding: 2px 8px;
}
</style>

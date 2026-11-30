// 效能基準（S209）：開發用的量測器與固定情境，給 Retro 2.5D 重製前後比較（規格 docs/designs/2026-11-30-city-retro-25d.md）。
// 只在開發環境或建置時帶 VITE_BENCH=on 才會啟用（CityView 看網址 ?bench）；統計是純函式（bench.test.ts）。
// 量得到的：每格間隔（FPS、P50、P95）、模擬與繪製各花多少 JS 時間、繪製呼叫、三角形、幾何與貼圖數、著色器程式數、JS 記憶體（只有 Chromium）。
// 量不到的：GPU 負載與顯示卡記憶體（瀏覽器不提供），不填。
import type * as THREE from 'three';
import { onlySeason, weatherAt, type Season } from './season';
import type { RetroCamParams } from './retro/camera';
import type { RetroArtMode } from './retro/look';

/** 3d、2d 是現有兩種；tilt、shear 是 Retro 2.5D 樣板的兩種鏡頭（S210） */
export type BenchView = '3d' | '2d' | 'tilt' | 'shear' | 'a' | 'b';
/** orbit 俯瞰、center 城中心走路、home 住家門口走路、block 測試街區（蓋好的樓最多那個街區的南側人行道，S211） */
export type BenchPlace = 'orbit' | 'center' | 'home' | 'block';
export type BenchScenario = { view: BenchView; place: BenchPlace };
export type BenchWeather = 'clear' | 'rain' | 'snow';

const VIEWS: readonly BenchView[] = ['3d', '2d', 'tilt', 'shear', 'a', 'b'];
const PLACES: readonly BenchPlace[] = ['orbit', 'center', 'home', 'block'];
/** `all`：現有兩種模式的基準（3d、2d × 三個地點） */
export const ALL_SCENARIOS: BenchScenario[] = (['orbit', 'center', 'home'] as const).flatMap((place) => (['3d', '2d'] as const).map((view) => ({ view, place })));
/** `retro`：測試街區的 3D、2D、Retro shear（S210 原本的樣子）、方案 A、方案 B 一起比（S211；tilt 使用者沒選，不放） */
export const RETRO_SCENARIOS: BenchScenario[] = (['3d', '2d', 'shear', 'a', 'b'] as const).map((view) => ({ view, place: 'block' }));

/** `?bench=` 的值：空的或 all 是現有兩種模式的全部情境、retro 是城中心四種畫面，否則是逗號分開的「模式-地點」（例如 `3d-center,tilt-center`）；有一個認不得回 null。 */
export function parseScenarios(text: string): BenchScenario[] | null {
  const t = text.trim();
  if (t === '' || t === 'all' || t === '1') return ALL_SCENARIOS;
  if (t === 'retro') return RETRO_SCENARIOS;
  const out: BenchScenario[] = [];
  for (const part of t.split(',')) {
    const [view, place] = part.trim().split('-') as [BenchView, BenchPlace];
    if (!VIEWS.includes(view) || !PLACES.includes(place)) return null;
    if (view !== '3d' && view !== '2d' && place === 'orbit') return null; // Retro 只在走路時接管畫面，俯瞰量到的其實是 3D
    out.push({ view, place });
  }
  return out;
}

/** 已排序陣列的百分位數（最近排名法）；空陣列回 0。 */
export function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[i]!;
}

export type Spread = { mean: number; p50: number; p95: number; max: number };

/** 一串數字的平均、P50、P95、最大（小數兩位）。 */
export function spread(values: readonly number[]): Spread {
  const sorted = [...values].sort((a, b) => a - b);
  const r = (n: number) => Math.round(n * 100) / 100;
  const mean = sorted.length ? sorted.reduce((a, b) => a + b, 0) / sorted.length : 0;
  return { mean: r(mean), p50: r(percentile(sorted, 50)), p95: r(percentile(sorted, 95)), max: r(sorted[sorted.length - 1] ?? 0) };
}

/**
 * 固定天氣用的遊戲時間：天氣是 `weatherAt(季節, 日, 分)` 算出來的（固定時鐘時遊戲日是 0），
 * 從 `from` 分往後找第一個符合的分鐘（晴＝不下雨不下雪、雨＝雨量 ≥ 0.5、雪＝雪量 ≥ 0.5），一整天都沒有回 null。
 * 不另做天氣規則：只是挑時間，天氣照共用公式。
 */
export function minuteForWeather(season: Season, weather: BenchWeather, from: number): number | null {
  const w = onlySeason(season);
  for (let k = 0; k < 1440; k++) {
    const m = (from + k) % 1440;
    const now = weatherAt(w, 0, m);
    if (weather === 'clear' ? now.rain === 0 && now.snow === 0 : now[weather] >= 0.5) return m;
  }
  return null;
}

export type FrameSample = { frameMs: number; simMs: number; renderMs: number; calls: number; triangles: number };

/**
 * 掛在 CityScene 畫面迴圈上的量測器：每格開頭 `frameStart`、開始畫之前 `renderStart`、畫完 `frameEnd`。
 * `renderer.info` 預設每次 render 都歸零，2D 一格會畫好幾次，只會量到最後一次；這裡關掉自動歸零、每格自己歸零。
 */
export class BenchProbe {
  readonly samples: FrameSample[] = [];
  private t0 = 0;
  private t1 = 0;
  private last = 0;
  private readonly autoReset: boolean;

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    this.autoReset = renderer.info.autoReset;
    renderer.info.autoReset = false;
  }

  frameStart(now: number) {
    this.renderer.info.reset();
    this.t0 = now;
  }

  renderStart() {
    this.t1 = performance.now();
  }

  frameEnd() {
    const end = performance.now();
    // 第一格沒有上一格可以比，只記開始時間
    if (this.last > 0) {
      const r = this.renderer.info.render;
      this.samples.push({ frameMs: this.t0 - this.last, simMs: this.t1 - this.t0, renderMs: end - this.t1, calls: r.calls, triangles: r.triangles });
    }
    this.last = this.t0;
  }

  detach() {
    this.renderer.info.autoReset = this.autoReset;
  }
}

export type BenchResult = {
  scenario: BenchScenario;
  skipped?: string;
  frames: number;
  fps: number;
  frameMs: Spread;
  simMs: Spread;
  renderMs: Spread;
  calls: Spread;
  triangles: Spread;
  /** 切到這個情境（換模式＋進城）花的毫秒，含第一格 */
  switchMs: number;
  /** 量測期間走路路線最遠離起點多遠（世界單位；確認真的有走，俯瞰是 null） */
  walked: number | null;
  geometries: number;
  textures: number;
  programs: number;
  heapMB: number | null;
};

/** 一個情境量到的每格資料整理成結果。 */
export function summarize(scenario: BenchScenario, samples: readonly FrameSample[], extra: Pick<BenchResult, 'switchMs' | 'walked' | 'geometries' | 'textures' | 'programs' | 'heapMB'>): BenchResult {
  const of = (key: keyof FrameSample) => spread(samples.map((s) => s[key]));
  const total = samples.reduce((a, s) => a + s.frameMs, 0);
  return {
    scenario,
    frames: samples.length,
    fps: total > 0 ? Math.round((samples.length * 10000) / total) / 10 : 0,
    frameMs: of('frameMs'),
    simMs: of('simMs'),
    renderMs: of('renderMs'),
    calls: of('calls'),
    triangles: of('triangles'),
    ...extra
  };
}

/** 量測前的時間與季節覆寫、是不是在走路、畫面模式 */
export type BenchState = { minute: number | null; season: Season | null; walking: boolean; view2d: boolean; retro: RetroCamParams | null; art: RetroArtMode };

/** 給量測器用的場景介面（CityScene 實作；不直接 import CityScene，免得互相引用）。 */
export interface BenchTarget {
  benchReady(): boolean;
  benchGo(place: BenchPlace): boolean;
  benchView(view: BenchView): void;
  setClockOverride(minute: number | null): void;
  setSeasonOverride(s: Season | null): void;
  startBench(): BenchProbe;
  stopBench(): void;
  benchRenderer(): THREE.WebGLRenderer;
  /** 量測前的樣子（量完 `benchRestore` 照它還原） */
  benchSnapshot(): BenchState;
  benchRestore(s: BenchState): void;
  player(): { x: number; z: number } | null;
}

export type BenchOptions = {
  scenarios: BenchScenario[];
  season: Season;
  /** 固定的遊戲分鐘（`?time=`），沒給是 12:00 */
  minute: number;
  weather: BenchWeather | null;
  warmupMs: number;
  sampleMs: number;
  /** 長時間運行：最後在第一個情境多跑幾秒、每 10 秒記一次資源數量（0 是不跑） */
  soakS: number;
};

export type BenchReport = {
  startedAt: string;
  /** 開頁面到城市載完（模型都載好、城市建好）的毫秒 */
  loadMs: number;
  env: { userAgent: string; gpu: string | null; dpr: number; width: number; height: number };
  conditions: { season: Season; minute: number; weather: BenchWeather | null; warmupMs: number; sampleMs: number };
  results: BenchResult[];
  soak: { atS: number; geometries: number; textures: number; programs: number; heapMB: number | null }[];
  notes: string[];
};

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

function heapMB(): number | null {
  const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
  return m ? Math.round((m.usedJSHeapSize / 1048576) * 10) / 10 : null;
}

function gpuName(renderer: THREE.WebGLRenderer): string | null {
  const gl = renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : null;
}

function resources(renderer: THREE.WebGLRenderer) {
  const info = renderer.info;
  return { geometries: info.memory.geometries, textures: info.memory.textures, programs: info.programs?.length ?? 0, heapMB: heapMB() };
}

/** 模擬按下／放開一個鍵（走路情境用：前半段按住 W 往前、後半段按住 S 退回來，每台電腦走同一段）。 */
function holdKey(code: string, down: boolean) {
  window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
}

/** 量測被中止（離開城市頁）：後面的步驟都不做、也不再碰場景 */
export class BenchAborted extends Error {}

/**
 * 跑完整套情境。結束後還原成量測前的樣子（`benchSnapshot`：畫面模式、網址 `?time=`／`?season=` 設的覆寫、本來在俯瞰就回俯瞰）。
 * `signal` 中止時（CityView 卸載）只放開按住的鍵就停，不再碰已經收掉的場景。
 */
export async function runBench(scene: BenchTarget, opts: BenchOptions, onStep?: (text: string) => void, signal?: AbortSignal): Promise<BenchReport> {
  const live = async (p: Promise<void>) => {
    await p;
    if (signal?.aborted) throw new BenchAborted('量測中止');
  };
  const notes: string[] = [];
  while (!scene.benchReady()) await live(wait(250));
  const loadMs = Math.round(performance.now());
  const renderer = scene.benchRenderer();
  const before = scene.benchSnapshot();
  let minute = opts.minute;
  if (opts.weather) {
    const m = minuteForWeather(opts.season, opts.weather, opts.minute);
    if (m === null) notes.push(`${opts.season} 一整天都找不到「${opts.weather}」，照 ${opts.minute} 分量`);
    else minute = m;
  }
  const results: BenchResult[] = [];
  const soak: BenchReport['soak'] = [];
  const held = new Set<string>();
  const hold = (code: string, down: boolean) => {
    holdKey(code, down);
    if (down) held.add(code);
    else held.delete(code);
  };
  try {
    scene.setSeasonOverride(opts.season);
    scene.setClockOverride(minute);
    await live(wait(500));
    for (const scenario of opts.scenarios) {
      onStep?.(`${scenario.view} ${scenario.place}`);
      const t = performance.now();
      scene.benchView(scenario.view);
      if (!scene.benchGo(scenario.place)) {
        results.push({ ...summarize(scenario, [], { switchMs: 0, walked: null, ...resources(renderer) }), skipped: '進不去（遊玩模式沒開、城市沒有這個地點，或正在搭 Hop）' });
        continue;
      }
      await live(nextFrame());
      await live(nextFrame());
      const switchMs = Math.round(performance.now() - t);
      await live(wait(opts.warmupMs));
      const walking = scenario.place !== 'orbit';
      // 進城的鏡頭飛行還沒結束時 player() 是 null，走路距離會量不到：最多再等 5 秒
      for (let k = 0; walking && !scene.player() && k < 20; k++) await live(wait(250));
      const probe = scene.startBench();
      const start = scene.player();
      let walked = 0;
      const track = () => {
        const p = scene.player();
        if (start && p) walked = Math.max(walked, Math.hypot(p.x - start.x, p.z - start.z));
      };
      if (walking) hold('KeyW', true);
      await live(wait(opts.sampleMs / 2));
      track();
      if (walking) {
        hold('KeyW', false);
        hold('KeyS', true);
      }
      await live(wait(opts.sampleMs / 2));
      if (walking) hold('KeyS', false);
      track();
      const samples = [...probe.samples];
      scene.stopBench();
      results.push(summarize(scenario, samples, { switchMs, walked: walking ? Math.round(walked * 100) / 100 : null, ...resources(renderer) }));
    }
    if (opts.soakS > 0 && opts.scenarios[0]) {
      onStep?.('長時間運行');
      scene.benchView(opts.scenarios[0].view);
      scene.benchGo(opts.scenarios[0].place);
      for (let s = 0; s <= opts.soakS; s += 10) {
        soak.push({ atS: s, ...resources(renderer) });
        if (s < opts.soakS) await live(wait(10_000));
      }
    }
  } finally {
    for (const code of held) holdKey(code, false);
    if (!signal?.aborted) {
      scene.stopBench();
      scene.benchRestore(before);
    }
  }
  const canvas = renderer.domElement;
  return {
    startedAt: new Date().toISOString(),
    loadMs,
    env: { userAgent: navigator.userAgent, gpu: gpuName(renderer), dpr: window.devicePixelRatio, width: canvas.clientWidth, height: canvas.clientHeight },
    conditions: { season: opts.season, minute, weather: opts.weather, warmupMs: opts.warmupMs, sampleMs: opts.sampleMs },
    results,
    soak,
    notes
  };
}

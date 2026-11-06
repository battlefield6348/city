// 多人競賽（S88-4）的狀態與同步：CityView 把收到的城市訊息交給 receive、每次送狀態前呼叫 tick 拿要帶的 rc／rp。
// 規則與驗證在 raceSync.ts（純函式）；這裡管「我是主持人、我報名了哪場、開跑了沒、成績表」。
// 不發車（使用者 2026-11-06）：開始時在那條賽道上開著車的人，車移到起跑格；沒開過來的這場不參加。
import { computed, ref, shallowRef, type Ref } from 'vue';
import type { CityScene } from './CityScene';
import { COUNTDOWN_MS, hostStep, lobby, packRace, parseRace, parseRacer, standings, type RaceWire, type RacerWire, type Standing } from './raceSync';

interface Hosting {
  i: string;
  tr: number;
  n: number;
  ph: 'l' | 'r' | 'd';
  c: number[];
  goAt: number | null; // 開跑時間（performance.now 毫秒）
  endAt: number | null;
  p: Standing[];
}
/** 收到的比賽（照主持人的連線編號）；at 是收到的時間，換算起跑時間用。 */
interface Seen {
  host: number;
  w: RaceWire;
  at: number;
}
export interface RaceResult {
  tr: number;
  n: number;
  rows: Standing[];
}

export function useCityRace(deps: { scene: Ref<CityScene | null>; me: () => number | null; tracks: () => number; notify: (text: string) => void }) {
  const seen = shallowRef(new Map<number, Seen>()); // 每位主持人的比賽（含自己的）
  const racers = new Map<number, RacerWire>(); // 主持人收到的報名與進度（連線編號 → rp）
  const hosting = ref<Hosting | null>(null);
  const joined = ref<string | null>(null); // 報名了哪場（主持人自己也算）
  const started = ref(false); // 這場已經在起跑格上了
  const dismissed = ref(new Set<string>());
  const result = ref<RaceResult | null>(null);
  const now = ref(performance.now()); // 倒數、計時的畫面用，tick 時更新
  const ready = ref<number[]>([]); // 主持人看：報名的人裡哪些已經開車在賽道上

  const setSeen = (host: number, s: Seen | null) => {
    const m = new Map(seen.value);
    if (s) m.set(host, s);
    else m.delete(host);
    seen.value = m;
  };

  /** 自己報名的那場（主持人的或別人的）。 */
  const mine = computed(() => (joined.value ? ([...seen.value.values()].find((s) => s.w.i === joined.value) ?? null) : null));
  /** 邀請：別人發起、還在報名、沒按略過；自己沒在任何一場裡才顯示。 */
  const invite = computed(() => (joined.value ? null : ([...seen.value.values()].find((s) => s.w.ph === 'l' && s.host !== deps.me() && !dismissed.value.has(s.w.i)) ?? null)));

  /** 收到別人的城市狀態：帶 rc 就是他發起的比賽，帶 rp 是報名或進度（只有主持人用）。 */
  function receive(from: number, data: unknown) {
    const w = parseRace(data, deps.tracks());
    if (w) setSeen(from, { host: from, w, at: performance.now() });
    else if (seen.value.has(from)) setSeen(from, null);
    const rp = parseRacer(data);
    if (rp) racers.set(from, rp);
    else racers.delete(from);
  }

  /** 有人離開城市。 */
  function drop(from: number) {
    if (seen.value.has(from)) setSeen(from, null);
    racers.delete(from);
  }

  /** 發起（手機）：選第幾條賽道、幾圈。 */
  function host(tr: number, n: number) {
    const me = deps.me();
    if (me === null || hosting.value || joined.value) return;
    const i = `${me}-${Date.now().toString(36)}`;
    hosting.value = { i, tr, n, ph: 'l', c: [me], goAt: null, endAt: null, p: [] };
    joined.value = i;
  }

  /** 主持人按開始：名單裡已經在賽道上的人上起跑格（沒開過來的拿掉）。 */
  function start() {
    const h = hosting.value;
    const me = deps.me();
    if (!h || h.ph !== 'l' || me === null) return;
    const ready = h.c.filter((c) => (c === me ? deps.scene.value?.raceAt(h.tr) : racers.get(c)?.a === 1));
    if (!ready.includes(me)) return deps.notify('你要先開車到賽道上才能開始（汽車賽道開汽車、越野賽道騎機車）');
    hosting.value = { ...h, ph: 'r', c: ready, goAt: performance.now() + COUNTDOWN_MS };
  }

  /** 退出：主持人是取消整場，參賽者是自己退出。比賽中退出車留在原地。 */
  function leave() {
    if (started.value) deps.scene.value?.raceEnd();
    started.value = false;
    joined.value = null;
    hosting.value = null;
    result.value = null;
  }

  const join = (i: string) => {
    if (!hosting.value && !joined.value) joined.value = i;
  };
  const dismiss = (i: string) => (dismissed.value = new Set([...dismissed.value, i]));

  // 主持人這一格的比賽（報名名單、名次、結束），回傳要廣播的 rc
  function hostTick(t: number, me: number): RaceWire | null {
    const h = hosting.value;
    if (!h) return null;
    const mine = deps.scene.value?.raceProgress();
    const prog = new Map([...racers].filter(([, r]) => r.i === h.i));
    if (mine) prog.set(me, { i: h.i, l: mine.laps, g: mine.gate, ...(mine.finish !== null ? { f: Math.round(mine.finish) } : {}) });
    if (h.ph === 'l') {
      const c = lobby(h.c, me, [...prog.keys()].filter((c) => c !== me));
      if (c.join() !== h.c.join()) hosting.value = { ...h, c };
      const r = c.filter((x) => (x === me ? deps.scene.value?.raceAt(h.tr) : prog.get(x)?.a === 1));
      if (r.join() !== ready.value.join()) ready.value = r;
    } else if (h.ph === 'r') {
      const p = standings(h.c, prog);
      const step = hostStep(h, p, t);
      hosting.value = { ...h, p, endAt: step.endAt, ph: step.done ? 'd' : 'r' };
    }
    const x = hosting.value!;
    return { i: x.i, tr: x.tr, n: x.n, ph: x.ph, c: x.c, ...(x.goAt !== null && x.ph === 'r' ? { g: Math.round(x.goAt - t) } : {}), ...(x.endAt !== null && x.ph === 'r' ? { e: Math.max(0, Math.round(x.endAt - t)) } : {}), ...(x.p.length ? { p: x.p } : {}) };
  }

  /** 每次送狀態前：主持人更新比賽、參賽者上起跑格或收尾；回傳要放進狀態的 rc（主持人）、rp（報名了的人）。 */
  function tick(): { rc?: ReturnType<typeof packRace>; rp?: RacerWire } {
    const t = (now.value = performance.now());
    const me = deps.me();
    const scene = deps.scene.value;
    if (me === null || !scene) return {};
    const own = hostTick(t, me);
    if (own) setSeen(me, { host: me, w: own, at: t });
    else if (seen.value.has(me)) setSeen(me, null);
    const s = mine.value;
    if (joined.value && !s) {
      // 主持人離線或取消
      if (started.value) deps.notify('比賽結束：主持人離開或取消了');
      leave();
      return own ? { rc: packRace(own) } : {};
    }
    // 比賽中才上起跑格（結束後才收到的不算）；上不去就退出（主持人退出＝取消，不然每格都再試、一直跳提示）
    if (s && s.w.ph === 'r' && !started.value) {
      const slot = s.w.c.indexOf(me);
      if (slot < 0 || !scene.raceStart(s.w.tr, slot, s.at + (s.w.g ?? 0), s.w.n)) {
        deps.notify(slot < 0 ? '開始時你不在賽道上，這場沒參加到' : '你要開著車在賽道上才能參加（汽車賽道開汽車、越野賽道騎機車）');
        leave();
        return own && hosting.value ? { rc: packRace(own) } : {};
      }
      started.value = true;
    }
    if (s?.w.ph === 'd' && !result.value) result.value = { tr: s.w.tr, n: s.w.n, rows: s.w.p ?? [] };
    const out: { rc?: ReturnType<typeof packRace>; rp?: RacerWire } = own ? { rc: packRace(own) } : {};
    if (s && s.host !== me) {
      const p = scene.raceProgress();
      out.rp = p ? { i: s.w.i, l: p.laps, g: p.gate, ...(p.finish !== null ? { f: Math.round(p.finish) } : {}) } : { i: s.w.i, l: 0, g: 0, ...(scene.raceAt(s.w.tr) ? { a: 1 as const } : {}) };
    }
    return out;
  }

  /** 鍵盤（開車時滑鼠鎖著點不到按鈕）：有邀請時 Y 加入、N 略過；主持人報名中 Y 開始。有用到回 true。 */
  function key(yes: boolean): boolean {
    const inv = invite.value;
    if (inv) {
      if (yes) join(inv.w.i);
      else dismiss(inv.w.i);
      return true;
    }
    if (yes && result.value) {
      leave();
      return true;
    }
    if (yes && hosting.value?.ph === 'l') {
      start();
      return true;
    }
    return false;
  }
  /** 自己那場的開跑時間（performance.now 毫秒；報名中、結束後是 null）。 */
  const goAt = computed(() => (mine.value && mine.value.w.g !== undefined ? mine.value.at + mine.value.w.g : null));
  return { hosting, joined, started, invite, mine, result, now, ready, goAt, receive, drop, host, start, leave, join, dismiss, key, tick };
}

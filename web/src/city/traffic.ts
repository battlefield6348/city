import type { CityLayout } from './layout';
import { handlingOf, isPedaled, MOTO, MOTO_VARIANT, type Pose } from './drive';
import { ROAD } from './layout';
import { inTrench, inUnderNode, underpassesFor, type Underpass } from './underpass';

// 路上跑的車：純函式，不碰 Three.js。每段路兩條車道（靠右行駛），車在路段上沿車道直走，
// 到路口用二次貝茲曲線轉到相連的另一段路（隨機挑，不迴轉）；終點路口有紅綠燈時，不是綠燈就停在斑馬線前；
// 同車道跟前車保持距離；下一條車道的起點有車（或有車正轉進去）就在路口外等，路口裡不停車；
// 一個路口同時只讓一台車在裡面（交叉的車不會互相穿過）。車是環境：不擋人、不參與點擊與篩選。
// 被搶走的車（free）離開車流：停在原地或由玩家開，不算車道上的前車；停著的車、走路的人、正在開的車由場景當障礙傳進 stepTraffic。

// 紅綠燈週期（秒）：東西向綠 → 黃 → 紅，南北向反過來；全城同步（場景的燈號也用這裡算）
export const GREEN_SECONDS = 6;
export const YELLOW_SECONDS = 2;
export type SignalAxis = 'ew' | 'ns';
export type SignalColor = 'red' | 'yellow' | 'green';

/** t 秒時管 axis 方向的燈是什麼顏色。 */
export function signalColor(axis: SignalAxis, t: number): SignalColor {
  const half = GREEN_SECONDS + YELLOW_SECONDS;
  const cycle = half * 2;
  const k = ((t % cycle) + cycle) % cycle; // t 是負的也落在 0～cycle
  // 前半週期東西向放行，後半南北向
  const go = axis === 'ew' ? k < half : k >= half;
  if (!go) return 'red';
  return k % half < GREEN_SECONDS ? 'green' : 'yellow';
}

export const LANE_OFFSET = ROAD / 4; // 車道中心離路中心線多遠（路寬一半的一半）
export const CAR_SPEED = 3; // 單位/秒，約 40 公里/時
const FLAT_CAR_SPEED = 1.2; // 爆胎的車流車慢慢開
const CAR_ACCEL = 1.5; // 起步每秒加多少（S33：約 2 秒到全速）
const CAR_DECEL = 3; // 要停時每秒最多減多少：全速約 1.5 單位就煞得住
const PERSON_PATIENCE = 2; // 人擋在前面：先減速，讓超過這麼多秒就直接開過去（S33 使用者決定：人不能卡住車子）
const PERSON_AHEAD = 3; // 人在前方這麼遠就開始煞（全速煞停要 1.5，只看 AHEAD 1.6 的話來不及、車頭會撞上人）
const PERSON_GAP = 0.1; // 為人停車時車頭離人留多少
const CAR_GAP = 1.6; // 同車道前後兩車中心的最小距離（一台車約 1.2 長）
const CAR_HALF = 0.65; // 停車時車頭到車身中心
const REROUTE_SECONDS = 5; // 下一條路起點塞住等這麼久就改挑別條（不然一台停著的車會讓整座城慢慢卡死）
const AHEAD = CAR_GAP; // 前方障礙點在這個距離內就停
const CAR_HALF_WIDTH = 0.3; // 障礙離車身中心線近於 CAR_HALF_WIDTH + 障礙的半徑才算擋在前面
const STOP_LINE = ROAD / 2 + 0.25 + 0.7; // 斑馬線外緣離路口中心多遠（場景的斑馬線從 ROAD / 2 + 0.25 開始、深 0.7）
const MAX_CARS = 30;

interface Vec {
  x: number;
  z: number;
}

export interface Lane {
  road: number; // layout.roads 的索引
  from: string; // 起點、終點路口中心（`x,z`）
  to: string;
  dir: Vec; // 行進方向（單位向量）
  start: Vec; // s = 0 的位置：車尾剛好在起點路口外緣（離路口中心 ROAD / 2 + CAR_HALF）、往右偏 LANE_OFFSET
  length: number; // 到車頭碰到終點路口外緣；兩個路口貼著、停不下一整台車的短路段是 0（起點在路段中間）
  axis: SignalAxis; // 這段路是東西向還是南北向
  signal: SignalAxis | null; // 終點路口有紅綠燈、而且停得下來時，這條車道看哪個方向的燈
  stopAt: number; // 紅燈時車身中心停在哪個 s
  // 兩個路口貼著的短路段（停不下來）而終點有燈：只准從同方向直行進來，到終點紅燈就在兩個路口之間等
  through: boolean;
  // 車行地下道（S35）：終點是地下道路口、而且這條是下沉的方向（從路口下面直行穿過去：不看燈、只能直走）；起點是地下道路口的下沉方向
  underTo?: boolean;
  underFrom?: boolean;
}

// 在路口轉彎：從 from 車道的終點沿貝茲曲線（p0 → p2，控制點 p1 是兩條車道線的交點）到 next 車道的起點
export interface Turn {
  from: number;
  next: number;
  t: number; // 0～1
  len: number; // 曲線長（用控制多邊形長度近似）
  p0: Vec;
  p1: Vec;
  p2: Vec;
}

export interface Car {
  id?: number; // 多人同步（S32）時對得上是哪一台；createTraffic、addCar 給，從 1 起
  lane: number;
  s: number; // 在車道上走了多遠
  turn: Turn | null; // 正在路口轉彎時；轉完才換到下一條車道
  variant: number; // 哪一款車（0～variants-1）
  next?: number; // 開到車道終點時挑好的下一條車道（還在路口外等它空出來）
  free?: { x: number; z: number; heading: number }; // 離開車流（被搶走）：不再跟車道走，位置由場景決定
  waited?: number; // 因為 next 的起點塞住，在停止線或路口外緣等了幾秒
  v?: number; // 車速（S33：起步慢慢加速、要停時慢慢煞停）；沒有＝停著
  yielded?: number; // 人擋在前面讓了幾秒（S33）
  flats?: number; // 爆掉的輪胎（S35，位元同 combat.ts 的 carTire）；車流的車有爆胎就開 FLAT_CAR_SPEED
  burnt?: boolean; // 被火箭轟爆（S35）：燒黑、不能開，跟被撞開的車一樣倒數後消失
  level?: number; // 停著的車停在哪一層的路面高度（S39：高架、橫貫線底下還有路，同一個位置有兩層；沒有是地面）
}

export interface Traffic {
  lanes: Lane[];
  cars: Car[];
  out: Map<string, number[]>; // 從某個路口出發的車道
  seed: number;
  nextId: number; // 下一台車的編號
  unders: Underpass[]; // 車行地下道（S35）
}

const key = (x: number, z: number) => `${x},${z}`;

// LCG：同一個種子跑出同一個車流（測試要能重現）
function rand(tr: Traffic) {
  tr.seed = (tr.seed * 1103515245 + 12345) % 2147483648;
  return tr.seed / 2147483648;
}

/** 依路網建車道，放 min(路段數, MAX_CARS) 台車，每台在不同車道上。variants 是有幾款車；firstId 是第一台的編號（重建時接著舊的用，留下來的停著的車才不會撞號）。 */
export function createTraffic(layout: CityLayout, seed: number, variants: number, firstId = 1): Traffic {
  const arms = new Map(layout.intersections.map((n) => [key(n.x, n.z), n.arms]));
  const underList = underpassesFor(layout);
  const unders = new Map(underList.map((u) => [key(u.x, u.z), u.axis]));
  const lanes: Lane[] = [];
  layout.roads.forEach((r, road) => {
    const len = Math.hypot(r.x2 - r.x1, r.z2 - r.z1);
    const axis: SignalAxis = r.z1 === r.z2 ? 'ew' : 'ns';
    for (const [ax, az, bx, bz] of [[r.x1, r.z1, r.x2, r.z2], [r.x2, r.z2, r.x1, r.z1]] as const) {
      const dir = { x: (bx - ax) / len, z: (bz - az) / len };
      // 車道兩端各往內縮到整台車都在路口外：在路口外等的車，車頭不會伸進路口被轉彎的車擦過
      const edge = Math.min(ROAD / 2 + CAR_HALF, len / 2);
      const length = len - 2 * edge;
      const stopAt = len - STOP_LINE - CAR_HALF - edge;
      // 地下道的路口（2026-11-12 使用者回報）：下沉方向從底下穿過，地面只剩另一個方向直行，不是路口了、不看燈
      const lit = (arms.get(key(bx, bz)) ?? 0) >= 3 && !unders.has(key(bx, bz));
      const underTo = unders.get(key(bx, bz)) === axis;
      lanes.push({
        road,
        from: key(ax, az),
        to: key(bx, bz),
        dir,
        // 右手邊 = (−dir.z, dir.x)
        start: { x: ax + dir.x * edge - dir.z * LANE_OFFSET, z: az + dir.z * edge + dir.x * LANE_OFFSET },
        length,
        axis,
        signal: lit && stopAt >= 0 && !underTo ? axis : null,
        stopAt,
        through: lit && stopAt < 0 && !underTo,
        ...(underTo ? { underTo } : {}),
        ...(unders.get(key(ax, az)) === axis ? { underFrom: true } : {})
      });
    }
  });
  const out = new Map<string, number[]>();
  lanes.forEach((l, i) => out.set(l.from, [...(out.get(l.from) ?? []), i]));

  const tr: Traffic = { lanes, cars: [], out, seed, nextId: firstId, unders: underList };
  const pool = lanes.map((_, i) => i).filter((i) => lanes[i]!.length >= CAR_GAP);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand(tr) * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  pool.slice(0, Math.min(MAX_CARS, layout.roads.length)).forEach((lane, k) => {
    // 有燈的車道只放在停止線前：放在停止線與路口之間的話，一開始就是紅燈也會開進路口
    const l = lanes[lane]!;
    // 車款輪流分（S48）：原本每台隨機抽，30 台裡跑車可能只抽到 1 台，被開走撞爛後整座城就沒有了（使用者回報找不到跑車）；車道已經洗牌過，位置照樣隨機
    tr.cars.push({ id: tr.nextId++, lane, s: rand(tr) * (l.signal ? l.stopAt : l.length), turn: null, variant: k % variants });
  });
  return tr;
}

/** 補一台車到沒有車流的車道（被搶走的車由它補上，路上車數不變；使用者決定），位置照 createTraffic 的放法；沒有空車道就不補。 */
export function addCar(tr: Traffic, variant: number): Car | null {
  const used = new Set(tr.cars.filter((c) => !c.free).flatMap((c) => (c.turn ? [c.turn.from, c.turn.next] : [c.lane])));
  const pool = tr.lanes.map((_, i) => i).filter((i) => !used.has(i) && tr.lanes[i]!.length >= CAR_GAP);
  if (!pool.length) return null;
  const lane = pool[Math.floor(rand(tr) * pool.length)]!;
  const l = tr.lanes[lane]!;
  const car: Car = { id: tr.nextId++, lane, s: rand(tr) * (l.signal ? l.stopAt : l.length), turn: null, variant };
  tr.cars.push(car);
  return car;
}

/** 車流要讓的東西（走路的人、玩家開的車）：中心與半徑。 */
export interface Obstacle {
  x: number;
  z: number;
  r: number;
  person?: boolean; // 走路的人：車只讓 PERSON_PATIENCE 秒、不繞路（S33）；停著的車、玩家開的車一直等
  under?: boolean; // 在地下道下面（S35：坑道、路口下面）；只擋同一層的車
}

/** 往前跑 dt 秒；t 是燈號的時間（秒）。obstacles 在車頭前方 AHEAD 內、擋到車身就停。 */
export function stepTraffic(tr: Traffic, dt: number, t: number, obstacles: Obstacle[] = []) {
  // 先記下每台車這格開始時佔住哪裡，跟車都照這份算（前車這格怎麼動都追不上）。轉彎中的車佔兩處：
  // 原車道的延長線上（後車跟它），以及下一條車道起點之前（預約，別的車不能同時轉進同一條）
  const occupied: { lane: number; s: number; car: number }[] = [];
  tr.cars.forEach((c, i) => {
    if (c.free) return;
    if (!c.turn) return occupied.push({ lane: c.lane, s: c.s, car: i });
    occupied.push({ lane: c.turn.from, s: tr.lanes[c.turn.from]!.length + c.turn.t * c.turn.len, car: i });
    occupied.push({ lane: c.turn.next, s: -(1 - c.turn.t) * c.turn.len, car: i });
  });
  // 下一條車道的起點空著：沒有車在前 CAR_GAP 內、也沒有車正轉進去
  const free = (lane: number, i: number) => !occupied.some((o) => o.car !== i && o.lane === lane && o.s < CAR_GAP);
  // 路口裡正在走的路線（S35，使用者要求：綠燈就過、紅燈就停，不要一次只放一台）：轉彎中的車記下它的曲線，
  // 新的車要開進去時，跟路口裡別台的路線交錯（太近）才等——對向直行、同向直行加右轉可以一起過，左轉要等對向直行。
  // 地下道（under）的車在路口下面，只跟下面的比。停在長度 0 的短路段上的車（車身伸進兩頭的路口）照舊整個占住兩頭，
  // 正要轉進短路段的也先占住那一頭
  const moving = new Map<string, Movement[]>();
  const locked = new Map<string, number>();
  const hold = (lane: Lane, i: number) => {
    locked.set(lane.from, i);
    locked.set(lane.to, i);
  };
  const enter = (node: string, m: Movement) => moving.set(node, [...(moving.get(node) ?? []), m]);
  tr.cars.forEach((c, i) => {
    if (c.free) return;
    if (c.turn) {
      const from = tr.lanes[c.turn.from]!;
      enter(from.to, { car: i, turn: c.turn, under: !!from.underTo });
      if (!tr.lanes[c.turn.next]!.length) hold(tr.lanes[c.turn.next]!, i);
    } else if (!tr.lanes[c.lane]!.length) hold(tr.lanes[c.lane]!, i);
  });
  const taken = (k: string, i: number) => locked.has(k) && locked.get(k) !== i;
  // 這條路線跟路口裡別台的會不會撞：同一條進、同一條出的是跟車（車距由 occupied 管），不算
  const crosses = (node: string, t: Turn, under: boolean, i: number) =>
    (moving.get(node) ?? []).some((m) => m.car !== i && m.under === under && !(m.turn.from === t.from && m.turn.next === t.next) && pathsMeet(m.turn, t));
  // 進得了路口：路口沒有別的車，要轉進短路段的話另一頭也沒有
  // 被障礙擋住的路口（裡面有停著的車、人）不開進去，在外面等；被擋住的車道（障礙在車道上或終點路口被擋）
  // 挑下一條時避開，只有已經開進去的車排隊——不然轉彎轉到一半被擋住，會一直占著路口
  // 人不算：不然站在路口裡的人會讓整個路口一直沒車敢進去（人不能卡住車子）
  const avoid = blockedArea(tr, obstacles.filter((o) => !o.person));
  const clear = (from: number, next: number, i: number) => {
    const lane = tr.lanes[from]!;
    const n = tr.lanes[next]!;
    // 地下道的車在路口下面：路口地面的障礙、短路段占住都跟它無關
    if (lane.underTo) return !crosses(lane.to, startTurn(tr, from, next), true, i);
    const open = (k: string) => !taken(k, i) && !avoid.nodes.has(k);
    if (!open(lane.to) || crosses(lane.to, startTurn(tr, from, next), false, i)) return false;
    // 轉進短路段：另一頭也不能有車在走
    return n.length > 0 || (open(n.to) && !(moving.get(n.to) ?? []).some((m) => m.car !== i && !m.under));
  };
  // next 的起點塞住（紅燈、路口有車這種會自己解開的不算）：等超過 REROUTE_SECONDS 改挑別條。
  // waiting 是車已經停在等的位置上，開過來的途中不計時
  // 路口轉哪條照車的編號、從哪條來、時段算（S141）：每台電腦算出一樣的，主機的車流不用頻繁校正（原本抽共用亂數，抽的順序各台不同、路口各轉各的）
  // 改道時 skip 也進雜湊：不然同一時段 roll 固定，兩條塞住的路會來回挑、挑不到通的那條（審查抓到）
  const pick = (c: Car, skip?: number) => pickNext(tr, c.lane, avoid.lanes, skip, turnRoll(c.id ?? 0, c.lane + (skip === undefined ? 0 : (skip + 1) * 65536), t));
  const jammed = (c: Car, i: number, waiting: boolean) => {
    if (free(c.next!, i)) return (c.waited = 0), false;
    if (!waiting) return true;
    c.waited = (c.waited ?? 0) + dt;
    if (c.waited > REROUTE_SECONDS) {
      c.next = pick(c, c.next);
      c.waited = 0;
    }
    return !free(c.next!, i);
  };
  tr.cars.forEach((c, i) => {
    if (c.free) return;
    const ahead = blocked(tr, c, obstacles);
    if (ahead.stop) {
      c.v = 0;
      return;
    }
    // 人擋著：照離人多遠慢慢煞、停在人前面；讓超過 PERSON_PATIENCE 秒就不讓了（從停著起步，撞到也只是推開人）。
    // 只有人真的是限速的原因時才算在讓人——紅燈、前車擋著停的時間不算，不然綠燈一亮就直接撞上去（審查抓到）
    if (ahead.person === null) c.yielded = 0;
    const personCap = ahead.person !== null && (c.yielded ?? 0) < PERSON_PATIENCE ? Math.sqrt(2 * CAR_DECEL * Math.max(0, ahead.person)) : Infinity;
    // 煞車力有限：人突然衝到車頭前、來不及停就照樣撞上（車速夠快會撞死，由場景判定）
    const yieldTo = (want: number) => {
      if (personCap < want) c.yielded = (c.yielded ?? 0) + dt;
      return Math.min(want, Math.max(personCap, (c.v ?? 0) - CAR_DECEL * dt));
    };
    if (c.turn) {
      // 路口裡不停車，照樣加速
      c.v = yieldTo(Math.min(c.flats ? FLAT_CAR_SPEED : CAR_SPEED, (c.v ?? 0) + CAR_ACCEL * dt));
      c.turn.t = Math.min(1, c.turn.t + (c.v * dt) / c.turn.len);
      if (c.turn.t < 1) return;
      c.lane = c.turn.next;
      c.s = 0;
      c.turn = null;
      return;
    }
    const lane = tr.lanes[c.lane]!;
    let limit = lane.length;
    if (lane.signal && c.s <= lane.stopAt + 1e-9) {
      // 停止線前先挑好下一條：不是綠燈、或下一條起點塞住，都停在停止線——過了停止線的車一定開得進路口，不會在路口邊等到變紅燈
      c.next ??= pick(c);
      const atLine = c.s >= lane.stopAt - 1e-9;
      if (signalColor(lane.signal, t) !== 'green' || jammed(c, i, atLine) || !clear(c.lane, c.next, i)) limit = lane.stopAt;
    }
    // 前車：s 比較大的；一樣大時（同一格進同一條車道，預約之後不該發生）用順序分前後，才不會互相看不到而疊在一起
    for (const o of occupied) {
      if (o.car !== i && o.lane === c.lane && (o.s > c.s || (o.s === c.s && o.car < i))) limit = Math.min(limit, o.s - CAR_GAP);
    }
    // 要停在車道中間（停止線、前車）時照煞車距離慢慢減速；limit 照舊是上限，煞不及也只是急停、不會疊車。
    // 車道終點不算：開得進路口的話不該先煞，進不去才在路口外緣停住
    const room = limit < lane.length ? Math.max(0, limit - c.s) : Infinity;
    c.v = yieldTo(Math.min((c.v ?? 0) + CAR_ACCEL * dt, c.flats ? FLAT_CAR_SPEED : CAR_SPEED, Math.sqrt(2 * CAR_DECEL * room)));
    c.s = Math.max(c.s, Math.min(c.s + c.v * dt, limit));
    if (c.s >= limit && limit < lane.length) c.v = 0;
    if (c.s < lane.length) return;
    // 到路口外緣：沒燈的路口（轉角）或停不下來的短路段才會在這裡挑下一條；起點塞住、或前方是紅燈（短路段；
    // 或過了停止線後下一條剛好被別的車轉進去、等到變紅燈），就在這裡等，不進路口
    c.next ??= pick(c);
    if (((lane.signal || lane.through) && signalColor(lane.axis, t) === 'red') || jammed(c, i, true) || !clear(c.lane, c.next, i)) {
      c.v = 0;
      return;
    }
    c.turn = startTurn(tr, c.lane, c.next);
    enter(lane.to, { car: i, turn: c.turn, under: !!lane.underTo });
    if (!tr.lanes[c.next]!.length) hold(tr.lanes[c.next]!, i);
    c.next = undefined;
    occupied.push({ lane: c.turn.next, s: -c.turn.len, car: i });
  });
}

// 前方、離車身中心線 CAR_HALF_WIDTH + r 內的障礙（轉彎中也照當下車頭方向算）：
// stop＝AHEAD 內有不是人的（一直等）；person＝PERSON_AHEAD 內最近那個人前面還能開多遠（沒有是 null）
function blocked(tr: Traffic, c: Car, obstacles: Obstacle[]): { stop: boolean; person: number | null } {
  const out = { stop: false, person: null as number | null };
  if (!obstacles.length) return out;
  const p = carPose(tr, c);
  const under = carUnder(tr, c);
  const fx = Math.sin(p.heading);
  const fz = Math.cos(p.heading);
  for (const o of obstacles) {
    if (!!o.under !== under) continue; // 地下道上下兩層互不相擋
    const dx = o.x - p.x;
    const dz = o.z - p.z;
    const ahead = dx * fx + dz * fz;
    if (ahead <= 0 || ahead >= (o.person ? PERSON_AHEAD : AHEAD) || Math.abs(dx * fz - dz * fx) >= CAR_HALF_WIDTH + o.r) continue;
    if (!o.person) out.stop = true;
    else out.person = Math.min(out.person ?? Infinity, ahead - CAR_HALF - o.r - PERSON_GAP);
  }
  return out;
}

// 從終點路口出發的車道隨機挑一條：不挑同一段路（死路才迴轉）；兩個路口貼著的短路段只准同方向直行進去，
// 從側面轉進去的話，短路段終點的燈跟這個路口放行的方向相反，等於一定碰到紅燈
// 被障礙擋住的路口（障礙離路口中心 ROAD / 2 + r 內）與車道（障礙在車道上：離中心線 CAR_HALF_WIDTH + r 內、
// 在兩端之間；或終點路口被擋）
function blockedArea(tr: Traffic, obstacles: Obstacle[]) {
  const nodes = new Set<string>();
  const lanes = new Set<number>();
  if (!obstacles.length) return { nodes, lanes };
  for (const k of tr.out.keys()) {
    const [x, z] = k.split(',').map(Number) as [number, number];
    if (obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < ROAD / 2 + o.r)) nodes.add(k);
  }
  tr.lanes.forEach((l, k) => {
    const onLane = obstacles.some((o) => {
      const dx = o.x - l.start.x;
      const dz = o.z - l.start.z;
      const along = dx * l.dir.x + dz * l.dir.z;
      return along > -CAR_HALF && along < l.length + CAR_HALF && Math.abs(dx * l.dir.z - dz * l.dir.x) < CAR_HALF_WIDTH + o.r;
    });
    if (onLane || nodes.has(l.to)) lanes.add(k);
  });
  return { nodes, lanes };
}

function pickNext(tr: Traffic, from: number, blocked: Set<number>, skip: number | undefined, roll: number): number {
  const lane = tr.lanes[from]!;
  // 地下道（S35）：下沉方向的車只能從路口下面直行過去；路口地面的車不能轉進下沉的那兩段
  const outs = tr.out.get(lane.to) ?? [];
  if (lane.underTo) return straightOn(tr, from) ?? outs[0]!;
  const all = outs.filter((k) => !tr.lanes[k]!.underFrom);
  // 開進地下道就只能直行，所以直行出去那條被擋的話，地下道這條也當成被擋（不然開進去才發現、整串卡在裡面，測試抓到）
  const isBlocked = (k: number) => blocked.has(k) || (!!tr.lanes[k]!.underTo && blocked.has(straightOn(tr, k) ?? -1));
  const legal = all.filter((k) => {
    const n = tr.lanes[k]!;
    return !(n.through && n.axis !== lane.axis);
  });
  const options = legal.filter((k) => tr.lanes[k]!.road !== lane.road);
  // 先避開被擋住的車道、塞住改道時不要又挑同一條（skip）；都被擋（例如轉角只有一條路）就迴轉；都不行才退回原本的選項
  const ok = (k: number) => k !== skip && !isBlocked(k);
  const open = options.filter(ok);
  const back = legal.filter(ok);
  const pool = open.length ? open : back.length ? back : options.length ? options : all;
  return pool[Math.floor(roll * pool.length)]!;
}

export const TURN_PERIOD = 20; // 路口選路的時段（秒）：同一台車同一條車道在同一個時段一定轉同一條，換時段才換路線
/** 路口選路用的 0～1（S141）：照車的編號、從哪條車道、時段（系統時間，跟紅綠燈一樣大家一致）雜湊出來。 */
export function turnRoll(id: number, lane: number, t: number): number {
  let h = Math.imul(id + 0x9e3779b9, 0x85ebca6b) ^ Math.imul(lane + 1, 0xc2b2ae35) ^ Math.imul(Math.floor(t / TURN_PERIOD) + 7, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32;
}

// 從這條車道的終點直行出去的那條（同方向）；沒有回 null
function straightOn(tr: Traffic, from: number): number | null {
  const l = tr.lanes[from]!;
  return (tr.out.get(l.to) ?? []).find((k) => tr.lanes[k]!.dir.x === l.dir.x && tr.lanes[k]!.dir.z === l.dir.z) ?? null;
}

interface Movement {
  car: number;
  turn: Turn;
  under: boolean; // 在地下道路口下面
}

const MEET = 0.75; // 兩條路線最近的地方近於這個就算會撞（車寬約 0.6）
const SAMPLES = 8;

/** 兩條路口裡的路線（貝茲曲線）會不會撞：各取幾個點，有一對太近就算（不看時間，偏保守）。 */
export function pathsMeet(a: Turn, b: Turn): boolean {
  const pts = (t: Turn) =>
    Array.from({ length: SAMPLES + 1 }, (_, k) => {
      const s = k / SAMPLES;
      const u = 1 - s;
      return { x: u * u * t.p0.x + 2 * u * s * t.p1.x + s * s * t.p2.x, z: u * u * t.p0.z + 2 * u * s * t.p1.z + s * s * t.p2.z };
    });
  const pa = pts(a);
  const pb = pts(b);
  return pa.some((p) => pb.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < MEET));
}

/** 這台車在地下道下面（坑道、路口下面；同一條路平的那段不算）：場景算高度、被撞判定、前方障礙用。 */
export function carUnder(tr: Traffic, c: Car): boolean {
  if (c.free || !tr.unders.length) return false;
  const l = tr.lanes[c.turn ? c.turn.from : c.lane]!;
  const sunk = c.turn ? !!l.underTo : !!(l.underTo || l.underFrom);
  if (!sunk) return false;
  const p = carPose(tr, c);
  return inTrench(tr.unders, p) || inUnderNode(tr.unders, p);
}

// 路口裡的轉彎曲線
function startTurn(tr: Traffic, from: number, next: number): Turn {
  const lane = tr.lanes[from]!;
  const n = tr.lanes[next]!;
  const p0 = { x: lane.start.x + lane.dir.x * lane.length, z: lane.start.z + lane.dir.z * lane.length };
  const p2 = n.start;
  // 控制點：轉彎是兩條車道線的交點，直走（或迴轉）取中點
  let p1 = { x: (p0.x + p2.x) / 2, z: (p0.z + p2.z) / 2 };
  if (lane.dir.x === 0 && n.dir.z === 0) p1 = { x: p0.x, z: p2.z };
  else if (lane.dir.z === 0 && n.dir.x === 0) p1 = { x: p2.x, z: p0.z };
  const len = Math.hypot(p1.x - p0.x, p1.z - p0.z) + Math.hypot(p2.x - p1.x, p2.z - p1.z) || 1e-6;
  return { from, next, t: 0, len, p0, p1, p2 };
}

/** 車身中心的位置與朝向（heading 是繞 y 軸的角度，0 朝 +z）。 */
export function carPose(tr: Traffic, c: Car): Pose {
  // 摩托車（S43）只會停著或被騎著（都是 free），帶上車身大小給碰撞、射擊用
  if (c.free) return c.variant === MOTO_VARIANT ? { ...c.free, body: MOTO.body } : isPedaled(c.variant) ? { ...c.free, body: handlingOf(c.variant).body } : c.free; // 腳踏車、滑板車（S158）同理
  if (!c.turn) {
    const l = tr.lanes[c.lane]!;
    return { x: l.start.x + l.dir.x * c.s, z: l.start.z + l.dir.z * c.s, heading: Math.atan2(l.dir.x, l.dir.z) };
  }
  const { t, p0, p1, p2 } = c.turn;
  const a = (1 - t) * (1 - t);
  const b = 2 * (1 - t) * t;
  const d = t * t;
  // 切線方向 = 曲線的導數
  const dx = 2 * (1 - t) * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
  const dz = 2 * (1 - t) * (p1.z - p0.z) + 2 * t * (p2.z - p1.z);
  return { x: a * p0.x + b * p1.x + d * p2.x, z: a * p0.z + b * p1.z + d * p2.z, heading: Math.atan2(dx, dz) };
}

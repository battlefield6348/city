import { onScopeDispose, ref, type Ref } from 'vue';
import { api } from '@/api/client';
import { groundNear } from './homeCooking';
import { connectionId, sendCity } from '@/realtime';
import type { CityScene } from './CityScene';
import { dishes, type DishId, type RoundMode, type Slot } from './homeCookingRules';

type Player = { id: string; name: string; ready: boolean; x: number; z: number; hand: Slot | null; selectedOrder: number; dirtyHeld: boolean; plateHeld: boolean };
type Snapshot = {
  hostId: string; phase: 'lobby' | 'playing' | 'finished'; mode: RoundMode; durationMs: number; endsAt: number;
  players: Player[]; orders: DishId[]; plates: { items: Slot[]; assembled: boolean; assemblyStarted: number; assemblingPlayer: string }[];
  pan: Slot | null; prep: Slot | null; staging: [Slot | null, Slot | null]; score: number; completed: number;
  clean: number; dirty: number; sink: number; failed: number; bestStreak: number;
  ground: (Slot & { x: number; z: number })[]; washStarted: number; chopStarted: number; washingPlayer: string; choppingPlayer: string;
};
type RoomResponse = { id: string; player: string; state: Snapshot; toss?: CityScene['homeCooking']['toss'] };
const PATH = '/city/kitchen';
/** 多人動作成功時的訊息（字眼對到 CityScene 音效與 HUD 的判斷：拿→pickup、加入餐盤→plate-clink、切好→complete、洗乾淨了→慶祝）。 */
const ACTION_TEXT: Record<string, string> = {
  take: '已拿到食材', prep: '已放上砧板', pan: '已放入鍋子，開始煎', staging: '暫放區已取放', plate: '已加入餐盤', pickup_plate: '已拿起料理',
  serve: '出餐成功！', collect: '已拿到髒盤', sink: '髒盤已放入水槽，長按 Space', pickup: '已拿回地上的食材', discard: '已丟棄手上食材', clear: '已清除焦食',
  chop_finish: '切好了！', wash_finish: '洗乾淨了！乾淨餐盤 +1', assemble_finish: '完成！按 E 端起'
};
/** 料理操作的請求 id（伺服器擋重送用）。crypto.randomUUID 只有 https 或 localhost 才有，正式站是內網 http，沒有它整個料理操作會丟錯（同 realtime.ts 的 clientId）。 */
const requestId = () => typeof crypto.randomUUID === 'function'
  ? crypto.randomUUID()
  : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
const SAVED_ROOM = 'iini-home-cooking-room';
const food = ['tomato', 'lettuce', 'onion', 'egg', 'mushroom', 'patty', 'bun', 'cheese'];

export function useHomeCookingRoom(scene: Ref<CityScene | null>, notify: (text: string) => void, accountOf: (conn: number) => number | undefined, connections: () => Iterable<number>) {
  const room = ref<RoomResponse | null>(null);
  const invitation = ref<{ id: string; host: number } | null>(null);
  let pickedMode: RoundMode = 'casual';
  let minutes = 4;
  let busy = false;
  let pending = false;
  let hold: { station: string; elapsed: number } | null = null;
  let heldAt = 0;
  let status = '';

  function apply(next: RoomResponse) {
    room.value = next;
    sessionStorage.setItem(SAVED_ROOM, next.id);
    const s = scene.value;
    if (!s || next.state.phase === 'lobby') return;
    const state = next.state;
    const mine = state.players.find(p => p.id === next.player);
    if (!mine) return;
    const c = s.homeCooking;
    const g = c.game;
    s.cookingRoom = true;
    s.cookingRemote = input;
    s.cookingParticipants.clear();
    s.cookingPeerCarry.clear();
    s.cookingPeerAction.clear();
    if (state.phase === 'playing') for (const conn of connections()) {
      const p = state.players.find(p => p.id === String(accountOf(conn)));
      if (!p) continue;
      s.cookingParticipants.add(conn);
      if (state.choppingPlayer === p.id) s.cookingPeerAction.set(conn, 'chop');
      else if (state.washingPlayer === p.id) s.cookingPeerAction.set(conn, 'wash');
      else if (state.plates.some(plate => plate.assemblingPlayer === p.id)) s.cookingPeerAction.set(conn, 'assemble');
      const model = p.hand ? `${p.hand.kind}_${p.hand.stage === 'burnt' ? 'cooked' : p.hand.stage}`
        : p.plateHeld ? dishes.find(d => d.id === state.orders[p.selectedOrder])?.finalModel
          : p.dirtyHeld ? 'plate-dinner' : null;
      if (model) s.cookingPeerCarry.set(conn, model);
    }
    c.active = state.phase === 'playing';
    g.mode = state.mode;
    g.phase = state.phase;
    g.roundEndsAtMs = state.endsAt;
    g.roundNowMs = Date.now();
    g.selectedOrderSlot = mine.selectedOrder;
    g.activeOrders = state.orders;
    g.hand = mine.hand;
    g.dirtyPlateHeld = mine.dirtyHeld;
    g.plateStates = state.plates.map((p, i) => {
      const owner = state.players.find(player => player.plateHeld && player.selectedOrder === i);
      return {
        items: p.items, assembled: p.assembled, inUse: p.items.length > 0,
        held: !!owner, heldBy: owner?.id === next.player ? 0 : -1,
        assemblyProgress: p.assemblyStarted ? Math.min(1, (Date.now() - p.assemblyStarted) / 1000) : 0
      };
    });
    g.actor = 0;
    g.prep = state.prep;
    g.pan = state.pan;
    g.staging = state.staging;
    g.score = state.score;
    g.completed = state.completed;
    g.cleanPlates = state.clean;
    g.dirtyPlates = state.dirty;
    g.sinkPlates = state.sink;
    g.failed = state.failed;
    g.bestStreak = state.bestStreak;
    g.washing = !!state.washStarted;
    g.washingProgress = Math.max(0, Math.min(1.8, (Date.now() - state.washStarted) / 1000));
    g.chopping = state.chopStarted ? Math.min(1.6, (Date.now() - state.chopStarted) / 1000) : 0;
    c.toss = next.toss ?? null;
    g.groundItems = state.ground.map(item => ({ ...item }));
    if (status) g.lastMessage = status;
  }

  /** 多人時伺服器不回訊息行：照動作給一句短訊息，走跟單人一樣的音效與 HUD 提示（S186）。料理中才寫，回傳有沒有寫。 */
  function say(text: string | undefined, ok: boolean) {
    const c = scene.value?.homeCooking;
    if (!text || !c?.active) return false;
    c.game.lastMessage = text;
    c.game.lastOk = ok;
    c.game.messageSerial++;
    return true;
  }

  async function post(action: string, kind = '', target = '', position?: { x: number; z: number }) {
    const current = room.value;
    if (!current || busy) return false;
    busy = true;
    try {
      const next = await api<RoomResponse>('POST', `${PATH}/${current.id}`, {
        action, kind, target, request: requestId(), ...(position && { ...position, positioned: true })
      });
      if (next && room.value?.id === current.id) {
        status = '';
        apply(next);
        say(ACTION_TEXT[action], true);
      }
      return true;
    } catch (e) {
      status = e instanceof Error ? e.message : '料理操作失敗';
      if (!say(status, false)) notify(status); // 料理中由料理 HUD 顯示（附建議）、出錯音；不在料理中照舊跳通知
      return false;
    } finally { busy = false; }
  }

  function input(code: string, dt: number) {
    const s = scene.value;
    const p = s?.cookingLocalPosition();
    if (!s || !p || room.value?.state.phase !== 'playing') return;
    const c = s.homeCooking;
    const g = c.game;
    const station = c.station(p)?.id;
    if (code === 'Space') {
      const task = station === 'prep' && g.prep?.stage === 'raw' ? 'chop' :
        station === 'plate' && g.ingredientsReady && !g.assembled ? 'assemble' :
        station === 'sink' && g.sinkPlates ? 'wash' : null;
      if (!task) return;
      heldAt = performance.now();
      if (hold && hold.station !== task) return;
      if (!hold) {
        if (busy) return;
        hold = { station: task, elapsed: 0 };
        void post(task + '_start', '', '', p).then(ok => { if (!ok) hold = null; });
      } else {
        hold.elapsed += dt;
        const required = task === 'chop' ? 1.6 : task === 'wash' ? 1.8 : 1;
        if (hold.elapsed >= required + 0.15 && !busy) {
          hold = null;
          void post(task + '_finish', '', '', p);
        }
      }
      return;
    }
    if (busy) return;
    if (/^Digit[123]$/.test(code)) {
      void post('select', g.activeOrders[Number(code.slice(-1)) - 1], '', p);
    } else if (code === 'KeyQ') {
      void post(g.hand ? 'discard' : 'clear', '', '', p);
    } else if (code === 'KeyF' && g.hand) {
      const target = station === 'stove' ? 'pan' : station === 'staging' || station === 'plate' ? station :
        room.value.state.players.find(player => player.id !== room.value?.player && !player.hand &&
          Math.hypot(player.x - p.x, player.z - p.z) < 0.65)?.id;
      void post(target ? 'throw' : 'drop', '', target ?? '', p);
    } else if (code === 'KeyE') {
      if (groundNear(c, p)) void post('pickup', '', '', p); // 落地食材優先於工作站
      else if (station === 'supply') void post('take', food[c.ingredientIndex], '', p);
      else if (station === 'prep') void post('prep', '', '', p);
      else if (station === 'stove') void post('pan', '', '', p);
      else if (station === 'staging') void post('staging', '', String(c.stagingSlot), p);
      else if (station === 'plate') void post(g.ready && !g.hand ? 'pickup_plate' : 'plate', '', '', p);
      else if (station === 'table') void post('serve', '', '', p);
      else if (station === 'return') void post('collect', '', '', p);
      else if (station === 'sink' && g.dirtyPlateHeld) void post('sink', '', '', p);
      else if (!station && c.ground) void post('pickup', '', '', p);
    }
  }

  // S186 住家廚房同時只開一局（比照賽車）：單人也先跟伺服器佔住廚房（遊戲照舊在前端跑），定時心跳；結束或離開就放掉
  let soloRoom: string | null = null;
  let soloBeat = 0;
  /** 廚房被誰佔著（手機顯示「使用中」、停用開局按鈕）；null 是還沒問到。 */
  const kitchenBusy = ref<{ busy: boolean; host?: string; solo?: boolean; phase?: string } | null>(null);
  let busyAt = 0;
  function releaseSolo() {
    if (!soloRoom) return;
    void api('POST', `${PATH}/${soloRoom}`, { action: 'leave' }).catch(() => {});
    soloRoom = null;
  }

  async function solo(mode: RoundMode, mins: number) {
    const c = scene.value?.homeCooking;
    if (!c || room.value || pending) return;
    pending = true;
    try {
      soloRoom = (await api<{ id: string }>('POST', PATH, { solo: true })).id;
    } catch (e) {
      notify(e instanceof Error ? e.message : '住家廚房使用中');
      return;
    } finally { pending = false; }
    c.game.startRound(mode, mins * 60);
    c.active = true;
    c.ground = null;
    c.toss = null;
    notify('料理已開始，前往住家一樓廚房。');
  }

  async function create(mode: RoundMode, mins: number) {
    if (room.value || pending) return;
    pending = true;
    try {
      pickedMode = mode;
      minutes = mins;
      apply(await api<RoomResponse>('POST', PATH));
    } catch (e) { notify(e instanceof Error ? e.message : '無法建立料理房間'); }
    finally { pending = false; }
  }

  async function invite(conn: number) {
    const account = accountOf(conn);
    const current = room.value;
    if (account && current && await post('invite', '', String(account))) sendCity({ kitchen: { to: conn, id: current.id } });
  }

  async function join() {
    const invite = invitation.value;
    if (!invite || room.value || pending) return;
    pending = true;
    try {
      apply(await api<RoomResponse>('POST', `${PATH}/${invite.id}`, { action: 'join' }));
      invitation.value = null;
    } catch (e) { notify(e instanceof Error ? e.message : '無法加入料理房間'); }
    finally { pending = false; }
  }

  function receive(from: number, data: unknown) {
    if (!data || typeof data !== 'object' || !('kitchen' in data)) return false;
    const k = data.kitchen;
    if (k && typeof k === 'object' && 'to' in k && k.to === connectionId() && 'id' in k &&
        typeof k.id === 'string' && /^[0-9a-f]{32}$/.test(k.id) && !room.value) {
      invitation.value = { id: k.id, host: from };
      notify('收到住家料理邀請，請打開手機的「廚房」。');
    }
    return true;
  }

  function leave(send = true) {
    const previous = room.value;
    room.value = null;
    if (send) sessionStorage.removeItem(SAVED_ROOM);
    if (send && previous) void api('POST', `${PATH}/${previous.id}`, { action: 'leave' }).catch(() => {});
    const s = scene.value;
    if (s?.cookingRoom) {
      s.cookingRoom = false;
      s.cookingRemote = null;
      s.cookingParticipants.clear();
      s.cookingPeerCarry.clear();
      s.cookingPeerAction.clear();
      s.homeCooking.active = false;
    }
    hold = null;
  }

  const timer = window.setInterval(async () => {
    const current = room.value;
    if (busy || pending) return;
    const c = scene.value?.homeCooking;
    if (soloRoom && (!c?.active || c.game.phase === 'finished')) releaseSolo();
    if (soloRoom && performance.now() - soloBeat > 5000) {
      soloBeat = performance.now();
      void api('GET', `${PATH}/${soloRoom}`).catch(() => {});
    }
    if (!current && performance.now() - busyAt > 3000) {
      busyAt = performance.now();
      void api<{ busy: boolean; host?: string; solo?: boolean; phase?: string }>('GET', PATH).then(v => { kitchenBusy.value = v; }).catch(() => {});
    }
    if (!current) {
      const saved = sessionStorage.getItem(SAVED_ROOM);
      if (!saved || !scene.value || connectionId() === null) return;
      pending = true;
      try {
        apply(await api<RoomResponse>('GET', `${PATH}/${saved}`));
      } catch (e) {
        if (e && typeof e === 'object' && 'status' in e && e.status === 404) sessionStorage.removeItem(SAVED_ROOM);
      } finally { pending = false; }
      return;
    }
    if (hold && performance.now() - heldAt > 220) {
      const action = hold.station + '_cancel';
      hold = null;
      void post(action);
      return;
    }
    pending = true;
    try {
      const p = scene.value?.cookingLocalPosition();
      // 不在廚房（伺服器 cityKitchen 範圍）就只拿快照、不送位置（原本送 (0, 3) 會把自己在伺服器上的位置跳到客廳）
      const inKitchen = !!p && p.x > 0.3 && p.x < 4 && p.z > -2.4 && p.z < 0.7;
      const next = current.state.phase === 'playing' && inKitchen
        ? await api<RoomResponse>('POST', `${PATH}/${current.id}`, { action: 'move', x: p.x, z: p.z })
        : await api<RoomResponse>('GET', `${PATH}/${current.id}`);
      if (!busy && room.value?.id === current.id) apply(next);
    } catch { /* 下次輪詢繼續。伺服器保留暫時離線的成員。 */ }
    finally { pending = false; }
  }, 450);

  const ready = () => post('room_ready', String(!room.value?.state.players.find(p => p.id === room.value?.player)?.ready));
  const start = () => post(pickedMode === 'challenge' ? 'room_start_challenge' : 'room_start_casual', String(minutes));
  const finish = () => post('round_end');
  const drop = (id: number) => { if (invitation.value?.host === id) invitation.value = null; };
  onScopeDispose(() => { window.clearInterval(timer); leave(false); });
  onScopeDispose(releaseSolo);
  return { room, invitation, kitchenBusy, solo, releaseSolo, create, invite, join, ready, start, finish, leave, receive, drop, accountOf };
}

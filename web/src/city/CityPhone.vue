<script setup lang="ts">
// 城市裡按 T 打開的遊戲內手機：每次打開先進首頁，圖示＋文字進入各功能。資料由 CityView 傳入。
import { computed, nextTick, onMounted, onBeforeUnmount, provide, ref, useSlots, watch } from 'vue';
import { NButton, NEmpty } from 'naive-ui';

import StatusTag from '@/issues/StatusTag.vue';
import PointsBadge from '@/issues/PointsBadge.vue';
import { daysLeftLabel, type Sprint } from '@/api/sprints';
import CityLegend from './CityLegend.vue';
import type { PhoneTask } from './phone';
import { peachBackKey, type BackHandler } from './peach/navigation';
import type { AgeGate } from './bouncer';
import { createPeachSession, defaults, peachApps, peachTime, readPreferences, type PeachApp, type PeachSession } from './peach/state';

const props = defineProps<{
  tasks: PhoneTask[];
  ar?: boolean;
  // 進行中的 Sprint；沒有時是 null
  sprint: Sprint | null;
  // 我在這個 Sprint 的點數（子任務不算，跟看板一樣）
  myPoints: { total: number; done: number };
  canEdit: boolean;
  // 在小地圖上閃爍標記的那張（S34）
  selected: string | null;
  gossipUnread?: boolean;
  raceInvite?: string;
  hopNotice?: string;
  minute: number;
  gameDay: number;
  connected: boolean;
  account: number | null;
  session: PeachSession;
  // 夜店年齡確認（S195，遊玩模式才給）：設定 → 隱私權與安全性；沒給不顯示
  ageGate?: AgeGate;
}>();
const emit = defineEmits<{ open: [key: string]; travel: [key: string]; select: [key: string]; close: []; map: []; ageGate: [value: AgeGate] }>();

const slots = useSlots();
const stateKey = computed(() => `iini.peach.1.city.${props.account ?? 'guest'}`);
const preferences = ref({ ...defaults });
const session = props.session;
const tab = computed({ get: () => session.tab, set: openApp });
const overlay = ref<'notifications' | 'controls' | 'recent' | null>(null);
const root = ref<HTMLElement | null>(null);
const editing = ref(false);
const taskQuery = ref('');
const legendQuery = ref('');
const apps = peachApps;
const asset = (id: string) => ['messages', 'match', 'moment'].includes(id) ? `${import.meta.env.BASE_URL}peach/assets/base/icons/${id}.png` : `${import.meta.env.BASE_URL}peach/${id}.svg`;
const available = computed(() => apps.filter(a => ['settings', 'tasks', 'sprint', 'legend'].includes(a.id) || !!slots[a.id]));
const dock = computed(() => session.dock.flatMap(id => available.value.find(a => a.id === id) ?? []));
const desktop = computed(() => available.value.filter(app => !dock.value.some(a => a.id === app.id)));
const clock = computed(() => peachTime(props.minute));
const appointments = computed(() => props.tasks.filter(task => `${task.key} ${task.summary} ${task.district}`.toLocaleLowerCase().includes(taskQuery.value.trim().toLocaleLowerCase())));
const dismissed = ref<string[]>([]);
const notifications = computed(() => [
  ...(props.hopNotice ? [{ id: `hop:${props.hopNotice}`, app: 'hop' as const, title: 'Hop', text: props.hopNotice }] : []),
  ...(preferences.value.taskAlerts && props.canEdit ? props.tasks.map(task => ({ id: task.key, app: 'tasks' as const, title: task.key, text: task.summary })) : []),
  ...(props.raceInvite ? [{ id: `race:${props.raceInvite}`, app: 'race' as const, title: '賽車邀請', text: '有玩家發起城市賽車' }] : []),
  ...(preferences.value.gossipAlerts && props.gossipUnread ? [{ id: 'gossip', app: 'gossip' as const, title: '八卦板', text: '有一則或多則未讀留言' }] : [])
].filter(item => !dismissed.value.includes(item.id) && available.value.some(app => app.id === item.app)));
const homeButton = ref<HTMLButtonElement | null>(null);
function openApp(next: PeachApp | 'home') {
  const current = session.tab;
  const body = root.value?.querySelector('.phone-body');
  if (current !== 'home' && body) session.scroll[current] = body.scrollTop;
  overlay.value = null;
  editing.value = false;
  session.tab = next;
  if (next !== 'home') session.recent = [next, ...session.recent.filter(id => id !== next)].slice(0, 5);
  void nextTick(() => {
    const nextBody = root.value?.querySelector('.phone-body');
    if (nextBody && next !== 'home') nextBody.scrollTop = session.scroll[next] ?? 0;
  });
}
function toggleDock(id: PeachApp) {
  if (!editing.value) { openApp(id); return; }
  if (session.dock.includes(id)) session.dock = session.dock.filter(a => a !== id);
  else if (session.dock.length < 4) session.dock = [...session.dock, id];
}
function shiftDock(id: PeachApp, index: number) {
  if (!editing.value || !session.dock.includes(id)) return;
  const next = session.dock.filter(a => a !== id);
  next.splice(index, 0, id);
  session.dock = next;
}
function resetPhone() {
  preferences.value = { ...defaults };
  session.dock = createPeachSession().dock;
}
function toggleOverlay(next: typeof overlay.value) {
  overlay.value = overlay.value === next ? null : next;
}
let appBack: BackHandler | null = null;
provide(peachBackKey, handler => {
  appBack = handler;
  return () => { if (appBack === handler) appBack = null; };
});
function goBack() {
  if (overlay.value) { overlay.value = null; return true; }
  if (editing.value) { editing.value = false; return true; }
  if (session.locked || tab.value === 'home') return false;
  if (!appBack?.()) openApp('home');
  return true;
}
function onEscape(e: KeyboardEvent) {
  if (e.code !== 'Escape' || e.repeat) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (!goBack()) emit('close');
}
let start: { x: number; y: number; area: string; at: number } | null = null;
function gestureStart(e: PointerEvent, area: string) {
  start = { x: e.clientX, y: e.clientY, area, at: performance.now() };
}
function gestureEnd(e: PointerEvent) {
  const from = start;
  start = null;
  if (!from) return;
  const dx = e.clientX - from.x;
  if (from.area === 'back' && dx > 55 && Math.abs(e.clientY - from.y) < 32) {
    goBack();
    return;
  }
  if (Math.abs(dx) > 65) return;
  const dy = e.clientY - from.y;
  if (from.area === 'bottom' && dy < -30) {
    if (session.locked) session.locked = false;
    else if (performance.now() - from.at > 280) toggleOverlay('recent');
    else openApp('home');
  }
  if (from.area === 'top' && dy > 25) toggleOverlay(from.x > (root.value?.getBoundingClientRect().right ?? Infinity) - 90 ? 'controls' : 'notifications');
}
function load() {
  try {
    preferences.value = readPreferences(localStorage.getItem(stateKey.value));
    const saved = JSON.parse(localStorage.getItem(stateKey.value + '.dock') ?? 'null');
    if (Array.isArray(saved)) session.dock = [...new Set<PeachApp>(saved.filter(id => apps.some(app => app.id === id)))].slice(0, 4);
    const read = JSON.parse(localStorage.getItem(stateKey.value + '.read') ?? '[]');
    dismissed.value = Array.isArray(read) ? read.filter(id => typeof id === 'string').slice(-300) : [];
  } catch { preferences.value = { ...defaults }; }
}
defineExpose({openApp});
watch(preferences, prefs => { try { localStorage.setItem(stateKey.value, JSON.stringify({ version: 1, ...prefs })); } catch { /* 本機可能停用儲存 */ } }, { deep: true });
watch(() => session.dock, ids => { try { localStorage.setItem(stateKey.value + '.dock', JSON.stringify(ids)); } catch { /* 同上 */ } });
watch(dismissed, ids => { try { localStorage.setItem(stateKey.value + '.read', JSON.stringify(ids)); } catch { /* 同上 */ } });
watch(() => props.gossipUnread, unread => { if (!unread) dismissed.value = dismissed.value.filter(id => id !== 'gossip'); });
onMounted(() => {
  load();
  if (session.tab !== 'home' && !available.value.some(app => app.id === session.tab)) openApp('home');
  void nextTick(() => {
    const body = root.value?.querySelector('.phone-body');
    if (body && session.tab !== 'home') body.scrollTop = session.scroll[session.tab] ?? 0;
    homeButton.value?.focus({ preventScroll: true });
  });
  window.addEventListener('keydown', onEscape, true);
});
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onEscape, true);
  const body = root.value?.querySelector('.phone-body');
  if (body && session.tab !== 'home') session.scroll[session.tab] = body.scrollTop;
  if (document.activeElement instanceof HTMLElement && root.value?.contains(document.activeElement)) document.activeElement.blur();
});
const distance = (m: number | null) => (m === null ? '' : m >= 1000 ? `${(m / 1000).toFixed(1)} 公里` : `${m} 公尺`);
</script>

<template>
  <div ref="root" class="phone peach-device" role="dialog" :aria-label="ar ? 'PeachOS AR' : 'Peach Phone'" data-testid="city-phone"
    :data-theme="preferences.theme" :data-app="tab" :data-finish="preferences.finish" :data-position="preferences.position"
    :data-size="preferences.size" :data-icons="preferences.icons" :data-motion="preferences.motion"
    :class="{ 'peach-ar': ar, 'peach-wallpaper': !ar && (tab === 'home' || session.locked) && !overlay, 'peach-mist': (session.locked ? preferences.lockWallpaper : preferences.wallpaper) === 'mist' }"
    :style="{ '--peach-wallpaper': `url(${asset('harbor')})` }" @pointerup="gestureEnd" @pointercancel="start = null">
    <div class="peach-status" @pointerdown="gestureStart($event, 'top')">
      <button type="button" aria-label="通知中心" @click="toggleOverlay('notifications')">{{ clock }}<b v-if="notifications.length && !preferences.dnd">•</b></button>
      <span v-if="!ar" class="peach-lens" aria-hidden="true"></span>
      <span v-else class="ar-city">AI 城</span>
      <button type="button" aria-label="控制中心" @click="toggleOverlay('controls')"><span class="peach-online" :class="{ offline: !connected }"></span>{{ connected ? '在線' : '離線' }}</button>
    </div>
    <div v-if="overlay" class="phone-body peach-system">
      <div class="peach-system-head"><strong>{{ overlay === 'notifications' ? '通知中心' : overlay === 'controls' ? '控制中心' : '最近使用' }}</strong><button type="button" @click="overlay = null">完成</button></div>
      <template v-if="overlay === 'notifications'">
        <p v-if="!notifications.length">沒有新通知</p>
        <button v-for="notice in notifications" :key="notice.id" type="button" class="peach-list-button"
          @click="session.locked = false; dismissed = [...dismissed, notice.id].slice(-300); openApp(notice.app)">
          <strong>{{ notice.title }}</strong><span>{{ notice.text }}</span>
        </button>
        <button v-if="notifications.length" type="button" @click="dismissed = [...new Set([...dismissed, ...notifications.map(n => n.id)])].slice(-300)">清除全部</button>
      </template>
      <template v-else-if="overlay === 'controls'">
        <label>深色模式 <input v-model="preferences.theme" type="checkbox" true-value="dark" false-value="light"></label>
        <label>勿擾模式 <input v-model="preferences.dnd" type="checkbox"></label>
        <label>螢幕亮度 <input v-model.number="preferences.brightness" type="range" min="55" max="100"></label>
        <button type="button" @click="session.locked = true; overlay = null">鎖定手機</button>
      </template>
      <template v-else>
        <p v-if="!session.recent.length">尚未開啟 App</p>
        <button v-for="id in session.recent.filter(id => available.some(a => a.id === id))" :key="id" type="button" class="peach-list-button"
          @click="session.locked = false; openApp(id)">{{ apps.find(a => a.id === id)?.name }}</button>
      </template>
    </div>
    <div v-else-if="session.locked" class="peach-lock">
      <img :src="asset('peach-mark-light')" width="38" height="38" alt="Peach">
      <span>城市第 {{ gameDay + 1 }} 天</span><strong>{{ clock }}</strong>
      <p v-if="!preferences.dnd && notifications.length">{{ notifications.length }} 則通知</p>
      <button type="button" @click="session.locked = false">解鎖</button>
    </div>
    <div v-else-if="tab === 'home'" class="phone-home" data-testid="phone-home">
      <header class="peach-brand"><img :src="asset('peach-mark-light')" width="24" height="24" alt=""><span>PeachOS</span><button type="button" @click="editing = !editing">{{ editing ? '完成' : '編輯桌面' }}</button></header>
      <button v-if="ar" type="button" class="ar-map-link" @click="emit('map')">開啟城市地圖</button>
      <div class="phone-apps">
        <button v-for="app in desktop" :key="app.id" type="button" class="phone-app" :data-testid="`phone-tab-${app.id}`" @click="toggleDock(app.id)">
          <span class="app-icon"><img :src="asset(app.id)" alt="">
            <span v-if="app.id === 'gossip' && gossipUnread" class="app-unread" aria-label="有未讀八卦"/>
            <span v-if="app.id === 'tasks' && canEdit && tasks.length" class="app-count" :aria-label="`${tasks.length} 個任務`">{{ tasks.length }}</span>
          </span><span>{{ app.name }}</span>
        </button>
      </div>
      <p v-if="editing" class="peach-edit-note">點圖示加入或移除 Dock。可拖曳或按方向鍵排序。</p>
      <div class="peach-dock">
        <button v-for="(app, index) in dock" :key="app.id" type="button" class="phone-app" :data-testid="`phone-tab-${app.id}`"
          :draggable="editing" @dragstart="$event.dataTransfer?.setData('text/plain', app.id)" @dragover.prevent
          @drop.prevent="shiftDock($event.dataTransfer?.getData('text/plain') as PeachApp, index)"
          @keydown.left.prevent="shiftDock(app.id, Math.max(0, index - 1))" @keydown.right.prevent="shiftDock(app.id, index + 1)" @click="toggleDock(app.id)">
          <span class="app-icon"><img :src="asset(app.id)" alt=""><span v-if="app.id === 'gossip' && gossipUnread" class="app-unread" aria-label="有未讀八卦"/>
          <span v-if="app.id === 'tasks' && canEdit && tasks.length" class="app-count" :aria-label="`${tasks.length} 個任務`">{{ tasks.length }}</span></span><span>{{ app.name }}</span>
        </button>
      </div>
    </div>
    <template v-else>
      <div class="phone-head">
        <button type="button" class="phone-home-back" aria-label="返回上一頁" @pointerdown="gestureStart($event, 'back')" @click="goBack">‹ 返回</button>
        <span class="phone-title">{{ apps.find(a => a.id === tab)?.name }}</span>
      </div>
      <div v-if="tab === 'settings'" class="phone-body peach-system">
        <label>機身 <select v-model="preferences.finish"><option value="peach">蜜桃鈦金</option><option value="black">曜石黑</option><option value="silver">銀白</option><option value="gray">鈦灰</option></select></label>
        <label>主題 <select v-model="preferences.theme"><option value="light">淺色</option><option value="dark">深色</option></select></label>
        <label>桌面桌布 <select v-model="preferences.wallpaper"><option value="dusk">暮色港灣</option><option value="mist">霧桃</option></select></label>
        <label>鎖定桌布 <select v-model="preferences.lockWallpaper"><option value="dusk">暮色港灣</option><option value="mist">霧桃</option></select></label>
        <label>圖示 <select v-model="preferences.icons"><option value="original">原彩</option><option value="peach">蜜桃</option><option value="dark">深色</option></select></label>
        <label>大小 <select v-model="preferences.size"><option value="regular">標準</option><option value="compact">緊湊</option></select></label>
        <label>位置 <select v-model="preferences.position"><option value="right">右側</option><option value="left">左側</option></select></label>
        <label>減少動畫 <input v-model="preferences.motion" type="checkbox" :true-value="false" :false-value="true"></label>
        <label>任務通知 <input v-model="preferences.taskAlerts" type="checkbox"></label>
        <label>八卦通知 <input v-model="preferences.gossipAlerts" type="checkbox"></label>
        <button type="button" @click="resetPhone">重設桌面與偏好</button>
        <p>偏好儲存在此裝置的目前帳號。</p>
        <template v-if="ageGate">
          <h4 class="peach-section">隱私權與安全性</h4>
          <label>年齡確認
            <select :value="ageGate" data-testid="phone-age-gate" @change="emit('ageGate', ($event.target as HTMLSelectElement).value as AgeGate)">
              <option value="adult">已滿 18 歲</option>
              <option value="minor">未滿 18 歲</option>
              <option value="unknown">尚未確認</option>
            </select>
          </label>
          <p>修改後將於下次進入相關場所時生效。</p>
        </template>
      </div>
    <div v-else-if="tab === 'tasks'" class="phone-body">
      <p v-if="!canEdit" class="muted">檢視者不會被指派工單，這裡沒有任務。可以用「工單」頁或篩選負責人看大家的進度。</p>
      <n-empty v-else-if="!tasks.length" description="沒有指派給你、還沒完成的工單" />
      <template v-else>
        <!-- 點卡片（不是按鈕）選它，小地圖上那棟閃爍；再點一次取消。卡片不當按鈕（裡面有按鈕），鍵盤用「標記」 -->
        <input v-model="taskQuery" class="peach-search" type="search" placeholder="搜尋任務" aria-label="搜尋任務">
        <p v-if="!appointments.length" class="muted">沒有符合的任務</p>
        <div v-for="t in appointments" :key="t.key" class="task" :class="{ selected: t.key === selected }" data-testid="phone-task" @click="emit('select', t.key)">
          <div class="task-top">
            <span class="task-key">{{ t.key }}</span>
            <status-tag :status="t.status" />
          </div>
          <div class="task-summary">{{ t.summary }}</div>
          <div class="task-meta">
            <points-badge :points="t.points" />
            <span>{{ t.district }}<template v-if="t.meters !== null"> · {{ distance(t.meters) }}</template></span>
          </div>
          <div class="task-actions">
            <n-button size="tiny" :aria-pressed="t.key === selected" data-testid="phone-select" @click.stop="emit('select', t.key)">
              {{ t.key === selected ? '取消標記' : '標記' }}
            </n-button>
            <n-button size="tiny" @click.stop="emit('open', t.key)">開單</n-button>
            <n-button size="tiny" type="primary" data-testid="phone-travel" @click.stop="emit('travel', t.key)">前往</n-button>
          </div>
        </div>
      </template>
    </div>

    <div v-else-if="tab === 'sprint'" class="phone-body">
      <n-empty v-if="!sprint" description="現在沒有進行中的 Sprint" />
      <template v-else>
        <div class="peach-sprint">
          <svg viewBox="0 0 100 100" role="img" :aria-label="`完成 ${myPoints.done} 點，共 ${myPoints.total} 點`">
            <circle cx="50" cy="50" r="42" fill="none" stroke="var(--rule)" stroke-width="8"/>
            <circle cx="50" cy="50" r="42" fill="none" stroke="var(--accent)" stroke-width="8" stroke-linecap="round"
              pathLength="100" :stroke-dasharray="`${myPoints.total > 0 ? Math.min(100, myPoints.done / myPoints.total * 100) : 0} 100`" transform="rotate(-90 50 50)"/>
            <text x="50" y="54" text-anchor="middle" fill="currentColor" font-size="15">{{ myPoints.done }}/{{ myPoints.total }}</text>
          </svg>
          <div><span>剩餘時間</span><strong>{{ daysLeftLabel(sprint) ?? '未設定' }}</strong></div>
        </div>
        <div class="sprint-name">{{ sprint.name }}</div>
        <div v-if="sprint.goal" class="muted">{{ sprint.goal }}</div>
        <div class="sprint-row"><span>時間</span><span>{{ daysLeftLabel(sprint) ?? '沒有結束日' }}</span></div>
        <div class="sprint-row">
          <span>我的點數</span><span>{{ myPoints.done }} / {{ myPoints.total }} 點完成</span>
        </div>
      </template>
    </div>

    <div v-else-if="tab === 'gossip'" class="phone-body"><slot name="gossip" /></div>

    <div v-else-if="tab === 'garage'" class="phone-body"><slot name="garage" /></div>
    <div v-else-if="tab === 'tv'" class="phone-body"><slot name="tv" /></div>

    <div v-else-if="tab === 'hop'" class="phone-body"><slot name="hop" /></div>
    <div v-else-if="tab === 'messages'" class="phone-body"><slot name="messages" /></div>
    <div v-else-if="tab === 'moment'" class="phone-body"><slot name="moment" /></div>
    <div v-else-if="tab === 'match'" class="phone-body"><slot name="match" /></div>

    <div v-else-if="tab === 'kitchen'" class="phone-body"><slot name="kitchen" /></div>
    <div v-else-if="tab === 'club'" class="phone-body"><slot name="club"><p class="muted">要在夜店裡才能點歌。</p></slot></div>

    <div v-else-if="tab === 'race'" class="phone-body">
      <slot name="race" />
    </div>

    <div v-else-if="tab === 'legend'" class="phone-body phone-legend">
      <input v-model="legendQuery" class="peach-search" type="search" placeholder="搜尋建築圖例" aria-label="搜尋建築圖例">
      <city-legend :query="legendQuery" />
    </div>
    </template>
    <footer class="peach-nav" @pointerdown="gestureStart($event, 'bottom')">
      <button type="button" aria-label="最近使用" @click="toggleOverlay('recent')">▤</button>
      <button ref="homeButton" type="button" class="peach-home-indicator" aria-label="主畫面或解鎖" @click="session.locked = false; openApp('home')"><span></span></button>
      <button type="button" aria-label="收起手機" @click="emit('close')">×</button>
    </footer>
    <div class="peach-dim" :style="{ opacity: (100 - preferences.brightness) / 100 }" aria-hidden="true"></div>
  </div>
</template>

<style scoped>
/* 直立的手機外框，靠右下；畫面暗、手機亮，像拿起手機 */
.phone {
  position: absolute;
  z-index: 4;
  right: 24px;
  bottom: 24px;
  width: 300px;
  height: min(520px, calc(100% - 48px));
  display: flex;
  flex-direction: column;
  background: var(--iini-card);
  border: 6px solid var(--iini-text-strong);
  border-radius: 28px;
  box-shadow: 0 10px 30px var(--iini-shadow);
  overflow: hidden;
}
.phone-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px 6px;
}
.phone-title {
  font-weight: 600;
}
.phone-home { flex: 1; overflow-y: auto; padding: 22px 22px; background: radial-gradient(ellipse at 10% 0%, color-mix(in srgb, var(--iini-accent) 8%, transparent), transparent 75%); }
.phone-home-heading > span { font-size: 10px; letter-spacing: .18em; color: var(--iini-text-muted); }
.phone-home-heading p { margin: 7px 0 28px; font-size: 17px; font-weight: 600; color: var(--iini-text-strong); }
.phone-apps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px 12px; }
.phone-app { display: flex; align-items: center; flex-direction: column; gap: 9px; padding: 0; border: 0; background: transparent; color: var(--iini-text-strong); font: inherit; font-size: 12px; cursor: pointer; }
.app-icon { position: relative; display: grid; place-items: center; width: 54px; height: 54px; border-radius: 15px; background: var(--app-color); color: white; box-shadow: inset 0 1px 0 #ffffff30, 0 3px 7px #0001; transition: transform .15s; }
.phone-app:hover .app-icon { transform: translateY(-2px); }
.phone-app:focus-visible { outline: 2px solid var(--iini-accent); outline-offset: 5px; border-radius: 5px; }
.app-unread { position: absolute; right: -3px; top: -3px; width: 10px; height: 10px; border: 2px solid var(--iini-card); border-radius: 50%; background: var(--iini-error); }
.app-count { position: absolute; right: -5px; top: -5px; padding: 1px 5px; min-width: 12px; border-radius: 12px; background: var(--iini-error); color: white; font-size: 10px; line-height: 16px; }
.phone-home-back { padding: 2px 0; border: 0; background: transparent; color: var(--iini-text-muted); font: inherit; font-size: 12px; cursor: pointer; }
@media (prefers-reduced-motion: reduce) { .app-icon { transition: none; } }
.phone-body {
  flex: 1;
  overflow-y: auto;
  padding: 10px 12px;
}
.task {
  padding: 8px 10px;
  margin-bottom: 8px;
  border-radius: 10px;
  background: var(--iini-sunken);
  border: 2px solid transparent;
  cursor: pointer;
}
.task.selected {
  border-color: #ffd400;
  box-shadow: 0 0 0 1px #1b1f24;
}
.task-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.task-key {
  font-family: monospace;
  font-size: 12px;
  color: var(--iini-text-key);
}
.task-summary {
  font-weight: 600;
  margin: 2px 0;
}
.task-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}
.task-meta,
.muted {
  color: var(--iini-text-muted);
  font-size: 12px;
}
.task-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  margin-top: 6px;
}
.phone-legend {
  font-size: 13px;
  line-height: 1.9;
}
.sprint-name {
  font-weight: 600;
  font-size: 16px;
  margin-bottom: 4px;
}
.sprint-row {
  display: flex;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px solid var(--iini-border);
  font-size: 13px;
}
</style>

<style scoped>
.peach-device {
  --metal: #d1a997;
  --ink: #282330;
  --secondary: #675f70;
  --surface: #fffbfa;
  --panel: #f6eeef;
  --rule: #e6dadd;
  --accent: #8c4753;
  --iini-card: var(--surface);
  --iini-sunken: var(--panel);
  --iini-border: var(--rule);
  --iini-text-strong: var(--ink);
  --iini-text-muted: var(--secondary);
  --iini-text-key: var(--accent);
  --iini-accent: var(--accent);
  right: 19px;
  bottom: 14px;
  width: min(340px, calc(100% - 28px));
  height: min(720px, calc(100% - 28px));
  box-sizing: border-box;
  background: var(--surface);
  color: var(--ink);
  border: 7px solid #211d27;
  outline: 2px solid var(--metal);
  border-radius: 34px;
  box-shadow: 0 0 0 3px #392c37, 0 14px 42px #160f34a6;
  font: 14px/1.4 system-ui, "Noto Sans TC", sans-serif;
  isolation: isolate;
  animation: peach-rise 250ms ease-out both;
}
.peach-device[data-theme="dark"] { --ink: #fff2f4; --secondary: #d4c5d4; --surface: #211c27; --panel: #32293b; --rule: #47374d; --accent: #f3a3a6; }
.peach-device[data-finish="black"] { --metal: #777284; }
.peach-device[data-finish="silver"] { --metal: #dddde4; }
.peach-device[data-finish="gray"] { --metal: #968b89; }
.peach-device[data-position="left"] { left: 19px; right: auto; }
.peach-device[data-size="compact"] { width: min(290px, calc(100% - 28px)); height: min(600px, calc(100% - 28px)); }
.peach-wallpaper { color: #fff6f5; background: #514360 var(--peach-wallpaper) center / cover no-repeat; }
.peach-wallpaper.peach-mist { background: radial-gradient(ellipse at 68% 70%, #dba192, transparent 65%), linear-gradient(150deg, #443652, #926b85 63%, #563c5c); }
.peach-status, .peach-nav, .peach-brand, .peach-system-head, .peach-system label { display:flex; align-items:center; justify-content:space-between; gap: 10px; }
.peach-system .peach-section { margin: 14px 0 2px; font-size: 12px; color: var(--muted, #888); font-weight: 600; }
.peach-status { min-height: 42px; padding: 4px 13px 0; position: relative; touch-action: none; }
.peach-status button, .peach-nav button, .peach-brand button, .peach-system button, .peach-lock button {
  color: inherit; font: inherit; cursor: pointer; border: 0; background: transparent; min-height: 36px; padding: 5px 8px; border-radius: 11px;
}
.peach-status button { font-size: 11px; font-weight: 700; }
.peach-status b { margin-inline-start: 4px; color: #ffbaac; }
.peach-lens { position: absolute; left: 50%; transform: translateX(-50%); width: 66px; height: 17px; border-radius: 12px; background: #191722; box-shadow: inset 0 0 0 1px #ffffff18; pointer-events:none; }
.peach-lens::after { content:''; position:absolute; right:8px; top:5px; background:#435274; width:6px; height:6px; border-radius:50%; }
.peach-online { display:inline-block; width: 6px; height:6px; margin-inline-end: 4px; border-radius:50%; background:#49ad79; }
.peach-online.offline { background:#9d8e9a; }
.peach-lock { flex:1; display:flex; flex-direction:column; align-items:center; gap: 5px; padding-top: 27px; }
.peach-lock strong { font-size: clamp(52px, 8vw, 72px); font-weight: 650; line-height: 1.05; letter-spacing: -.07em; }
.peach-lock button { margin: auto 0 15px; background:#fff2; border:1px solid #fff5; min-width:105px; }
.peach-brand { justify-content:start; font-weight:700; padding: 0 0 12px; }
.peach-brand button { margin-inline-start:auto; font-size:11px; background:#fff2; }
.phone-home { background:none; padding: 6px 12px 0; display:flex; flex-direction:column; min-height:0; }
.phone-apps, .peach-dock { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px 5px; }
.peach-dock { margin-top:auto; padding: 8px 5px; border-radius:20px; background:#fbebf63b; border:1px solid #fff3; }
.phone-app { gap:3px; color:inherit; min-width:0; font-size:11px; text-shadow:0 1px 3px #2b1d37; }
.app-icon { width:min(52px,100%); height:auto; aspect-ratio:1; background:none; box-shadow:none; }
.app-icon img { width:100%; display:block; filter:drop-shadow(0 3px 3px #241a3b52); }
[data-icons="peach"] .app-icon img { filter:sepia(.52) saturate(1.14) hue-rotate(327deg) drop-shadow(0 3px 3px #241a3b52); }
[data-icons="dark"] .app-icon img { filter:brightness(.7) saturate(.86) drop-shadow(0 3px 3px #241a3b52); }
.peach-edit-note { font-size:11px; }
.peach-nav { min-height:39px; padding-inline: 8px; touch-action:none; }
.peach-nav button { min-width:36px; }
.peach-nav .peach-home-indicator { min-width:118px; }
.peach-home-indicator span { width:98px; height:4px; border-radius:6px; display:block; margin:auto; background:currentColor; opacity:.8; }
.peach-system { padding: 8px 13px; }
.peach-system-head { font-size:20px; margin-bottom:12px; }
.peach-system-head button { font-size:13px; }
.peach-system label, .peach-list-button { min-height:42px; border-bottom:1px solid var(--rule); }
.peach-system .peach-list-button { display:grid; text-align:left; background:var(--panel); margin:7px 0; width:100%; padding:10px; }
.peach-list-button span, .peach-system p { color:var(--secondary); }
.peach-system :is(select,input), .peach-search { accent-color:#a45a6a; color:var(--ink); background:var(--panel); border:1px solid var(--rule); border-radius:8px; padding:5px; max-width:55%; }
.peach-search { max-width:none; width:100%; margin-bottom:9px; }
.phone-head { color:var(--ink); padding:6px 13px; border-bottom:1px solid var(--rule); min-height:40px; }
.phone-title { font-size:19px; }
.phone-home-back { color:var(--accent); }
.phone-body { min-height:0; overscroll-behavior:contain; }
.peach-device .task { background:var(--panel); }
.peach-device :is(.muted,.task-meta) { color:var(--secondary); }
.peach-sprint { display:flex; gap:18px; align-items:center; padding: 12px 4px 22px; }
.peach-sprint svg { width:105px; }
.peach-sprint strong { display:block; font-size:21px; }
.peach-dim { pointer-events:none; position:absolute; inset:0; background:#140f24; z-index:2; }
.peach-device :is(button,input,select):focus-visible { outline:2px solid #eb9c99; outline-offset:2px; }
.peach-device .phone-body { animation: peach-app-enter 230ms ease-out both; }
@keyframes peach-app-enter { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: none; } }
@keyframes peach-rise { from{ transform:translateY(24px); opacity:0 } to{transform:none;opacity:1} }
[data-motion="false"], [data-motion="false"] .phone-body { animation:none; }
[data-motion="false"] .app-icon { transition:none; }
@media(prefers-reduced-motion:reduce) { .peach-device, .peach-device .phone-body { animation:none; } }
@media(max-height:540px) {
  .peach-status{ min-height:31px; }
  .phone-apps{ gap:7px 4px; }
  .peach-brand{ padding-bottom:4px; }
  .app-icon{ width:min(40px,100%); }
}
</style>

<style scoped>
.peach-device:is([data-app="messages"],[data-app="match"],[data-app="moment"]){--ink:#182333;--secondary:#657182;--surface:#fcfcfd;--panel:#f0f2f5;--rule:#dce1e8;--accent:#1579e8}
.peach-device[data-app="match"]{--surface:#fffdf9;--panel:#f4f0e9;--accent:#b65b2a}
.peach-device[data-app="moment"]{--accent:#65559b}
.peach-device[data-theme="dark"]:is([data-app="messages"],[data-app="match"],[data-app="moment"]){--ink:#edf2f7;--secondary:#a9b5c4;--surface:#171d26;--panel:#242d39;--rule:#394555;--accent:#81b5fa}
.peach-device :is(img[src$="messages.png"],img[src$="match.png"],img[src$="moment.png"]){filter:none}

.peach-device.peach-ar {
  --ink: #edf9ff;
  --secondary: #b4ccd4;
  --surface: rgba(8, 23, 30, 0.94);
  --panel: #142c36;
  --rule: #40616b;
  --accent: #8bf0dc;
  width: min(640px, calc(100% - 28px));
  height: min(620px, calc(100% - 28px));
  border: 1px solid #5d918f;
  border-radius: 0 20px 0 0;
  outline: none;
  box-shadow: 0 14px 42px #001118a0;
  animation: peach-ar-open 180ms ease-out both;
}
.peach-ar .peach-status { border-bottom: 1px solid var(--rule); }
.peach-ar .ar-city { color: var(--accent); font-size: 12px; }
.peach-ar .phone-home { padding: 14px 16px 8px; }
.peach-ar .phone-apps { grid-template-columns: repeat(auto-fit, minmax(72px, 1fr)); }
.peach-ar .peach-dock { border-radius: 0; background: var(--panel); border-color: var(--rule); }
.peach-ar .peach-home-indicator span { height: 2px; border-radius: 0; }
.peach-ar .ar-map-link {
  align-self: flex-start;
  margin-bottom: 12px;
  padding: 6px 12px;
  color: var(--accent);
  background: var(--panel);
  border: 1px solid var(--rule);
  cursor: pointer;
}
@keyframes peach-ar-open { from { opacity: 0; transform: scaleY(.97); } }
.peach-ar[data-motion="false"] { animation: none; }
@media (prefers-reduced-motion: reduce) { .peach-device.peach-ar { animation: none; } }
</style>

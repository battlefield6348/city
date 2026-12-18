<script setup lang="ts">
import type { SwimStatus } from '@/city/swimming';
import { PIG_SKILL_HINT, type PigFormKind } from '@/city/pigForm';
import CityLoadingTips from '@/components/CityLoadingTips.vue';
import { countdownText, LAUNCH_AT, launchPhase } from '@/city/launchEvent';
import { computed, defineAsyncComponent, reactive, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { DEMO_CITIES, STATIC } from '@/api/demo';
import { NButton, NDrawer, NDrawerContent, NDropdown, NModal, NSelect, NSpin, useMessage, type GlobalThemeOverrides } from 'naive-ui';
import { loadQuality, QUALITIES, QUALITY_LABELS, saveQuality, type Quality } from '@/city/futureLook';

import { api } from '@/api/client';
import { STATUS_LABELS, TYPE_LABELS, type IssueDetail, type IssueSummary } from '@/api/issues';
import { SPRINT_TYPES, type Sprint } from '@/api/sprints';
import { avatarOf, isScout } from '@/city/avatars';
import { parseClock } from '@/city/atmosphere';
import { parseSeason } from '@/city/season';
import { KAIJU_HP, kaijuClock, npcKaijuId } from '@/city/kaiju';
import { PLAY, RETRO } from '@/play';
import { colorOf } from '@/city/userColors';
import CityChat, { type ChatLine } from '@/city/CityChat.vue';
import CityKillFeed, { type KillLine } from '@/city/CityKillFeed.vue';
import CityTouchControls from '@/city/CityTouchControls.vue';
import { packKill, parseKill, type Kill } from '@/city/kills';
import { packDeathNote, parseDeathNote, REAP_DELAY } from '@/city/deathNote';
import CityNotebook from '@/city/CityNotebook.vue';
import CityOffboardingScroll from '@/city/CityOffboardingScroll.vue';
import CityLifeBook from '@/city/CityLifeBook.vue';
import CityDoraemonModal from '@/city/CityDoraemonModal.vue';

import CityQuitCalc from '@/city/CityQuitCalc.vue';
import { MAX_COLLAPSES, parseCollapses } from '@/city/collapse';
import CityLegend from '@/city/CityLegend.vue';
import CityMap from '@/city/CityMap.vue';
import CityMinimap from '@/city/CityMinimap.vue';
import CitySpeedometer from '@/city/CitySpeedometer.vue';
import CityWanted from '@/city/CityWanted.vue';
import CityRush from '@/city/CityRush.vue';
import type { KnockCause } from '@/city/ps5Rush';
import { makeBase } from '@/city/mapDraw';
import { createPeachSession } from '@/city/peach/state';
import CityPhone from '@/city/CityPhone.vue';
import CityAgeGate from '@/city/CityAgeGate.vue';
import { ageGateWire, parseAgeGate, type AgeGate } from '@/city/bouncer';
import CityHelp from '@/city/CityHelp.vue';
import CityChurch from '@/city/CityChurch.vue';
import CityPyramid from '@/city/CityPyramid.vue';
import CitySansa from '@/city/CitySansa.vue';
import CityShrine from '@/city/CityShrine.vue';
import CityTemple from '@/city/CityTemple.vue';
import CityCivic from '@/city/CityCivic.vue';
import LabCourse from '@/lab/LabCourse.vue';
import CityFlight from '@/city/CityFlight.vue';
import CityPs6Modal from '@/city/CityPs6Modal.vue';
import CityWorkModal from '@/city/CityWorkModal.vue';
import CityArcade from '@/city/CityArcade.vue';
import CityBench from '@/city/CityBench.vue';
import CityRetroLab from '@/city/CityRetroLab.vue';
import type { ArcadeSession } from '@/city/arcade/cabinets';
import type { LootBag, OwnedLoot } from '@/city/costco';
import CityGossip from '@/city/CityGossip.vue';
import CityGossipReader from '@/city/CityGossipReader.vue';
import { readStore, writeStore } from '@/issues/safeStorage';
import CitySpringScan from '@/city/CitySpringScan.vue';
import CitySpringCloseup from '@/city/CitySpringCloseup.vue';
import { doneThisWeek, LAMP_LABEL, LAMP_LIFE, MAX_LAMPS, packLamps, todayPick, type Lamp } from '@/city/mazu';
import { jiaoOf, type RiteKind } from '@/city/rites';
import { staleIssues } from '@/city/sansa';
import { addCandle, packCandles, type Candle } from '@/city/church';
import { loadEmas } from '@/city/shrine';
import { loadView, saveView, type CityView as CityViewMode } from '@/city/pixel/viewPref';
import { disposeSound, isSoundMuted, playBikeBell, playSeaCombat, playSeaMonster, playFirework, setBeachAmbient, setSacredAmbient, setSoundMuted, setSoundNight, unlockSound } from '@/city/sacredSound';
import type { SiteKind } from '@/city/suburbs';
import { CityScene } from '@/city/CityScene';
import { CAR_VARIANTS } from '@/city/cityVehicleModel';
import { setCityTheme } from '@/city/cityRuntime';
import { ELEVATOR_SECONDS, type PilotHud, type CarHint, type CityMode, type CityDeparture, type DeathCause, type LaborHud, type LapTimer, type RebuildHud, type RushHud, type TowerHint } from '@/city/cityEvents';
import { isEditable, TOUCH } from '@/city/cityInput';
import type { Team } from '@/api/types';
import CityRace from '@/city/CityRace.vue';
import CityKitchenApp from '@/city/CityKitchenApp.vue';
import { useHomeCookingRoom } from '@/city/useHomeCookingRoom';
import CityRaceApp from '@/city/CityRaceApp.vue';
import CityGarageApp from '@/city/CityGarageApp.vue';
import CityTvApp from '@/city/CityTvApp.vue';
import CityStudyDock from '@/city/CityStudyDock.vue';
import CityCarMod from '@/city/CityCarMod.vue';
import type { CarMod } from '@/city/carMod';
import CityCookingHud from '@/city/CityCookingHud.vue';
import { cookingHud, type CookingHudData } from '@/city/homeCooking';
import { canListenTab, listenTab, type TabBeat } from '@/city/tabBeat';
import { BLACKOUT_AT, STAGGER_FROM, SWAY_FROM } from '@/city/drink';
import { packDisco, packHomeEnv, packScreen, packTv, parseDisco, parseHomeEnv, parseScreen, parseTv, tvPause, tvPlay, tvResume, tvSeek, tvStop, TV_OFF, type HomeTvState, type TvSource } from '@/city/homeTv';
import { isMoto, loadMyMoto, loadMyVehicle, saveMyMoto, saveMyVehicle, type MyVehicle } from '@/city/myVehicle';
import type { TrackKind } from '@/city/raceTrack';
import { useCityRace } from '@/city/useCityRace';
import { layoutCity, type Building } from '@/city/layout';
import { cityTeamFromQuery, resolveTeamCity, teamIssues } from '@/city/teamCity';
import { canLeave, cityFor, missingLessons } from '@/city/newcomer';
import { getMyTraining, type Training } from '@/api/lab';
import { lessonById } from '@/lab/lessons';
import { CITY_THEMES, type CityTheme } from '@/city/cityThemes';
import { CYBER_LABELS } from '@/city/cyberArms';
import { MUSOU_CHARGE, MUSOU_SECONDS } from '@/city/magicGuards';
import { spellBook } from '@/city/spells/spellBook';
import { spellCost, COOLDOWN, MAX_SPELLS, parseSpells, SPELLS, type SpellKind } from '@/city/spells/wandSpell'; // S229 魔杖施法同步
import { isGrand, MIN_FLOORS, parseRebuilds, type Offset, type Rebuild } from '@/city/rebuild';
import { FLASH_SECONDS } from '@/city/rebuildGame';
import { HIDDEN_STALE_AFTER, IDLE_EVERY, parseChat, parsePeer, parsePing, type Ping, type PingKind, STALE_AFTER, type PeerMode } from '@/city/peers';
import { applyHostWorld, cityTrafficHost, receiveCityHop, startCityRoomSync } from '@/city/cityRoomSync';
import { parsePolice, parsePoliceHits, type PoliceHit } from '@/city/police';
import { parseArmy, type ArmyWire } from '@/city/army';
import { parseLockWarn, type LockWarn, type LockWire } from '@/city/lockOn';
import { summonAngle, summonSlots, type SummonKind } from '@/city/summonWheel';
import { allowHit, GUN_LABELS, MAX_HITS, type HitBudget, MAX_HP, MAG, parseAirBursts, parseHits, parseTires, parseBooms, parseShots, type ShotWire, wheelSlots, wheelAngle, ODM_LABEL, type WheelPick, type Gun, type Hit, type Weapon, isGun, WEAPON_LABELS } from '@/city/combat';
import { myTasks } from '@/city/phone';
import type { TrafficEvent, TrafficWire } from '@/city/trafficSync';
import type { Point } from '@/city/walk';
import IssueDetailPanel from '@/issues/IssueDetail.vue';
import IssueDrawerHeader from '@/issues/IssueDrawerHeader.vue';
import { useAuthStore } from '@/stores/auth';
import { usePersonLabel } from '@/issues/usePersonLabel';
import { usePeopleStore } from '@/stores/people';
import { useThemeStore } from '@/stores/theme';
import { sumPoints } from '@/sprints/points';
import { pressure, type ClashHud } from '@/city/spells/elements';
import { connectionId, onElement, sendElement, onDataChange, onSummon, sendCity, setCityRoom, type CityEvent } from '@/realtime';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const people = usePeopleStore();
const { renderPersonLabel } = usePersonLabel();
const theme = useThemeStore();
const message = useMessage();
// 我的車（S131）：手機挑一款，走路時按 C 叫到身旁；只存在這台電腦（localStorage）
const myVehicle = ref<MyVehicle>(loadMyVehicle());
function pickVehicle(v: MyVehicle) {
  myVehicle.value = v;
  saveMyVehicle(v);
  scene.value?.setMyVehicle(v);
}
// 我的機車（S226）：兩輪的另外一款，C 輪盤「🏍️ 我的機車」叫
const myMoto = ref<MyVehicle>(loadMyMoto());
function pickMoto(v: MyVehicle) {
  myMoto.value = v;
  saveMyMoto(v);
  scene.value?.setMyMoto(v);
}
// 客廳電視播 YouTube（2026-11-20 使用者）：手機的「電視」分頁控制，只有人在住家裡才能按；狀態放進城市狀態 tv 廣播，取最新的
const homeTv = ref<HomeTvState>(TV_OFF);
const tvInHome = ref(false);
function setTv(next: HomeTvState) {
  if (!scene.value?.inHomeNow()) return message.warning('要在自己家裡才能控制電視');
  homeTv.value = next;
  scene.value.setHomeTv(next);
}
const tvPlaySrc = (src: TvSource) => setTv(tvPlay(src, Date.now()));
const tvPauseNow = () => setTv(tvPause(homeTv.value, Date.now()));
const tvResumeNow = () => setTv(tvResume(homeTv.value, Date.now()));
const tvSeekNow = (sec: number) => setTv(tvSeek(homeTv.value, sec, Date.now()));
const tvStopNow = () => setTv(tvStop(Date.now()));
const studyTv = ref<HomeTvState>(TV_OFF);
const studyDockOpen = ref(false);
// 車庫改裝（S201）：開車停在住家車庫改裝區時提示按 E，面板開著時暫停城市；改裝只存在這台電腦、只有自己看得到
const carModBay = ref(false);
const garageLift = ref<'down' | 'up' | null>(null); // S222 站在（開車停在）升降平台上
const carModOpen = ref<{ vehicle: string; mods: Record<string, CarMod> } | null>(null); // S224：每款車各一份，面板可以換車款
// S226 改裝畫面切光線：暫時固定遊戲時間，關掉面板放回原本的（開發時網址 ?time= 固定的也照放回）
let carModClock: { before: number | null } | null = null;
function carModLight(minute: number | null) {
  if (!scene.value) return;
  carModClock ??= { before: scene.value.clockFixed };
  scene.value.setClockOverride(minute ?? carModClock.before);
}
function restoreCarModClock() {
  if (carModClock) scene.value?.setClockOverride(carModClock.before);
  carModClock = null;
}
function closeCarMod() {
  carModOpen.value = null;
  scene.value?.setCarModDraft(null);
  restoreCarModClock();
}
function saveCarModNow(vehicle: string, mod: CarMod) {
  const pick = scene.value?.saveCarMod(vehicle, mod);
  restoreCarModClock();
  carModOpen.value = null;
  if (pick) (isMoto(pick) ? pickMoto : pickVehicle)(pick as MyVehicle);
}
const homeLightMode = ref<'off' | 'warm' | 'bright'>((() => {
  try {
    if (typeof localStorage === 'undefined') return 'off';
    const v = localStorage.getItem('iini-city-home-light');
    if (v === 'warm' || v === 'bright' || v === 'off') return v;
    return localStorage.getItem('iini-city-home-warm-light') === '1' ? 'warm' : 'off';
  } catch { return 'off'; }
})());
const homeCurtains = ref((() => {
  try { return typeof localStorage !== 'undefined' && localStorage.getItem('iini-city-home-curtains') === '1'; } catch { return false; }
})());
const activePigForm = ref<PigFormKind | null>(null);
function cycleHomeLightMode() {
  scene.value?.cycleHomeLightMode();
}
function toggleHomeCurtains() {
  scene.value?.toggleHomeCurtains();
}
function setStudyTv(next: HomeTvState) {
  studyTv.value = next;
  scene.value?.setStudyTv(next);
}
const studyPlaySrc = (src: TvSource) => setStudyTv(tvPlay(src, Date.now()));
const studyPauseNow = () => setStudyTv(tvPause(studyTv.value, Date.now()));
const studyResumeNow = () => setStudyTv(tvResume(studyTv.value, Date.now()));
const studySeekNow = (sec: number) => setStudyTv(tvSeek(studyTv.value, sec, Date.now()));
const studyStopNow = () => setStudyTv(tvStop(Date.now()));
function openLabFromStudy() {
  studyDockOpen.value = false;
  labOpen.value = true;
}
// 夜店點歌（S185，2026-11-24 使用者：跟住家一樣）：人在夜店裡手機才有「夜店點歌」，狀態放進城市狀態 ck 廣播；銀幕開關 cs
const clubTv = ref<HomeTvState>(TV_OFF);
const clubScreenOn = ref(true);
let clubTipShown = false; // 進夜店的手機提示只跳一次
function setClub(next: HomeTvState) {
  if (!scene.value?.inClubNow()) return message.warning('要在夜店裡才能點歌');
  clubTv.value = next;
  scene.value.setClubTv(next);
}
const clubPlaySrc = (src: TvSource) => setClub(tvPlay(src, Date.now()));
const clubPauseNow = () => setClub(tvPause(clubTv.value, Date.now()));
const clubResumeNow = () => setClub(tvResume(clubTv.value, Date.now()));
const clubSeekNow = (sec: number) => setClub(tvSeek(clubTv.value, sec, Date.now()));
const clubStopNow = () => setClub(tvStop(Date.now()));
const toggleClubScreen = () => scene.value?.toggleClubScreen();
// 舞廳燈跟著音樂（2026-11-23 使用者）：分享這個分頁的音訊、本機分析節拍，不送出去
let tabBeat: TabBeat | null = null;
const beatOn = ref(false);
function stopBeat() {
  tabBeat?.stop();
  tabBeat = null;
  beatOn.value = false;
  scene.value?.setHomeBeat(null);
}
async function toggleBeat() {
  if (tabBeat) return stopBeat();
  try {
    const b = await listenTab(stopBeat);
    tabBeat = b;
    beatOn.value = true;
    scene.value?.setHomeBeat(b.read);
  } catch (e) {
    message.warning(e instanceof Error && e.name !== 'NotAllowedError' ? e.message : '沒有分享分頁音訊，燈光照固定節奏');
  }
}
onBeforeUnmount(stopBeat);
// 場景可能是夜晚，但介面仍是淺色；按鈕要有自己的底色，不能透出夜空。
const cityButtonTheme: NonNullable<GlobalThemeOverrides['Button']> = {
  color: 'var(--iini-overlay)',
  colorHover: 'var(--iini-card)',
  colorPressed: 'var(--iini-sunken)',
  colorFocus: 'var(--iini-card)'
};

const issues = ref<IssueSummary[]>([]);
// 團隊城市（S225）：網址 ?team=<id> 是哪一隊的城市（0＝預設城市），沒帶就是自己隊的；換城市是整頁重新載入（city/teamCity.ts）
const cityTeam = cityTeamFromQuery(route.query.team, auth.user?.team_id);
// 網址換了城市（導覽列的「城市」、上一頁）：主題是編譯期常數、要整頁重新載入
watch(() => route.query.team, () => window.location.reload());
setCityRoom(cityTeam ?? 0);
const cityTheme = shallowRef<CityTheme>(CITY_THEMES.default);
const aiCityTeamIdRef = ref<number | null>(null);
const sprints = ref<Sprint[]>([]);
const loading = ref(false);
// 載入畫面（S75）：工單第一次抓完（成功失敗都算）而且場景的模型都載完才收起來，之後不再出現
const issuesReady = ref(false);
const kits = ref({ done: 0, total: 0 });
const booted = ref(false);
const bootProgress = computed(() => (kits.value.done + (issuesReady.value ? 1 : 0)) / (kits.value.total + 1));
// 讀取畫面的連動活動（見 city/launchEvent.ts）：讀取中每秒更新倒數，進城後停掉
const bootNow = ref(Date.now());
const bootClock = setInterval(() => { if (booted.value) clearInterval(bootClock); else bootNow.value = Date.now(); }, 1000);
onBeforeUnmount(() => clearInterval(bootClock));
const launch = computed(() => launchPhase(bootNow.value));
// 活動期間讀取畫面至少停 LAUNCH_BOOT_MS（2026-11-18 使用者：讀完了也多看一下活動畫面）；平常讀完就收
const LAUNCH_BOOT_MS = 3000;
const bootStart = Date.now();
let bootTimer: ReturnType<typeof setTimeout> | undefined;
onBeforeUnmount(() => clearTimeout(bootTimer));
// 卡住的人（2026-12-18 使用者：有些人卡在讀取畫面進不去）：初始化出錯直接顯示；進度 BOOT_STALL_MS 沒動提示重新整理
const bootError = ref('');
const BOOT_STALL_MS = 30_000;
let bootMovedAt = Date.now();
const bootStalled = computed(() => bootNow.value - bootMovedAt > BOOT_STALL_MS);
const reloadPage = () => window.location.reload();
watch([issuesReady, kits], () => {
  bootMovedAt = Date.now();
  if (!issuesReady.value || kits.value.total === 0 || kits.value.done < kits.value.total || bootTimer) return;
  const finishBoot = () => {
    booted.value = true;
    try {
      if (sessionStorage.getItem('iini-city-ufo-warp') === '1') {
        sessionStorage.removeItem('iini-city-ufo-warp');
        window.setTimeout(() => scene.value?.enterPilotUfo(true), 250);
      } else if (sessionStorage.getItem('iini-city-ufo-labor') === '1') {
        sessionStorage.removeItem('iini-city-ufo-labor');
        scene.value?.enterLaborFactory(true);
      }
    } catch { /* ignore */ }
  };
  const wait = launch.value ? bootStart + LAUNCH_BOOT_MS - Date.now() : 0;
  if (wait <= 0) finishBoot();
  else bootTimer = setTimeout(finishBoot, wait);
});
const host = ref<HTMLDivElement | null>(null);
const scene = shallowRef<CityScene | null>(null);
// 效能基準（S209）：開發環境或建置時 VITE_BENCH=on，網址帶 ?bench 才跑（見 city/bench.ts、docs/designs/2026-11-30-city-retro-25d-perf.md）
const benchOn = (import.meta.env.DEV || import.meta.env.VITE_BENCH === 'on') && route.query.bench !== undefined;
// Retro 2.5D 樣板（S210）：只在開發環境，網址帶 ?retro=tilt|shear 才開 Retro Visual Lab（city/CityRetroLab.vue）
const retroLabOn = import.meta.env.DEV && route.query.retro !== undefined;
const kitchen = useHomeCookingRoom(scene, text => message.info(text), conn => online.get(conn)?.user, () => online.keys());
// 多人競賽（S88-4）：手機的「賽車」App 發起、邀請、倒數、名次；狀態與同步在 city/useCityRace
const trackKinds = ref<TrackKind[]>([]);
const race = useCityRace({ scene, me: () => connectionId(), tracks: () => trackKinds.value.length, notify: (t) => message.info(t) });

const layout = computed(() => layoutCity(issues.value));
const districtCount = computed(() => layout.value.districts.filter((d) => d.key && !d.civic).length);
const hasUnsorted = computed(() => layout.value.districts.some((d) => !d.key));
const byKey = computed(() => new Map(issues.value.map((i) => [i.key, i])));
// 提示框的點數；沒填顯示「未估」
const pointsText = (p: number | null | undefined) => (p == null ? '未估' : `${p} 點`);

// 篩選：Sprint（全部 / 進行中 / 某個）、負責人（全部 / 我的 / 某人）；不符合的建築退到背景
const sprintFilter = ref<'active' | number | null>(null);
const assigneeFilter = ref<'me' | number | null>(null);
const sprintOptions = computed(() => [
  { label: '進行中的 Sprint', value: 'active' as const },
  ...sprints.value.map((s) => ({ label: s.state === 'active' ? `${s.name}（進行中）` : s.name, value: s.id }))
]);
const assigneeOptions = computed(() => [{ label: '我的', value: 'me' as const }, ...people.filterOptions]);
const activeSprintId = computed(() => sprints.value.find((s) => s.state === 'active')?.id ?? null);

const dimmed = computed(() => {
  const sprint = sprintFilter.value === 'active' ? activeSprintId.value : sprintFilter.value;
  const who = assigneeFilter.value === 'me' ? (auth.user?.id ?? null) : assigneeFilter.value;
  const out = new Set<string>();
  if (sprintFilter.value === null && who === null) return out;
  // 選了「進行中的 Sprint」但現在沒有進行中的：全部退到背景（不能把沒排 Sprint 的工單當成符合）
  const noActive = sprintFilter.value === 'active' && activeSprintId.value === null;
  for (const b of layout.value.buildings) {
    const i = byKey.value.get(b.key);
    if (!i) continue;
    if (noActive || (sprintFilter.value !== null && i.sprint_id !== sprint)) out.add(b.key);
    else if (who !== null && i.assignee_id !== who) out.add(b.key);
  }
  return out;
});
const shown = computed(() => layout.value.buildings.length - dimmed.value.size);

// 只採用最後一次 load 的結果；晚到的舊回應不能蓋掉 onUpdated 剛改好的外觀
let loadSeq = 0;
let builtLayout = ''; // 上次交給場景的佈局（JSON），一樣就不重建
async function load(fitCamera: boolean) {
  const seq = ++loadSeq;
  loading.value = true;
  try {
    await people.ensure();
    const [list, sp] = await Promise.all([api<IssueSummary[]>('GET', '/issues'), api<Sprint[]>('GET', '/sprints')]);
    if (seq !== loadSeq) return;
    issues.value = teamIssues(list, new Map(people.people.map((p) => [p.id, p.team_id])), cityTeam);
    sprints.value = sp;
    // 即時同步每次都重抓全部工單；改描述、留言、Sprint、成員這類不影響城市外觀的變更，佈局算出來一模一樣，
    // 不用整城重建（重建要清掉重畫全城與郊區，每次都會卡一下、所有在城裡的人一起卡）。篩選、屋頂顏色各有自己的更新
    const json = JSON.stringify(layout.value);
    if (fitCamera || json !== builtLayout) scene.value?.setLayout(layout.value, fitCamera);
    builtLayout = json;
    scene.value?.setDimmed(dimmed.value);
  } catch (e) {
    if (seq === loadSeq) message.error((e as Error).message);
  } finally {
    if (seq === loadSeq) loading.value = false;
    issuesReady.value = true;
  }
}

watch(dimmed, (d) => scene.value?.setDimmed(d));

// 大樓擺盪重蓋（S189）：全城共用的紀錄，別人蓋完即時同步重抓
const rebuilds = shallowRef(new Map<string, Rebuild>());
let rebuildsSeen = 0; // 看過的最新一筆更新時間：別人剛蓋完美的才放煙火，第一次載入不放
const rebuildsSaving = new Map<string, Rebuild>(); // 自己剛蓋完、PUT 還沒回來的：重抓時蓋在伺服器的舊資料上
let rebuildsSeq = 0;
async function loadRebuilds() {
  const seq = ++rebuildsSeq;
  let next: Map<string, Rebuild>;
  try {
    next = parseRebuilds(await api<unknown>('GET', '/city/rebuilds'));
  } catch {
    return; // 讀不到就照原本的大樓畫，不擋進城
  }
  if (seq !== rebuildsSeq) return; // 只採用最後一次
  for (const [k, r] of rebuildsSaving) next.set(k, r);
  const fresh = [...next.values()].filter((r) => rebuildsSeen && r.updatedAt > rebuildsSeen && Date.now() - r.updatedAt < 30_000 && isGrand(r.offsets));
  rebuildsSeen = Math.max(rebuildsSeen, Date.now(), ...[...next.values()].map((r) => r.updatedAt));
  rebuilds.value = next;
  for (const r of fresh) scene.value?.celebrate(r.key);
}
watch(rebuilds, (m) => scene.value?.setRebuilds(m));
const rebuildHud = ref<RebuildHud | null>(null);
const rebuildFlash = ref<{ text: string; n: number } | null>(null);
let rebuildFlashTimer: ReturnType<typeof setTimeout> | undefined;
function onRebuild(hud: RebuildHud | null) {
  rebuildHud.value = hud;
  if (!hud?.flash) return;
  rebuildFlash.value = { text: hud.flash === 'perfect' ? '完美！' : '太歪了，重丟', n: (rebuildFlash.value?.n ?? 0) + 1 };
  clearTimeout(rebuildFlashTimer);
  rebuildFlashTimer = setTimeout(() => (rebuildFlash.value = null), FLASH_SECONDS * 1000);
}
// 管理員重置指定那棟（2026-11-25 使用者）：準心對到重蓋過的按 L
async function resetRebuild(key: string) {
  if (!auth.isAdmin || !rebuilds.value.has(key)) return;
  if (!window.confirm(`把 ${key} 重置回原本的樣子？蓋的人的紀錄會刪掉。`)) return;
  try {
    await api('DELETE', `/city/rebuilds/${key}`);
    const next = new Map(rebuilds.value);
    next.delete(key);
    rebuilds.value = next;
    message.success(`${key} 已重置`);
  } catch (e) {
    message.error((e as Error).message);
  }
}
async function onRebuilt(key: string, offsets: Offset[]) {
  // 先照自己蓋的畫（場景等這份紀錄才把那棟畫回來）；成功換成伺服器回的，失敗還原
  const mine: Rebuild = { key, offsets, builder: auth.user?.display_name ?? '', updatedAt: Date.now() };
  const prev = rebuilds.value.get(key);
  rebuildsSaving.set(key, mine);
  rebuilds.value = new Map(rebuilds.value).set(key, mine);
  if (isGrand(offsets)) {
    scene.value?.celebrate(key);
    message.success('完美重蓋！這棟升級了');
  }
  try {
    const saved = parseRebuilds([await api<unknown>('PUT', `/city/rebuilds/${key}`, { offsets })]).get(key) ?? mine;
    rebuildsSeen = Math.max(rebuildsSeen, saved.updatedAt); // 自己蓋的之後重抓不再放一次煙火
    rebuilds.value = new Map(rebuilds.value).set(key, saved);
  } catch (e) {
    message.error((e as Error).message);
    const back = new Map(rebuilds.value);
    if (prev) back.set(key, prev);
    else back.delete(key);
    rebuilds.value = back;
  } finally {
    rebuildsSaving.delete(key);
  }
}
// 每個人的顏色（S35）：屋頂照負責人上色，成員名單（含別人改顏色時的即時同步）變了就交給場景
const ownerColors = computed(() => new Map(people.people.map((p) => [p.id, colorOf(p)])));
watch(ownerColors, (c) => scene.value?.setOwnerColors(c));

// 滑過建築的提示
const tip = ref<{ b: Building; x: number; y: number } | null>(null);
const tipIssue = computed(() => (tip.value ? byKey.value.get(tip.value.b.key) : undefined));
const tipRebuild = computed(() => {
  const r = tip.value && rebuilds.value.get(tip.value.b.key);
  return r && tip.value!.b.stage === 'done' && tip.value!.b.floors >= MIN_FLOORS && r.offsets.length === tip.value!.b.floors && isGrand(r.offsets) ? r : null;
});
const TIP_W = 300;
const TIP_H = 90;
const tipStyle = computed(() => {
  if (!tip.value || !host.value) return {};
  const { x, y } = tip.value;
  const flipX = x + 14 + TIP_W > host.value.clientWidth;
  const flipY = y + 14 + TIP_H > host.value.clientHeight;
  return { left: `${flipX ? x - 14 - TIP_W : x + 14}px`, top: `${flipY ? y - 14 - TIP_H : y + 14}px` };
});

// 第一人稱行走：orbit 俯瞰、choose 等著點地面、walk 行走；locked 是游標鎖住（滑鼠在轉頭）
const cityMode = ref<CityMode>('orbit');
watch(cityMode, (m) => {
  if (m !== 'walk') {
    // 強制按 Q 切離行走模式時，立刻清空所有勞改採礦畫面、十字鎬工具與廣播提示
    laborHud.value = null;
    laborMineFx.value = null;
    laborPickSwing.value = false;
    clearLaborDialog();
  }
});
const locked = ref(false);
const cookView = ref(false); // 料理鏡頭（S186）：不鎖游標，不顯示「點一下繼續走」
// 靠近車可以按 F 上車、開車中的按鍵提示（場景有變才通知）
const carHint = ref<CarHint>(null);
const rushHud = shallowRef<RushHud | null>(null); // PS5 開賣搶購賽（S180），只在賣場裡
const laborHud = shallowRef<LaborHud | null>(null); // AI 城 UFO 勞改集中營服刑進度 HUD
const laborDialog = ref<{ text: string; tone: 'warn' | 'danger' } | null>(null);
const laborMineFx = ref<{ gotOre: boolean; chancePct: number; mined: number; quota: number; seq: number } | null>(null);
const laborPickSwing = ref(false);
const shockOverlay = ref(false);
const voidHud = ref<{ active: boolean; items: number; portalDist: number; purpleFlash?: boolean } | null>(null);
let laborDialogTimer: ReturnType<typeof setTimeout> | undefined;
let laborMineFxTimer: ReturnType<typeof setTimeout> | undefined;
let laborPickTimer: ReturnType<typeof setTimeout> | undefined;
let shockOverlayTimer: ReturnType<typeof setTimeout> | undefined;
const triggerElectricShock = (ms = 720) => {
  shockOverlay.value = true;
  if (shockOverlayTimer) clearTimeout(shockOverlayTimer);
  shockOverlayTimer = setTimeout(() => { shockOverlay.value = false; }, ms);
};
const showLaborDialog = (text: string, tone: 'warn' | 'danger' = 'warn') => {
  laborDialog.value = { text, tone };
  if (laborDialogTimer) clearTimeout(laborDialogTimer);
  laborDialogTimer = setTimeout(() => { laborDialog.value = null; }, 6500);
};
const triggerLaborMineFx = (fx: { gotOre: boolean; chancePct: number; mined: number; quota: number; seq: number }) => {
  laborMineFx.value = fx;
  laborPickSwing.value = false;
  requestAnimationFrame(() => { laborPickSwing.value = true; });
  if (laborPickTimer) clearTimeout(laborPickTimer);
  laborPickTimer = setTimeout(() => { laborPickSwing.value = false; }, 260);
  if (laborMineFxTimer) clearTimeout(laborMineFxTimer);
  laborMineFxTimer = setTimeout(() => { laborMineFx.value = null; }, 1400);
};
const clearLaborDialog = () => {
  laborDialog.value = null;
  if (laborDialogTimer) clearTimeout(laborDialogTimer);
};
onBeforeUnmount(() => {
  if (laborDialogTimer) clearTimeout(laborDialogTimer);
  if (laborMineFxTimer) clearTimeout(laborMineFxTimer);
  if (laborPickTimer) clearTimeout(laborPickTimer);
  if (shockOverlayTimer) clearTimeout(shockOverlayTimer);
});
const rushHit = shallowRef<{ cause: KnockCause; n: number } | null>(null); // 被打回起點的特效（換 n 重播）
const promptLabel = ref<string | null>(null); // 好市多／住家的動態提示（場景每格算，有變才送）
const promptAlone = ref(false); // AI 城捷運提示：沒有 carHint 也顯示（S227）
const swimStatus = ref<SwimStatus | null>(null);
// 開車的按鍵說明只在上車後顯示 DRIVE_HINT_MS，之後淡出（使用者回報擋住前方）；「按 F 上車」照舊
const DRIVE_HINT_MS = 5000;
const driveHintShown = ref(false);
const wanted = ref({ stars: 0, evading: false }); // 通緝（S56）
const combinerView = ref<{ names: (string | null)[]; left: number | null; running: boolean } | null>(null); // 合體出擊報到名單（S207）
const COMBINER_SLOTS = ['頭胸・噴射機', '手・裝甲車', '腳・鑽頭戰車'];
const skyCarDestination = ref<Parameters<CityScene['skyCarTelemetry']>[0]>('');
const skyCarControls = [
  { id: 'forward', label: '前進' }, { id: 'back', label: '後退' },
  { id: 'left', label: '左轉' }, { id: 'right', label: '右轉' },
  { id: 'up', label: '上升' }, { id: 'down', label: '下降' },
] as const;
function pressSkyCarControl(event: PointerEvent, control: typeof skyCarControls[number]['id']) {
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  scene.value?.setSkyCarTouch(event.pointerId, control);
}
function releaseSkyCarControl(event: PointerEvent) {
  scene.value?.setSkyCarTouch(event.pointerId, null);
}
const skyCarHud = ref<ReturnType<CityScene['skyCarTelemetry']>>(null);
const skyCarHudTimer = PLAY ? setInterval(() => {
  skyCarHud.value = scene.value?.skyCarTelemetry(skyCarDestination.value) ?? null;
}, 200) : undefined;
onBeforeUnmount(() => clearInterval(skyCarHudTimer));
const pilotHud = ref<PilotHud | null>(null); // 合體後駕駛中（S207 第 3 段）
const PILOT_ROLE_NAMES = { head: '頭胸', arms: '手', legs: '腳' } as const;
const PILOT_HELP = { legs: 'W／S 前進後退 · A／D 轉身 · Shift 衝刺 · 空白鍵 跺地震波', arms: '左鍵 揮拳（按住蓄力、放開重拳）· 右鍵 左手砲彈', head: '滑鼠 轉頭瞄準（拳頭打向瞄準處）' } as const;
const kaiju = ref<{ left: number; hp: number; mine: boolean; name: string; energy: number; npc: boolean; titan: boolean; cool: number } | null>(null); // 城裡的怪獸（S126）：倒數、血條
const speedoShown = ref(false); // 時速表（S54）在右下角時提示、聊天往上讓開
const chatBottom = computed(() => (speedoShown.value ? 178 : 12)); // 右下角聊天離底多遠（時速表在時讓開）
const sceneHints = ref<HTMLElement | null>(null); // 場景自己畫的提示（軍艦狀態列）放這裡，Vue 不管裡面
watch([scene, sceneHints], ([s, el]) => s?.setHintHost(el), { immediate: true });
let driveHintTimer: ReturnType<typeof setTimeout> | undefined;
// 開車、開直升機、坐直升機都是在載具上（藏血條與槍）；按鍵說明只在剛上去時顯示一陣子
// 在汽車機車上（駕駛或乘客）：能開槍（2026-11-05），武器與準心照常顯示，準心往上移（CityScene 的 CAR_AIM）
const inCar = computed(() => carHint.value === 'drive' || carHint.value === 'carride');
const piloting = computed(() => inCar.value || carHint.value === 'army-drive' || carHint.value === 'army-fly' || carHint.value === 'pilot' || carHint.value === 'ride' || carHint.value === 'flying' || carHint.value === 'boating' || carHint.value === 'platform' || carHint.value === 'transfer' || carHint.value === 'board' || carHint.value === 'train-stop' || carHint.value === 'combiner-run' || carHint.value === 'combiner-pilot'); // 合體出擊中、駕駛中（S207）也收起血條、武器
const broomActive = computed(() => cityTheme.value.broom && carHint.value === 'pilot');
const CAR_HINT_TEXT: Record<NonNullable<CarHint>, string> = {
  hop: 'Hop 專屬接送 · E 上下車',
  'army-drive': 'W／S 前進後退 · A／D 轉向 · 空白鍵 手煞車 · 滑鼠 瞄準 · 左鍵 開火 · F 下車',
  'army-fly': 'W／S 油門 · A／D 轉彎 · 空白鍵 拉起（要夠快才飛得起來） · Shift 壓低 · 滑鼠 瞄準 · 左鍵 發射飛彈 · F 下機（在空中是跳傘）',
  'gondola-board': '纜車到站 · 車門開了 · 按 F 上車（也可以直接走進車廂）',
  'gondola-wait': '纜車站 · 請稍候車廂進站',
  'gondola-ride': '纜車行進中 · 車門關著，車廂裡可以走動 · V 切換視角',
  'gondola-exit': '纜車到站 · 車門開了 · 按 F 在這站下車（也可以從車門走出去）',
  'spring-board': '按 E 查看步道旁的告示牌',
  gossip: '山頂傳聞板 · 按 E 看傳聞／留紙條',
  civic: '市政大樓大門口 · 按 E 進去看看',
  lab: '高級實驗室 · 按 E 進入課程',
  school: '訓練所 · 按 E 上必修課',
  terminal: '機場航廈 · 按 E 選航線（景點、其他團隊城市）',
  coach: '驛馬車站 · 按 E 搭車前往其他團隊的城市',
  ferry: '渡船碼頭 · 按 E 搭船渡海到其他城市',
  'magic-portal': '魔法傳送門 · 按 E 選擇目的地',
  'city-gate': '城門 · 按 E 開門（幾秒後自己關上）',
  'combiner-pad': '合體出擊平台 · 按 E 待命（三座平台都有人就出擊）· 按 R 直接出擊（缺的部位交給頭胸控制）',
  'combiner-wait': '待命中 · 按 R 不等了直接出擊（名單上的人一起去，缺的交給頭胸）· 再按 E 或走開取消',
  'combiner-run': '合體出擊中 · 合體時按住空白鍵跳過',
  'combiner-pilot': '三軸合神駕駛中 · F 必殺技（大家都按）· Q 撤退',
  'home-door': '住家門口 · 按 E 進門或出門',
  'home-console': '沙發 · 按 E 坐下，坐下後按 I 看電視、按 P 開 PS5',
  'home-bed': '床 · 按 E 躺下',
  'home-desk': '書桌 · 按 E 打開電腦',
  'home-calc': '計算機 · 按 E 算算離職的投資報酬率',
  'home-life-book': '發光的書 · 按 E 翻開《出社會要注意的大小事》',
  'home-arcade': '街機 · 按 E 遊玩',
  'home-notebook': '筆記本 · 按 E 翻開',
  'home-chair': '椅子 · 按 E 坐下',
  'home-study-chair': '書房椅子 · 按 E 坐下',
  'home-study-desk': '書房電腦 · 按 E 操作電腦',
  'home-pig': '小豬 · 按 E 摸摸牠 · 按 F 拍打追打',
  'home-pig-bowl': '飼料盆 · 按 E 倒飼料叫小豬來吃',
  'home-pig-pen': '住家小豬圈 · 按 E 摸摸 / F 倒飼料 / G 趕豬回圈',
  'home-pig-pen-gate': '豬圈柵欄門 · 按 E 開關門 / G 趕豬回圈',
  'labor-door': '勞改工廠大門 · 按 E 開關門',
  'labor-ore': '算力礦石 · 按 E 挖礦勞改',
  'home-sofa-buddy': '哆啦O夢 · 按 E 跟他聊聊',
  'home-upper-sofa': '二樓沙發 · 按 E 坐下休息',
  wildlife: '街頭動物 · 按 E 摸摸 / 按 F 餵點心跟隨',
  'home-cat': '窗邊的貓 · 按 E 互動（連按兩次觸發 OIIA）',
  'home-use': '住家設備 · 按 E 操作',
  'costco-door': '好市多入口 · 按 E 進門或出門',
  'costco-lift': '電梯 · 按 E 搭乘',
  'rush-bell': '開賣鈴 · 按 E 開搶 PS5',
  'costco-ps5': '🛒 好市多棧板 · 按 E 搶購 PS5 Pro 主機',
  'costco-gta6': '🛒 好市多棧板 · 按 E 搶購《GTA 6》首發遊戲片',
  'costco-snatch': '⚡ 按 E 從搶購民眾手中搶走 PS5 /《GTA 6》！',
  'costco-checkout': '💳 好市多收銀櫃台 · 按 E 結帳（或抱著商品直接衝出大門零元購！）',
  'costco-hotdog': '🌭 好市多熟食部 · 按 E 吃 50 元熱狗汽水（補滿生命值）',
  enter: '按 F 上車',
  drive: 'W 油門 · S 煞車／倒車 · A／D 轉向（方向鍵也可以） · 空白鍵 手煞車 · H 閃大燈 · 左鍵 開槍 · Tab 換槍 · V 切換視角 · F 下車',
  heli: '按 F 上直升機',
  plane: '按 F 上飛機',
  'warship-helm': '艦橋的門 · 按 F 掌舵開船',
  'warship-steer': '掌舵中 · W／S 油門（很重，起步和停下都慢） · A／D 轉向 · 滑鼠 看四周 · 慢慢靠回碼頭停靠位置會自動停好 · F 離開舵輪',
  'warship-load': '砲塔艙口 · 按 F 進砲塔室（開砲、裝填）',
  room: '軍艦艙內 · WASD 走動 · Shift 跑',
  'room-exit': '出口 · 按 F 回甲板',
  'room-helm': '艙門（通艦橋） · 按 F 直接掌舵，離開舵輪會回到砲塔室',
  'warship-aa': '防空砲位 · 按 F 操控兩舷八門防空砲',
  'aa-gun': '防空砲手 · 滑鼠瞄天上 · 按住左鍵開火（空爆彈經過飛機附近自動炸，只打天上） · 轉不到的那一舷不打 · F 離開',
  'room-sight': '瞄準鏡 · 按 F 坐下瞄準開砲（砲膛只放 1 發，按 G 叫人裝填）',
  'room-rack': '彈藥架 · 按 E 拿一顆砲彈',
  'room-breech': '砲尾 · 有彈殼先按 E 退掉 · 抱著砲彈按住 E 送彈（約 2 秒，送好自動發「已裝填」） · G 發「已裝填」',
  'room-carry': '抱著砲彈（走比較慢） · 走到砲尾按住 E 送彈',
  cannon: '按 F 操作艦砲',
  'sea-monster': 'W／S 前後 · A／D 轉向 · 滑鼠 看四周 · 左鍵 攻擊準心那裡（巨妖纏船／拍浪、利維坦噴水柱） · Q 回到俯瞰',
  gunnery: '滑鼠 瞄準（準心對到哪就打哪） · 左鍵／空白鍵 發射（砲塔只存 1 發） · G 叫人裝填 · V 落點視角 · F 離開艦砲',
  boat: '按 F 上船',
  station: '環狀線車站 · 按 F 進站（直接到月台）',
  platform: '環狀線車站 · 等列車進站 · 按 F 出站（也可以走下樓梯）',
  transfer: '轉乘站 · 按 E 換到另一條線的月台 · 等列車進站 · 按 F 出站',
  board: '列車到站、車門開了 · 按 F 上車（也可以走進車廂）',
  'train-stop': '車門開了 · 按 F 在這站下車（也可以從車門走出去）',
  flying: 'W／S 油門 · A／D 轉彎 · 空白鍵 拉起（跑道上要夠快才飛得起來） · Shift 壓低 · 滑鼠 看四周 · F 下機（在空中是跳機）',
  boating: 'W／S 油門（放開會滑很遠） · A／D 轉向（要有速度才轉得動） · 空白鍵 急轉 · 滑鼠 看四周 · V 切換視角 · 準心瞄準、左鍵 開砲 · F 下船／跳船（海中游到船旁按 F 上船）',
  pilot: 'W／S 前進後退 · A／D 轉向 · 空白鍵 上升 · Shift 下降 · 滑鼠 瞄準 · 左鍵 發射火箭 · F 下機（在空中是跳機）',
  ride: '你是乘客 · 滑鼠 看四周 · F 下車（直升機、飛機在空中是跳機；郵輪在外海是跳船）',
  carride: '你是乘客 · 滑鼠 看四周 · 左鍵 開槍 · Tab 換槍 · V 切換視角 · F 下車',
  temple: '按 E 參拜',
  tool: '按 E 跟 NPC 領掃帚',
  sweep: '按 E 打掃這一堆',
  'rite-censer': '按 E 持香三拜（拜完插進天公爐） · 移動就停',
  'rite-jiao': '按 E 擲筊 · 移動就停',
  'rite-mat': '按 E 跪拜三拜 · 移動就起身',
  lounge: '按 E 躺上躺椅看海',
  'cafe-seat': '按 E 坐下看海',
  'office-door': '夜店 OFFICE · 按 E 進去',
  'office-exit': '出口 · 按 E 回到街上',
  'office-seat': '按 E 坐下',
  'office-screen': '超大銀幕開關 · 按 E 切換',
  'office-bar': '吧檯 · 按 E 跟 Bartender 點一杯',
  chair: 'W 前進 · S 後退 · A／D 轉向（停著也能原地轉）· 空白鍵 甩尾 · H 按鈴 · F 下來',
  lying: '滑鼠 看四周 · 按 E 或移動就起身'
};
watch(carHint, (h, prev) => {
  if ((h !== 'drive' && h !== 'carride' && h !== 'army-drive' && h !== 'army-fly' && h !== 'pilot' && h !== 'ride' && h !== 'flying' && h !== 'boating' && h !== 'platform' && h !== 'transfer' && h !== 'board' && h !== 'train-stop') || prev === h) return;
  driveHintShown.value = true;
  clearTimeout(driveHintTimer);
  driveHintTimer = setTimeout(() => (driveHintShown.value = false), DRIVE_HINT_MS);
});
onBeforeUnmount(() => clearTimeout(driveHintTimer));
// 血量（S35）：被打時 hurtFlash 加一，閃紅的元素換 key 重播動畫
const hp = ref(MAX_HP);
const hurtFlash = ref(0);
const hurtByCrash=ref(false);
// 吃到補血零食（S36-6）：一次補 5 以上（回血每次只補一點）畫面邊緣閃綠
const healFlash = ref(0);
// 手上的武器與身上每種槍的子彈（S35）
const weapon = ref<Weapon>('punch');
const grenadeCharge = ref<number | null>(null);
const ammo = ref<Partial<Record<Gun, number>>>({});
const reloading = ref(false);
// 換槍選盤（S35-3）：開著時是滑鼠指到的那格（還沒指 null），關著是 undefined；狙擊鏡
const wheel = ref<WheelPick | null | undefined>(undefined);
const pingWheel = ref<PingKind | null | undefined>(undefined); // 標記輪盤：undefined 是沒開
const summonWheel = ref<SummonKind | null | undefined>(undefined); // 叫車輪盤（S144）：undefined 是沒開、null 是在中間（放開叫我的車）
// 調查兵團角色（S197）多一格馬，格數變了角度跟著重排（場景用同一份 summonSlots）
const SUMMON_ITEMS = computed(() => {
  const slots = summonSlots(isScout(auth.user), cityTheme.value.walled, cityTheme.value.extras, cityTheme.value.helicopters, cityTheme.value.broom); // 巨人城（S233）只有馬
  return slots.map((s, i) => ({ ...s, style: { left: `${50 + 36 * Math.sin(summonAngle(i, slots.length))}%`, top: `${50 - 36 * Math.cos(summonAngle(i, slots.length))}%` } }));
});
const scoped = ref(false);
// 命中標記（S35 射擊回饋）：每次打中加一（換 key 重播），kill 是打倒
const hitMark = ref({ n: 0, kill: false });
// S229 魔杖：放出去的招式名（準心下方閃一下）、愛心治癒冷卻到幾點（Date.now 毫秒）
const clash = ref<ClashHud | null>(null);
const spellLoaded = ref<SpellKind | null>(null); // 畫好、等左鍵蓄力
const spellCast = ref<{ n: number; text: string; cool: boolean } | null>(null);
const healUntil = ref(0);
const healLeft = ref(0);
const musou = ref({ charge: 0, seconds: 0 });
const guardKills = ref(0);
const redStars = ref(0); // 魔法城擊破滿 50 名的紅星（噬光幽影出現）
const chill = ref(0); // 噬光幽影靠近時畫面變冷
const killMilestone = ref(0);
let killMilestoneTimer: ReturnType<typeof setTimeout> | undefined;
function onGuardKills(total: number) {
  guardKills.value = total;
  if (total === 0) {
    clearTimeout(killMilestoneTimer);
    killMilestone.value = 0;
    return;
  }
  if (total !== 5 && total % 10 !== 0) return;
  killMilestone.value = total;
  clearTimeout(killMilestoneTimer);
  killMilestoneTimer = setTimeout(() => (killMilestone.value = 0), 2400);
}
onBeforeUnmount(() => clearTimeout(killMilestoneTimer));
let healTimer: ReturnType<typeof setInterval> | null = null;
const bookIndex = ref(0);
let lastPageTurn = -Infinity;
function turnBook(direction: number) {
  bookIndex.value = (bookIndex.value + direction + spellBook.length) % spellBook.length;
  scene.value?.setBookPage(bookIndex.value);
}
function onBookWheel(e: WheelEvent) {
  if (!showBook.value || cookView.value || templeOpen.value || e.ctrlKey || !e.deltaY || e.defaultPrevented) return;
  const target = document.pointerLockElement ?? e.target;
  if (!(target instanceof Element) || !host.value?.contains(target) || !target.closest('.city-labels')) return;
  e.preventDefault();
  // 觸控板一次滑動會連續送出多個滾輪事件。
  if (e.timeStamp - lastPageTurn < 120) return;
  lastPageTurn = e.timeStamp;
  turnBook(Math.sign(e.deltaY));
}
const page = computed(() => spellBook[bookIndex.value]!);
const showBook = computed(() => cityTheme.value.wand && cityMode.value === 'walk' && !dead.value && (!piloting.value || broomActive.value) && !rebuildHud.value && !view2d.value && !viewRetro.value);
const mana = ref({ pct: 100, shield: false, barrage: false }); // 魔法城魔力（S229）
let unlockingCloak = false;
function onSpell(kind: SpellKind, left: number, needMana = 0) {
  if (needMana) {
    spellCast.value = { n: (spellCast.value?.n ?? 0) + 1, text: `魔力不足，${SPELLS[kind].label}需要 ${needMana}%`, cool: true };
    return;
  }
  if (!STATIC && kind === 'repulse' && left === 0 && !auth.user?.repulse_cast && !unlockingCloak) {
    unlockingCloak = true;
    auth.unlockCloudCloak().then(
      () => message.success('解鎖「曉之披風」！到右上角「選擇角色」穿上', { duration: 8000 }),
      () => message.error('披風解鎖未儲存，請重新施放神羅天征')
    ).finally(() => { unlockingCloak = false; });
  }
  const label = kind === 'tap' ? '' : left > 0 ? `${SPELLS[kind].label}冷卻中 ${left} 秒` : SPELLS[kind].label;
  if (label) spellCast.value = { n: (spellCast.value?.n ?? 0) + 1, text: label, cool: left > 0 };
  if (kind === 'heart' && left === 0) healUntil.value = Date.now() + (COOLDOWN.heart ?? 0) * 1000;
  healLeft.value = Math.max(0, Math.ceil((healUntil.value - Date.now()) / 1000));
  if (healLeft.value && !healTimer) healTimer = setInterval(() => {
    healLeft.value = Math.max(0, Math.ceil((healUntil.value - Date.now()) / 1000));
    if (!healLeft.value && healTimer) (clearInterval(healTimer), (healTimer = null));
  }, 250);
}
onBeforeUnmount(() => healTimer && clearInterval(healTimer));
// 選盤四格：上拳頭、右手槍、下步槍、左狙擊槍（跟 wheelSlot 一樣）
// 每格照角度排一圈（跟 wheelSlot 的判斷一樣），離中心 34%
// S35 起七格：盤放大、格子縮小，相鄰兩格才不會疊在一起
// 調查兵團角色（S197）多一格立體機動裝置，格數變了角度跟著重排（場景的 wheelSlot 用同一份 wheelSlots）
const WHEEL_ITEMS = computed(() => {
  const slots = wheelSlots(isScout(auth.user), cityTheme.value.walled, cityTheme.value.wand); // 巨人城（S233）只有立體機動裝置
  return slots.map((w, i) => ({ w, style: { left: `${50 + 36 * Math.sin(wheelAngle(i, slots.length))}%`, top: `${50 - 36 * Math.cos(wheelAngle(i, slots.length))}%` } }));
});
const WAND_LABELS = { ...WEAPON_LABELS, pistol: '魔杖' }; // S229 魔法城：內部還是手槍，只換名字
const weaponLabels = computed(() => (cityTheme.value.neon ? CYBER_LABELS : cityTheme.value.wand ? WAND_LABELS : WEAPON_LABELS)); // AI 城的武器名（cyberArms.ts）
const weaponName = (w: WheelPick) => (w === 'odm' ? ODM_LABEL : weaponLabels.value[w]);
// 彈匣 / 備彈（S73 起備彈無限）；火神機砲沒有彈匣（S74）只顯示 ∞
const ammoText = (g: Gun) => (MAG[g] === Infinity ? '∞' : `${ammo.value[g] ?? 0} / ∞`);
// 死亡畫面（S33）：畫面轉灰、浮出大字，約 4 秒後場景復活時收掉；被車撞、被打倒或跳傘摔死（S36）
const deathCause = ref<DeathCause | null>(null);
const dead = computed(() => deathCause.value !== null);
// 頂樓跳傘（S36）：門口、頂樓、空中的提示；搭電梯時畫面變暗、中間的樓層數字跳到頂樓（下樓反過來）
const towerHint = ref<TowerHint>(null);
const followId = ref<number | null>(null); // 跟隨中的人（S49，場景的 follow 事件設）
const riding = computed(() => (towerHint.value?.phase === 'up' || towerHint.value?.phase === 'down' ? towerHint.value : null));
const elevatorFloor = ref(1);
let elevatorFrame = 0;
watch(riding, (r) => {
  cancelAnimationFrame(elevatorFrame);
  if (!r) return;
  const start = performance.now();
  const tick = () => {
    const t = Math.min(1, (performance.now() - start) / 1000 / ELEVATOR_SECONDS);
    const k = t * t * (3 - 2 * t); // 電梯頭尾慢
    const climbed = Math.round(k * (r.floors - 1));
    elevatorFloor.value = r.phase === 'up' ? 1 + climbed : r.floors - climbed;
    if (t < 1) elevatorFrame = requestAnimationFrame(tick);
  };
  tick();
});
onBeforeUnmount(() => cancelAnimationFrame(elevatorFrame));
const TOWER_TEXT: Record<'door' | 'roof' | 'fall' | 'chute', (floors: number) => string> = {
  door: (n) => `按 R 搭電梯上頂樓（${n}F）`,
  roof: () => '空白鍵 跳（跑到屋頂邊跳出去就是跳傘）· 回到電梯口按 R 下樓',
  fall: () => '空白鍵 開傘！ · WASD 微調方向',
  chute: () => 'W 加速 · S 減速 · 滑鼠或 A／D 轉向 · 空白鍵 收傘'
};
const towerText = computed(() => {
  const h = towerHint.value;
  return h && h.phase !== 'up' && h.phase !== 'down' ? TOWER_TEXT[h.phase](h.floors) : null;
});
// 第三人稱的角色是登入者選的（存在帳號上，選單「選擇角色」改了馬上換）
// watch 整個 user：每次存檔都換新物件，再選一次同一個也會呼叫（上次載入失敗時才會重試；成功過的同名不重載）
// 遊玩模式關閉（S52）時不走進城市，角色模型不載
const myAvatar = computed(() => (PLAY && auth.user ? avatarOf(auth.user) : null));
// 選了調查兵團（S197 獎勵）或打開制服開關（S237，其他角色也套上）：一直穿制服與披風
watch([() => isScout(auth.user) || !!auth.user?.scout_uniform, scene, () => auth.user?.cloud_cloak], ([on, sc]) => sc?.setScoutUniform(on, !!auth.user?.cloud_cloak), { immediate: true });
// 立體機動裝置與馬只給選了調查兵團角色的人（制服開關只換外觀），跟下面武器盤、叫車盤畫的格子同一個條件
watch([() => isScout(auth.user), scene], ([on, sc]) => sc?.setScoutKit(on), { immediate: true });
watch(
  () => auth.user,
  () => myAvatar.value && scene.value?.setAvatar(myAvatar.value)
);

onMounted(async () => {
  // 團隊城市主題（S225）：著色器在建場景後編譯，所以先讀到這座城市的主題；讀不到照一般主題
  const teams = await api<Team[]>('GET', '/teams').catch(() => [] as Team[]);
  if (!host.value) return; // 等 /teams 時離開了頁面
  // 新人村（S247）：還沒結業的新人一律去新人村；先重抓 /me（可能剛在別的分頁結業）
  if (auth.user?.role === 'newcomer') await auth.refreshUser();
  const target = cityFor(auth.user, teams, cityTeam);
  if (target !== cityTeam) {
    window.location.replace(router.resolve({ name: route.name ?? 'city', params: route.params, query: { ...route.query, team: String(target ?? 0) } }).href);
    return;
  }
  const { theme: selectedTheme, aiCityTeamId } = resolveTeamCity(teams, cityTeam);
  aiCityTeamIdRef.value = aiCityTeamId;
  cityTheme.value = selectedTheme;
  setCityTheme(selectedTheme);
  try {
    scene.value = new CityScene(host.value, {
      loading: (done, total) => (kits.value = { done, total }),
      pick: (key) => !STATIC && key && router.push({ name: 'city-issue', params: { key }, query: route.query }),
      hover: (b, x, y) => (tip.value = b && !STATIC ? { b, x, y } : null), // 展示版不顯示工單提示框
      policeLock: (lv) => setLockedBy(POLICE_LOCK_ID, lv), // S179 警方戰鬥機鎖你，跟別人鎖你同一套警告
      mode: (m, l) => {
        cityMode.value = m;
        locked.value = l;
      },
      car: (h) => (carHint.value = h),
      hopNotice: (text)=>{hopNotice.value=text;if(text)message.info(`Hop · ${text}`,{duration:5000});},
      homeToast: (text) => message.info(text, { duration: 2500 }),
      qualityDrop: (q) => { quality.value = q; message.warning(`畫面偏慢，已自動改成${QUALITY_LABELS[q]}畫質（右上「畫質」可改回）`, { duration: 6000 }); },
      hopCrash: ()=>{hurtByCrash.value=true;openHopIncident();},
      promptLabel: (label, alone) => {
        promptLabel.value = label;
        promptAlone.value = alone;
      },
      rush: (info) => (rushHud.value = info),
      laborStatus: (info) => {
        laborHud.value = info;
        if (!info) {
          // 離開集中營或按 Q 中離：立刻清空所有採礦畫面、特效與警衛廣播
          laborMineFx.value = null;
          laborPickSwing.value = false;
          clearLaborDialog();
        }
      },
      laborAlert: (text, tone) => showLaborDialog(text, tone ?? 'warn'),
      laborMineFx: (fx) => triggerLaborMineFx(fx),
      electricShock: (ms) => triggerElectricShock(ms),
      voidMode: (info) => (voidHud.value = info),
      rushHit: (cause) => (rushHit.value = { cause, n: (rushHit.value?.n ?? 0) + 1 }),
      rushBell: (at) => { if (!sendCity({ rushStart: at })) message.warning('連線中斷，只有你這邊會開賣'); }, // 開賣鈴（S180）：大家一起改時間
      springBoard: () => { springBoardOpen.value = true; },
      gossip: () => { gossipOpen.value = true; },
      civic: () => { civicOpen.value = true; },
      lab: () => { labOpen.value = true; },
      school: () => void openSchool(),
      flight: (departure) => { flightDeparture.value = departure; flightOpen.value = true; },
      ps6: () => { ps6Open.value = true; },
      work: () => { workOpen.value = true; },
      arcade: session => { arcadeSession.value = session; },
      studyPc: () => { studyDockOpen.value = true; },
      lifeBook: () => { lifeBookOpen.value = true; },
      sofaBuddy: () => {
        // 必須先按 X 關閉上一段哆啦O夢對話，再按一次 E 才會重新開啟對話
        if (doraDialog.value) return;
        sofaBuddyOpen.value = true;
      },
      wildlifeFeed: (id) => { sendCity({ wf: id }); },
      ufoAbductPeer: (targetId, toVoid) => {
        sendCity({ ua: targetId, dst: toVoid ? 'void' : 'labor' });
        dropPeer(targetId); // 立刻從 UFO 駕駛員的城市畫面移除被吸走的玩家
      },
      pigReact: (reaction, msg) => {
        if (reaction === 'angry') message.warning(msg, { duration: 3200 });
        else if (reaction === 'flee') message.info(msg, { duration: 2600 });
        else message.success(msg, { duration: 2600 });
      },
      offboardingScroll: () => {
        offboardingScrollItem.value = true;
        message.success('📜 獲得物品：神秘卷軸！點擊左下角卷軸按鈕即可打開（不永久儲存）', { duration: 4200 });
      },
      catReact: (msg) => { message.info(msg, { duration: 2800 }); },
      homeLight: (mode) => {
        homeLightMode.value = mode;
        const label = mode === 'warm' ? '✨ 住家室內燈：暖黃高級氛圍（按 L 切換）' : mode === 'bright' ? '☀️ 住家室內燈：全亮白光主燈（按 L 切換）' : '💡 住家室內燈：已關閉（自然採光）';
        message.info(label, { duration: 2200 });
      },
      homeCurtains: (closed) => {
        homeCurtains.value = closed;
        message.info(closed ? '🪟 住家窗簾：已拉上（按 U 切換）' : '🪟 住家窗簾：已拉開（按 U 切換）', { duration: 2200 });
      },
      pigForm: (kind) => { activePigForm.value = kind; },
      notebook: () => { notebookOpen.value = true; },
      quitCalc: () => { quitCalcOpen.value = true; },
      rebuild: onRebuild,
      rebuilt: (key, offsets) => void onRebuilt(key, offsets),
      resetRebuild: (key) => void resetRebuild(key),
      loot: (bag, owned) => {
        lootBag.value = bag;
        ownedLoot.value = owned;
      },
      temple: (k) => (templeOpen.value = k),
      jiaoLanded: () => {
        jiaoLanded.value++;
        if (pendingJiao) scene.value?.npcReact('mazu', pendingJiao);
        pendingJiao = null;
      },
      templeAway: () => (templeOpen.value = null),
      cleaning: (st) => (cleaning.value = st),
      lapTimer: (st) => (lapTimer.value = st),
      paperIn: () => { paperIn.value++; scene.value?.npcReact('mazu', 'paper'); },
      seaAlert: (kind,monster) => playSeaMonster(kind,monster),
      seaDefeated: (name,killer) => addKill({by:killer,how:'rocket'},name,false),
      seaSound: (kind) => playSeaCombat(kind),
      beach: (on) => setBeachAmbient(on),
      firework: (kind, dist) => playFirework(kind, dist),
      bell: (dist) => playBikeBell(dist),
      office: (inside) => {
        inOffice.value = inside;
        if (inside && !clubTipShown) {
          clubTipShown = true;
          message.info('🎤 手機（T）多了「夜店點歌」，點的歌會播在舞台後面的超大銀幕', { duration: 3000 });
        }
      },
      clubScreen: (on) => (clubScreenOn.value = on),
      // 夜店門口（S195）：第一次要進門跳 18+ 確認；保鏢都在推別人時先擋著
      ageGate: () => (ageGateOpen.value = true),
      bouncer: (what) => {
        if (what === 'busy') message.info('🕶️ 保鏢正在處理別人，等一下再進去', { duration: 2500 });
        // 被推倒爬起來：告訴玩家手機哪裡可以改（不然只會一直被推）
        if (what === 'up') message.info('📱 手機（T）→ 設定 → 隱私權與安全性，可以改年齡確認', { duration: 5000 });
      },
      // 吧檯點酒（S185）：喝越多提示越醉；斷片時畫面漸黑，醒來躺在住家床上
      drink: (n, name) =>
        message.info(`${name} · 第 ${n} 杯${n >= BLACKOUT_AT ? '……' : n >= STAGGER_FROM ? '，腳步開始不穩了' : n >= SWAY_FROM ? '，有點茫了' : ''}`, { duration: 2500 }),
      blackout: (on) => {
        blackout.value = on;
        if (!on) message.info('😵 你斷片了……醒來已經躺在家裡的床上', { duration: 4000 });
      },
      sanctuary: (k) => {
        sanctuary.value = k;
        setSacredAmbient(k);
      },
      swim: (status) => { swimStatus.value = status; },
      death: (c) => (deathCause.value = c),
      kill: onMyDeath,
      wheel: (open, slot) => (wheel.value = open ? slot : undefined),
      pingWheel: (open, slot) => (pingWheel.value = open ? slot : undefined),
      ping: (kind, at) => sendPing(kind, at),
      scope: (on) => (scoped.value = on),
      hitMarker: (kill) => (hitMark.value = { n: hitMark.value.n + 1, kill }),
      element: sendElement,
      clash: (state, result) => {
        clash.value = state;
        if (result) message.info(result, { duration: 1800 });
      },
      spell: onSpell,
      turnBook,
      spellLoaded: (kind) => (spellLoaded.value = kind),
      starColor: () => auth.user ? colorOf(auth.user) : undefined,
      mana: (pct: number, shield: boolean, barrage: boolean) => (mana.value = { pct, shield, barrage }),
      guardKills: onGuardKills,
      redStars: (n) => (redStars.value = n),
      chill: (level) => (chill.value = level),
      musou: (charge, seconds) => (musou.value = { charge, seconds }),
      restored: () => message.info('✨ 魔法城復原了', { duration: 3000 }),
      charge: power => { grenadeCharge.value = power; },
      weapon: (w, a, re) => {
        weapon.value = w;
        ammo.value = a;
        reloading.value = re;
      },
      hp: (h, hurt) => {
        if (h - hp.value >= 5) healFlash.value++;
        hp.value = h;
        if (hurt) {hurtByCrash.value=false;hurtFlash.value++;}
      },
      tower: (h) => (towerHint.value = h),
      follow: (id) => (followId.value = id),
      wanted: (stars, evading) => (wanted.value = { stars, evading }),
      kaiju: (s) => (kaiju.value = s),
      combiner: (v) => (combinerView.value = v.mine || v.running ? v : null),
      combinerPilot: (h) => (pilotHud.value = h),
      kaijuBusy: () => message.warning('已經有人變身成怪獸了，同時只能一隻'),
      // 砍倒巨人的獎勵（S197）：第一次砍倒才存、提示去換角色
      titanSlain: () => {
        if (!auth.user || auth.user.titan_slayer) return;
        auth.titanSlain().then(
          () => message.success('砍倒巨人！解鎖了「調查兵團」角色，到右上角選單「選擇角色」換上', { duration: 8000 }),
          () => message.error('砍倒巨人的紀錄沒存成功')
        );
      },
      raidAlarm: (n) => message.warning(`🔔 城牆上敲鐘了：${n} 隻巨人從森林來攻城！城門關上了`, { duration: 6000 }), // S234-3
      summonWheel: (open, slot) => (summonWheel.value = open ? slot : undefined),
      warshipSignal: (kind, from) => {
        // 軍艦（S147）：船上的人收到「需要裝填」「已裝填」：畫面中央提示、聊天列記一行
        const who = from === (connectionId() ?? 0) ? '你' : nameOfConn(from);
        const text = kind === 'need' ? '🔔 需要裝填！（砲塔室：彈藥架取彈 → 砲尾退彈殼、送彈）' : '✅ 已裝填，可以開火';
        message[kind === 'need' ? 'warning' : 'success'](`${who}：${text}`);
        addChat(who, text);
      },
      tv: (s) => (homeTv.value = s), // 歌單自己換到下一首（S184）：場景已經套用，這裡記下來放進城市狀態同步出去
      clubTv: (s) => (clubTv.value = s), // 夜店歌單自己換下一首（S185），同上
      ufoAbductToAiCity: (mode) => {
        const goingToAi = aiCityTeamId !== null && cityTeam !== aiCityTeamId;
        const targetTeam = mode === 'labor' ? (aiCityTeamId !== null ? String(aiCityTeamId) : '0') : goingToAi ? String(aiCityTeamId) : '0';
        if (mode === 'labor' && aiCityTeamId === null) return;
        ufoAbductingOut = true;
        sendCity({ m: 'off' }); // 先廣播離線讓原城市所有玩家立刻看不到自己殘影
        if (mode === 'labor') {
          message.warning('🛸 你被電腦 UFO 吸進飛碟，強制送去 AI 城市勞改集中營了！', { duration: 4000 });
          try { sessionStorage.setItem('iini-city-ufo-labor', '1'); } catch { /* ignore */ }
        } else {
          message.warning(
            goingToAi ? '🛸 你被電腦 UFO 吸進飛碟，直接空投到 AI 城市了！' : '🛸 你被電腦 UFO 吸進飛碟，送回原城市了！',
            { duration: 4000 }
          );
        }
        const targetHref = router.resolve({ name: 'city', query: { team: targetTeam } }).href;
        window.setTimeout(() => { window.location.assign(targetHref); }, 450);
      },
      ufoWarpCity: () => {
        const goingToAi = aiCityTeamId !== null && cityTeam !== aiCityTeamId;
        const targetTeam = goingToAi ? String(aiCityTeamId) : '0';
        try { sessionStorage.setItem('iini-city-ufo-warp', '1'); } catch { /* ignore */ }
        const targetHref = router.resolve({ name: 'city', query: { team: targetTeam } }).href;
        window.location.assign(targetHref);
      },
      cookCam: (on) => {
        cookView.value = on;
        if (on) setPhone(false); // 開始料理自動收起手機（槍由場景收）
      },
      disco: (mode) => {
        // 使用者回報沒跟著音樂閃：預設是固定節奏，要跟著音樂得在手機開、分享分頁音訊
        if (mode !== 'off' && !beatOn.value && canListenTab()) message.info('🎵 想讓燈光跟著音樂閃？打開手機（T）的「電視」分頁按「舞廳燈跟著音樂」，分享這個分頁的音訊', { duration: 5000 });
      },
      carModBay: (on) => (carModBay.value = on),
      garageLift: (dir) => (garageLift.value = dir),
      carMod: (vehicle, mods) => (carModOpen.value = { vehicle, mods }),
      summon: (r, left) => {
        if (cityTheme.value.broom) {
          if (r === 'ride') message.success('已騎上飛天掃把');
          else message.warning(r === 'full' ? '旁邊沒有空位，換個地方再召喚掃把' : '請站在空曠地面再召喚掃把');
          return;
        }
        if (r === 'ok') message.success('你的車停在旁邊了');
        else if (r === 'ride') message.success('叫來了，已經坐上去');
        else if (r === 'busy') message.warning('這台有人在用（別人在開、坐，或基地停的都被開走了），等一下再叫');
        else if (r === 'none') message.warning('現在叫不到這台：已經被打爆還沒換新的、城市沒有機場，或有人變身怪獸時基地的車出動了');
        else if (r === 'wait') message.info(`剛叫過車，再等 ${left} 秒`);
        else if (r === 'full') message.warning('旁邊沒有空位停車，換個地方再叫');
        else if (r === 'lost') message.warning('沒叫到車（城裡停的車太多了），可以馬上再叫一次');
        else message.warning('這裡叫不到車：要走在地面上，不在載具、頂樓、高架、地下道或聖地裡');
      }
    });
    scene.value.setMyVehicle(myVehicle.value);
    scene.value.setMyMoto(myMoto.value);
    if (import.meta.env.DEV) (window as unknown as { __city: CityScene }).__city = scene.value;
    scene.value.setTheme(theme.isDark || cityTheme.value.night);
    // 開發時的測試用：網址 ?time=21:30 固定遊戲時間、?season=winter 指定季節。正式版不開（使用者要求：不讓使用者自己選季節、也不顯示時間，
    // 時間與季節只是城市自己的樣子）；`import.meta.env.DEV` 在正式建置裡是 false，這段整個不會進去
    if (import.meta.env.DEV) {
      scene.value.setClockOverride(typeof route.query.time === 'string' ? parseClock(route.query.time) : null);
      scene.value.setSeasonOverride(typeof route.query.season === 'string' ? parseSeason(route.query.season) : null);
      scene.value.setHopForceCrash(route.query.hopcrash !== undefined); // ?hopcrash：Hop 阿伯每趟必定出事（測事故畫面）
      if (typeof route.query.rush === 'string') scene.value.setRushTest(Number(route.query.rush) || 20); // ?rush=秒：下一場 PS5 搶購賽幾秒後開跑
    }
    scene.value.setPaused(!!openKey.value);
    if (myAvatar.value) scene.value.setAvatar(myAvatar.value);
    scene.value.setOwnerColors(ownerColors.value);
    scene.value.setRebuilds(rebuilds.value);
    void loadRebuilds();
    applyView();
    scene.value.setEma(loadEmas(auth.user?.id ?? null).length);
  } catch (e) {
    // 某一步設定壞掉不能擋住抓工單（不然讀取畫面永遠停在「讀取工單」）；連場景都建不起來（例如沒有 WebGL）就只能顯示錯誤
    console.error('城市初始化失敗', e);
    bootError.value = e instanceof Error ? e.message : String(e);
  }
  if (scene.value) await load(true);
});
// 深色模式是夜晚的城市（俯瞰）；切換時鏡頭不動
watch(
  () => theme.isDark,
  (dark) => scene.value?.setTheme(dark || cityTheme.value.night), // 永夜主題（賽博龐克）俯瞰也是夜晚
  { immediate: true }
);
// 遊玩模式的城市照遊戲時間與四季（S84、S85，現實 1 秒＝遊戲 1 分鐘）：畫面上不顯示時間與季節（2026-11-04 使用者要求拿掉時鐘與季節鈕）。
// 聖地的夜晚環境音跟著夜色（過半算夜晚），俯瞰照深淺色
const nightNow = ref(false);
const MomentApp = defineAsyncComponent(() => import('@/city/peach/MomentApp.vue'));
const MessagesApp = defineAsyncComponent(() => import('@/city/peach/MessagesApp.vue'));
const HopApp = defineAsyncComponent(() => import('@/city/hop/HopApp.vue'));
const hopNotice=ref('');
const hopNausea=ref(0);
let hopTick=0;
const MatchApp = defineAsyncComponent(() => import('@/city/peach/MatchApp.vue'));
const peachWeather = ref<'rain' | 'snow' | 'clear'>('clear');
const peachSession = reactive(createPeachSession());
const peachMinute = ref(0);
const peachDay = ref(0);
const peachConnected = ref(false);
function tickClock() {
  const s = scene.value;
  if (!s || !s.timeDriven) return;
  peachMinute.value = s.clockMinute();
  peachWeather.value = s.peachWeather();
  peachDay.value = s.gameDay();
  peachConnected.value = connectionId() !== null;
  // 夜色過半算夜晚，加一點遲滯（0.45／0.55）：黃昏夜色在 0.5 附近時環境音不會一直開開關關
  const n = s.clockNight(); // 遊戲時間此刻的夜色（畫面上的夜色在進遊玩模式的 1.5 秒漸變裡還沒到）
  nightNow.value = n > 0.55 ? true : n < 0.45 ? false : nightNow.value;
}
const clockTimer = PLAY ? setInterval(tickClock, 1000) : undefined;
watch(cityMode, tickClock);
// 開發時：網址的 ?time=、?season= 改了（站內導覽不會重新掛載畫面）也要跟著換
if (import.meta.env.DEV) {
  watch(
    () => route.query.season,
    (q) => scene.value?.setSeasonOverride(typeof q === 'string' ? parseSeason(q) : null)
  );
  watch(
    () => route.query.time,
    (q) => scene.value?.setClockOverride(typeof q === 'string' ? parseClock(q) : null)
  );
}
watch(
  [() => theme.isDark, cityMode, nightNow] as const,
  ([dark, mode, night]) => setSoundNight(mode === 'walk' ? night : dark),
  { immediate: true }
);
onBeforeUnmount(() => {
  clearInterval(clockTimer);
  scene.value?.dispose();
});

// 聖地音效（S38-7）：AudioContext 要等使用者互動才建，第一次點擊或按鍵時 unlockSound；靜音記在 localStorage
// 畫面模式：3D、俯視 2D 像素（S125，給會 3D 暈的人）、Retro 2.5D（S213，只有 RETRO 開著才有）；存在這台瀏覽器，只影響自己的畫面
const savedView = loadView();
const viewMode = ref<CityViewMode>(savedView === 'retro' && !RETRO ? '3d' : savedView);
const view2d = computed(() => viewMode.value === '2d');
const viewRetro = computed(() => viewMode.value === 'retro');
// 畫質（2026-12-04）：低畫質關泛光、局部光、倒影、畫布固定 1 倍像素；光影烤在著色器裡，換了要整頁重新載入
const quality = ref<Quality>(loadQuality());
const qualityOptions = QUALITIES.map((q) => ({ key: q, label: QUALITY_LABELS[q] })).reverse();
function pickQuality(q: Quality) {
  saveQuality(q, true);
  if (q !== quality.value) window.location.reload();
}
const VIEW_LABEL: Record<CityViewMode, string> = { '3d': '畫面：3D', '2d': '畫面：2D', retro: '畫面：Retro' };
/** 照畫面模式設定場景（Retro 用美術規範的預設鏡頭；開發面板 ?retro= 另外調） */
function applyView() {
  scene.value?.setView2d(view2d.value);
  scene.value?.setRetro(viewRetro.value ? {} : null);
}
function setViewMode(mode: CityViewMode) {
  viewMode.value = mode;
  saveView(mode);
  applyView();
}
/** 右上「畫面」按鈕：3D → 2D →（RETRO 開著才有）Retro → 3D */
function toggleView() {
  const order: CityViewMode[] = RETRO ? ['3d', '2d', 'retro'] : ['3d', '2d'];
  setViewMode(order[(order.indexOf(viewMode.value) + 1) % order.length]!);
}
const soundMuted = ref(isSoundMuted());
function toggleSound() {
  soundMuted.value = !soundMuted.value;
  setSoundMuted(soundMuted.value);
}
window.addEventListener('pointerdown', unlockSound, true);
window.addEventListener('keydown', unlockSound, true);
onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', unlockSound, true);
  window.removeEventListener('keydown', unlockSound, true);
  disposeSound();
});

// 詳細面板跟著網址 /city/:key；面板裡改了狀態或子任務，建築外觀要跟著變
const openKey = computed(() => (typeof route.params.key === 'string' ? route.params.key : null));
function open(key: string) {
  router.push({ name: 'city-issue', params: { key }, query: route.query });
}
function close() {
  router.push({ name: 'city', query: route.query });
}
function onUpdated(updated: IssueDetail) {
  // 比進行中的 load 新，讓它回來時丟掉
  loadSeq++;
  loading.value = false;
  const idx = issues.value.findIndex((i) => i.key === updated.key);
  if (idx < 0) return;
  const old = issues.value[idx]!;
  // 詳細資料不帶子項目數，保留清單上的
  issues.value[idx] = { ...old, ...updated, children_total: old.children_total, children_done: old.children_done };
  builtLayout = JSON.stringify(layout.value);
  scene.value?.setLayout(layout.value, false);
  scene.value?.setDimmed(dimmed.value);
}
// 遊戲內手機（S31）：走路、開車時按 T 開關；暫停時場景不處理按鍵，所以 T 由這裡聽
const cityHelpOpen=ref(false);
const phoneOpen = ref(false);
const phoneRef=ref<InstanceType<typeof CityPhone>|null>(null);
// 武器店（S35）：場景在櫃台前按 E 時打開；開著時跟手機一樣暫停
// 郊區聖地（S38-2 起）：站在平台上按 E 打開那座的面板；開著時跟武器店一樣暫停
const templeOpen = ref<SiteKind | null>(null);
const gossipOpen = ref(false);
// 市政大樓（S130）：功能選單與冒險者公會；兩個都關掉才恢復城市操作，鏡頭與人物都停在原地
const civicOpen = ref(false);
// 市郊實驗室的課程（S193）：門口按 E 打開，看到哪一課哪一步記著，下次打開接著看
const labOpen = ref(false);
const flightOpen = ref(false); // 機場景點航線（S205）
const flightDeparture = ref<CityDeparture>('airport');
watch(flightOpen, (on) => scene.value?.setSuspended(on)); // 搭機時城市整個停掉，下飛機接著跑、人還在航廈入口
// 新人村渡船（S249）：選好目的地後關選單、船出港約 10 秒，再蓋上讀取畫面整頁載入那座城市
const sailTo = ref<string | null>(null);
function sail(team: number, name: string) {
  flightOpen.value = false;
  const go = () => { sailTo.value = name; window.location.assign(router.resolve({ name: 'city', query: { team } }).href); };
  if (scene.value) scene.value.sail(go);
  else go();
}
const labAt = ref({ lesson: 'http', step: 0 });
// 新人村訓練所（S247）：同一個課程疊層，上面多一排自己的必修；關掉時重查，剛結業就重抓 /me 並恭喜
const schoolOpen = ref(false);
const training = ref<Training | null>(null);
async function openSchool() {
  schoolOpen.value = labOpen.value = true;
  training.value = await getMyTraining().catch(() => null);
  const missing = training.value ? missingLessons(training.value) : [];
  if (missing.length && !missing.includes(labAt.value.lesson)) labAt.value = { lesson: missing[0]!, step: 0 };
}
watch(labOpen, async (on) => {
  if (on || !schoolOpen.value) return;
  schoolOpen.value = false;
  if (auth.user?.role !== 'newcomer') return;
  const t = await getMyTraining().catch(() => null);
  if (t) training.value = t;
  if (!t?.graduated) return updateStayIn();
  await auth.refreshUser();
  message.success('恭喜結業！城門、驛馬車站都能出去了');
});
// 出城限制（S247-3）：還沒結業的新人開城門、搭驛馬車、翻牆都被擋，場景講這句（列出還差的課）
function stayInText(t: Training | null) {
  const left = t ? missingLessons(t).map((id) => lessonById(id)?.title.split('：')[0] ?? id) : [];
  return `還沒結業，出不了城${left.length ? `，還差：${left.join('、')}` : ''}（北門旁的訓練所按 E 上課）`;
}
function updateStayIn() {
  // 只在新人村擋（沒有新人村時新人留在原本的城市，不擋）
  scene.value?.setStayIn(canLeave(auth.user) || !cityTheme.value.walled ? null : stayInText(training.value));
}
watch([scene, () => auth.user?.role], async ([sc]) => {
  if (!sc) return;
  if (!canLeave(auth.user) && !training.value) training.value = await getMyTraining().catch(() => null);
  if (training.value?.graduated && !canLeave(auth.user)) return auth.refreshUser(); // 剛結業：角色變了會再跑一次
  updateStayIn();
}, { immediate: true });
const guildOpen = ref(false);
const ps6Open = ref(false);
const workOpen = ref(false);
const arcadeSession = shallowRef<ArcadeSession | null>(null); // 住家遊戲室街機（S204）
const notebookOpen = ref(false); // 住家餐桌的筆記本（S171）
const offboardingScrollItem = ref(false); // 住家連續打家豬三次獲得的神秘卷軸（不永久儲存）
const offboardingScrollOpen = ref(false);
const lifeBookOpen = ref(false); // 二樓書房大書櫃發光的書《出社會要注意的大小事》
const sofaBuddyOpen = ref(false); // 二樓哆啦O夢互動彈窗
const doraDialog = ref<{ text: string; tone: 'normal' | 'think' | 'sass' } | null>(null);
let doraTimers: number[] = [];
function clearDoraDialog() {
  doraTimers.forEach((id) => window.clearTimeout(id));
  doraTimers = [];
  doraDialog.value = null;
}
function submitSofaBuddy(_text: string) {
  sofaBuddyOpen.value = false;
  clearDoraDialog();
  scene.value?.triggerHomeSofaBuddyReply();
  doraDialog.value = { text: '「真拿你沒辦法…」', tone: 'normal' };
  doraTimers.push(
    window.setTimeout(() => {
      doraDialog.value = { text: '（歪頭認真思考中… 🤔）', tone: 'think' };
    }, 2200),
    window.setTimeout(() => {
      doraDialog.value = { text: '「關我屁事，自己想辦法！」', tone: 'sass' };
    }, 5400)
  );
}
function openOffboardingScroll() {
  if (document.pointerLockElement) document.exitPointerLock?.();
  offboardingScrollOpen.value = true;
}
function closeOffboardingScroll() {
  offboardingScrollOpen.value = false;
  offboardingScrollItem.value = false;
}

const quitCalcOpen = ref(false); // 電競桌上的計算機：離職投資報酬率（S223）
const lootBag = ref<LootBag>({ ps5: false, gta6: false, unpaid: false });
const ownedLoot = ref<OwnedLoot>({ ps5: false, gta6: false, method: null });
function openCivicFeature(id: 'guild') {
  civicOpen.value = false;
  if (id === 'guild') guildOpen.value = true;
}
function closeGuild() {
  guildOpen.value = false;
  civicOpen.value = true; // 公會裡 Esc 回到市政大樓選單
}
// 公會的程式第一次打開才載（8-bit 畫面掛在 body 底下、自己收按鍵，見 guild/main.ts）
let guildMod: typeof import('@/guild/main') | null = null;
let unmounted = false;
watch(guildOpen, async (open) => {
  scene.value?.setCovered(open);
  if (!open) return guildMod?.close();
  guildMod ??= await import('@/guild/main');
  // import 回來時已經離開城市頁（或又關掉了）就不開，不然公會蓋在別頁上、關不掉
  if (guildOpen.value && !unmounted) await guildMod.open({ exit: closeGuild });
});
onBeforeUnmount(() => {
  unmounted = true;
  guildMod?.close();
});
// 管理員在公會按「召回所有人」（S136）：在城市頁的人直接進公會（收起手機、地圖、聊天、市政選單，放開游標）；
// 從別頁的通知按「前往」進來的帶 ?guild=1，城市載好就開。自己召回的不理
function summonToGuild() {
  cityHelpOpen.value = phoneOpen.value = mapOpen.value = chatOpen.value = civicOpen.value = labOpen.value = flightOpen.value = false;
  if (document.pointerLockElement) document.exitPointerLock();
  guildOpen.value = true;
}
const offSummon = onSummon((by) => {
  if (by === auth.user?.id || guildOpen.value) return;
  summonToGuild();
  message.info('管理員召集大家到冒險者公會');
});
onBeforeUnmount(offSummon);
watch(
  booted,
  (b) => {
    if (!b || route.query.guild !== '1') return;
    void router.replace({ query: { ...route.query, guild: undefined } });
    summonToGuild();
  },
  { immediate: true }
);
const springBoardOpen = ref(false);
const springScanning = ref(false);
const springCloseup = ref(false);
function scanSpringBoard() {
  springBoardOpen.value = false;
  springCloseup.value = false;
  if (view2d.value) { const portrait = new Image(); portrait.src = import.meta.env.BASE_URL + 'sprites/spring-pixel/host-closeup-pixel.png'; }
  springScanning.value = true;
}
function springScanArrive() {
  if (!scene.value?.soakFromBoard()) springScanning.value = false;
  else springCloseup.value = view2d.value;
}
const latestGossipId = ref(0);
const gossipReadId = ref(0);
const gossipReadKey = computed(() => `iini.gossip.read.${auth.user?.id ?? 'guest'}`);
watch(gossipReadKey, key => {
  const stored = Number(readStore(key));
  gossipReadId.value = Number.isSafeInteger(stored) && stored >= 0 ? stored : 0;
}, { immediate: true });
const gossipUnread = computed(() => latestGossipId.value > gossipReadId.value);
function markGossipRead(id: number) {
  latestGossipId.value = id;
  gossipReadId.value = Math.max(gossipReadId.value, id);
  writeStore(gossipReadKey.value, String(gossipReadId.value));
}
let gossipTimer: ReturnType<typeof setInterval> | undefined;
async function refreshGossipCount() {
  if (!PLAY || !scene.value) return;
  try { const data = await api<{ total: number; items: { id: number }[] }>('GET', '/city/gossip'); scene.value?.setGossipCount(data.total); latestGossipId.value = data.items[0]?.id ?? 0; }
  catch { /* 不阻擋城市載入，留言面板有獨立錯誤與重試 */ }
}
onMounted(() => { if (PLAY) { void refreshGossipCount(); gossipTimer = setInterval(refreshGossipCount, 15000); } });
// 料理 HUD（S186）：自己料理中每 0.2 秒更新；這局結束後結算留 10 秒
const cookHud = ref<CookingHudData | null>(null);
// 料理新手教學（S186，照 v2.18）：每個帳號第一次料理自動開始，完成第一張訂單才算看過（2026-11-24 使用者：每個人至少看過一次）；
// 可以略過（略過也記成看過）、HUD 的「重新觀看新手引導」再開
const cookTutorialKey = () => `iini.kitchen.tutorial.${auth.user?.id ?? 0}`;
const cookTutorialDone = () => { try { return localStorage.getItem(cookTutorialKey()) === '1'; } catch { return false; } };
const cookTutorial = ref(false);
// 洗碗引導（v2.18 WASH_TUTORIAL）：主教學完成後，第一次出現髒盤時教收盤洗碗；洗乾淨一個才算看過
const washTutorialKey = () => `iini.kitchen.washTutorial.${auth.user?.id ?? 0}`;
const washTutorialSeen = () => { try { return localStorage.getItem(washTutorialKey()) === '1'; } catch { return true; } };
const markWashSeen = () => { try { localStorage.setItem(washTutorialKey(), '1'); } catch { /* 略過 */ } };
let cookTutorialStart = 0;
let cookWasActive = false;
function finishCookTutorial() {
  if (!cookTutorial.value) markWashSeen(); // 洗碗引導時按 × 是略過洗碗引導
  cookTutorial.value = false;
  try { localStorage.setItem(cookTutorialKey(), '1'); } catch { /* 沒有 localStorage 就這次不再顯示 */ }
}
function replayCookTutorial() {
  cookTutorial.value = true;
  cookTutorialStart = scene.value?.homeCooking.game.completed ?? 0;
}
const cookTimer = PLAY ? setInterval(() => {
  const c = scene.value?.homeCooking;
  if (!c || !scene.value?.inHomeNow()) {
    if (c) c.showResult = false; // 走出住家就不再停在結算
    cookHud.value = null;
    return;
  }
  const finished = c.game.phase === 'finished';
  if (c.active && !cookWasActive && !cookTutorialDone()) replayCookTutorial(); // 第一次料理自動開始教學
  if (cookWasActive && !c.active && finished) c.showResult = true; // 這局結束（自己按結束、挑戰時間到）：停在結算
  if (c.active) c.showResult = false;
  cookWasActive = c.active;
  if (cookTutorial.value && c.game.completed > cookTutorialStart) finishCookTutorial();
  if (c.game.lastOk && c.game.lastMessage.includes('洗乾淨了')) markWashSeen();
  cookHud.value = c.active || c.showResult ? cookingHud(c, scene.value.homeCookingPosition(), cookTutorial.value, !cookTutorial.value && !washTutorialSeen()) : null;
  c.guide = cookHud.value?.plateNotice?.station ?? cookHud.value?.tutorial?.station ?? null; // v2.18：缺盤優先指路
}, 200) : undefined;
onBeforeUnmount(() => clearInterval(cookTimer));
/** 料理 HUD 的訂單票、暫放格（滑鼠點）：照按 1～3、4／5 的效果。 */
function pickCookOrder(i: number) {
  scene.value?.pressCookingKey(`Digit${i + 1}`);
}
function pickCookSlot(slot: number) {
  const c = scene.value?.homeCooking;
  if (c) c.stagingSlot = slot;
}
/** 結算：再玩一局打開手機的廚房 App（準備室），返回城市關掉結算。 */
function cookAgain() {
  if (scene.value) scene.value.homeCooking.showResult = false;
  peachSession.locked = false;
  peachSession.tab = 'kitchen';
  setPhone(true);
}
function closeCookResult() {
  if (scene.value) scene.value.homeCooking.showResult = false;
  cookHud.value = null;
}
/** 料理 HUD／手機的「結束這局」：多人照伺服器只有房主、悠閒模式能結算；單人直接結算（看得到結果）。 */
function endCooking() {
  const c = scene.value?.homeCooking;
  if (!c?.active) return;
  if (kitchen.room.value) void kitchen.finish();
  else {
    c.game.finishNow(); // 挑戰也能提早結算（endRound 只收悠閒模式，原本按了被拒、人又被設成不在料理，直接跳出）
    c.active = false;
    kitchen.releaseSolo();
  }
}
/** 料理 HUD／手機的「離開料理」：多人離開房間、單人放掉廚房，都先停在結算（2026-11-24 使用者：用按鈕不用 Esc 怕誤觸；右上角也要先結算，按「返回城市」才走）。 */
function leaveCooking() {
  const c = scene.value?.homeCooking;
  if (!c?.active) return;
  if (kitchen.room.value) kitchen.leave();
  else kitchen.releaseSolo();
  c.game.finishNow(); // 多人離開後 game 留著最後同步的成績，照它結算
  c.active = false;
}
// 多人房間進入開局時收起手機（S186：比照單人開局；人在屋裡會接著切料理鏡頭）
watch(() => kitchen.room.value?.state.phase, (phase, old) => { if (phase === 'playing' && old !== 'playing') setPhone(false); });
/** 能不能按「結束這局」：單人可以；多人只有房主、悠閒模式（伺服器 round_end 的條件）。 */
const cookCanEnd = computed(() => {
  const r = kitchen.room.value;
  return !r || (r.state.hostId === r.player && r.state.mode === 'casual');
});
onBeforeUnmount(() => clearInterval(gossipTimer));
// 參拜補血（S38-6）：站在哪座聖地的平台上（武器收起來）；面板開著時每秒問場景冷卻還剩幾秒
const sanctuary = ref<SiteKind | null>(null);
// 子母畫面（S185，2026-11-24 使用者）：開瀏覽器的子母畫面（影片的那種，只能看不能操作）。
// 大螢幕、電視上的 YouTube 是別的網站的 iframe，瀏覽器不准讀它的像素，只錄遊戲畫布的話那塊是黑的（同日使用者：要看得到大螢幕）：
// 有分享分頁（https／localhost 才有）就錄整個分頁——看到的就是頁面上的樣子（YouTube、名牌、小地圖都在）；
// 正式站是 http 沒有，退回只錄遊戲畫布（只有 3D 畫面，大螢幕是黑的），分頁切到背景時遊戲迴圈停、小視窗停在最後一格
const pipSupported = typeof document !== 'undefined' && document.pictureInPictureEnabled;
const pipOn = ref(false);
let pipPending: MediaStream | null = null; // 分享了分頁、但子母畫面被擋（對話框想太久，點按鈕的效力過了）：等下一次按就直接用
async function pipSource(): Promise<MediaStream | null> {
  if (pipPending?.active) return pipPending;
  if (navigator.mediaDevices?.getDisplayMedia) {
    try {
      // preferCurrentTab：Chrome 直接問「分享這個分頁」，不用從清單挑
      return await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include' } as DisplayMediaStreamOptions);
    } catch {
      return null; // 使用者按了取消
    }
  }
  message.info('這個網址（http）不能錄整個分頁，子母畫面只有 3D 畫面，大螢幕的影片看不到；網站改成 https 才行', { duration: 5000 });
  return scene.value?.pipStream() ?? null;
}
async function togglePip() {
  if (document.pictureInPictureElement) return void document.exitPictureInPicture();
  if (!scene.value) return;
  const stream = await pipSource();
  if (!stream) return;
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none';
  document.body.appendChild(v);
  const close = () => {
    stream.getTracks().forEach((t) => t.stop());
    v.remove();
    pipOn.value = false;
    if (document.pictureInPictureElement === v) void document.exitPictureInPicture();
  };
  v.addEventListener('leavepictureinpicture', close);
  stream.getVideoTracks()[0]?.addEventListener('ended', close); // 從瀏覽器的「停止分享」關掉
  v.srcObject = stream;
  try {
    await v.play();
    await v.requestPictureInPicture();
    pipPending = null;
    pipOn.value = true;
  } catch (e) {
    v.removeEventListener('leavepictureinpicture', close);
    v.remove();
    if ((e as DOMException).name === 'NotAllowedError' && stream.getVideoTracks()[0]?.readyState === 'live') {
      pipPending = stream; // 分享留著，再按一次就好
      message.info('已經分享這個分頁了，再按一次「子母畫面」就會打開', { duration: 4000 });
      return;
    }
    stream.getTracks().forEach((t) => t.stop());
    pipPending = null;
    message.warning('這個瀏覽器開不了子母畫面');
  }
}
onBeforeUnmount(() => {
  if (pipOn.value) void document.exitPictureInPicture(); // 離開城市頁：小視窗的遊戲畫面已經停了，一起收掉
});
const blackout = ref(false); // 喝到斷片（S185）：整個畫面漸黑
const inOffice = ref(false); // 在 OFFICE 裡（S162）：武器收起來
// 夜店年齡確認（S195 彩蛋）：設定存在帳號上（/me 的 age_gate），換裝置、重新登入都在；這裡只是畫面
const ageGateOpen = ref(false);
const ageGate = computed<AgeGate>(() => parseAgeGate(auth.user?.age_gate));
watch([ageGate, scene], ([g, sc]) => sc?.setAgeGate(g), { immediate: true });
async function saveAgeGate(g: AgeGate): Promise<boolean> {
  try {
    await auth.setAgeGate(ageGateWire(g));
    return true;
  } catch {
    return false;
  }
}
// 門口視窗的回答：先讓場景接著做（進門或被推），再存；存失敗場景退回原設定，下次進門會再問
async function answerAgeGate(g: 'adult' | 'minor' | null) {
  ageGateOpen.value = false;
  scene.value?.answerAgeGate(g);
  if (!g) return;
  if (!(await saveAgeGate(g))) {
    scene.value?.setAgeGate(ageGate.value);
    message.warning('年齡確認沒存成功，下次進門會再問一次', { duration: 3000 });
  }
}
// 手機設定改年齡確認：只影響下一次進門，不推人、不把人移出夜店
async function pickAgeGate(g: AgeGate) {
  if (!(await saveAgeGate(g))) message.error('年齡確認沒存成功，請稍後再試');
}
const paperIn = ref(0); // 自己燒的金紙進爐幾次（S38）
const jiaoLanded = ref(0);
// 賽道計時（S88-3）：開車衝過終點線開始，右上角顯示圈數、這圈時間、檢查點、上一圈與最佳
const lapTimer = ref<LapTimer | null>(null);
const lapTime = (ms: number) => `${Math.floor(ms / 60000)}:${((ms % 60000) / 1000).toFixed(1).padStart(4, '0')}`;
// 在聖地打掃消通緝（S50-7）：場景的 cleaning 事件；畫面下方血條上面顯示進度
const cleaning = ref<{ progress: number; left: number; tool: boolean; sweeping: boolean; wanted: boolean } | null>(null);
let pendingJiao: ReturnType<typeof jiaoOf>['jiao'] | null = null;
let pendingQianGo = false;
function templeGo(spot: string) {
  scene.value?.goToSpot('mazu', spot);
  if (spot !== 'jiao') return;
  pendingQianGo = true;
  // 抽籤只有 go；擲筊在同一次點擊接著送 rite。
  queueMicrotask(() => {
    if (pendingQianGo) scene.value?.npcReact('mazu', 'qian');
    pendingQianGo = false;
  });
}
function startTempleRite(k: RiteKind, seed?: number, count?: number) {
  if (k === 'jiao' && seed !== undefined) {
    pendingJiao = jiaoOf(seed).jiao;
    pendingQianGo = false;
  }
  scene.value?.startRite(k, seed, count);
}
// 臨場模式（S38）：聖地面板開著時可以切成第一人稱、畫面四周變暗、面板淡掉；關面板就關掉
const immersive = ref(false);
watch(immersive, (on) => scene.value?.setImmersive(on)); // 自己擲的筊落地幾次（S38：媽祖廟面板這時才揭曉）
const blessLeft = ref(0);
let blessTimer: ReturnType<typeof setInterval> | undefined;
watch(templeOpen, (k) => {
  if (!k) immersive.value = false;
  scene.value?.setRiteView(!!k); // 面板開著時鏡頭轉到人物前側方（S38）
  clearInterval(blessTimer);
  if (!k) return;
  const tick = () => (blessLeft.value = scene.value?.blessCooldown(k) ?? 0);
  tick();
  blessTimer = setInterval(tick, 1000);
});
onBeforeUnmount(() => clearInterval(blessTimer));
function bless() {
  const k = templeOpen.value;
  const r = k && scene.value?.blessed(k);
  if (!r) return;
  blessLeft.value = r.left;
  if (r.healed) message.success('參拜完成，血量補滿了');
  scene.value?.npcReact(k!, k === 'pyramid' ? 'meditate' : k === 'church' ? 'amen' : k === 'shrine' ? 'worship' : 'bless');
}
const myOpen = computed(() => issues.value.filter((i) => i.assignee_id === auth.user?.id && i.status !== 'done' && !i.deleted_at));
const templePick = ref<IssueSummary | null>(null);
watch(templeOpen, (k) => k && (templePick.value = todayPick(issues.value, auth.user?.id ?? null)));
const templeStale = computed(() => staleIssues(issues.value, auth.user?.id ?? null));
const templeDone = computed(() => doneThisWeek(issues.value, auth.user?.id ?? null));
const templeSprints = computed(() => sprints.value.filter((s) => s.state !== 'closed').map((s) => ({ id: s.id, name: s.name })));
// 光明燈（S38-2，使用者決定只在線上同步）：主機的這份是準的，不是主機時照主機廣播的整份換掉；自己點的燈先放 pendingLamp，送出去才清
const lamps = ref<Lamp[]>([]);
let pendingLamp: string | null = null;
const LAMPS_PER_USER = 3; // 每人最多幾盞，再點就換掉自己最舊的
function addLamp(user: number, label: string) {
  const now = Date.now() / 1000;
  let list = lamps.value.filter((l) => l.until > now);
  const own = list.filter((l) => l.user === user);
  if (own.length >= LAMPS_PER_USER) list = list.filter((l) => l !== own[0]);
  if (list.length >= MAX_LAMPS) return;
  lamps.value = [...list, { user, label: label.slice(0, LAMP_LABEL), until: now + LAMP_LIFE }];
}
function lightLamp(label: string) {
  if (trafficHost().me) addLamp(auth.user?.id ?? 0, label);
  else pendingLamp = label;
}
const lampRows = computed(() => lamps.value.map((l) => ({ name: people.nameOf(l.user), label: l.label })));
watch(() => lamps.value.length, (n) => scene.value?.setLamps(n));
// 教堂（S38-3）：蠟燭跟光明燈一樣只在線上同步（主機的才準，自己點的不是主機放 pendingCandle 跟狀態一起送 cp）
const candles = ref<Candle[]>([]);
let pendingCandle: string | null = null;
function lightCandle(label: string) {
  scene.value?.npcReact('church', 'candle');
  if (trafficHost().me) candles.value = addCandle(candles.value, auth.user?.id ?? 0, label, Date.now() / 1000);
  else pendingCandle = label;
}
const candleRows = computed(() => candles.value.map((c) => ({ name: people.nameOf(c.user), label: c.label, mine: c.user === auth.user?.id })));
watch(() => candles.value.length, (n) => scene.value?.setCandles(n));
function sitPew() {
  if (!scene.value?.sitPew()) message.warning('長椅都坐滿了，或你不在教堂裡');
}
// 全螢幕地圖（S34）：走路、開車時按 M 開關；跟手機同時只開一個
const mapOpen = ref(false);
// 行走中開了詳細面板、手機或地圖：暫停行走，鍵盤留給面板（使用者決定）
// 聊天（不保存）：只在記憶體留最近 CHAT_KEEP 則，離開頁面就沒了；打字時跟手機一樣暫停（放開游標、車停住）
const CHAT_KEEP = 50;
const chatOpen = ref(false);
const chatLines = ref<ChatLine[]>([]);
let chatId = 0;
function addChat(name: string, text: string) {
  chatLines.value = [...chatLines.value.slice(1 - CHAT_KEEP), { id: ++chatId, name, text, at: performance.now() }];
}
// 擊殺通知（像 CS）：自己死了就送給大家、自己這邊也加一則；別人送來的照連線編號找名字（伺服器補的帳號 id，不信對方送的名字）
const KILL_KEEP = 5;
const killLines = ref<KillLine[]>([]);
let killId = 0;
function nameOfConn(conn: number) {
  if (conn === connectionId()) return auth.user?.display_name ?? '我';
  const p = online.get(conn);
  return p ? people.nameOf(p.user) : '？';
}
function addKill(k: Kill, victim: string, victimIsMe: boolean) {
  const line: KillLine = { id: ++killId, killer: k.by === null ? null : nameOfConn(k.by), victim, how: k.how, mine: victimIsMe || k.by === connectionId(), at: performance.now() };
  killLines.value = [...killLines.value.slice(1 - KILL_KEEP), line];
}
// 死亡筆記（S171）：寫的人送 { dn: 被寫的人 }，大家都看到死神現身；被寫的是自己就 REAP_DELAY 後倒下（兇手照連線編號，不信對方送的名字）
let reaping = false;
function onDeathNote(from: number, to: number) {
  if (to !== connectionId()) return scene.value?.reap(to);
  if (reaping) return;
  reaping = true;
  scene.value?.reap(null);
  setTimeout(() => { reaping = false; scene.value?.dieByDeathNote(from); }, REAP_DELAY);
}
// 筆記本最後一頁的人選：在線的別人（同一個帳號開兩個分頁算兩個）
const notebookPlayers = computed(() => {
  void onlineVersion.value;
  return [...online].flatMap(([id, p]) => {
    const username = people.people.find((u) => u.id === p.user)?.username;
    return username ? [{ id, username }] : [];
  });
});
function writeDeathNote(conn: number) {
  if (!sendCity(packDeathNote(conn))) return void message.error('連線中斷，名字沒有寫下去');
  notebookOpen.value = false;
  scene.value?.reap(conn);
}
function onMyDeath(k: Kill) {
  sendCity(packKill(k));
  addKill(k, auth.user?.display_name ?? '我', true);
}
// 標記（像 LOL 的 ping）：G 問號、B 前往這裡，標在準心對到的那一點，聊天區記一行是誰標的
const PING_TEXT: Record<PingKind, string> = { q: '❓ 打了問號', go: '📍 前往這裡' };
const PING_GAP = 500; // 自己最快多久標一次（毫秒），別人狂按也只換掉他自己那個標記
let lastPing = 0;
function showPing(from: number, name: string, p: Ping) {
  scene.value?.showPing(from, p.kind, p, name);
  addChat(name, PING_TEXT[p.kind]);
}
function sendPing(kind: PingKind, at = scene.value?.pingPoint()) {
  if (!at || performance.now() - lastPing < PING_GAP) return;
  lastPing = performance.now();
  if (!sendCity({ ping: { k: kind, x: +at.x.toFixed(2), y: +at.y.toFixed(2), z: +at.z.toFixed(2) } })) return message.warning('連線中斷，標記沒送出去');
  showPing(-1, auth.user?.display_name ?? '我', { kind, ...at });
}
function sendChat(text: string) {
  const cmd = text.trim().toLowerCase();
  if (cmd === '/pig' || cmd === '/people') {
    const res = scene.value?.setPigForm(cmd === '/pig');
    if (!res) return;
    if (res.ok) message.success(res.msg);
    else message.info(res.msg);
    return;
  }
  if (cmd === '/void' || cmd === '/junk' || cmd === '/垃圾場' || cmd === '/異世界') {
    chatOpen.value = false;
    scene.value?.enterVoidMode(true);
    return;
  }
  if (cmd === '/back' || cmd === '/exitvoid') {
    chatOpen.value = false;
    scene.value?.leaveVoidMode(true);
    return;
  }
  if (!sendCity({ chat: text })) return message.warning('連線中斷，訊息沒送出去');
  addChat(auth.user?.display_name ?? '我', text);
  scene.value?.say(null, text);
}
// 聖地面板不暫停（使用者要參拜時也能走動）：WASD 照走，走離聖地面板自動收起（場景的 templeAway）
watch([cityHelpOpen, openKey, phoneOpen, mapOpen, chatOpen, gossipOpen, springBoardOpen, springScanning, springCloseup, civicOpen, guildOpen, ps6Open, workOpen, studyDockOpen, notebookOpen, offboardingScrollOpen, lifeBookOpen, sofaBuddyOpen, labOpen, flightOpen, ageGateOpen, arcadeSession, carModOpen, quitCalcOpen], ([help, key, phone, map, chat, gossip, board, scanning, closeup, civic, guild, ps6, work, studyDock, notebook, offboardScroll, lifeBook, sofaBuddy, lab, flight, age, arcade, carMod, quitCalc]) => scene.value?.setPaused(help || !!key || phone || map || chat || gossip || board || scanning || closeup || civic || guild || ps6 || work || studyDock || notebook || offboardScroll || lifeBook || sofaBuddy || lab || flight || age || !!arcade || !!carMod || quitCalc));
// 打開那一刻人站的位置（手機開著人不會動）
const phoneFrom = ref<Point | null>(null);
const phoneTasks = computed(() => myTasks(issues.value, auth.user?.id ?? null, phoneFrom.value, layout.value.buildings));
const activeSprint = computed(() => sprints.value.find((s) => s.state === 'active') ?? null);
const myPoints = computed(() => {
  const sp = activeSprint.value;
  const me = auth.user?.id;
  // 跟看板一樣只算排得進 Sprint 的類型，加總用 sumPoints（一位小數）
  const types: readonly string[] = SPRINT_TYPES;
  return sumPoints(sp ? issues.value.filter((i) => i.sprint_id === sp.id && i.assignee_id === me && types.includes(i.type)) : []);
});
// 小地圖（S34）：黃框標我的任務（跟手機同一份）；手機選的那張閃爍，不再是我的任務時取消
const mapTasks = computed(() => phoneTasks.value.map((t) => t.key));
// 小地圖與全螢幕地圖共用一張底圖；computed 是惰性的，俯瞰時沒人用就不畫
const mapBase = computed(() => makeBase(layout.value, dimmed.value));
const selectedTask = ref<string | null>(null);
watch(mapTasks, (keys) => {
  if (selectedTask.value && !keys.includes(selectedTask.value)) selectedTask.value = null;
});
function selectTask(key: string) {
  selectedTask.value = selectedTask.value === key ? null : key;
}
function setPhone(open: boolean) {
  if (open) {
    phoneFrom.value = scene.value?.player() ?? null;
    mapOpen.value = false;
    tickClock();
  }
  phoneOpen.value = open;
}
function openHopIncident(){
  peachSession.locked=false;peachSession.tab='hop';setPhone(true);
  void nextTick(()=>phoneRef.value?.openApp('hop'));
}
const mapDestination = ref<string | null>(null);
watch(layout, (next) => {
  if (mapDestination.value?.startsWith('building:') && !next.buildings.some((building) => 'building:' + building.key === mapDestination.value)) {
    mapDestination.value = null;
  }
});

async function startSkyCarAssist(target: NonNullable<Parameters<CityScene['startSkyCarAssist']>[0]>) {
  setMap(false);
  await nextTick();
  if (!scene.value?.startSkyCarAssist(target)) {
    message.warning('請先放開飛行操縱，等車身穩定後再試。');
  }
}

function setMap(open: boolean) {
  if (open) phoneOpen.value = false;
  mapOpen.value = open;
}
function onPhoneKey(e: KeyboardEvent) {
  if (isEditable(e.target) || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (e.code === 'KeyX' && laborDialog.value) {
    clearLaborDialog();
    return;
  }
  if (e.code === 'KeyX' && doraDialog.value && doraDialog.value.tone === 'sass') {
    clearDoraDialog();
    return;
  }
  if (civicOpen.value || guildOpen.value || notebookOpen.value || offboardingScrollOpen.value || lifeBookOpen.value || sofaBuddyOpen.value) return; // 選單（naive-ui 自己處理 Esc）與公會自己收按鍵
  if (rebuildHud.value) return; // 擺盪重蓋中（S189）按鍵都給場景
  if (flightOpen.value) { if (e.code === 'Escape' && !document.pointerLockElement) flightOpen.value = false; return; } // 景點航線（S205）：鎖著滑鼠時 Esc 是放開滑鼠，再按一次才下飛機
  if (labOpen.value) { if (e.code === 'Escape') labOpen.value = false; return; } // 實驗室課程（S193）：← → 由 LabCourse 自己收
  if (ps6Open.value) { if (e.code === 'Escape') ps6Open.value = false; return; }
  if (workOpen.value) { if (e.code === 'Escape') workOpen.value = false; return; }
  if (arcadeSession.value) return; // 街機（S204）：Esc 由 CityArcade 收，其他按鍵全給遊戲
  if (studyDockOpen.value) { if (e.code === 'Escape') studyDockOpen.value = false; return; }
  if (carModOpen.value) { if (e.code === 'Escape') closeCarMod(); return; } // 車庫改裝（S201）：面板開著按鍵不給城市
  if (quitCalcOpen.value) { if (e.code === 'Escape') quitCalcOpen.value = false; return; } // 計算機（S223）：輸入框裡的 Esc 由面板自己收
  // 跟隨中 Esc 停止（S49）；詳細面板開著時 Esc 先給面板
  if (e.code === 'Escape' && followId.value !== null && !openKey.value) return scene.value?.follow(null);
  // Enter 開聊天（詳細面板開著、選落腳點時不行）；輸入框裡的 Enter 由 CityChat 自己處理，焦點在按鈕、連結上的 Enter 照常按下去
  if (springScanning.value || springBoardOpen.value) return;
  if (gossipOpen.value) { if (e.code === 'Escape') gossipOpen.value = false; return; }
  const onControl = e.target instanceof Element && !!e.target.closest('button, a, [role="button"]');
  if (PLAY && (e.code === 'Enter' || e.code === 'NumpadEnter') && !onControl && !chatOpen.value && !openKey.value && cityMode.value !== 'choose') {
    e.preventDefault();
    chatOpen.value = true;
  } else if (PLAY && !chatOpen.value && !openKey.value && (e.code === 'KeyG' || e.code === 'KeyB')) {
    if (e.code === 'KeyG' && scene.value?.warshipSignalKey()) return; // 軍艦（S147）：艦砲位發「需要裝填」、彈藥艙口發「已裝填」
    sendPing(e.code === 'KeyG' ? 'q' : 'go');
  } else if (PLAY && !chatOpen.value && (e.code === 'KeyY' || e.code === 'KeyN') && race.key(e.code === 'KeyY')) {
    // 比賽（S88-4）：開車時滑鼠鎖著點不到按鈕，邀請按 Y 加入、N 略過；主持人報名中按 Y 開始
  } else if (templeOpen.value) {
    if (e.code === 'Escape' || e.code === 'KeyE') templeOpen.value = null;
  } else if (phoneOpen.value && (e.code === 'KeyT' || e.code === 'Escape')) setPhone(false);
  else if (mapOpen.value && (e.code === 'KeyM' || e.code === 'Escape')) setMap(false);
  // 俯瞰時 Q 走進城市（行走時 Q 回俯瞰由場景處理，同一個鍵來回切）；詳細面板開著時不理
  else if (PLAY && e.code === 'KeyQ' && cityMode.value === 'orbit' && auth.canEdit && !openKey.value) scene.value?.chooseLanding();
  // 只在走路、開車時能開（俯瞰、選點、飛行中不行）；詳細面板開著時不開；開著一個時按另一個的鍵就換過去
  // 死掉期間不能開（S33：手機、地圖的「前往」會把屍體瞬移走）；搭電梯、頂樓、空中也不能開（S36：同理）
  else if (!openKey.value && !dead.value && (!towerHint.value || towerHint.value.phase === 'door') && scene.value?.player()) {
    if (e.code === 'KeyT') setPhone(true);
    else if (e.code === 'KeyM') setMap(true);
  }
}
window.addEventListener('wheel', onBookWheel, { capture: true, passive: false });
onBeforeUnmount(() => window.removeEventListener('wheel', onBookWheel, true));
window.addEventListener('keydown', onPhoneKey);
onBeforeUnmount(() => window.removeEventListener('keydown', onPhoneKey));
// 回到俯瞰時手機、地圖跟著收起來
function closeOverlays() {
  springBoardOpen.value = false;
  springScanning.value = false;
  springCloseup.value = false;
  gossipOpen.value = false;
  studyDockOpen.value = false;
  if (carModOpen.value) closeCarMod();
  quitCalcOpen.value = false;
  setPhone(false);
  setMap(false);
  templeOpen.value = null;
}
watch(cityMode, (m) => m !== 'walk' && closeOverlays());
function overlayOpenIssue(key: string) {
  closeOverlays();
  open(key);
}
function overlayTravel(key: string) {
  if (scene.value?.travelTo(key)) closeOverlays();
  else message.warning('現在沒辦法移過去（城市可能正在重建），稍後再試');
}
// 回到俯瞰：飛回去要一段時間，先收起手機、地圖（飛行中「前往」也用不了）
function exitWalk() {
  closeOverlays();
  scene.value?.exitWalk();
}
// 關掉面板時重新載入（子任務改了狀態，樓層數要更新），鏡頭不動
watch(openKey, (key, prev) => {
  if (!key && prev) load(false);
});

// 多人在線（S32）：別人照連線編號記著（同一人開兩個分頁算兩個），STALE_AFTER 秒沒消息當離開；
// 自己的狀態每 SEND_EVERY 秒看一次，有變或滿 IDLE_EVERY 秒才送
interface OnlinePeer {
  user: number;
  mode: PeerMode;
  ufo?: boolean;
  hidden: boolean;
  seen: number;
  events: number; // 這一秒內收了幾個車流事件
}
const online = new Map<number, OnlinePeer>();
// 有人進出、換模式才加一，名單才重算（seen 每則都會變，放進響應式的話每秒重排幾十次）
const onlineVersion = ref(0);
const kitchenPeers = computed(() => { void onlineVersion.value; return [...online.keys()]; });
const MODE_LABELS: Partial<Record<PeerMode, string>> = { orbit: '俯瞰', walk: '走路', drive: '開車', heli: '直升機', ride: '搭直升機', carride: '搭車', plane: '開飛機', planeride: '搭飛機', boat: '開船', boatride: '搭郵輪' };
const roster = computed(() => {
  void onlineVersion.value;
  // canFollow：在城裡的才跟得到（俯瞰的人在城裡沒有位置）
  return [...online].map(([id, p]) => ({ id, name: people.nameOf(p.user), mode: p.ufo ? '🛸 開 UFO' : MODE_LABELS[p.mode], canFollow: p.mode !== 'orbit' })).sort((a, b) => a.name.localeCompare(b.name));
});
function dropPeer(id: number) {
  kitchen.drop(id);
  race.drop(id);
  setLockedBy(id, 0);
  if (online.delete(id)) onlineVersion.value++;
  for (const k of lastHits.keys()) if (k.startsWith(`${id}:`)) lastHits.delete(k);
  scene.value?.dropHopMember(id);
  scene.value?.removePeer(id);
}
// 車流主機（S32-3）：在城市頁、分頁沒在背景的人（含自己）裡連線編號最小的；還沒連上就自己跑。
// 背景分頁不跑畫面也不跑車流，當主機的話大家的車每秒被拉回凍住的那包（審查抓到）
// 搭景點航線（S205）時城市迴圈停掉，跟背景分頁一樣讓出主機
const away = () => document.hidden || flightOpen.value;
const trafficHost = () => cityTrafficHost(online, connectionId(), away());
const MAX_EVENTS = 10;
const EVENTS_PER_SECOND = 5; // 主機每秒最多處理每個人幾個車流事件（不然一個分頁狂送停車就讓主機卡住）
// 遊玩模式關閉（S52）：不收也不送城市同步，即時同步只剩單的變更通知
function receiveCityEvent(e: CityEvent) {
  if (e.type === 'reset') {
    kitchen.leave(false);
    scene.value?.resetElements();
    for (const id of online.keys()) dropPeer(id);
    return;
  }
  if (e.type === 'left') return dropPeer(e.from);
  if (receiveCityHop(e, scene.value, trafficHost, connectionId(), !online.size)) return;
  if (kitchen.receive(e.from, e.data)) return;
  // 公會的位置（S130，{guild}）是另外一則，由 guild/presence.ts 自己收
  if (e.data && typeof e.data === 'object' && ('guild' in e.data || 'brawlLobby' in e.data)) return; // 公會在線、地下城房間清單（S190）不是城市狀態
  // 聊天是另外一則，不是狀態（交給 parsePeer 會被當成壞資料把人移掉）
  const dn = parseDeathNote(e.data);
  if (dn !== null) return onDeathNote(e.from, dn);
  const kill = parseKill(e.data);
  if (kill) return addKill(kill, people.nameOf(e.user), false);
  const ping = parsePing(e.data);
  if (ping) return showPing(e.from, people.nameOf(e.user), ping);
  // 合體駕駛的快速通道（S207 第 3 段）：另外一則 {cp}，交給場景驗
  if (e.data && typeof e.data === 'object' && 'cp' in e.data && !('m' in e.data)) {
    scene.value?.setPilotWire(e.from, (e.data as { cp: unknown }).cp);
    return;
  }
  // 其他玩家開 UFO 用光束吸走某位玩家：獨立一則 { ua: targetConnId }，必須在 parsePeer 之前攔截，否則會被當成壞資料丟棄
  if (e.data && typeof e.data === 'object' && 'ua' in e.data) {
    const targetConnId = (e.data as { ua?: unknown }).ua;
    const myConnId = connectionId();
    if (typeof targetConnId === 'number' && targetConnId !== myConnId) {
      // 原城市其他旁觀玩家也立刻把被吸走的人從場景與在線清單移除，絕不留下原地殘影
      dropPeer(targetConnId);
      return;
    }
    if (myConnId !== null && targetConnId === myConnId) {
      const dst = (e.data as { dst?: unknown }).dst;
      if (dst === 'void') {
        sendCity({ m: 'off' });
        message.warning('🟣 你被 UFO 強烈紫光吸進「異世界無重力垃圾場」了！', { duration: 4000 });
        scene.value?.enterVoidMode(true);
        return;
      }
      const goingToAi = aiCityTeamIdRef.value !== null && cityTeam !== aiCityTeamIdRef.value;
      const targetTeam = goingToAi ? String(aiCityTeamIdRef.value) : '0';
      // 立刻停止本城狀態廣播並送出離線封包，確保原城市所有人馬上看到自己消失
      ufoAbductingOut = true;
      sendCity({ m: 'off' });
      if (goingToAi) {
        try { sessionStorage.setItem('iini-city-ufo-labor', '1'); } catch { /* ignore */ }
      }
      message.warning(
        goingToAi
          ? '🛸 你被其他玩家的 UFO 吸進飛碟，強制送去 AI 城市勞改集中營打工了！'
          : '🛸 你被其他玩家的 UFO 光束吸進飛碟，強制送回原城市了！',
        { duration: 4000 }
      );
      const targetHref = router.resolve({ name: 'city', query: { team: targetTeam } }).href;
      window.setTimeout(() => { window.location.assign(targetHref); }, 450);
    }
    return;
  }
  // 別人按了開賣鈴（S180）：不可信，只收接下來兩分鐘內的時間
  if (e.data && typeof e.data === 'object' && 'rushStart' in e.data) {
    const at = (e.data as { rushStart: unknown }).rushStart;
    if (typeof at === 'number' && Number.isFinite(at) && Math.abs(at - Date.now() / 1000) < 120) scene.value?.setRushAt(at);
    return;
  }
  if (e.data && typeof e.data === 'object' && 'ru' in e.data) {
    scene.value?.applyRuins((e.data as { ru: unknown }).ru, e.from); // S250 魔法城破壞
    return;
  }
  // PS5 搶購賽主機的整份（S180）：另外一則，不是狀態
  if (e.data && typeof e.data === 'object' && 'rush' in e.data) {
    const th = trafficHost();
    if (!th.me && e.from === th.host) scene.value?.applyRush((e.data as { rush: unknown }).rush);
    return;
  }
  const chat = parseChat(e.data);
  if (chat) {
    addChat(people.nameOf(e.user), chat);
    scene.value?.say(e.from, chat);
    return;
  }
  const s = parsePeer(e.data, CAR_VARIANTS);
  if (!s || s.mode === 'off') return dropPeer(e.from);
  const prev = online.get(e.from);
  if (!prev) ruinFullAt = -Infinity;
  const isUfo = !!s.ufo;
  if (!prev || prev.mode !== s.mode || !!prev.ufo !== isUfo || prev.hidden !== s.hidden) onlineVersion.value++;
  const peer: OnlinePeer = { user: e.user, mode: s.mode, ufo: isUfo, hidden: s.hidden, seen: performance.now(), events: prev?.events ?? 0 };
  race.receive(e.from, e.data); // 比賽（S88-4）：主持人帶 rc、報名的人帶 rp
  online.set(e.from, peer);
  scene.value?.setPeer(e.from, people.nameOf(e.user), s.avatar ?? avatarOf({ id: e.user, avatar: null }), s);
  scene.value?.setHopMember(e.user,e.from,(e.data as {hopBusy?:unknown}).hopBusy!==false);
  // 追他的警察（S56-4）：沒帶 po 就收掉
  scene.value?.setPeerSea(e.from, (e.data as {sm?:unknown}).sm);
  const dc = parseDisco((e.data as { dc?: unknown }).dc);
  if (dc) scene.value?.setHomeDisco(dc); // 舞廳燈開關：取比較新的，燈光各自算
  const he = parseHomeEnv((e.data as { he?: unknown }).he);
  if (he) scene.value?.setHomeEnv(he); // 住家室內燈與窗簾：全部人同步看到開關效果
  const tv = parseTv((e.data as { tv?: unknown }).tv);
  if (tv && tv.t > homeTv.value.t) {
    homeTv.value = tv;
    scene.value?.setHomeTv(tv);
  }
  const ck = parseTv((e.data as { ck?: unknown }).ck);
  if (ck && ck.t > clubTv.value.t) {
    clubTv.value = ck;
    scene.value?.setClubTv(ck);
  }
  const cs = parseScreen((e.data as { cs?: unknown }).cs);
  if (cs) scene.value?.setClubScreen(cs);
  scene.value?.setPeerWarship(e.from, (e.data as { wr?: unknown }).wr);
  scene.value?.setPeerPolice(e.from, parsePolice((e.data as { po?: unknown }).po));
  scene.value?.setPeerArmy(e.from, parseArmy((e.data as { ar?: unknown }).ar)); // 別人變身怪獸時打他的軍隊（S126）
  scene.value?.armyDrive(e.from, (e.data as { av?: unknown }).av); // 自己變身時別人開走自己軍隊的車（S126）
  setLockedBy(e.from, parseLockWarn(e.data, connectionId() ?? -1));
  // 主機的車流照著校正；別人的搶車、撞車、停車由主機算（scene 裡都會再驗）。主機換了馬上告訴場景，不等下一次送
  const d = e.data as { e?: unknown };
  const authority = trafficHost();
  const { host, me } = authority;
  scene.value?.setTrafficHost(me, !online.size, connectionId(), host);
  if (me && typeof (e.data as { wf?: unknown }).wf === 'number') scene.value?.feedWildlifeByPeer(e.from, (e.data as { wf: number }).wf);
  applyHostWorld(scene.value, e.from, e.data, authority, (v) => { lamps.value = v; }, (v) => { candles.value = v; });
  if (me) scene.value?.applyRushEvents(e.from, (e.data as { rv?: unknown }).rv); // 別人用道具、搶 PS5（主機算）
  scene.value?.applyGossipCrowd((e.data as { gc?: unknown }).gc);
  // 打給自己的（S35）：傷害照武器由場景算；同一人同一種武器比冷卻快太多的不算
  const now = performance.now() / 1000;
  for (const { w, cop, how, damage } of parseHits(e.data, connectionId() ?? -1, cityTheme.value.wand)) {
    const key = `${e.from}:${cop ? 'cop' : w}`;
    const r = allowHit(lastHits.get(key), now, w);
    lastHits.set(key, r.budget);
    if (r.ok) scene.value?.takeHit(e.from, w, cop, damage, how);
  }
  // 打自己召喚的電腦怪獸（S129）：打擊的對象是牠的編號；一樣擋太快的
  const me0 = connectionId();
  if (me0 !== null) for (const { w, cop } of parseHits(e.data, npcKaijuId(me0))) {
    const key = `${e.from}:nk:${cop ? 'cop' : w}`;
    const r = allowHit(lastHits.get(key), now, w);
    lastHits.set(key, r.budget);
    if (r.ok) scene.value?.hitNpcKaiju(w, cop);
  }
  // 打攻城的巨人（S234，自己是主機才有用）：照每隻的編號收，一樣擋太快的
  for (const id of scene.value?.raidPeerIds() ?? []) for (const { w } of parseHits(e.data, id)) {
    const key = `${e.from}:rd${id}:${w}`;
    const r = allowHit(lastHits.get(key), now, w);
    lastHits.set(key, r.budget);
    if (r.ok) scene.value?.hitRaidTitan(id, w);
  }
  // 打到自己的警察（2026-11-03）：同一人同一種武器一樣擋太快的（撞的照拳頭算）
  for (const h of parsePoliceHits(e.data, connectionId() ?? -1)) {
    const w = h.w === 'car' ? 'punch' : h.w;
    const key = `${e.from}:po:${w}`;
    const r = allowHit(lastHits.get(key), now, w);
    lastHits.set(key, r.budget);
    if (r.ok) scene.value?.takePoliceHit(e.from, h);
  }
  for (const b of parseBooms(e.data)) scene.value?.boom(b);
  for (const b of parseAirBursts(e.data)) scene.value?.airBurst(b); // 別人防空砲的空爆（2026-11-17），只畫黑煙
  // 別人開飛機撞倒的樓（S63）：照樣倒，砸到自己算他的
  for (const k of parseCollapses(e.data, (key) => layout.value.buildings.some((b) => b.key === key) || !!scene.value?.hasLandmark(key))) scene.value?.collapse(k, e.from); // 城外地標（聖地、基地，S128）也收
  for (const s of parseShots(e.data)) scene.value?.ghostShot(s);
  for (const s of parseSpells(e.data)) scene.value?.ghostSpell(s, e.from); // S229 別人的魔法：照他畫的形狀飛（盾牌記在他身上）
  const tires = parseTires(e.data, connectionId() ?? -1);
  if (tires) scene.value?.flatTires(tires);
  // 別人點的光明燈（S38-2）：主機收下，帳號用連線上的、不信內容
  const lp = (e.data as { lp?: unknown }).lp;
  if (me && typeof lp === 'string') addLamp(e.user, lp);
  const cp = (e.data as { cp?: unknown }).cp;
  if (me && typeof cp === 'string') candles.value = addCandle(candles.value, e.user, cp, Date.now() / 1000);
  if (me && Array.isArray(d.e)) {
    for (const ev of d.e.slice(0, MAX_EVENTS)) {
      if (peer.events >= EVENTS_PER_SECOND) break;
      peer.events++;
      scene.value?.applyTrafficEvent(ev, e.from);
    }
  }
}
let lastSent = '';
let rushTick = false;
const RUIN_FULL_MS = 10_000;
let ruinFullAt = 0;
let inGuild = false;
let ufoAbductingOut = false; // 已經告訴大家自己進公會了（送過 off）
let sentAt = 0;
let budgetAt = 0;
// 還沒送出去的車流事件、打中的人（斷線、重連中送不出去時留著）
let pending: TrafficEvent[] = [];
let pendingHits: Hit[] = [];
let pendingPoliceHits: PoliceHit[] = []; // 打到別人的警察（2026-11-03），送給警察的主人
let pendingBooms: [number, number, number][] = []; // 自己的火箭爆炸（S35），別人照著畫爆炸動畫
let pendingCollapses: string[] = []; // 自己開飛機撞倒的樓（S63）
let pendingShots: ShotWire[] = []; // 自己剛發射的火箭、丟出去的手榴彈（S35），別人照著畫彈道
let pendingSpells: number[][] = []; // S229 自己放的魔法（packSpell：圖形＋筆畫），別人照著畫
// 別人（連線編號:武器）上次打中自己的時間，擋太快的
const lastHits = new Map<string, HitBudget>();
// 被鎖定警告（2026-11-12 使用者要求，不要聲音）：誰在鎖自己（連線編號 → 等級），照最高的顯示；他的下一則沒帶 lw、離開就解除
const lockedBy = new Map<number, LockWarn>();
const POLICE_LOCK_ID = -2; // 警方戰鬥機在 lockedBy 裡的編號（連線編號都不是負的）
const lockWarn = ref<LockWarn>(0);
const LOCK_WARN_TEXT: Record<Exclude<LockWarn, 0>, string> = { 1: '⚠ 有人正在鎖定你', 2: '⚠ 你被鎖定了', 3: '⚠ 飛彈來襲' };
function setLockedBy(id: number, lv: LockWarn) {
  if (lv) lockedBy.set(id, lv);
  else lockedBy.delete(id);
  lockWarn.value = Math.max(0, ...lockedBy.values()) as LockWarn;
}
function publishPresence() {
  const now = performance.now();
  for (const [id, p] of online) if (now - p.seen > (p.hidden ? HIDDEN_STALE_AFTER : STALE_AFTER) * 1000) dropPeer(id);
  if (now - budgetAt >= 1000) {
    budgetAt = now;
    for (const p of online.values()) p.events = 0;
  }
  const sc = scene.value;
  if (!sc) return;
  // 進了冒險者公會（S130，使用者要求）：不在城市裡了——送一次 off 讓別人把自己的角色、在線名單拿掉，之後不送城市狀態；
  // 公會裡的位置是另外一則 {guild}（guild/presence.ts）。關掉公會就照常送，角色從市政大樓門口回來
  if (guildOpen.value || ufoAbductingOut) {
    if (!inGuild && sendCity({ m: 'off' })) inGuild = true;
    lastSent = '';
    return;
  }
  inGuild = false;
  const { me: host,host:hostId } = trafficHost();
  sc.setTrafficHost(host, !online.size, connectionId(),hostId);
  sc.setHopIdentity(auth.user?.id??null);
  hopNausea.value=sc.hopNausea();
  if(++hopTick%5===0){
    const hop=sc.hopNetworkTick();
    if(hop.command&&!host)sendCity({hop:{command:hop.command}});
    for(const reply of hop.replies)sendCity({hop:{reply}});
    if(host&&online.size&&hop.snapshot)sendCity({hop:{snapshot:hop.snapshot}});
  }
  const state: ReturnType<typeof sc.myState> & {
    e?: TrafficEvent[];
    t?: TrafficWire;
    hit?: Hit[];
    lw?: LockWire;
    ph?: PoliceHit[];
    bm?: [number, number, number][];
    ab?: [number, number, number][]; // 防空砲空爆（2026-11-17）
    cl?: string[];
    sh?: ShotWire[];
    sp?: number[][]; // S229 魔杖施法（packSpell）
    rv?: unknown; // 自己的搶購賽事件（用道具、搶、推人）
    hl?: [number, number, number, number, 0 | 1];
    rd?: ReturnType<typeof sc.raidSnapshot>;
    sn?: ReturnType<typeof sc.snackState>;
    rs?: ReturnType<typeof sc.residentSnapshot>;
    gc?: ReturnType<typeof sc.gossipSnapshot>;
    po?: ReturnType<typeof sc.policeSnapshot>;
    ar?: ArmyWire;
    lm?: ReturnType<typeof packLamps>;
    lp?: string;
    cd?: ReturnType<typeof packCandles>;
    cp?: string;
    rc?: ReturnType<typeof race.tick>['rc'];
    rp?: ReturnType<typeof race.tick>['rp'];
  } = sc.myState();
  const gc = sc.gossipSnapshot();
  if (gc.length) state.gc = gc;
  const inHomeNow = sc.inHomeNow();
  // 一進住家短暫提示（2026-11-20 使用者：進到住家的人都能控制電視，提示已連上 Wi-Fi）
  if (inHomeNow && !tvInHome.value) message.info('📶 已連上住家 Wi-Fi，可以用手機（T）的「電視」控制客廳電視', { duration: 3000 });
  tvInHome.value = inHomeNow;
  if (homeTv.value.t) (state as { tv?: unknown }).tv = packTv(homeTv.value); // 知道電視狀態的人都帶著，晚進來的人收得到
  const disco = sc.discoState();
  if (disco.t) (state as { dc?: unknown }).dc = packDisco(disco); // 舞廳燈開關同理
  const homeEnv = sc.homeEnvState();
  if (homeEnv.t) (state as { he?: unknown }).he = packHomeEnv(homeEnv); // 住家室內燈與窗簾同步給所有人
  if (clubTv.value.t) (state as { ck?: unknown }).ck = packTv(clubTv.value); // 夜店點歌、銀幕開關同理（S185）
  const screen = sc.clubScreenState();
  if (screen.t) (state as { cs?: unknown }).cs = packScreen(screen);
  if (!trackKinds.value.length) trackKinds.value = sc.trackKinds();
  const rr = race.tick();
  if (rr.rc) state.rc = rr.rc;
  if (rr.rp) state.rp = rr.rp;
  if (away()) state.bg = 1;
  // 追自己的警察（S56-4）：別人照著畫
  const po = sc.policeSnapshot();
  if (po) state.po = po;
  const ar = sc.armySnapshot(); // 變身怪獸時打自己的軍隊（S126）
  if (ar) state.ar = ar;
  pending.push(...sc.takeTrafficEvents());
  if (pending.length) state.e = pending.slice(0, MAX_EVENTS);
  const lw = sc.lockWire(); // 正在鎖誰、飛彈在追誰（被鎖的人看得到警告）
  if (lw) state.lw = lw;
  pendingHits.push(...sc.takeHits());
  if (pendingHits.length) state.hit = pendingHits.slice(0, MAX_HITS);
  pendingPoliceHits.push(...sc.takePoliceHits());
  if (pendingPoliceHits.length) state.ph = pendingPoliceHits.slice(0, MAX_HITS);
  pendingBooms.push(...sc.takeBooms());
  if (pendingBooms.length) state.bm = pendingBooms.slice(0, MAX_HITS);
  const airBursts = sc.takeAirBursts();
  if (airBursts.length) state.ab = airBursts; // 一定送（同 bm）；送不出去的這幾團別人就看不到，不補
  pendingCollapses.push(...sc.takeCollapses());
  if (pendingCollapses.length) state.cl = pendingCollapses.slice(0, MAX_COLLAPSES);
  const rv = sc.takeRushEvents();
  if (rv) state.rv = rv; // 一定送（同 ab）：送不出去的這幾個事件就算了
  pendingShots.push(...sc.takeShots());
  if (pendingShots.length) state.sh = pendingShots.slice(0, MAX_HITS);
  pendingSpells.push(...sc.takeSpells());
  if (pendingSpells.length) state.sp = pendingSpells.slice(0, MAX_SPELLS);
  if (pendingLamp !== null) state.lp = pendingLamp;
  if (pendingCandle !== null) state.cp = pendingCandle;
  // 燒完的蠟燭收掉（燭台的火跟著少一根）
  const wallNow = Date.now() / 1000;
  if (candles.value.some((c) => c.until <= wallNow)) candles.value = candles.value.filter((c) => c.until > wallNow);
  // 光明燈也一樣每格收掉過期的（原本只在點新燈時才濾，主機那邊過期的燈一直亮著，審查抓到）
  if (lamps.value.some((l) => l.until <= wallNow)) lamps.value = lamps.value.filter((l) => l.until > wallNow);
  const json = JSON.stringify(state);
  // 主機有人在看時每次都帶整個車流
  const traffic = host && online.size ? sc.trafficSnapshot() : null;
  if (traffic) {
    state.sn = sc.snackState();
    // 城市居民（S53）：主機跑，跟車流一起廣播
    const rs = sc.residentSnapshot();
    if (rs) state.rs = rs;
    const wl = sc.wildlifeSnapshot();
    if (wl) (state as { wl?: unknown }).wl = wl;
    const now = Date.now() / 1000;
    state.lm = packLamps(lamps.value.filter((l) => l.until > now));
    state.cd = packCandles(candles.value);
    // 直升機（S35）：同時只有一台，主機帶它停在哪、是不是殘骸，晚進城的人才對得上
    const hl = sc.heliSync();
    if (hl) state.hl = hl;
    const rd = sc.raidSnapshot(); // 巨人攻城（S234）
    if (rd) state.rd = rd;
  }
  // PS5 搶購賽（S180）：主機另外一則、每 0.2 秒送整份（約 4 KB；跟車流擠同一則可能超過後端 32 KB 上限）
  rushTick = !rushTick;
  if (host && online.size && rushTick) {
    const rush = sc.rushSnapshot();
    if (rush) sendCity({ rush });
  }
  // S250 魔法城破壞：自己造成的馬上送；主機每 RUIN_FULL_MS 送整份，晚進城的人才看得到
  sc.flushRuins((ru) => sendCity({ ru }));
  if (host && online.size && performance.now() - ruinFullAt > RUIN_FULL_MS) {
    ruinFullAt = performance.now();
    sc.flushRuins((ru) => sendCity({ ru }), true);
  }
  // 有打中人時一定送（兩拳的內容可能一模一樣，照「沒變就不送」會晚一秒才到）
  if (!traffic && !state.hit && !state.ph && !state.bm && !state.cl && !state.sh && !state.sp && !state.rv && state.lp === undefined && state.cp === undefined && json === lastSent && now - sentAt < IDLE_EVERY * 1000) return;
  if (!sendCity(traffic ? { ...state, t: traffic } : state)) return;
  pending = pending.slice(MAX_EVENTS);
  pendingHits = pendingHits.slice(MAX_HITS);
  pendingPoliceHits = pendingPoliceHits.slice(MAX_HITS);
  pendingBooms = pendingBooms.slice(MAX_HITS);
  pendingCollapses = pendingCollapses.slice(MAX_COLLAPSES);
  pendingShots = pendingShots.slice(MAX_HITS);
  pendingSpells = pendingSpells.slice(MAX_SPELLS);
  if (state.lp !== undefined) pendingLamp = null;
  if (state.cp !== undefined) pendingCandle = null;
  lastSent = json;
  sentAt = now;
}
// 合體駕駛（S207 第 3 段，2026-11-30 使用者：駕駛艙要非常即時知道另外兩人在幹嘛）：駕駛中每 PILOT_EVERY 毫秒另外送一則 {cp}，
// 有變才送、沒變也每 0.25 秒補一次（後端每條連線每秒 40 則，一般狀態佔 10）
let pilotSent = '';
let pilotAt = 0;
function publishPilot() {
  const w = scene.value?.pilotWire();
  if (!w) return;
  const json = JSON.stringify(w);
  const now = performance.now();
  if (json === pilotSent && now - pilotAt < 250) return;
  if (sendCity({ cp: w })) [pilotSent, pilotAt] = [json, now];
}

if (PLAY) onBeforeUnmount(onElement(event => scene.value?.elementEvent(event, connectionId())));
onBeforeUnmount(startCityRoomSync(PLAY, receiveCityEvent, publishPresence, publishPilot));

// 即時同步：別人改了相關資料就重抓（300ms 內的多個通知合併成一次）
const offChange = onDataChange(() => load(false), ['issues', 'sprints', 'users']);
const offRebuilds = onDataChange(loadRebuilds, ['rebuilds']);
onBeforeUnmount(offRebuilds);
onBeforeUnmount(offChange);
</script>

<template>
  <div class="city-page" :class="{ 'city-page--demo': STATIC }">
    <!-- 第一次載入由下面的載入畫面蓋住；之後即時同步重抓才用轉圈 -->
    <n-spin :show="loading && booted" class="stage-wrap">
      <div ref="host" class="stage" :class="{ 'stage--dead': dead, 'stage--elevator': riding, 'stage--immersive': immersive }" data-testid="city-stage">
        <!-- 朗讀區一直都在、只換文字：v-if 整塊插進來時大部分螢幕閱讀器不念 -->
        <div class="sr-only" aria-live="assertive">{{ dead ? `${deathCause === 'drown' ? '你溺水了' : deathCause === 'fall' ? '你摔死了' : '你倒下了'}，4 秒後在旁邊的人行道復活` : '' }}</div>
        <div v-if="swimStatus && !dead" class="swim-status" :class="{ 'swim-danger': swimStatus.ring === 0 }" data-testid="swim-status" role="status" aria-live="polite">
          <strong v-if="swimStatus.ring > 0">游泳圈 {{ swimStatus.ring }}／3 · 隨浪漂浮</strong>
          <strong v-else>游泳圈破了！{{ swimStatus.deep ? '游回淺水區或靠船按 F' : '淺水區安全 · 上岸補充游泳圈' }}</strong>
          <template v-if="swimStatus.ring === 0">
            <div class="swim-stamina" role="meter" aria-label="游泳體力" :aria-valuenow="swimStatus.stamina" aria-valuemin="0" aria-valuemax="100"><span :style="{ width: `${swimStatus.stamina}%` }" /></div>
            <small>體力 {{ swimStatus.stamina }}% · 歸零即溺水 · 加速消耗較快</small>
          </template>
        </div>
        <div v-if="dead" class="wasted" data-testid="city-wasted" aria-hidden="true">
          <div class="wasted-band"><span class="wasted-text">{{ deathCause === 'drown' ? 'DROWNED' : 'WASTED' }}</span></div>
        </div>
        <div v-if="riding" class="elevator" data-testid="city-elevator" aria-hidden="true">
          <div class="elevator-panel">
            <span class="elevator-arrow">{{ riding.phase === 'up' ? '▲' : '▼' }}</span>
            <span class="elevator-floor">{{ elevatorFloor }}F</span>
          </div>
        </div>
        <div v-if="tip && !rebuildHud" class="tip" :style="tipStyle">
          <div class="tip-key">{{ tip.b.key }} · {{ TYPE_LABELS[tip.b.type] }}</div>
          <div class="tip-summary">{{ tip.b.summary }}</div>
          <div class="tip-meta">
            {{ STATUS_LABELS[tip.b.status] }} · Sub-task {{ tipIssue?.children_done ?? 0 }}/{{ tipIssue?.children_total ?? 0 }} ·
            {{ pointsText(tipIssue?.story_points) }} ·
            {{ people.nameOf(tipIssue?.assignee_id ?? null) }}
          </div>
          <div v-if="tipRebuild" class="tip-rebuild">🏅 完美重蓋 by {{ tipRebuild.builder }}</div>
          <div v-if="PLAY && auth.isAdmin && cityMode === 'walk' && !view2d && !viewRetro && rebuilds.has(tip.b.key)" class="tip-rebuild" data-testid="city-rebuild-reset">管理員：按 L 重置成原本的樣子</div>
          <div v-if="PLAY && cityMode === 'walk' && !view2d && !viewRetro && !piloting && !inCar && tip.b.stage === 'done' && tip.b.floors >= MIN_FLOORS" class="tip-rebuild" data-testid="city-rebuild-hint">按 K 擺盪重蓋這棟</div>
        </div>
        <div v-if="rebuildHud" class="rebuild-hud" data-testid="city-rebuild" role="status">
          <strong>擺盪重蓋 · 第 {{ rebuildHud.floor + 1 }}／{{ rebuildHud.total }} 層</strong>
          <span>空白鍵或左鍵放下 · Esc 放棄</span>
          <span v-if="rebuildFlash" :key="rebuildFlash.n" class="rebuild-flash" :class="{ 'rebuild-flash--miss': rebuildFlash.text !== '完美！' }">{{ rebuildFlash.text }}</span>
        </div>

        <div class="walk-bar">
          <!-- 檢視者進不了城市頁（路由 meta.writer 擋，2026-11-04 使用者決定），這裡的 canEdit 只是保險；權限放在按鈕上，不能併進外層條件，不然俯瞰時會掉到下面行走的 v-else -->
          <template v-if="cityMode === 'orbit'">
            <n-button :theme-overrides="cityButtonTheme" v-if="PLAY && auth.canEdit" size="small" data-testid="walk-enter" @click="scene?.chooseLanding()">走進城市（Q）</n-button>
          </template>
          <template v-else-if="cityMode === 'choose'">
            <span class="walk-hint walk-hint--choose">點地面選一個落腳處</span>
            <n-button :theme-overrides="cityButtonTheme" size="small" @click="scene?.cancelChoose()">取消</n-button>
          </template>
          <template v-else>
            <template v-if="cookView" /><!-- 料理中按鍵說明在料理 HUD 右側，頂端這條會被訂單票蓋住 -->
            <span v-else-if="!cityTheme.broom && (view2d || viewRetro || retroLabOn)" class="walk-hint">WASD／方向鍵移動 · Shift 跑步 · 滾輪 縮放 · F 上下車 · 按住 C 叫車輪盤 · R 電梯／換彈 · T 手機 · M 地圖 · 左鍵 朝滑鼠攻擊 · 按住 Tab 換武器 · E 開滑鼠指的工單 · Enter 聊天 · 按住 Alt 標記（G 問號 · B 前往這裡）</span>
            <!-- S229 魔法城：只有魔杖，右鍵是畫符 -->
            <span v-else-if="cityTheme.wand" class="walk-hint">WASD／方向鍵移動 · Shift 跑步 · 空白鍵 跳 · 按住 C 召喚掃把 · V 切換視角 · 右鍵畫符 → 按住左鍵蓄力（4 秒滿）→ 放開施放，蓄力中右鍵取消（點一下右鍵備光彈 · W 神羅天征 · 滑鼠滾輪翻魔法書 · 直線斬擊 · ＞ 推飛 · 往內繞圈黑洞 · 往下畫 S 旋風 · 菱形冰凍 · 閃電落雷 · 三角火球 · 橫畫波浪水球 · 對波連點左鍵 · 愛心治癒 · 盾牌防禦，再施放一次關閉 · 星星命中後身旁法陣連射五秒，光束碰撞爆炸 · C 變成打到的人，反向 C 變回） · T 手機 · M 地圖 · E 開對到的工單 · Enter 聊天 · Esc 放開滑鼠</span>
            <span v-else class="walk-hint">WASD／方向鍵移動 · Shift 跑步 · 空白鍵 跳 · V 切換視角 · F 上下車 · 按住 C 叫車輪盤 · R 電梯／換彈 · T 手機 · M 地圖 · 左鍵 攻擊 · 按住 Tab 換武器 · 右鍵 狙擊鏡 · E 開對到的工單 · Enter 聊天 · 按住 Alt 標記（G 問號 · B 前往這裡） · Esc 放開滑鼠</span>
            <n-button v-if="!cookView" :theme-overrides="cityButtonTheme" size="small" data-testid="walk-exit" @click="exitWalk">回到俯瞰（Q）</n-button>
          </template>
          <n-button :theme-overrides="cityButtonTheme" v-if="templeOpen" size="small" :aria-pressed="immersive" data-testid="city-immersive" @click="immersive = !immersive">{{ immersive ? '臨場模式：開' : '臨場模式' }}</n-button>
          <n-button :theme-overrides="cityButtonTheme" size="small" :aria-pressed="viewMode !== '3d'" data-testid="city-view" @click="toggleView">{{ VIEW_LABEL[viewMode] }}</n-button>
          <n-dropdown trigger="click" :options="qualityOptions" @select="pickQuality">
            <n-button :theme-overrides="cityButtonTheme" size="small" data-testid="city-quality">畫質：{{ QUALITY_LABELS[quality] }}</n-button>
          </n-dropdown>
          <n-button :theme-overrides="cityButtonTheme" v-if="pipSupported && !STATIC" size="small" :aria-pressed="pipOn" data-testid="city-pip" @click="togglePip">{{ pipOn ? '子母畫面：開' : '子母畫面' }}</n-button>
          <n-button :theme-overrides="cityButtonTheme" v-if="PLAY" size="small" :aria-pressed="soundMuted" data-testid="city-sound" @click="toggleSound">{{ soundMuted ? '聲音：關' : '聲音：開' }}</n-button>
          <n-button v-if="PLAY" :theme-overrides="cityButtonTheme" size="small" @click="cityHelpOpen=true">城市玩法</n-button>
          <n-dropdown v-if="STATIC" trigger="click" :options="DEMO_CITIES" @select="(team: number) => router.replace({ query: { ...route.query, team } })">
            <n-button :theme-overrides="cityButtonTheme" size="small" data-testid="city-style">城市風格：{{ DEMO_CITIES.find((c) => c.key === (cityTeam ?? 0))?.label }}</n-button>
          </n-dropdown>
        </div>
        <city-help v-if="PLAY" v-model:show="cityHelpOpen" />
        <!-- 2D（S125）用游標當準心，不畫畫面中央的準心 -->
        <div v-if="cityMode === 'walk' && !rebuildHud && !dead && !view2d && !viewRetro && !retroLabOn && !cookView && carHint !== 'combiner-run' && !carModOpen" class="crosshair" :class="{ 'crosshair--car': inCar, 'crosshair--pilot': !!pilotHud }" data-testid="crosshair" />
        <!-- 血量（S35）：走路時下方中間；被打時整個畫面邊緣閃紅 -->
        <city-cooking-hud v-if="cookHud" :hud="cookHud" :can-end="cookCanEnd" @end="endCooking" @leave="leaveCooking" @pick-order="pickCookOrder" @pick-slot="pickCookSlot" @again="cookAgain" @close="closeCookResult" @reset-camera="scene?.resetCookCam()" @skip-tutorial="finishCookTutorial" @replay-tutorial="replayCookTutorial" />
        <city-rush v-if="PLAY && cityMode === 'walk' && rushHud && !dead" :info="rushHud" :hit="rushHit" :name-of="nameOfConn" />
        <div
          v-if="PLAY && cityMode === 'walk' && laborHud && !dead"
          class="labor-hud"
          :class="{ 'labor-hud--unlocked': !laborHud.inmate, 'labor-hud--danger': laborHud.guardAggro }"
          role="status"
          data-testid="city-labor-hud"
        >
          <template v-if="laborHud.inmate">
            <div class="labor-hud-title">
              {{ laborHud.guardAggro ? '🚨 星際警衛追殺中！' : laborHud.mined >= laborHud.quota ? `💎 已湊滿 ${laborHud.quota} 顆礦石！快找門口星際警衛按 E 交礦開鎖` : `🔒 AI 算力勞改集中營 · 交出 ${laborHud.quota} 顆礦石才准開金庫門` }}
            </div>
            <div class="labor-hud-bar">
              <div
                class="labor-hud-fill"
                :style="{ width: `${Math.min(100, (laborHud.mined / laborHud.quota) * 100)}%` }"
              />
            </div>
            <div class="labor-hud-meta">
              <span>已採礦石 {{ laborHud.mined }} / {{ laborHud.quota }} 顆</span>
              <span :class="{ 'labor-hud-strike': laborHud.pickaxeDurability <= 0 }">
                {{ laborHud.pickaxeDurability <= 0 ? '🔨 十字鎬已斷（去牆角工具箱領新鎬）' : `⛏️ 十字鎬耐久 ${laborHud.pickaxeDurability}` }}
              </span>
              <span v-if="laborHud.underSpotlight" class="labor-hud-strike">🔦 被探照燈照到（成功率減半！）</span>
              <span v-if="laborHud.forceDoorStrikes > 0" class="labor-hud-strike">強開門加刑 {{ laborHud.forceDoorStrikes }} / {{ laborHud.maxStrikes }}</span>
              <span class="labor-hud-hint">唯一中離：按 Q</span>
            </div>
          </template>
          <template v-else-if="laborHud.doorUnlocking">
            <div class="labor-hud-title">🔐 金庫多道重鎖旋轉解鎖中（1 秒）…</div>
            <div class="labor-hud-meta">
              <span>六道鎖栓縮回中，請稍候門開！</span>
            </div>
          </template>
          <template v-else>
            <div class="labor-hud-title">🔓 金庫大門已開啟（放行中）</div>
            <div class="labor-hud-meta">
              <span>可以直接走出勞改集中營（再次走進去大門會重新反鎖）</span>
            </div>
          </template>
        </div>
        <!-- 勞改挖礦專屬遊戲畫面：工業警戒框＋突擊點名 123 木頭人橫幅＋右下手持賽博十字鎬與 0.5 秒冷卻條 -->
        <template v-if="PLAY && cityMode === 'walk' && laborHud?.inmate && !dead">
          <div class="labor-game-frame" aria-hidden="true">
            <div class="labor-caution-strip labor-caution-strip--top" />
            <div class="labor-caution-strip labor-caution-strip--bottom" />
          </div>
          <div v-if="laborHud.rollCallPhase !== 'none'" class="labor-rollcall-banner" :class="laborHud.rollCallPhase === 'freeze' ? 'is-freeze' : 'is-prep'" role="alert">
            <template v-if="laborHud.rollCallPhase === 'prep'">🚨 突擊點名預告：1、2、3 木頭人！快停下（{{ laborHud.rollCallLeft.toFixed(1) }}s）</template>
            <template v-else>🛑 全體立正不准動！（剩 {{ laborHud.rollCallLeft.toFixed(1) }}s · 偷動沒收礦石＋電擊！）</template>
          </div>
          <div v-if="laborMineFx" :key="laborMineFx.seq" class="labor-mine-pop" :class="laborMineFx.gotOre ? 'is-hit' : laborMineFx.chancePct === 0 ? 'is-zero' : 'is-miss'">
            <template v-if="laborMineFx.gotOre">💎 採下算力礦石 +1！（機率 {{ laborMineFx.chancePct }}% · {{ laborMineFx.mined }}/{{ laborMineFx.quota }}）</template>
            <template v-else-if="laborMineFx.chancePct === 0">💨 廢礦空揮！（本次機率 0%）</template>
            <template v-else>⛏️ 噹！差一點（本次機率 {{ laborMineFx.chancePct }}%）· 繼續按 E</template>
          </div>
          <div class="labor-pick-stage" aria-hidden="true">
            <div class="labor-pick-prompt" :class="{ 'is-ready': laborHud.mined >= laborHud.quota, 'is-broken': laborHud.pickaxeDurability <= 0 }">
              {{ laborHud.pickaxeDurability <= 0 ? '🔨 十字鎬斷了！快去東北牆角黃色工具箱按 E 領新鎬' : laborHud.mined >= laborHud.quota ? `🔓 已挖滿 ${laborHud.quota} 顆！轉身找門口星際警衛按 E 交礦開金庫門` : '⛏️ 勞改挖礦模式 · 靠近發光礦石按 E（或左鍵）揮鎬！' }}
            </div>
            <div class="labor-pickaxe" :class="{ 'is-swing': laborPickSwing, 'is-broken': laborHud.pickaxeDurability <= 0 }">
              <span class="labor-pick-icon">{{ laborHud.pickaxeDurability <= 0 ? '🔨' : '⛏️' }}</span>
              <span v-if="laborPickSwing" class="labor-pick-spark">✦</span>
            </div>
            <div class="labor-pick-cd">
              <div
                class="labor-pick-cd-fill"
                :style="{ width: `${Math.max(0, Math.min(100, (1 - laborHud.mineCooldown / laborHud.mineCooldownMax) * 100))}%` }"
              />
            </div>
          </div>
        </template>
        <!-- 集中營卡通高壓電擊 X 光骷髏畫面（如圖 1：黑鋸齒爆裂＋黃骷髏閃爍） -->
        <div v-if="shockOverlay" class="shock-overlay" aria-hidden="true">
          <svg viewBox="0 0 240 240" class="shock-skull-svg">
            <polygon fill="#050505" points="120,8 136,44 170,18 164,58 208,46 184,84 230,92 192,120 230,148 184,156 208,194 164,182 170,222 136,196 120,232 104,196 70,222 76,182 32,194 56,156 10,148 48,120 10,92 56,84 32,46 76,58 70,18 104,44" />
            <circle cx="120" cy="64" r="21" fill="#fde047" />
            <rect x="107" y="75" width="26" height="14" rx="3" fill="#fde047" />
            <circle cx="112" cy="63" r="5" fill="#050505" />
            <circle cx="128" cy="63" r="5" fill="#050505" />
            <rect x="117" y="70" width="6" height="5" fill="#050505" />
            <line x1="120" y1="90" x2="120" y2="148" stroke="#fde047" stroke-width="8" stroke-linecap="round" />
            <path d="M98,104 Q120,98 142,104 M98,116 Q120,110 142,116 M98,128 Q120,122 142,128" stroke="#fde047" stroke-width="5.5" fill="none" stroke-linecap="round" />
            <ellipse cx="120" cy="152" rx="19" ry="9" fill="#fde047" />
            <path d="M98,104 L62,126 M142,104 L178,126 M110,158 L86,204 M130,158 L154,204" stroke="#fde047" stroke-width="7.5" stroke-linecap="round" />
          </svg>
        </div>
        <!-- 進入太空垃圾場：純視覺旋轉模糊蟲洞渦流轉場（無文字） -->
        <div v-if="voidHud?.purpleFlash" class="void-wormhole-warp" aria-hidden="true">
          <div class="void-vortex-swirl" />
          <div class="void-vortex-ring" />
          <div class="void-vortex-core" />
        </div>
        <div v-if="voidHud?.active" class="void-hud" role="status">
          <div class="void-hud-title">🟣 異世界無重力垃圾場（無限漂浮空間）</div>
          <div class="void-hud-meta">
            <span>漂浮物品 {{ voidHud.items }} 件</span>
            <span>距離回程蟲洞 {{ voidHud.portalDist }} m</span>
            <span>按 V 切換第一／三人稱 · WASD 游泳 · Space 上浮 · Shift 下潛 · 游進蟲洞或按 Q 返回</span>
          </div>
        </div>
        <city-race v-if="PLAY && cityMode === 'walk'" :race="race" :kinds="trackKinds" :me="connectionId()" :name-of="nameOfConn" />
        <div v-if="lapTimer && cityMode === 'walk' && !dead" class="lap-timer" data-testid="city-lap-timer">
          <div class="lap-title">{{ lapTimer.kind === 'car' ? '汽車賽道' : '越野賽道' }} · 第 {{ lapTimer.lap }} 圈</div>
          <div class="lap-now">{{ lapTime(lapTimer.time) }}</div>
          <div>檢查點 {{ lapTimer.gate }} / {{ lapTimer.gates }}</div>
          <div v-if="lapTimer.last !== null">上一圈 {{ lapTime(lapTimer.last) }}</div>
          <div v-if="lapTimer.best !== null">最佳 {{ lapTime(lapTimer.best) }}</div>
        </div>
        <div v-if="lockWarn && cityMode === 'walk' && !dead" :class="['lock-warn', `lock-warn--${lockWarn}`]" role="alert" data-testid="city-lock-warn">{{ LOCK_WARN_TEXT[lockWarn] }}</div>
        <div v-if="lockWarn >= 2 && cityMode === 'walk' && !dead" class="lock-edge" aria-hidden="true" />
        <div v-if="skyCarHud && cityMode === 'walk' && !dead && !mapOpen && !phoneOpen"
          class="sky-car-hud" aria-label="飛天車儀表" data-testid="sky-car-hud">
          <strong>{{ skyCarHud.assisted ? '輔助飛行中 · 操縱即可接管' : skyCarHud.landed ? '已著陸' : '飛行中' }}</strong>
          <span>地速 {{ skyCarHud.speed }} km/h</span>
          <span>距下方表面 {{ skyCarHud.clearance }} m</span>
          <span>升降速度 {{ skyCarHud.verticalSpeed }} m/s</span>
          <span>航向 {{ skyCarHud.heading }}°</span>
          <span v-if="skyCarHud.destination" class="sky-car-destination">
            {{ skyCarHud.destination.label }} · {{ skyCarHud.destination.distance }} m · 方位 {{ skyCarHud.destination.bearing }}°
          </span>
          <span>{{ skyCarHud.landed ? '空白鍵起飛 · F 下車' : 'Shift 下降 · 著陸後按 F 下車' }}</span>
        </div>
        <div v-if="skyCarHud && cityMode === 'walk' && !dead && !mapOpen && !phoneOpen"
          class="sky-car-touch" aria-label="飛天車觸控">
          <button v-for="control in skyCarControls" :key="control.id" type="button"
            @pointerdown.stop.prevent="pressSkyCarControl($event, control.id)"
            @pointerup.stop="releaseSkyCarControl" @pointercancel="releaseSkyCarControl"
            @lostpointercapture="releaseSkyCarControl">{{ control.label }}</button>
          <button type="button" :disabled="!skyCarHud.landed" @click.stop="scene?.exitSkyCarFromTouch()">下車</button>
        </div>
        <div v-if="pilotHud && cityMode === 'walk'" class="pilot-hud" role="status" data-testid="city-pilot">
          <div class="pilot-panel">
            <div class="pilot-row"><span class="pilot-label">機體</span><div class="pilot-bar"><div class="pilot-fill pilot-fill--hp" :style="{ width: `${(pilotHud.hp / pilotHud.maxHp) * 100}%` }" /></div><span>{{ pilotHud.hp }}</span></div>
            <div class="pilot-row"><span class="pilot-label">怪獸</span><div class="pilot-bar"><div class="pilot-fill pilot-fill--foe" :style="{ width: `${pilotHud.foe ? (pilotHud.foe.hp / pilotHud.foe.max) * 100 : 0}%` }" /></div><span>{{ pilotHud.foe ? pilotHud.foe.hp : '—' }}</span></div>
            <div class="pilot-row"><span class="pilot-label">必殺</span><div class="pilot-bar"><div class="pilot-fill" :class="pilotHud.energy >= 1 ? 'pilot-fill--full' : 'pilot-fill--energy'" :style="{ width: `${pilotHud.energy * 100}%` }" /></div><span>{{ pilotHud.energy >= 1 ? 'F！' : `${Math.round(pilotHud.energy * 100)}%` }}</span></div>
            <div class="pilot-lights">
              <span v-for="l in pilotHud.lights" :key="l.role" class="pilot-light" :class="{ 'pilot-light--off': !l.online, 'pilot-light--f': l.f }">{{ PILOT_ROLE_NAMES[l.role] }}・{{ l.name ?? '—' }}{{ l.f ? ' F' : '' }}</span>
            </div>
            <div v-for="r in pilotHud.mine" :key="r" class="pilot-help">{{ PILOT_ROLE_NAMES[r] }}：{{ PILOT_HELP[r] }}</div>
            <div class="pilot-help">剩 {{ Math.floor(pilotHud.left / 60) }}:{{ String(pilotHud.left % 60).padStart(2, '0') }}</div>
          </div>
        </div>
        <div v-if="combinerView && !pilotHud && cityMode === 'walk'" class="combiner-roster" role="status" data-testid="city-combiner">
          <div class="combiner-title">{{ combinerView.running ? '出擊！' : combinerView.left !== null ? `${combinerView.left} 秒後出擊` : '三軸合神・出擊待命' }}</div>
          <div v-for="(n, i) in combinerView.names" :key="i">{{ COMBINER_SLOTS[i] }}：{{ n ?? '（空）' }}</div>
        </div>
        <div v-if="kaiju && cityMode === 'walk'" class="kaiju-timer" role="timer" aria-label="怪獸剩下時間與血量" data-testid="city-kaiju">
          <div class="kaiju-title">{{ kaiju.mine ? (kaiju.titan ? '巨人模式' : '怪獸模式') : kaiju.npc ? `失控${kaiju.titan ? '巨人' : '怪獸'}出現了！` : `${kaiju.name} 變成${kaiju.titan ? '巨人' : '怪獸'}了！` }} · {{ kaijuClock(kaiju.left) }}</div>
          <div class="kaiju-hp" role="meter" aria-label="怪獸血量" :aria-valuenow="Math.round(kaiju.hp)" aria-valuemin="0" :aria-valuemax="KAIJU_HP"><span :style="{ width: `${(kaiju.hp / KAIJU_HP) * 100}%` }" /></div>
          <div v-if="kaiju.mine" class="kaiju-hp kaiju-energy" role="meter" :aria-label="kaiju.titan ? '蒸氣蓄力' : '吐息能量'" :aria-valuenow="Math.round(kaiju.energy * 100)" aria-valuemin="0" aria-valuemax="100"><span :style="{ width: `${kaiju.energy * 100}%` }" /></div>
          <div>{{ kaiju.mine ? (kaiju.titan ? (kaiju.cool > 0 ? `蒸氣冷卻中 ${kaiju.cool} 秒 · ` : '') + 'WASD 走 · Shift 跑 · 左鍵按住蓄力、放開蒸氣爆發 · 右鍵 揮拳' : 'WASD 走 · Shift 跑 · 左鍵按住 吐息（最多 5 秒，放開充能）· 右鍵 咬／甩尾') : kaiju.titan ? '武器換成鉤索雙刀：右鍵按住射繩（綠點是落點，放開收繩沿當下方向飛出），定錨後 W 直線飛向釘點、A／D 繞釘點轉圈，不按照慣性盪（空白鍵拉更快、Shift 噴氣），盪到牠背後、空中對準紅點（後頸）按左鍵射繩拉過去，一刀就倒' : '用槍、火箭筒、手榴彈打牠（爆炸最痛）' }}</div>
        </div>
        <div v-if="cleaning && cityMode === 'walk' && !dead" class="clean" role="progressbar" aria-label="打掃進度" :aria-valuenow="Math.round(cleaning.progress * 100)" aria-valuemin="0" aria-valuemax="100" data-testid="city-clean">
          <span>{{ !cleaning.tool ? '先找 NPC 領打掃用具' : cleaning.sweeping ? '打掃中…' : `${cleaning.wanted ? '打掃消通緝' : '幫忙打掃'}：還剩 ${cleaning.left} 堆` }}</span>
          <span class="clean-bar"><span :style="{ width: `${cleaning.progress * 100}%` }" /></span>
        </div>
        <div v-if="cityMode === 'walk' && !dead && (!piloting || broomActive) && !rebuildHud" class="hp" role="meter" aria-label="血量" :aria-valuenow="Math.round(hp)" aria-valuemin="0" :aria-valuemax="MAX_HP" data-testid="city-hp">
          <div class="hp-bar" :class="{ 'hp-bar--low': hp <= 40 }" :style="{ width: `${(hp / MAX_HP) * 100}%` }" />
        </div>
        <div v-if="cityTheme.wand && cityMode === 'walk' && !dead && (!piloting || broomActive) && !rebuildHud" class="hp mana" role="meter" aria-label="魔力" :aria-valuenow="Math.round(mana.pct)" aria-valuemin="0" aria-valuemax="100" data-testid="city-mana">
          <div class="mana-bar" :style="{ width: `${mana.pct}%` }" />
        </div>
        <div v-if="showBook" class="sr-only" aria-live="polite">
          魔法書 {{ bookIndex + 1 }} / {{ spellBook.length }} · {{ SPELLS[page.kind].label }} · {{ page.hint }}
          <template v-if="!locked">
            <button type="button" @click="turnBook(-1)">上一頁</button>
            <button type="button" @click="turnBook(1)">下一頁</button>
          </template>
        </div>
        <div v-if="chill > 0 && cityMode === 'walk'" class="wraith-chill" :style="{ opacity: chill }" aria-hidden="true" data-testid="city-chill" />
        <div v-if="hurtFlash" :key="hurtFlash" class="hurt-flash" :class="{ 'hurt-flash--crash': hurtByCrash }" aria-hidden="true" data-testid="city-hurt" />
        <div v-if="clash" class="element-clash" data-testid="element-clash">
          <strong>連點左鍵推回去　{{ (clash.ms / 1000).toFixed(1) }} 秒</strong>
          <div class="clash-track"><i :style="{ width: pressure(clash.fire, clash.water) * 100 + '%' }" /></div>
          <div class="clash-score">
            <span>{{ clash.mine === 'triangle' ? '你 · ' : '' }}火球 {{ clash.fire }}</span>
            <span>{{ clash.water }} 水球{{ clash.mine === 'water' ? ' · 你' : '' }}</span>
          </div>
        </div>
        <div v-if="spellLoaded && grenadeCharge !== null" class="spell-loaded">
          {{ SPELLS[spellLoaded].label }} {{ Math.round(grenadeCharge * 100) }}%
          <progress :value="grenadeCharge" max="1" aria-label="魔法蓄力" />
          耗魔 {{ spellCost(spellLoaded, grenadeCharge) / 10 }}% · 放開左鍵施放
        </div>
        <div v-if="spellLoaded && grenadeCharge === null && cityMode === 'walk'" class="spell-loaded" data-testid="city-spell-loaded">{{ SPELLS[spellLoaded].label }} · 按住左鍵蓄力，放開施放</div>
        <div v-if="spellCast && cityMode === 'walk'" :key="'sp' + spellCast.n" class="spell-cast" :class="{ 'spell-cast--cool': spellCast.cool }" data-testid="city-spell-cast">{{ spellCast.text }}</div>
        <div v-if="hitMark.n && cityMode === 'walk'" :key="hitMark.n" class="hit-mark" :class="{ 'hit-mark--kill': hitMark.kill }" data-testid="city-hit" />
        <div v-if="healFlash" :key="`heal-${healFlash}`" class="heal-flash" />
        <!-- 狙擊鏡（S35-3）：圓形視野外面塗黑、中間十字 -->
        <div v-if="scoped" class="scope" aria-hidden="true" />
        <!-- 換槍選盤（S35-3）：按住 Tab，滑鼠往哪邊就選哪格，放開換；身上沒有的那把是灰的（S35 起五格、拿掉 1～4 快捷鍵） -->
        <div v-if="wheel !== undefined" class="wheel" data-testid="city-wheel">
          <div
            v-for="it in WHEEL_ITEMS"
            :key="it.w"
            class="wheel-slot"
            :style="it.style"
            :class="{ 'wheel-slot--on': wheel === it.w }"
          >
            <div class="wheel-name">{{ weaponName(it.w) }}</div>
            <div v-if="it.w !== 'odm' && isGun(it.w) && !cityTheme.wand" class="wheel-ammo">{{ ammoText(it.w) }} 發</div>
            <div v-else-if="it.w === 'odm'" class="wheel-ammo">右鍵射繩・左鍵雙刀</div>
          </div>
        </div>
        <!-- 叫車輪盤（S144）：按住 C，滑鼠往哪格就叫哪台，放開才叫；在中間放開叫手機選的「我的車」 -->
        <div v-if="summonWheel !== undefined" class="wheel" data-testid="city-summon-wheel">
          <div v-for="it in SUMMON_ITEMS" :key="it.kind" class="wheel-slot" :style="it.style" :class="{ 'wheel-slot--on': summonWheel === it.kind || cityTheme.broom }">
            <div class="wheel-name">{{ it.label }}</div>
            <div v-if="'note' in it" class="wheel-ammo">{{ it.note }}</div>
          </div>
          <div class="wheel-slot" style="left: 50%; top: 50%" :class="{ 'wheel-slot--on': summonWheel === null }">
            <div class="wheel-ammo">{{ cityTheme.broom ? '放開：騎上掃把' : cityTheme.walled ? '放開：叫馬' : '放開：叫我的車' }}</div>
          </div>
        </div>
        <!-- 標記輪盤：按住 Alt，滑鼠往左問號、往右前往這裡，放開才標 -->
        <div v-if="pingWheel !== undefined" class="wheel wheel--ping" data-testid="city-ping-wheel">
          <div class="wheel-slot" style="left: 22%; top: 50%" :class="{ 'wheel-slot--on': pingWheel === 'q' }">
            <div class="wheel-name">❓ 問號</div>
          </div>
          <div class="wheel-slot" style="left: 78%; top: 50%" :class="{ 'wheel-slot--on': pingWheel === 'go' }">
            <div class="wheel-name">📍 前往這裡</div>
          </div>
        </div>
        <div v-if="cityMode === 'walk' && !rebuildHud && !kaiju?.mine && !dead && !cookView && (!piloting || inCar || broomActive) && weapon !== 'punch'" class="weapon-label" :class="{ 'weapon-label--wand': cityTheme.wand }" data-testid="city-weapon">
          <template v-if="sanctuary">聖地裡武器收起來了</template>
          <template v-else-if="inOffice">OFFICE 裡武器收起來了</template>
          <template v-else>{{ weaponLabels[weapon] }}<template v-if="cityTheme.wand"> · {{ healLeft ? `治療 ${healLeft} 秒` : '治療可用' }}<template v-if="mana.shield"> · 🛡 防禦中 · 魔力 {{ mana.pct.toFixed(1) }}%</template><template v-if="mana.barrage"> · ✦ 轟炸中</template></template><template v-if="isGun(weapon) && !cityTheme.wand"> · {{ reloading ? (cityTheme.neon ? '散熱中…' : '換彈匣中…') : ammoText(weapon) }}</template></template>
        </div>
        <div v-if="cityTheme.guards && cityMode === 'walk' && !dead && (guardKills || musou.charge || musou.seconds)"
          class="musou-hud" data-testid="city-musou">
          <strong v-if="killMilestone" class="musou-milestone" role="status">{{ killMilestone }} 人擊破</strong>
          <span>擊破 {{ guardKills }}</span>
          <span v-if="musou.seconds">守護靈 {{ musou.seconds }} 秒 · 按住左鍵衝鋒</span>
          <span v-else-if="musou.charge === MUSOU_CHARGE">召喚守護靈 · 按 X</span>
          <span v-else>召喚槽 {{ musou.charge }}／{{ MUSOU_CHARGE }}</span>
          <progress :value="musou.seconds || musou.charge" :max="musou.seconds ? MUSOU_SECONDS : MUSOU_CHARGE" aria-label="召喚槽" />
        </div>
        <div v-if="cityMode === 'walk' && locked && !dead && !sanctuary && (!piloting || inCar) && weapon === 'grenade' && !reloading && wheel === undefined" class="grenade-aim" :class="{ 'grenade-aim--car': inCar, 'grenade-aim--full': grenadeCharge !== null && grenadeCharge >= 1 }">
          <svg v-if="grenadeCharge !== null" viewBox="0 0 48 48" class="charge-ring" data-testid="grenade-charge" role="progressbar" aria-label="手榴彈投擲蓄力" :aria-valuenow="Math.round(grenadeCharge * 100)" :aria-valuemin="0" :aria-valuemax="100">
            <circle class="charge-ring-track" cx="24" cy="24" r="19" />
            <circle class="charge-ring-value" cx="24" cy="24" r="19" pathLength="100" :stroke-dashoffset="100 * (1 - grenadeCharge)" />
          </svg>
          <span v-else class="charge-hint">長按蓄力</span>
        </div>
        <CityTemple
          v-if="templeOpen === 'mazu'"
          :pick="templePick"
          :done="templeDone"
          :mine="myOpen"
          :sprints="templeSprints"
          :lamps="lampRows"
          :bless-left="blessLeft"
          @bless="bless"
          @incense="scene?.offerIncense()"
          @paper="scene?.burnPaper()"
          @lamp="lightLamp"
          @rite="startTempleRite"
          @open="(k: string) => overlayOpenIssue(k)"
          @go="templeGo"
          :landed="jiaoLanded"
          :paper-in="paperIn"
          @close="templeOpen = null"
        />
        <n-modal v-model:show="springBoardOpen" preset="dialog" title="步道旁的告示牌" content="牌子上有個神祕圖樣，要拿出手機掃描看看嗎？" positive-text="拿出手機掃描" negative-text="先不要" @positive-click="scanSpringBoard" @negative-click="springBoardOpen = false" />
        <CitySpringCloseup v-if="springCloseup" @close="springCloseup = false" />
        <CitySpringScan v-if="springScanning" :pixel="view2d" @arrive="springScanArrive" @done="springScanning = false" />
        <CityCivic v-if="civicOpen" @close="civicOpen = false" @open="openCivicFeature" />
        <CityAgeGate v-if="ageGateOpen" @answer="answerAgeGate" />
        <CityFlight v-if="flightOpen" :team="cityTeam" :departure="flightDeparture" :backdrop="(r, q, f) => scene?.flightBackdrop(r, q, f) ?? false" @close="flightOpen = false" @sail="sail" />
        <div v-if="labOpen" class="city-lab" role="dialog" aria-label="實驗室課程" data-testid="city-lab">
          <button type="button" class="city-lab-close" aria-label="離開實驗室" @click="labOpen = false">✕ 離開實驗室（Esc）</button>
          <div v-if="schoolOpen" class="school-bar" data-testid="city-school">
            <strong>訓練所 · 必修課</strong>
            <span v-if="!training" class="school-note">讀不到必修進度</span>
            <template v-else>
              <span class="school-note">{{ training.newcomer ? '全部完成就結業，可以出城' : '你不是新人，可以自由出城；課程照樣能看' }}</span>
              <button v-for="l in training.lessons" :key="l.lesson" type="button" class="school-lesson" :class="{ done: l.complete, on: l.lesson === labAt.lesson }" @click="labAt = { lesson: l.lesson, step: 0 }">
                {{ l.complete ? '✓' : '○' }} {{ lessonById(l.lesson)?.title ?? l.lesson }}<template v-if="l.need"> · 練習 {{ l.solved }}/{{ l.need }}</template>
              </button>
            </template>
          </div>
          <LabCourse :lesson-id="labAt.lesson" :step="labAt.step" @go="(lesson, step) => (labAt = { lesson, step })" />
        </div>
        <CityPs6Modal
          :show="ps6Open"
          :bag="lootBag"
          :owned="ownedLoot"
          @close="ps6Open = false"
          @go-costco="ps6Open = false; scene?.goToCostco()"
        />
        <CityWorkModal :show="workOpen" @close="workOpen = false" />
        <CityArcade :session="arcadeSession" @close="scene?.closeHomeArcade()" @retry="scene?.retryHomeArcade()" />
        <CityStudyDock
          v-if="studyDockOpen"
          :state="studyTv"
          @play="studyPlaySrc"
          @pause="studyPauseNow"
          @resume="studyResumeNow"
          @seek="studySeekNow"
          @stop="studyStopNow"
          @open-lab="openLabFromStudy"
          @close="studyDockOpen = false"
        />
        <CityCarMod v-if="carModOpen" :mods="carModOpen.mods" :vehicle="carModOpen.vehicle" :support="(n: string) => scene?.modSupport(n) ?? null" @preview="(v, m) => scene?.setCarModDraft(v, m)" @save="saveCarModNow" @close="closeCarMod" @light="carModLight" @focus="(t, a) => scene?.setShowroomFocus(t, a)" />
        <CityQuitCalc v-if="quitCalcOpen" @close="quitCalcOpen = false" />
        <CityNotebook v-if="notebookOpen" :players="notebookPlayers" @close="notebookOpen = false" @write="writeDeathNote" />
        <CityOffboardingScroll v-if="offboardingScrollOpen" @close="closeOffboardingScroll" />
        <CityLifeBook v-if="lifeBookOpen" @close="lifeBookOpen = false" />
        <CityDoraemonModal v-if="sofaBuddyOpen" @close="sofaBuddyOpen = false" @submit="submitSofaBuddy" />
        <Teleport to="body">
          <div v-if="doraDialog" class="dora-rpg-bar" :class="`tone-${doraDialog.tone}`">
            <div class="dora-rpg-avatar">🔔</div>
            <div class="dora-rpg-body">
              <div class="dora-rpg-name">哆啦O夢</div>
              <div class="dora-rpg-text">{{ doraDialog.text }}</div>
            </div>
            <button
              v-if="doraDialog.tone === 'sass'"
              type="button"
              class="dora-rpg-close"
              title="按 X 或點擊關閉"
              @click="clearDoraDialog"
            >
              按 X / ✕
            </button>
          </div>
          <div v-if="laborDialog" class="dora-rpg-bar labor-rpg-bar" :class="`tone-${laborDialog.tone}`" role="alert">
            <div class="dora-rpg-avatar labor-rpg-avatar">🚨</div>
            <div class="dora-rpg-body">
              <div class="dora-rpg-name labor-rpg-name">星際警衛 · 勞改監控廣播</div>
              <div class="dora-rpg-text">{{ laborDialog.text }}</div>
            </div>
            <button
              type="button"
              class="dora-rpg-close"
              title="按 X 或點擊關閉警示"
              @click="clearLaborDialog"
            >
              按 X / ✕
            </button>
          </div>
        </Teleport>
        <CityGossip v-if="gossipOpen" @close="gossipOpen = false" @count="scene?.setGossipCount($event)" @read="markGossipRead" />
        <CitySansa
          v-if="templeOpen === 'sansa'"
          :stale="templeStale"
          :bless-left="blessLeft"
          @bless="bless"
          @rite="(k: RiteKind, n?: number) => scene?.startRite(k, undefined, n)"
          @open="(k: string) => overlayOpenIssue(k)"
          @go="(spot: string) => templeOpen && scene?.goToSpot(templeOpen, spot)"
          @tap="(k: 'beads' | 'moktak') => { scene?.tapRite(k); scene?.npcReact('sansa', k); }"
          @close="templeOpen = null"
        />
        <CityChurch
          v-if="templeOpen === 'church'"
          :candles="candleRows"
          @candle="lightCandle"
          @sit="sitPew"
          :bless-left="blessLeft"
          @bless="bless"
          @pose="(k: RiteKind) => scene?.startRite(k)"
          @go="(spot: string) => templeOpen && scene?.goToSpot(templeOpen, spot)"
          @dove="scene?.releaseDove()"
          @stand="scene?.standFromPew()"
          @stop="scene?.stopRite()"
          @close="templeOpen = null"
        />
        <CityShrine
          v-if="templeOpen === 'shrine'"
          :issues="issues"
          :me="auth.user?.id ?? null"
          @rite="(a: 'bell' | 'coin' | 'tie') => { scene?.shrineRite(a); if (a === 'bell') scene?.npcReact('shrine', 'bell'); }"
          @ema="(n: number) => scene?.setEma(n)"
          @open="(k: string) => overlayOpenIssue(k)"
          :bless-left="blessLeft"
          @bless="bless"
          @pose="(k: RiteKind) => scene?.startRite(k)"
          @go="(spot: string) => templeOpen && scene?.goToSpot(templeOpen, spot)"
          @close="templeOpen = null"
        />
        <CityPyramid
          v-if="templeOpen === 'pyramid'"
          :issues="issues"
          :me="auth.user?.id ?? null"
          :sprint="activeSprint && { id: activeSprint.id, name: activeSprint.name }"
          @tomb="scene?.openTomb()"
          @open="(k: string) => overlayOpenIssue(k)"
          :bless-left="blessLeft"
          @bless="bless"
          @pose="(k: RiteKind) => scene?.startRite(k)"
          @go="(spot: string) => templeOpen && scene?.goToSpot(templeOpen, spot)"
          @stop="scene?.stopRite()"
          @close="templeOpen = null"
        />
        <!-- 手機觸控（只有觸控裝置、走路假鎖時）：搖桿、拖曳轉頭、按鈕，都轉成場景本來收的鍵盤滑鼠輸入 -->
        <CityTouchControls v-if="TOUCH && scene && cityMode === 'walk' && locked && !dead" :scene="scene" />
        <div v-if="hopNausea>0" class="hop-nausea" :style="{opacity:hopNausea}" role="status"><span>有點暈車… 緩一下</span></div>
        <!-- 操作提示（2026-11-17 使用者：不要在畫面中間擋遊戲；放右下會跟聊天混在一起，改放左下小地圖上方）：往上疊 -->
        <div class="hint-stack">
          <div ref="sceneHints" class="scene-hints" />
          <div v-if="towerText && !dead" class="car-hint tower-hint" :class="{ 'tower-hint--alert': towerHint?.phase === 'fall' }" data-testid="tower-hint">
            {{ towerText }}
          </div>
          <transition name="fade">
            <div v-if="(carHint || (promptAlone && promptLabel)) && !dead && !templeOpen && (!piloting || driveHintShown)" class="car-hint" data-testid="car-hint">
              {{ promptLabel ?? (carHint === 'heli' && cityTheme.broom ? '按 F 騎上掃把' : carHint === 'pilot' && cityTheme.broom ? 'W／S 前後 · A／D 轉向 · 空白鍵 上升 · Shift 下降 · 右鍵畫符 · 左鍵蓄力，放開施放 · 著地後按 F 下掃把' : carHint === 'pilot' && cityTheme.neon ? 'W／S 前後 · A／D 轉向 · 空白鍵 上升 · Shift 下降 · 著陸後按 F 下車' : carHint ? CAR_HINT_TEXT[carHint] : '') }}
            </div>
          </transition>
          <div v-if="cityMode === 'walk' && !rebuildHud && carHint !== 'gunnery' && !locked && !cookView && !view2d && !viewRetro && !retroLabOn && !phoneOpen && !mapOpen && !templeOpen && !gossipOpen && !ps6Open && !workOpen && !arcadeSession && !studyDockOpen && !carModOpen && !quitCalcOpen && !springBoardOpen && !springScanning && !dead" class="walk-resume" data-testid="walk-resume">點一下繼續走 · Q 回到俯瞰</div>
          <div v-if="cityMode === 'walk' && carModBay && !carModOpen && !dead" class="car-hint" data-testid="car-mod-hint">按 E 改裝我的車</div>
          <div v-if="cityMode === 'walk' && garageLift && !dead" class="car-hint" data-testid="garage-lift-hint">{{ garageLift === 'down' ? '升降平台 · 按 E 下到地下車庫' : '升降平台 · 按 E 回到地面車庫' }}</div>
          <div v-if="cityMode === 'walk' && activePigForm && !dead && !view2d" class="car-hint" data-testid="pig-skill-hint">
            {{ PIG_SKILL_HINT[activePigForm] }}
          </div>
          <div v-if="cityMode === 'walk' && offboardingScrollItem && !dead && !view2d" class="home-env-controls">
            <button
              type="button"
              class="home-light-btn home-light-btn--on"
              data-testid="offboarding-scroll-item"
              @click.stop="openOffboardingScroll"
            >
              📜 神秘卷軸（點擊打開）
            </button>
          </div>
          <div v-if="cityMode === 'walk' && tvInHome && !dead && !view2d && !cookView" class="home-env-controls">
            <button
              type="button"
              class="home-light-btn"
              :class="{ 'home-light-btn--on': homeLightMode === 'warm', 'home-light-btn--bright': homeLightMode === 'bright' }"
              @click.stop="cycleHomeLightMode"
            >
              {{ homeLightMode === 'warm' ? '✨ 室內燈：暖黃氛圍 (L)' : homeLightMode === 'bright' ? '☀️ 室內燈：全亮主燈 (L)' : '💡 室內燈：關 (L)' }}
            </button>
            <button
              type="button"
              class="home-light-btn"
              :class="{ 'home-light-btn--curtain': homeCurtains }"
              @click.stop="toggleHomeCurtains"
            >
              {{ homeCurtains ? '🪟 窗簾：拉上 (U)' : '🪟 窗簾：拉開 (U)' }}
            </button>
          </div>
        </div>
        <city-phone
          ref="phoneRef"
          v-if="phoneOpen"
          :ar="cityTheme.neon"
          @map="setMap(true)"
          :minute="peachMinute"
          :game-day="peachDay"
          :connected="peachConnected"
          :account="auth.user?.id ?? null"
          :session="peachSession"
          :tasks="phoneTasks"
          :gossip-unread="gossipUnread"
          :race-invite="race.invite.value?.w.i"
          :hop-notice="hopNotice"
          :sprint="activeSprint"
          :my-points="myPoints"
          :can-edit="auth.canEdit"
          :selected="selectedTask"
          :age-gate="PLAY ? ageGate : undefined"
          @age-gate="pickAgeGate"
          @open="overlayOpenIssue"
          @travel="overlayTravel"
          @select="selectTask"
          @close="setPhone(false)"
        >
          <template v-if="PLAY && !cityTheme.broom" #hop><HopApp :scene="scene" /></template>
          <template #gossip><CityGossipReader @count="scene?.setGossipCount($event)" @read="markGossipRead" /></template>
          <template v-if="PLAY && !cityTheme.broom" #garage><city-garage-app :selected="myVehicle" :moto="myMoto" @pick="pickVehicle" @pick-moto="pickMoto" /></template>
          <template v-if="PLAY && inOffice" #club><city-tv-app club :in-home="inOffice" :state="clubTv" :screen-on="clubScreenOn" @screen="toggleClubScreen" @play="clubPlaySrc" @pause="clubPauseNow" @resume="clubResumeNow" @seek="clubSeekNow" @stop="clubStopNow" /></template>
          <template v-if="PLAY" #tv><city-tv-app :in-home="tvInHome" :state="homeTv" :beat-on="beatOn" @beat="toggleBeat" @play="tvPlaySrc" @pause="tvPauseNow" @resume="tvResumeNow" @seek="tvSeekNow" @stop="tvStopNow" /></template>
          <template v-if="PLAY && auth.canEdit" #messages>
            <MessagesApp :account="auth.user?.id ?? null" :minute="peachMinute" :game-day="peachDay" />
          </template>
          <template v-if="PLAY && auth.canEdit" #moment>
            <MomentApp :account="auth.user?.id ?? null" :minute="peachMinute" :weather="peachWeather" :game-day="peachDay" />
          </template>
          <template v-if="PLAY && auth.canEdit" #match>
            <MatchApp :account="auth.user?.id ?? null" />
          </template>
          <template v-if="PLAY" #kitchen>
            <city-kitchen-app :kitchen="kitchen" :me="connectionId()" :peers="kitchenPeers" :name-of="nameOfConn" :solo-active="!!cookHud && !cookHud.finished && !kitchen.room.value" @end="endCooking" @leave="leaveCooking" />
          </template>
          <template v-if="PLAY" #race>
            <city-race-app :race="race" :kinds="trackKinds" :online="connectionId() !== null" />
          </template>
        </city-phone>
        <city-map
          v-if="mapOpen"
          :neon="cityTheme.neon"
          :destination="mapDestination"
          @destination="mapDestination = $event"
          @ar="setPhone(true)"
          :air-target="skyCarDestination"
          @air-target="skyCarDestination = $event"
          @assist="startSkyCarAssist"
          :scene="scene"
          :layout="layout"
          :dimmed="dimmed"
          :base="mapBase"
          :tasks="mapTasks"
          :selected="selectedTask"
          @open="overlayOpenIssue"
          @travel="overlayTravel"
          @select="selectTask"
          @close="setMap(false)"
        />
        <city-minimap v-if="cityMode === 'walk' && !mapOpen && !cookView" :scene="scene" :layout="layout" :base="mapBase" :tasks="mapTasks" :selected="selectedTask" />

        <city-speedometer v-if="PLAY" :scene="scene" @visible="(v: boolean) => (speedoShown = v)" />
        <city-chat v-if="PLAY" :bottom="chatBottom" :lines="chatLines" :open="chatOpen" @send="sendChat" @close="chatOpen = false" />
        <city-wanted v-if="PLAY" :stars="wanted.stars" :evading="wanted.evading" :red="redStars" />
        <city-kill-feed v-if="PLAY" :lines="killLines" :neon="cityTheme.neon" :wand="cityTheme.wand" />

        <!-- 左上角（S75 城市填滿視窗，標題列拿掉）：俯瞰時篩選與統計，下面接在線名單 -->
        <div class="top-left">
          <div v-if="cityMode === 'orbit' && !STATIC" class="city-bar" data-testid="city-bar">
            <div class="city-filters">
              <n-select v-model:value="sprintFilter" :options="sprintOptions" clearable placeholder="全部 Sprint" size="small" style="width: 180px" />
              <n-select v-model:value="assigneeFilter" :options="assigneeOptions" :render-label="renderPersonLabel" clearable filterable placeholder="全部負責人" size="small" style="width: 150px" />
            </div>
            <span class="city-stats">
              {{ districtCount }} 個街區{{ hasUnsorted ? '＋未分類' : '' }} · 顯示 {{ shown }} / {{ layout.buildings.length }} 棟 · {{ viewRetro ? '拖曳平移' : '拖曳旋轉' }}、滾輪縮放、點建築看工單{{ PLAY ? '、Q 或右上角走進城市、Enter 聊天' : '' }} ·
              <router-link :to="{ name: 'issues' }">改用清單</router-link>
            </span>
          </div>
        <aside v-if="roster.length" class="online" aria-label="在線" data-testid="city-online">
          <div class="legend-title">在線 {{ roster.length }} 人</div>
          <div v-for="r in roster" :key="r.id" class="online-row">
            {{ r.name }}<span class="online-mode"> · {{ r.mode }}</span>
            <!-- 跟隨（S49，使用者決定只在俯瞰時）：鏡頭跟在他身後，再按一次或 Esc 停止 -->
            <button
              v-if="cityMode === 'orbit' && (r.canFollow || followId === r.id)"
              type="button"
              class="follow-btn"
              :aria-pressed="followId === r.id"
              :data-testid="`follow-${r.id}`"
              @click="scene?.follow(followId === r.id ? null : r.id)"
            >
              {{ followId === r.id ? '停止跟隨' : '跟隨' }}
            </button>
          </div>
        </aside>
        </div>

        <!-- 走路時左下角換成小地圖，圖例在手機的「圖例」分頁 -->
        <aside v-if="cityMode !== 'walk' && !STATIC" class="legend" aria-label="圖例">
          <city-legend />
        </aside>

        <transition name="blackout"><div v-if="blackout" class="blackout" aria-hidden="true" /></transition>

        <div v-if="sailTo !== null" class="boot" role="status" data-testid="city-sailing">
          <div class="boot-skyline" aria-hidden="true"><span v-for="i in 7" :key="i" :style="{ '--i': i }" /></div>
          <div class="boot-title">⛵ 渡海前往{{ sailTo }}…</div>
        </div>

        <!-- 載入畫面（S75）：第一次進城市時工單與模型都還沒好，蓋住整個城市，不然會停在城市上空看方塊一個個換成模型 -->
        <transition name="boot">
          <div v-if="!booted" class="boot" :class="{ 'boot--neon': launch }" role="status" data-testid="city-loading">
            <template v-if="launch">
              <div class="neon-sun" aria-hidden="true" />
              <svg class="neon-palms" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true">
                <path d="M0 120 L0 104 Q60 96 120 106 T240 102 T400 100 L400 120 Z" />
                <g v-for="x in [40, 330]" :key="x" :transform="`translate(${x} 0)`">
                  <path d="M0 106 Q4 70 -2 34 L2 34 Q9 70 5 106 Z" />
                  <path d="M0 34 Q-24 22 -40 36 Q-22 26 0 36 Z M0 34 Q22 18 42 30 Q20 24 0 36 Z M0 34 Q-12 10 -30 8 Q-12 16 0 36 Z M0 34 Q14 8 32 10 Q14 18 0 36 Z" />
                </g>
              </svg>
              <div class="neon-title"><span>IINI</span><span>CITY</span></div>
              <div class="neon-banner" data-testid="city-launch-banner">
                <small>距離 GTA6 上線</small><b>{{ countdownText(LAUNCH_AT - bootNow) }}</b>
              </div>
            </template>
            <div class="boot-skyline" aria-hidden="true">
              <span v-for="i in 7" :key="i" :style="{ '--i': i }" />
            </div>
            <div class="boot-title">城市建設中…</div>
            <div class="boot-bar" aria-hidden="true"><span :style="{ width: `${Math.round(bootProgress * 100)}%` }" /></div>
            <div class="boot-step">{{ issuesReady ? `載入模型 ${kits.done} / ${kits.total}` : '讀取工單' }}</div>
            <div v-if="bootError || bootStalled" class="boot-step" role="alert" data-testid="city-boot-stuck">
              {{ /WebGL/i.test(bootError) ? '這台電腦的瀏覽器開不了 3D 畫面（WebGL）：到瀏覽器設定打開「使用硬體加速」後重開瀏覽器，或換一台電腦' : bootError ? `載入出錯：${bootError}` : '好像卡住了，可以重新整理再試一次' }}
              <n-button :theme-overrides="cityButtonTheme" size="small" @click="reloadPage">重新整理</n-button>
            </div>
            <!-- 讀取時就能先選畫面（S125，使用者要求：會 3D 暈的人不用先看到 3D 再切）；跟右上角按鈕是同一個設定 -->
            <div class="boot-view" role="group" aria-label="進城後的畫面">
              <span class="boot-step">畫面</span>
              <n-button :theme-overrides="cityButtonTheme" size="small" :type="viewMode === '3d' ? 'primary' : 'default'" :aria-pressed="viewMode === '3d'" data-testid="boot-view-3d" @click="setViewMode('3d')">3D</n-button>
              <n-button :theme-overrides="cityButtonTheme" size="small" :type="view2d ? 'primary' : 'default'" :aria-pressed="view2d" data-testid="boot-view-2d" @click="setViewMode('2d')">2D 俯視（不易暈）</n-button>
              <n-button v-if="RETRO" :theme-overrides="cityButtonTheme" size="small" :type="viewRetro ? 'primary' : 'default'" :aria-pressed="viewRetro" data-testid="boot-view-retro" @click="setViewMode('retro')">Retro（開發中）</n-button>
            </div>
            <CityLoadingTips v-if="PLAY" />
          </div>
        </transition>
      </div>
    </n-spin>
    <CityBench v-if="benchOn && scene" :scene="scene" :query="route.query" />
    <CityRetroLab v-if="retroLabOn && scene" :scene="scene" :query="route.query" />
  </div>

  <n-drawer :show="!!openKey" :width="560" @update:show="(v: boolean) => !v && close()">
    <n-drawer-content closable>
      <template #header><issue-drawer-header v-if="openKey" :issue-key="openKey" /></template>
      <issue-detail-panel v-if="openKey" :issue-key="openKey" @updated="onUpdated" @deleted="close" @open="open" />
    </n-drawer-content>
  </n-drawer>
</template>

<style scoped>
.city-lab { position: absolute; inset: 0; z-index: 40; overflow: auto; background: var(--iini-page); }
.school-bar { position: sticky; top: 0; z-index: 1; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; padding: 10px 200px 10px 18px; background: var(--iini-card); border-bottom: 1px solid var(--iini-border); color: var(--iini-text-strong); }
.school-note { color: var(--iini-text-muted); font-size: 13px; }
.school-lesson { border: 1px solid var(--iini-border); background: var(--iini-sunken); color: var(--iini-text-strong); border-radius: 999px; padding: 3px 10px; cursor: pointer; font: inherit; font-size: 13px; }
.school-lesson.done { color: var(--iini-accent); }
.school-lesson.on { border-color: var(--iini-accent); }
.city-lab-close { position: absolute; top: 14px; right: 18px; z-index: 2; border: 1px solid var(--iini-border); background: var(--iini-card); color: var(--iini-text-strong); border-radius: 8px; padding: 6px 12px; cursor: pointer; font: inherit; }
.city-lab :deep(.lab) { min-height: 100%; padding-top: 52px; }
.swim-status { position: absolute; bottom: 100px; left: 50%; transform: translateX(-50%); z-index: 4; width: max-content; max-width: calc(100% - 32px); padding: 8px 14px; border: 1px solid #8ed5e2; border-radius: 8px; background: #11384deb; color: #ecfaff; text-align: center; pointer-events: none; font-size: 13px; }
.swim-danger { border-color: #ff9975; background: #512a22ed; }
.swim-stamina { height: 5px; margin: 7px 0 3px; background: #ffffff30; border-radius: 3px; overflow: hidden; }
.swim-stamina span { display: block; height: 100%; background: #f6b34d; }

/* 變身怪獸倒數（S126）：HUD 固定深底白字，同擊殺通知 */
/* 被鎖定警告（2026-11-12）：畫面上方中間（怪獸倒數下面），1 黃、2 紅、3 紅色閃；2、3 畫面四周泛紅。HUD 固定深底，不跟主題 */
.lock-warn {
  position: absolute;
  top: 190px;
  left: 50%;
  transform: translateX(-50%);
  padding: 6px 16px;
  border-radius: 6px;
  background: rgba(20, 10, 0, 0.78);
  color: #ffd23f;
  border: 2px solid #ffd23f;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 1px;
  pointer-events: none;
  z-index: 2;
}
.lock-warn--2,
.lock-warn--3 {
  color: #ffffff;
  background: rgba(180, 20, 20, 0.85);
  border-color: #ff3b30;
}
.lock-warn--3 {
  animation: lock-blink 0.5s steps(2, jump-none) infinite;
}
.lock-edge {
  position: absolute;
  inset: 0;
  box-shadow: inset 0 0 60px 10px rgba(255, 40, 30, 0.45);
  pointer-events: none;
  z-index: 1;
}
@keyframes lock-blink {
  50% {
    opacity: 0.35;
  }
}
@media (prefers-reduced-motion: reduce) {
  .lock-warn--3 {
    animation: none;
  }
}
.kaiju-timer {
  position: absolute;
  top: 120px; /* 行走操作說明在最上面（兩行），不然被蓋住 */
  left: 50%;
  transform: translateX(-50%);
  padding: 8px 16px;
  border-radius: 8px;
  background: rgba(20, 10, 0, 0.75);
  color: #fff;
  font-size: 13px;
  line-height: 1.5;
  text-align: center;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}
.combiner-roster { position: absolute; top: 120px; left: 50%; transform: translateX(-50%); background: #0d1630e0; color: #fff; border: 1px solid #46d8ff; border-radius: 8px; padding: 8px 14px; pointer-events: none; font-size: 14px; line-height: 1.6; }
.combiner-title { font-weight: 700; color: #46d8ff; text-align: center; }
/* 合體駕駛 HUD（S207 第 3 段）：固定深藍底、水藍字，不跟深淺主題（同其他城市 HUD） */
.pilot-hud { position: absolute; inset: 0; z-index: 2; pointer-events: none; }
.pilot-panel { position: absolute; left: 50%; top: 120px; transform: translateX(-50%); width: min(460px, calc(100% - 32px)); background: #0d1630e0; color: #fff; border: 1px solid #46d8ff; border-radius: 8px; padding: 8px 12px; font-size: 13px; line-height: 1.5; }
.pilot-row { display: flex; align-items: center; gap: 8px; }
.pilot-label { color: #46d8ff; font-weight: 700; width: 32px; }
.pilot-bar { flex: 1; height: 8px; background: #ffffff22; border-radius: 4px; overflow: hidden; }
.pilot-fill { height: 100%; }
.pilot-fill--hp { background: #4ade80; }
.pilot-fill--foe { background: #ff4d4d; }
.pilot-fill--energy { background: #46d8ff; }
.pilot-fill--full { background: #ffd23a; }
.pilot-lights { display: flex; gap: 6px; margin: 4px 0; flex-wrap: wrap; }
.pilot-light { padding: 0 6px; border-radius: 4px; background: #46d8ff33; border: 1px solid #46d8ff; }
.pilot-light--off { opacity: 0.4; }
.pilot-light--f { background: #ffd23a; color: #1a1a1a; border-color: #ffd23a; }
.pilot-help { color: #cfe8ff; font-size: 12px; }
.kaiju-title {
  color: #ff9a3c;
  font-weight: 700;
}
.kaiju-hp {
  width: 320px;
  max-width: 70vw;
  height: 10px;
  margin: 4px 0;
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.2);
  overflow: hidden;
}
.kaiju-hp span {
  display: block;
  height: 100%;
  background: #ff5a1f;
  transition: width 0.2s;
}
.kaiju-energy {
  height: 6px;
}
.kaiju-energy span {
  background: #ffd23c;
  transition: none;
}
.lap-timer {
  position: absolute;
  top: 160px;
  right: 12px;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--iini-overlay);
  font-size: 13px;
  line-height: 1.5;
  text-align: right;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}
.lap-title {
  font-weight: 600;
}
.lap-now {
  font-size: 22px;
  font-weight: 700;
}
.grenade-aim { position: absolute; z-index: 3; top: 50%; left: 50%; width: 48px; height: 48px; transform: translate(-50%, -50%); pointer-events: none; }
.grenade-aim--car { top: 30%; }
.charge-ring { width: 100%; height: 100%; overflow: visible; transform: rotate(-90deg); filter: drop-shadow(0 1px 2px rgba(0,0,0,.8)); }
.charge-ring circle { fill: none; stroke-width: 2.5; }
.charge-ring-track { stroke: rgba(255,255,255,.25); }
.charge-ring-value { stroke: #75e4bb; stroke-linecap: round; stroke-dasharray: 100; }
.grenade-aim--full .charge-ring-value { stroke: #d5ffef; animation: charge-ready .45s ease-out; }
.charge-hint { position: absolute; top: 52px; left: 50%; transform: translateX(-50%); white-space: nowrap; color: rgba(255,255,255,.8); font-size: 12px; text-shadow: 0 1px 3px #000; }
@keyframes charge-ready { 50% { stroke-width: 4; filter: drop-shadow(0 0 4px #75e4bb); } }
@media (prefers-reduced-motion: reduce) { .grenade-aim--full .charge-ring-value { animation: none; } }

.clean {
  position: absolute;
  left: 50%;
  bottom: 64px;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border-radius: 8px;
  background: var(--iini-overlay);
  font-size: 13px;
  pointer-events: none;
}
.clean-bar {
  width: 180px;
  height: 6px;
  border-radius: 3px;
  background: var(--iini-border);
  overflow: hidden;
}
.clean-bar > span {
  display: block;
  height: 100%;
  background: var(--iini-accent);
}
.city-page {
  display: flex;
  flex-direction: column;
  /* S75 填滿頁首以下的視窗（路由 meta.bleed，App 不加內距）；--iini-header-h 是頁首高度 */
  height: calc(100vh - var(--iini-header-h));
  min-height: 480px;
}
/* 左上角一欄：俯瞰時的篩選與統計、在線名單，上下接著排 */
.top-left {
  position: absolute;
  z-index: 2;
  left: 12px;
  top: 12px;
  max-width: calc(100% - 24px - 260px); /* 右邊留給「走進城市」、聲音按鈕與通緝星星 */
  max-height: 60%;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  pointer-events: none;
}
.city-bar {
  pointer-events: auto;
  background: var(--iini-overlay);
  border-radius: 8px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.city-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.city-stats {
  color: var(--iini-text-muted);
  font-size: 12px;
  max-width: 480px;
}
.city-stats a {
  color: var(--iini-accent);
}
/* 窄畫面：右上角的按鈕那排擠掉左上角的空間，篩選改排到按鈕下面 */
@media (max-width: 640px) {
  .top-left {
    top: 52px;
    max-width: calc(100% - 24px);
  }
}
.stage-wrap {
  flex: 1;
  min-height: 0;
}
.stage-wrap :deep(.n-spin-content) {
  height: 100%;
}
.stage {
  position: relative;
  height: 100%;
  overflow: hidden;
}
.tip {
  position: absolute;
  z-index: 3;
  pointer-events: none;
  width: max-content;
  max-width: 280px;
  background: var(--iini-card);
  border-radius: 6px;
  padding: 8px 10px;
  box-shadow: 0 4px 14px var(--iini-shadow);
  font-size: 13px;
}
.tip-key {
  font-family: monospace;
  font-size: 12px;
  color: var(--iini-text-key);
}
.tip-summary {
  font-weight: 600;
  margin: 2px 0 4px;
}
.tip-meta {
  color: var(--iini-text-muted);
  font-size: 12px;
}
.walk-bar {
  position: absolute;
  z-index: 2;
  top: 12px;
  right: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
}
/* 手機（窄或矮）：右上按鈕一排橫向捲動、不再超出左邊；篩選往下讓，說明文字與圖例收掉（走路時圖例在手機 App 裡） */
@media (max-width: 700px), (max-height: 500px) {
  .city-page {
    min-height: 0; /* 橫向手機只有約 390 高，480 會讓頁面捲動、底部的搖桿按鈕跑出畫面 */
    height: calc(100dvh - var(--iini-header-h)); /* dvh：扣掉手機瀏覽器網址列 */
  }
  .walk-bar {
    left: 12px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .walk-bar > * {
    flex-shrink: 0;
  }
  .top-left {
    top: 56px;
    max-width: calc(100% - 24px);
  }
  .city-stats,
  .legend {
    display: none;
  }
}
/* 觸控裝置沒有鍵盤：鍵盤操作說明收掉，只留「點地面選落腳處」；外部展示版一律收掉（操作看「城市玩法」） */
@media (pointer: coarse) {
  .walk-hint:not(.walk-hint--choose) {
    display: none;
  }
}
.city-page--demo .walk-hint:not(.walk-hint--choose) {
  display: none;
}
.walk-bar :deep(.n-button) {
  box-shadow: 0 2px 6px var(--iini-shadow);
}
.walk-bar :deep(.n-button:focus-visible) {
  outline: 2px solid var(--iini-accent);
  outline-offset: 2px;
}
.walk-hint {
  background: var(--iini-overlay);
  border-radius: 6px;
  padding: 4px 10px;
  font-size: 12px;
}
/* 準心：畫面正中央的十字，白線加深色描邊，亮暗背景都看得到 */
.blackout {
  position: absolute;
  inset: 0;
  z-index: 3;
  background: #000;
  pointer-events: none;
}
.blackout-enter-active {
  transition: opacity 2.4s ease-in;
}
.blackout-leave-active {
  transition: opacity 1.2s ease-out;
}
.blackout-enter-from,
.blackout-leave-to {
  opacity: 0;
}
.rebuild-hud {
  position: absolute;
  top: 64px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 16px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  pointer-events: none;
  z-index: 2;
}
.rebuild-flash {
  font-size: 28px;
  font-weight: 700;
  color: #ffd34d;
  animation: rebuild-pop 0.9s ease-out;
}
.rebuild-flash--miss {
  color: #ff6b6b;
}
@keyframes rebuild-pop {
  from { transform: scale(1.6); opacity: 0; }
  20% { transform: scale(1); opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .rebuild-flash { animation: none; }
}
.tip-rebuild {
  margin-top: 4px;
  font-size: 12px;
  color: var(--iini-accent);
}
.crosshair {
  position: absolute;
  z-index: 2;
  top: 50%;
  left: 50%;
  width: 18px;
  height: 18px;
  transform: translate(-50%, -50%);
  pointer-events: none;
  background:
    linear-gradient(#fff, #fff) center / 2px 100% no-repeat,
    linear-gradient(#fff, #fff) center / 100% 2px no-repeat;
  filter: drop-shadow(0 0 1px rgba(0, 0, 0, 0.9));
}
/* 合體駕駛（S207）：拳頭、光束打向畫面正中央，固定的大十字（不跟著目標算位置），中間留空看得到打到哪 */
.crosshair--pilot {
  width: 54px;
  height: 54px;
  background:
    linear-gradient(#46d8ff, #46d8ff) center top / 3px 38% no-repeat,
    linear-gradient(#46d8ff, #46d8ff) center bottom / 3px 38% no-repeat,
    linear-gradient(#46d8ff, #46d8ff) left center / 38% 3px no-repeat,
    linear-gradient(#46d8ff, #46d8ff) right center / 38% 3px no-repeat;
  filter: drop-shadow(0 0 2px rgba(0, 0, 0, 0.9));
}
/* 車上開槍瞄的點（CityScene 的 CAR_AIM，NDC y 0.4） */
.crosshair--car {
  top: 30%;
}
/* 左下小地圖（180px）上方的操作提示（2026-11-17 使用者：右下會跟聊天混在一起）：由下往上疊，靠左；不擋點擊（walk-resume 點下去是標籤層收到、鎖定游標） */
.hint-stack {
  position: absolute;
  z-index: 2;
  left: 12px;
  bottom: 200px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  max-width: min(380px, calc(100% - 24px));
  pointer-events: none;
}
.scene-hints {
  display: contents;
}
.walk-resume,
.car-hint {
  background: var(--iini-overlay);
  color: var(--iini-text-strong);
  border-radius: 8px;
  padding: 8px 14px;
  font-size: 14px;
  line-height: 1.5;
}
.fade-leave-active {
  transition: opacity 0.8s;
}
.fade-leave-to {
  opacity: 0;
}
/* 血條：下方中間，不擋點擊 */
.hp {
  position: absolute;
  z-index: 2;
  left: 50%;
  bottom: 18px;
  width: 220px;
  height: 10px;
  transform: translateX(-50%);
  background: rgba(0, 0, 0, 0.45);
  border: 1px solid rgba(255, 255, 255, 0.6);
  border-radius: 5px;
  overflow: hidden;
  pointer-events: none;
}
.hp-bar {
  height: 100%;
  background: #3fbf5f;
  transition: width 0.15s;
}
.hp-bar--low {
  background: #e0473a;
}
/* 魔法城魔力（S229）：血條正上方，武器標籤再往上讓 */
.hp.mana {
  bottom: 32px;
}
.mana-bar {
  height: 100%;
  background: #8a6cff;
  transition: width 0.15s;
}
.weapon-label.weapon-label--wand { /* 要比後面的 .weapon-label 優先，不然壓到魔力條 */
  bottom: 48px;
}
/* 手上的槍與子彈：血條上方 */
.weapon-label {
  position: absolute;
  z-index: 2;
  left: 50%;
  bottom: 34px;
  transform: translateX(-50%);
  background: var(--iini-overlay);
  color: var(--iini-text-strong);
  border-radius: 6px;
  padding: 2px 10px;
  font-size: 13px;
  pointer-events: none;
}
.musou-hud {
  position: absolute;
  z-index: 2;
  left: 50%;
  bottom: 80px; /* 魔法城：血條、魔力條、武器標籤（48px）之上 */
  transform: translateX(-50%);
  display: grid;
  gap: 4px;
  min-width: 124px;
  padding: 5px 10px;
  border-radius: 6px;
  background: #211831ed;
  color: #fff4dd;
  text-align: center;
  font-size: 14px;
  pointer-events: none;
}
.musou-milestone {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  border-radius: 6px;
  background: #211831ed;
  color: #ffd481;
  padding: 4px 10px;
  font-size: 17px;
}
.musou-hud progress { width: 100%; height: 7px; accent-color: #ffd481; }
/* 狙擊鏡：圓外塗黑，中間細十字 */
.scope {
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: none;
  background:
    linear-gradient(rgba(0, 0, 0, 0.85), rgba(0, 0, 0, 0.85)) center / 1px 100% no-repeat,
    linear-gradient(rgba(0, 0, 0, 0.85), rgba(0, 0, 0, 0.85)) center / 100% 1px no-repeat,
    radial-gradient(circle at center, transparent 0 34vmin, #000 34.3vmin);
}
/* 換槍選盤：畫面中央，每格照角度排一圈（位置在 WHEEL_ITEMS） */
.wheel {
  position: absolute;
  z-index: 4;
  top: 50%;
  left: 50%;
  width: 380px;
  height: 380px;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  background: rgba(10, 12, 16, 0.55);
  pointer-events: none;
}
.wheel-slot {
  position: absolute;
  width: 84px;
  padding: 10px 0;
  text-align: center;
  border-radius: 10px;
  color: #fff;
  background: rgba(255, 255, 255, 0.08);
  border: 2px solid transparent;
  transform: translate(-50%, -50%);
}
.wheel--ping {
  width: 300px;
  height: 160px;
  border-radius: 80px;
}
.wheel--ping .wheel-slot {
  width: 110px;
}
.wheel-slot--on {
  border-color: #ffd34d;
  background: rgba(255, 211, 77, 0.22);
}
.wheel-name {
  font-weight: 700;
  font-size: 15px;
}
.wheel-ammo {
  font-size: 12px;
  opacity: 0.8;
}
/* 命中標記：準心上閃一個 ✕，打倒時大一點 */
.hit-mark {
  position: absolute;
  z-index: 3;
  top: 50%;
  left: 50%;
  width: 22px;
  height: 22px;
  transform: translate(-50%, -50%) rotate(45deg);
  pointer-events: none;
  background:
    linear-gradient(#ff4b3e, #ff4b3e) center / 3px 100% no-repeat,
    linear-gradient(#ff4b3e, #ff4b3e) center / 100% 3px no-repeat;
  filter: drop-shadow(0 0 1px rgba(0, 0, 0, 0.9));
  animation: hit 0.3s ease-out forwards;
}
.element-clash {
  position: absolute;
  z-index: 6;
  left: 50%;
  top: 22%;
  transform: translateX(-50%);
  width: min(330px, 80vw);
  padding: 12px 18px;
  background: #101427e8;
  border: 1px solid #ffffff42;
  border-radius: 12px;
  text-align: center;
  color: white;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}
.clash-track { margin: 9px 0 5px; height: 9px; border-radius: 6px; overflow: hidden; background: #209cff; }
.clash-track i { display: block; height: 100%; background: #ff6323; border-right: 3px solid white; transition: width 80ms linear; }
.clash-score { display: flex; justify-content: space-between; color: #ffad72; }
.clash-score span:last-child { color: #7ddaff; }
.spell-cast,
.spell-loaded {
  position: absolute;
  z-index: 3;
  top: calc(50% - 72px); /* 準心下面是工單卡片 */
  left: 50%;
  transform: translateX(-50%);
  padding: 2px 10px;
  border-radius: 999px;
  color: #f4f8ff;
  background: rgba(20, 24, 50, 0.72);
  font-size: 14px;
  white-space: nowrap;
  pointer-events: none;
}
.spell-cast {
  animation: hit 1.2s ease-in forwards;
}
.spell-cast--cool {
  color: #ffc9a8;
}
.hit-mark--kill {
  width: 38px;
  height: 38px;
  animation-duration: 0.7s;
}
@keyframes hit {
  to {
    opacity: 0;
  }
}
/* 被打：畫面邊緣閃一下紅 */
/* 噬光幽影靠近：四周結霜變暗，越近越濃（透明度由 chill 給） */
.wraith-chill {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background: radial-gradient(ellipse at center, transparent 35%, rgba(70, 40, 120, 0.35) 70%, rgba(20, 10, 40, 0.85) 100%);
  box-shadow: inset 0 0 120px 40px rgba(170, 200, 255, 0.35);
  transition: opacity 0.3s linear;
}
.hurt-flash {
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: none;
  box-shadow: inset 0 0 120px 20px rgba(220, 30, 30, 0.75);
  animation: hurt 0.45s ease-out forwards;
}
.hurt-flash--crash {
  z-index: 6; /* 手機在4，事故紅邊需覆蓋整個城市畫面且不擋操作。 */
  box-shadow: inset 0 0 120px 25px rgba(220, 30, 30, 0.85);
  animation-duration: 5s;
}
@keyframes hurt {
  to {
    opacity: 0;
  }
}
.heal-flash {
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: none;
  box-shadow: inset 0 0 120px 20px rgba(60, 200, 90, 0.6);
  animation: hurt 0.6s ease-out forwards;
}
/* 只給螢幕閱讀器 */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
/* 死亡畫面（S33）：canvas 轉灰變暗（慢慢轉過去），中間一條半透明黑帶浮出大字；不擋點擊 */
.stage :deep(canvas) {
  transition: filter 1.2s ease-out;
}
.stage--dead :deep(canvas) {
  filter: grayscale(1) contrast(1.15) brightness(0.75);
}
.wasted {
  position: absolute;
  inset: 0;
  z-index: 4;
  display: flex;
  align-items: center;
  pointer-events: none;
}
.wasted-band {
  width: 100%;
  padding: 18px 0;
  text-align: center;
  background: linear-gradient(90deg, transparent, rgba(0, 0, 0, 0.62) 18%, rgba(0, 0, 0, 0.62) 82%, transparent);
  opacity: 0;
  animation: wasted-in 0.9s ease-out 0.7s forwards;
}
.wasted-text {
  display: inline-block;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: clamp(40px, 9vw, 88px);
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #c8312b;
  text-shadow: 0 2px 0 #000, 0 0 18px rgba(0, 0, 0, 0.8);
  transform: scale(1.25);
  animation: wasted-text 0.9s ease-out 0.7s forwards;
}
@keyframes wasted-in {
  to {
    opacity: 1;
  }
}
@keyframes wasted-text {
  to {
    transform: scale(1);
  }
}
/* 搭電梯（S36）：畫面暗下來、中間是電梯樓層顯示，跟死亡畫面一樣疊在最上面、不擋點擊 */
.stage--elevator :deep(canvas) {
  transition-duration: 0.3s;
  filter: brightness(0.2) blur(2px);
}
.elevator {
  position: absolute;
  inset: 0;
  z-index: 4;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}
.elevator-panel {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 28px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.7);
  box-shadow: inset 0 0 0 2px #555;
  font-family: 'Courier New', monospace;
  font-weight: 700;
  color: #ffb43a;
  text-shadow: 0 0 10px rgba(255, 160, 40, 0.8);
}
.elevator-arrow {
  font-size: 28px;
}
.elevator-floor {
  min-width: 3ch;
  font-size: 56px;
  text-align: right;
}
/* 跳傘提示放在上下車提示下面（兩個可能同時出現）；自由落體時變紅，提醒開傘 */
.tower-hint--alert {
  background: #c8312b;
  color: #fff;
  font-weight: 700;
}
.boot {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  background: var(--iini-page);
  color: var(--iini-text-strong);
}
/* 七棟樓輪流長高再縮回去，像城市一棟棟蓋起來 */
.boot-skyline {
  display: flex;
  align-items: flex-end;
  gap: 6px;
  height: 72px;
}
.boot-skyline span {
  width: 14px;
  height: 100%;
  border-radius: 2px 2px 0 0;
  background: var(--iini-accent);
  opacity: calc(0.45 + var(--i) * 0.07);
  transform-origin: bottom;
  animation: boot-rise 1.4s ease-in-out calc(var(--i) * 0.12s) infinite alternate;
}
@keyframes boot-rise {
  from {
    transform: scaleY(0.15);
  }
  to {
    transform: scaleY(1);
  }
}
.boot-title {
  font-size: 16px;
  font-weight: 600;
}
.boot-bar {
  width: 220px;
  height: 6px;
  border-radius: 3px;
  background: var(--iini-sunken);
  overflow: hidden;
}
.boot-bar span {
  display: block;
  height: 100%;
  background: var(--iini-accent);
  transition: width 0.3s;
}
.boot-step {
  font-size: 12px;
  color: var(--iini-text-muted);
}
.boot-view {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
}
.boot-leave-active {
  transition: opacity 0.5s;
}
.boot-leave-to {
  opacity: 0;
}
/* 連動活動的熱帶霓虹讀取畫面（原創：夕陽漸層、條紋太陽、棕櫚剪影、霓虹描邊字），深淺色都一樣 */
.boot--neon {
  overflow: hidden;
  background: linear-gradient(180deg, #1b0b3a 0%, #5a1a6e 38%, #e2477f 68%, #ff9a4d 100%);
  color: #fff;
}
.boot--neon > * {
  position: relative;
}
.neon-sun {
  position: absolute;
  bottom: 12%;
  left: 50%;
  width: min(360px, 70vw);
  aspect-ratio: 1;
  transform: translateX(-50%);
  border-radius: 50%;
  background: repeating-linear-gradient(180deg, transparent 0 58%, #e2477f 58% 61%, transparent 61% 66%) , linear-gradient(180deg, #ffe066, #ff6b6b);
  box-shadow: 0 0 60px #ff7aa8aa;
  opacity: 0.85;
}
.neon-palms {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 34%;
  fill: #14061f;
}
.neon-title {
  order: -2;
  display: flex;
  gap: 0.35em;
  font-size: clamp(44px, 10vw, 96px);
  font-weight: 900;
  font-style: italic;
  line-height: 1;
  letter-spacing: 0.06em;
  transform: skewX(-6deg);
  animation: neon-flicker 3.2s infinite;
}
/* 字身是青到洋紅的鉻色漸層，外圈霓虹光暈（原創；不仿任何遊戲的 Logo 造型） */
.neon-title span {
  background: linear-gradient(180deg, #f2fdff 0%, #7cf3ff 42%, #1a1440 50%, #ff5bd6 58%, #ffd1f4 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-stroke: 1px #ffffffaa;
  filter: drop-shadow(0 0 6px #ff4fd8) drop-shadow(0 0 18px #7b5cff);
}
.neon-banner {
  order: -1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 8px 18px;
  border: 2px solid #4ff3ff;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: #e9fdff;
  background: #1b0b3a99;
  box-shadow: 0 0 10px #4ff3ff88, inset 0 0 10px #4ff3ff55;
}
.neon-banner small {
  font-size: 12px;
  font-weight: 600;
  opacity: 0.85;
}
.neon-banner b {
  font-size: clamp(22px, 4vw, 30px);
  font-variant-numeric: tabular-nums;
  color: #ffe066;
  text-shadow: 0 0 8px #ffb347;
}
.boot--neon .boot-skyline span,
.boot--neon .boot-bar span {
  background: #4ff3ff;
  box-shadow: 0 0 8px #4ff3ff;
}
.boot--neon .boot-bar {
  background: #1b0b3a88;
}
.boot--neon .boot-step,
.boot--neon .boot-title {
  color: #fff4fb;
}
@keyframes neon-flicker {
  0%, 92%, 100% { opacity: 1; }
  94% { opacity: 0.6; }
  96% { opacity: 1; }
  97% { opacity: 0.7; }
}
@media (prefers-reduced-motion: reduce) {
  .neon-title {
    animation: none;
  }
  .boot-skyline span {
    animation: none;
    transform: scaleY(0.6);
  }
  .boot-leave-active {
    transition: none;
  }
  .wasted-band,
  .wasted-text {
    animation-duration: 0.01s;
  }
  .stage :deep(canvas) {
    transition: none;
  }
  /* 不漸變但照樣停留一下，不然一出現就消失、等於沒有回饋 */
  .hurt-flash,
  .heal-flash,
  .hit-mark {
    animation-timing-function: steps(1, end);
  }
}
.legend {
  position: absolute;
  z-index: 2;
  left: 12px;
  bottom: 12px;
  background: var(--iini-overlay);
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 12px;
  line-height: 1.8;
  pointer-events: none;
}
.online {
  min-height: 0;
  overflow: hidden;
  background: var(--iini-overlay);
  border-radius: 8px;
  padding: 6px 12px 8px;
  font-size: 12px;
  line-height: 1.8;
  pointer-events: none;
}
.online-mode {
  color: var(--iini-text-muted);
}
.online-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
/* 名單整塊不攔滑鼠（不擋下面的城市），只有按鈕要點得到 */
.follow-btn {
  pointer-events: auto;
  margin-left: auto;
  padding: 0 8px;
  font-size: 11px;
  line-height: 18px;
  border-radius: 9px;
  border: 1px solid var(--iini-border);
  background: var(--iini-card);
  color: var(--iini-text-strong);
  cursor: pointer;
}
.follow-btn[aria-pressed='true'] {
  background: var(--iini-accent);
  border-color: var(--iini-accent);
  color: #fff;
}
.follow-btn:focus-visible {
  outline: 2px solid var(--iini-accent);
  outline-offset: 1px;
}
.legend-title {
  font-weight: 700;
  color: var(--iini-text-strong);
  margin-top: 4px;
}
</style>

<style>
/* 臨場模式（S38）：四周暗角、聖地面板淡掉，滑鼠移上去才清楚 */
.stage--immersive::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(ellipse at center, transparent 45%, rgba(0, 0, 0, 0.55) 100%);
  z-index: 2;
}
.stage--immersive [role='dialog'] {
  opacity: 0.22;
  transition: opacity 0.4s;
}
.stage--immersive [role='dialog']:hover,
.stage--immersive [role='dialog']:focus-within {
  opacity: 1;
}

/* 路牌與標籤層是 Three.js 直接建的 DOM，scoped 樣式管不到 */
/* z-index 自成一層：CSS2DRenderer 依距離給每個路牌很大的 z-index，不圈起來會蓋過圖例、提示、浮框 */
.city-labels {
  position: absolute;
  inset: 0;
  z-index: 1;
  cursor: grab;
}
.city-sign {
  background: #1e6b52;
  color: #ffffff;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.02em;
  padding: 3px 9px;
  border-radius: 4px;
  border: 2px solid #ffffff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
  white-space: nowrap;
  transform: translateY(-14px);
  pointer-events: none;
}
/* 別人頭上的名牌（S32） */
.city-peer-tag {
  position: relative;
  background: rgba(20, 24, 32, 0.72);
  color: #ffffff;
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 10px;
  white-space: nowrap;
  pointer-events: none;
}
.city-bubble-anchor {
  width: 0;
  height: 0;
}
/* 聖地 NPC 的表情（S50-7）：在頭的右側、一直顯示，不跟頭上的對話泡泡疊在一起（截圖看到疊住） */
.city-npc-mood {
  position: absolute;
  left: calc(50% + 18px);
  bottom: -34px;
  font-size: 26px;
  line-height: 1;
  pointer-events: none;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.4));
}
/* 頭上的聊天泡泡（S35；NPC 的也是它）：名牌或錨點上方，往上長，下面一個小三角指向說話的人 */
.city-bubble {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 8px);
  transform: translateX(-50%);
  width: max-content;
  max-width: 220px;
  background: #ffffff;
  color: #1f2328;
  font-size: 13px;
  line-height: 1.4;
  padding: 4px 10px;
  border-radius: 10px;
  white-space: normal;
  overflow-wrap: anywhere;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
  pointer-events: none;
}
/* Zark 的泡泡（2026-11-27 使用者：第一人稱看不太到）：第一人稱時背景常是白牆，加深色外框與重一點的陰影 */
.pig-bubble .city-bubble {
  border: 1px solid rgba(31, 35, 40, 0.35);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
}
.city-bubble::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 100%;
  transform: translateX(-50%);
  border: 6px solid transparent;
  border-top-color: #ffffff;
}
/* 標記（像 LOL 的 ping）：圖示在那一點正上方，下面一行是誰標的 */
.city-combiner-pad { color: #46d8ff; font-weight: 700; font-size: 13px; text-shadow: 0 0 4px #000; white-space: nowrap; }
.city-ping {
  display: flex;
  flex-direction: column;
  align-items: center;
  transform: translateY(-50%);
  pointer-events: none;
}
.city-ping-icon {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 22px;
  font-weight: 800;
  color: #ffffff;
  border: 2px solid #ffffff;
  box-shadow: 0 0 0 4px rgba(0, 0, 0, 0.25);
}
.city-ping--q .city-ping-icon {
  background: #e0a800;
}
.city-ping--go .city-ping-icon {
  background: #1e88e5;
  font-size: 18px;
}
.city-ping-label {
  margin-top: 4px;
  background: rgba(20, 24, 32, 0.72);
  color: #ffffff;
  font-size: 12px;
  padding: 1px 8px;
  border-radius: 10px;
  white-space: nowrap;
}
/* 鎖定框（2026-11-12，city/lockOn.ts）：鎖定中黃色虛線、從大縮到目標上（場景改 scale），鎖上變紅實線並寫「鎖定」 */
.city-lock {
  width: 36px;
  height: 36px;
  border: 2px dashed #ffd23f;
  border-radius: 4px;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.35);
  pointer-events: none;
  position: relative;
}
.city-lock--on {
  border: 2px solid #ff3b30;
}
.city-lock--on::after {
  content: '鎖定';
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  margin-top: 3px;
  background: #ff3b30;
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  padding: 0 6px;
  border-radius: 3px;
  white-space: nowrap;
}
/* S229 回血數字（螺旋治療） */
.city-heal-tag {
  background: rgba(30, 160, 80, 0.9);
  font-size: 16px;
  box-shadow: 0 0 12px rgba(93, 255, 138, 0.8);
}
/* 落進樹叢彈出的補血零食（S36-6）：吃到什麼、補了多少 */
.city-snack-tag {
  background: rgba(46, 125, 50, 0.85);
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  padding: 2px 10px;
  border-radius: 10px;
  white-space: nowrap;
  pointer-events: none;
}
.city-sign--none {
  background: #6b7480;
}
.city-sign--empty {
  font-size: 10px;
  font-weight: 500;
  padding: 1px 6px;
  border-width: 1px;
  opacity: 0.7;
  box-shadow: none;
}
</style>

<style scoped>
.hop-nausea{position:absolute;inset:0;pointer-events:none;z-index:4;box-shadow:inset 0 0 110px 35px #52674385;backdrop-filter:blur(1px)}.hop-nausea span{position:absolute;bottom:100px;left:50%;transform:translateX(-50%);padding:8px 16px;background:#283222dd;color:#f5f5e7;border-radius:5px}
.home-env-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  pointer-events: none;
}
.home-light-btn {
  pointer-events: auto;
  align-self: flex-start;
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(15, 23, 42, 0.72);
  color: #e2e8f0;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  backdrop-filter: blur(8px);
  transition: background 0.18s ease, border-color 0.18s ease, color 0.18s ease, box-shadow 0.18s ease;
}
.home-light-btn:hover {
  background: rgba(30, 41, 59, 0.88);
  border-color: rgba(253, 224, 71, 0.55);
}
.home-light-btn--on {
  background: rgba(120, 74, 24, 0.78);
  border-color: rgba(253, 224, 71, 0.75);
  color: #fef3c7;
  box-shadow: 0 0 14px rgba(251, 191, 36, 0.35);
}
.home-light-btn--bright {
  background: rgba(241, 245, 249, 0.88);
  border-color: rgba(255, 255, 255, 0.95);
  color: #0f172a;
  box-shadow: 0 0 14px rgba(255, 255, 255, 0.45);
}
.home-light-btn--curtain {
  background: rgba(51, 65, 85, 0.88);
  border-color: rgba(148, 163, 184, 0.75);
  color: #f8fafc;
}
</style>

<style>
.dora-rpg-bar {
  position: fixed;
  bottom: 28px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 90;
  width: min(560px, 92vw);
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 20px;
  border-radius: 18px;
  border: 2px solid #38bdf8;
  background: rgba(15, 23, 42, 0.92);
  color: #f8fafc;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5), 0 0 0 3px rgba(56, 189, 248, 0.2);
  backdrop-filter: blur(10px);
  font-family: 'Microsoft JhengHei', 'PingFang TC', sans-serif;
  pointer-events: auto;
}
.dora-rpg-bar.tone-sass {
  border-color: #fb923c;
  background: rgba(67, 20, 7, 0.94);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.55), 0 0 0 3px rgba(251, 146, 60, 0.25);
}
.dora-rpg-avatar {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  border: 2.5px solid #dc2626;
  background: linear-gradient(145deg, #fde047, #f59e0b);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  flex-shrink: 0;
  box-shadow: 0 4px 12px rgba(245, 158, 11, 0.35);
}
.dora-rpg-body {
  flex: 1;
  min-width: 0;
}
.dora-rpg-name {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: #7dd3fc;
}
.dora-rpg-text {
  margin-top: 3px;
  font-size: 18px;
  font-weight: 800;
  line-height: 1.4;
  color: #ffffff;
}
.dora-rpg-bar.tone-sass .dora-rpg-text {
  color: #fde047;
}
.dora-rpg-close {
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 16px;
  padding: 6px 8px;
  border-radius: 8px;
  cursor: pointer;
}
.dora-rpg-close:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #ffffff;
}
.labor-hud {
  position: fixed;
  top: 66px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 26;
  min-width: 340px;
  max-width: min(560px, 92vw);
  padding: 10px 16px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.88);
  border: 1.5px solid rgba(250, 204, 21, 0.78);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
  color: #f8fafc;
  pointer-events: none;
  backdrop-filter: blur(6px);
}
.labor-hud--unlocked {
  border-color: rgba(34, 197, 94, 0.9);
  background: rgba(6, 40, 24, 0.9);
}
.labor-hud--danger {
  border-color: rgba(239, 68, 68, 0.95);
  background: rgba(69, 10, 10, 0.92);
}
.labor-hud-strike {
  color: #f87171;
  font-weight: 800;
}
.labor-rpg-bar {
  border-color: rgba(250, 204, 21, 0.92);
  background: linear-gradient(180deg, rgba(15, 23, 42, 0.96), rgba(30, 41, 59, 0.96));
}
.labor-rpg-bar.tone-danger {
  border-color: rgba(239, 68, 68, 0.95);
  background: linear-gradient(180deg, rgba(69, 10, 10, 0.96), rgba(30, 14, 20, 0.96));
}
.labor-rpg-avatar {
  background: rgba(239, 68, 68, 0.22);
  border-color: rgba(248, 113, 113, 0.65);
}
.labor-rpg-name {
  color: #facc15;
}
.labor-rpg-bar.tone-danger .labor-rpg-name {
  color: #fca5a5;
}
.labor-game-frame {
  position: fixed;
  inset: 0;
  z-index: 18;
  pointer-events: none;
  box-shadow: inset 0 0 60px rgba(250, 204, 21, 0.14);
}
.labor-caution-strip {
  position: absolute;
  left: 0;
  right: 0;
  height: 7px;
  background: repeating-linear-gradient(
    -45deg,
    rgba(250, 204, 21, 0.85) 0 14px,
    rgba(15, 23, 42, 0.92) 14px 28px
  );
}
.labor-caution-strip--top { top: 0; }
.labor-caution-strip--bottom { bottom: 0; }
.labor-mine-pop {
  position: fixed;
  left: 50%;
  top: 41%;
  transform: translateX(-50%);
  z-index: 28;
  pointer-events: none;
  padding: 8px 18px;
  border-radius: 999px;
  font-size: 16px;
  font-weight: 900;
  letter-spacing: 0.03em;
  color: #f8fafc;
  background: rgba(15, 23, 42, 0.88);
  border: 2px solid #38bdf8;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
  animation: labor-pop-rise 0.35s ease-out;
}
.labor-mine-pop.is-hit {
  color: #fef08a;
  border-color: #facc15;
  background: rgba(6, 48, 66, 0.94);
  font-size: 18px;
}
.labor-mine-pop.is-zero {
  color: #fca5a5;
  border-color: #ef4444;
  background: rgba(69, 10, 10, 0.9);
}
@keyframes labor-pop-rise {
  0% { opacity: 0; transform: translate(-50%, 16px) scale(0.85); }
  100% { opacity: 1; transform: translate(-50%, 0) scale(1); }
}
.labor-pick-stage {
  position: fixed;
  right: 26px;
  bottom: 24px;
  z-index: 24;
  pointer-events: none;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}
.labor-pick-prompt {
  padding: 7px 14px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.86);
  border: 1.5px solid rgba(250, 204, 21, 0.8);
  color: #fde047;
  font-size: 13px;
  font-weight: 800;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
}
.labor-pick-prompt.is-ready {
  border-color: #4ade80;
  color: #4ade80;
  background: rgba(6, 40, 24, 0.9);
}
.labor-pickaxe {
  position: relative;
  width: 96px;
  height: 96px;
  display: flex;
  align-items: center;
  justify-content: center;
  transform: rotate(-18deg);
  transition: transform 0.12s cubic-bezier(0.2, 0.9, 0.3, 1.3);
  filter: drop-shadow(0 8px 16px rgba(0, 0, 0, 0.55));
}
.labor-pickaxe.is-swing {
  transform: rotate(-72deg) translate(-18px, 14px) scale(1.12);
}
.labor-pick-icon {
  font-size: 76px;
  line-height: 1;
}
.labor-pick-spark {
  position: absolute;
  left: -8px;
  top: 4px;
  font-size: 34px;
  color: #38bdf8;
  text-shadow: 0 0 14px #facc15;
}
.labor-pick-prompt.is-broken {
  border-color: #ef4444;
  color: #fca5a5;
  background: rgba(69, 10, 10, 0.92);
}
.labor-pickaxe.is-broken {
  opacity: 0.55;
  filter: grayscale(0.7);
}
.labor-pick-cd {
  width: 112px;
  height: 7px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.45);
  overflow: hidden;
}
.labor-pick-cd-fill {
  height: 100%;
  background: linear-gradient(90deg, #f59e0b, #4ade80);
  transition: width 0.06s linear;
}
.labor-rollcall-banner {
  position: fixed;
  top: 158px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 29;
  pointer-events: none;
  padding: 10px 22px;
  border-radius: 12px;
  font-size: 17px;
  font-weight: 900;
  letter-spacing: 0.04em;
  color: #ffffff;
  background: rgba(180, 83, 9, 0.94);
  border: 2px solid #facc15;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.5);
}
.labor-rollcall-banner.is-freeze {
  background: rgba(153, 27, 27, 0.96);
  border-color: #f87171;
  animation: labor-pop-rise 0.2s ease-out;
}
.shock-overlay {
  position: fixed;
  inset: 0;
  z-index: 42;
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(circle, rgba(250, 204, 21, 0.14) 20%, rgba(5, 5, 5, 0.72) 100%);
  box-shadow: inset 0 0 70px #facc15;
  animation: shock-flicker 0.09s steps(2) infinite;
}
.shock-skull-svg {
  width: min(290px, 56vw);
  height: auto;
  opacity: 0.9;
  filter: drop-shadow(0 0 22px #fde047);
  animation: shock-jitter 0.06s linear infinite;
}
@keyframes shock-flicker {
  0% { opacity: 0.95; }
  100% { opacity: 0.42; }
}
@keyframes shock-jitter {
  0% { transform: translate(-5px, -3px) scale(1.03); }
  50% { transform: translate(5px, 3px) scale(0.97); }
  100% { transform: translate(-3px, 4px) scale(1.02); }
}
.void-wormhole-warp {
  position: fixed;
  inset: 0;
  z-index: 45;
  pointer-events: none;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(circle, rgba(2, 2, 12, 0.45) 0%, rgba(12, 6, 36, 0.92) 70%, #020208 100%);
  backdrop-filter: blur(18px);
  animation: wormhole-backdrop-in 0.85s ease-in forwards;
}
.void-vortex-swirl {
  position: absolute;
  width: 170vmax;
  height: 170vmax;
  border-radius: 50%;
  background:
    repeating-conic-gradient(
      from 0deg,
      rgba(168, 85, 247, 0.62) 0deg 18deg,
      rgba(59, 130, 246, 0.58) 18deg 34deg,
      rgba(2, 2, 10, 0.2) 34deg 52deg,
      rgba(232, 121, 249, 0.55) 52deg 68deg,
      rgba(15, 23, 42, 0.15) 68deg 90deg
    );
  filter: blur(14px);
  animation: wormhole-spin-zoom 0.85s cubic-bezier(0.35, 0, 0.2, 1) forwards;
}
.void-vortex-ring {
  position: absolute;
  width: 92vmin;
  height: 92vmin;
  border-radius: 50%;
  border: 14px solid rgba(96, 165, 250, 0.72);
  box-shadow: 0 0 60px rgba(168, 85, 247, 0.95), inset 0 0 55px rgba(59, 130, 246, 0.85);
  filter: blur(8px);
  animation: wormhole-ring-pull 0.85s ease-in forwards;
}
.void-vortex-core {
  position: absolute;
  width: 24vmin;
  height: 24vmin;
  border-radius: 50%;
  background: radial-gradient(circle, #000000 55%, rgba(59, 130, 246, 0.55) 85%, transparent 100%);
  filter: blur(5px);
  animation: wormhole-core-swallow 0.85s ease-in forwards;
}
@keyframes wormhole-backdrop-in {
  0% { opacity: 0; backdrop-filter: blur(0px); }
  25% { opacity: 1; backdrop-filter: blur(14px); }
  100% { opacity: 1; backdrop-filter: blur(26px); }
}
@keyframes wormhole-spin-zoom {
  0% { transform: rotate(0deg) scale(1.65); opacity: 0.25; }
  55% { transform: rotate(270deg) scale(1.0); opacity: 0.95; }
  100% { transform: rotate(540deg) scale(0.38); opacity: 1; }
}
@keyframes wormhole-ring-pull {
  0% { transform: rotate(0deg) scale(1.8); opacity: 0.2; }
  65% { transform: rotate(-180deg) scale(0.85); opacity: 0.95; }
  100% { transform: rotate(-360deg) scale(0.15); opacity: 0.9; }
}
@keyframes wormhole-core-swallow {
  0% { transform: scale(0.25); opacity: 0.4; }
  65% { transform: scale(1.1); opacity: 0.95; }
  100% { transform: scale(6.5); opacity: 1; }
}
.void-hud {
  position: fixed;
  top: 66px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 28;
  pointer-events: none;
  padding: 10px 18px;
  border-radius: 12px;
  background: rgba(24, 9, 52, 0.88);
  border: 1.5px solid rgba(192, 132, 252, 0.85);
  box-shadow: 0 10px 30px rgba(88, 28, 135, 0.55);
  color: #f5d0fe;
  backdrop-filter: blur(6px);
}
.void-hud-title {
  font-size: 14px;
  font-weight: 900;
  color: #e879f9;
}
.void-hud-meta {
  margin-top: 5px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  font-size: 12px;
  font-weight: 600;
  color: #e9d5ff;
}
.labor-hud-title {
  font-size: 14px;
  font-weight: 800;
  color: #facc15;
  letter-spacing: 0.03em;
}
.labor-hud--unlocked .labor-hud-title {
  color: #4ade80;
}
.labor-hud-bar {
  margin-top: 7px;
  height: 8px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.28);
  overflow: hidden;
}
.labor-hud-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #f59e0b, #38bdf8);
  transition: width 0.18s ease;
}
.labor-hud-meta {
  margin-top: 6px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  font-size: 12px;
  font-weight: 600;
  color: #e2e8f0;
}
.labor-hud-hint {
  color: #94a3b8;
}

.sky-car-hud {
  position: absolute;
  top: 65px;
  left: 16px;
  display: grid;
  grid-template-columns: repeat(2, auto);
  gap: 4px 14px;
  padding: 8px 12px;
  color: #ddfff8;
  background: #10262bea;
  border: 1px solid #589f97;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}
.sky-car-hud .sky-car-destination,
.sky-car-hud strong,
.sky-car-hud span:last-child { grid-column: 1 / -1; }

.sky-car-touch { display: none; }
@media (any-pointer: coarse) {
  .sky-car-touch {
    position: absolute;
    bottom: 18px;
    right: 18px;
    display: grid;
    grid-template-columns: repeat(2, minmax(48px, auto));
    gap: 6px;
    z-index: 3;
  }
  .sky-car-touch button {
    min-height: 44px;
    color: #e4fff9;
    background: #10262bf0;
    border: 1px solid #589f97;
    touch-action: none;
    user-select: none;
  }
  .sky-car-touch button:disabled { opacity: .5; }
}
</style>

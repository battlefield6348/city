<script setup lang="ts">
// S193：二樓書房電腦底部工作列
// 支援貼影片連結、快轉／倒退／暫停／指定時間跳轉；清單提供「離職寶典（可滑動查看）」與「實驗室網頁畫面」，不保留快速頻道與我的收藏。
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { formatTimestamp, parseMedia, parseTimestamp, tvOn, tvPosition, type HomeTvState, type TvSource } from './homeTv';
import { OFFBOARDING_SCROLL } from './offboardingScroll';

const props = defineProps<{ state: HomeTvState }>();
const emit = defineEmits<{
  play: [src: TvSource];
  pause: [];
  resume: [];
  seek: [sec: number];
  stop: [];
  openLab: [];
  close: [];
}>();

const link = ref('');
const seekInput = ref('');
const error = ref('');
const drawerOpen = ref(false);
const offboardingViewerOpen = ref(false);
const nowMs = ref(Date.now());
let tickTimer: number | null = null;
onMounted(() => { tickTimer = window.setInterval(() => { nowMs.value = Date.now(); }, 500); });
onBeforeUnmount(() => { if (tickTimer !== null) clearInterval(tickTimer); });

const currentSec = computed(() => tvPosition(props.state, nowMs.value));

function play() {
  const src = parseMedia(link.value);
  if (!src) {
    error.value = '看不懂這個連結，請貼 YouTube、Bilibili（B站）、SoundCloud 或 MP3 音檔網址';
    return;
  }
  error.value = '';
  emit('play', src);
}

function skip(delta: number) {
  emit('seek', Math.max(0, currentSec.value + delta));
}

function jumpTo() {
  const sec = parseTimestamp(seekInput.value);
  if (sec === null) {
    error.value = '時間格式請輸入如 1:30、12:00 或秒數 90';
    return;
  }
  error.value = '';
  seekInput.value = '';
  emit('seek', sec);
}

function openOffboarding() {
  drawerOpen.value = false;
  offboardingViewerOpen.value = true;
}

function openLab() {
  drawerOpen.value = false;
  offboardingViewerOpen.value = false;
  emit('openLab');
}
</script>

<template>
  <!-- 二樓書房電腦螢幕內可滑動查看的《離職寶典》 -->
  <div v-if="offboardingViewerOpen" class="pc-screen-overlay" data-testid="study-offboarding-screen" @click.self="offboardingViewerOpen = false">
    <div class="pc-screen-window">
      <div class="pc-win-bar">
        <span class="pc-win-title">💻 書房電腦 — 📜 離職寶典：{{ OFFBOARDING_SCROLL.title }}</span>
        <button type="button" class="dock-btn small" @click="offboardingViewerOpen = false">✕ 關閉</button>
      </div>
      <div class="pc-win-scroll">
        <div class="pc-hero">
          <div class="pc-hero-sub">{{ OFFBOARDING_SCROLL.subtitle }}</div>
          <h3>📜 {{ OFFBOARDING_SCROLL.title }}</h3>
          <div class="pc-hero-quote">「{{ OFFBOARDING_SCROLL.quote }}」—— {{ OFFBOARDING_SCROLL.author }}</div>
        </div>
        <div v-for="q in OFFBOARDING_SCROLL.quests" :key="q.badge" class="pc-quest" :class="{ final: q.highlight }">
          <div class="pc-quest-head">
            <span class="pc-badge">{{ q.badge }}</span>
            <strong>{{ q.title }}</strong>
          </div>
          <ul>
            <li v-for="(step, idx) in q.steps" :key="idx">{{ step }}</li>
          </ul>
        </div>
        <div class="pc-pitfall">
          <strong>⚠️ {{ OFFBOARDING_SCROLL.pitfallTitle }}</strong>
          <p>{{ OFFBOARDING_SCROLL.pitfall }}</p>
        </div>
      </div>
    </div>
  </div>

  <div class="study-dock-wrap" data-testid="study-dock" @keydown.stop>
    <div v-if="drawerOpen" class="study-drawer" role="region" aria-label="書房電腦應用程式清單">
      <div class="drawer-head">
        <span>💻 書房電腦清單</span>
        <button type="button" class="dock-btn small" @click="drawerOpen = false">收起</button>
      </div>
      <div class="drawer-apps">
        <button type="button" class="app-card" data-testid="study-app-offboarding" @click="openOffboarding">
          <span class="app-icon">📜</span>
          <span class="app-info">
            <strong>離職寶典</strong>
            <small>在電腦螢幕滑動查看《登出職場副本》完整攻略</small>
          </span>
        </button>
        <button type="button" class="app-card" data-testid="study-app-lab" @click="openLab">
          <span class="app-icon">🧪</span>
          <span class="app-info">
            <strong>實驗室學習網頁</strong>
            <small>直接開啟實驗室教材與互動課程畫面</small>
          </span>
        </button>
      </div>
    </div>

    <div v-if="tvOn(props.state)" class="study-seek-bar">
      <span class="seek-clock">{{ props.state.playing ? '▶' : '⏸' }} {{ formatTimestamp(currentSec) }}</span>
      <button type="button" class="dock-btn small" @click="skip(-30)">⏪ 30s</button>
      <button type="button" class="dock-btn small" @click="skip(-10)">-10s</button>
      <button type="button" class="dock-btn small" @click="skip(10)">+10s</button>
      <button type="button" class="dock-btn small" @click="skip(30)">30s ⏩</button>
      <button type="button" class="dock-btn small" @click="skip(60)">+1分</button>
      <form class="seek-jump-form" @submit.prevent="jumpTo">
        <input v-model="seekInput" class="dock-input seek-input" type="text" placeholder="跳轉如 02:30" @keydown.stop />
        <button type="submit" class="dock-btn small primary" :disabled="!seekInput.trim()">跳轉</button>
      </form>
    </div>

    <div class="study-dock">
      <div class="dock-badge" title="直接在二樓書房 3D 螢幕上播放">💻 書房電腦</div>
      <form class="dock-form" @submit.prevent="play">
        <input
          v-model="link"
          class="dock-input"
          type="text"
          placeholder="貼上 YouTube / B站 / SoundCloud / MP3 網址（支援帶 ?t= 秒數）…"
          aria-label="書房電腦 YouTube 連結"
          data-testid="study-link"
          @keydown.stop
        />
        <button type="submit" class="dock-btn primary" :disabled="!link.trim()" data-testid="study-play">▶ 播放</button>
      </form>

      <div v-if="tvOn(props.state)" class="dock-controls">
        <button v-if="props.state.playing" type="button" class="dock-btn" data-testid="study-pause" @click="emit('pause')">⏸ 暫停</button>
        <button v-else type="button" class="dock-btn primary" data-testid="study-resume" @click="emit('resume')">▶ 繼續</button>
        <button type="button" class="dock-btn danger" data-testid="study-stop" @click="emit('stop')">⏹ 關掉</button>
      </div>

      <div class="dock-right">
        <button type="button" class="dock-btn" :class="{ active: drawerOpen }" data-testid="study-list-btn" @click="drawerOpen = !drawerOpen">
          📂 清單
        </button>
        <button type="button" class="dock-btn" title="收起控制列（影片繼續在電腦螢幕播）" data-testid="study-close" @click="emit('close')">✕ Esc</button>
      </div>
    </div>
    <p v-if="error" class="dock-error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.pc-screen-overlay {
  position: fixed;
  inset: 0;
  z-index: 45;
  background: rgba(8, 12, 20, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 20px 110px;
}
.pc-screen-window {
  width: min(680px, 95vw);
  max-height: 76vh;
  display: flex;
  flex-direction: column;
  border-radius: 14px;
  border: 2px solid #475569;
  background: #0f172a;
  box-shadow: 0 20px 55px rgba(0, 0, 0, 0.65);
  overflow: hidden;
  color: #f1f5f9;
}
.pc-win-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 14px;
  background: #1e293b;
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
}
.pc-win-title { font-size: 13.5px; font-weight: 700; color: #93c5fd; }
.pc-win-scroll {
  padding: 16px 20px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: linear-gradient(180deg, #f6e7c4 0%, #ebd6a7 100%);
  color: #3a2212;
}
.pc-hero {
  text-align: center;
  border-bottom: 2px dashed #b99352;
  padding-bottom: 10px;
}
.pc-hero-sub { font-size: 12px; color: #7c5628; }
.pc-hero h3 { margin: 4px 0; font-size: 19px; color: #3a2212; }
.pc-hero-quote { font-size: 13px; color: #6b4423; font-style: italic; }
.pc-quest {
  background: rgba(255, 250, 238, 0.85);
  border: 1.5px solid #c6a56b;
  border-radius: 8px;
  padding: 10px 14px;
}
.pc-quest.final { background: #f5e2b0; border-color: #b87a1e; }
.pc-quest-head { display: flex; align-items: center; gap: 8px; margin-bottom: 5px; font-size: 14.5px; }
.pc-badge {
  background: #5e3d1e; color: #fff4d6; font-size: 11.5px; font-weight: 700;
  padding: 2px 7px; border-radius: 5px; white-space: nowrap;
}
.pc-quest.final .pc-badge { background: #8f4f12; }
.pc-quest ul { margin: 0 0 0 18px; padding: 0; font-size: 13.5px; line-height: 1.6; color: #4a2d1b; }
.pc-pitfall {
  background: #fde8e4; border: 2px solid #c94a38; border-radius: 8px;
  padding: 10px 14px; color: #7a1f14; font-size: 13.5px;
}
.pc-pitfall p { margin: 4px 0 0; }

.study-dock-wrap {
  position: fixed;
  left: 50%;
  bottom: 18px;
  transform: translateX(-50%);
  z-index: 40;
  width: min(94vw, 920px);
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  pointer-events: auto;
}
.study-seek-bar {
  width: 100%;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  padding: 7px 14px;
  border-radius: 12px;
  background: rgba(16, 20, 28, 0.86);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #f1f5f9;
}
.seek-clock {
  font-size: 12.5px;
  font-weight: 700;
  color: #fde68a;
  font-variant-numeric: tabular-nums;
  min-width: 68px;
}
.seek-jump-form {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 6px;
}
.seek-input {
  width: 128px;
  padding: 4px 8px;
  font-size: 12px;
}
.study-dock {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 14px;
  background: rgba(16, 20, 28, 0.86);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
  color: #f1f5f9;
}
.dock-badge { font-size: 13px; font-weight: 700; white-space: nowrap; color: #93c5fd; padding-right: 4px; }
.dock-form { flex: 1; min-width: 0; display: flex; gap: 6px; }
.dock-input {
  flex: 1; min-width: 0; padding: 7px 11px; border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.18); background: rgba(255, 255, 255, 0.08);
  color: #f8fafc; font: inherit; font-size: 13px;
}
.dock-input::placeholder { color: rgba(226, 232, 240, 0.55); }
.dock-input:focus-visible { outline: 2px solid #60a5fa; outline-offset: 1px; }
.dock-controls, .dock-right { display: flex; align-items: center; gap: 6px; }
.dock-btn {
  padding: 7px 11px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.09); color: #f1f5f9; font: inherit; font-size: 12.5px;
  cursor: pointer; white-space: nowrap; transition: background 0.15s ease, border-color 0.15s ease;
}
.dock-btn:hover:not(:disabled) { background: rgba(255, 255, 255, 0.18); }
.dock-btn.primary { background: rgba(59, 130, 246, 0.35); border-color: #60a5fa; color: #dbeafe; font-weight: 600; }
.dock-btn.active { border-color: #fbbf24; color: #fde68a; }
.dock-btn.danger { border-color: rgba(248, 113, 113, 0.5); color: #fecaca; }
.dock-btn.small { padding: 4px 8px; font-size: 12px; }
.dock-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.dock-error {
  align-self: center; margin: 0; padding: 5px 12px; border-radius: 8px;
  background: rgba(127, 29, 29, 0.9); color: #fecaca; font-size: 12.5px;
}
.study-drawer {
  width: min(92vw, 340px);
  padding: 12px 14px;
  border-radius: 14px;
  background: rgba(16, 20, 28, 0.94);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
  color: #f1f5f9;
}
.drawer-head {
  display: flex; justify-content: space-between; align-items: center;
  font-size: 13px; font-weight: 700; margin-bottom: 10px;
}
.drawer-apps { display: flex; flex-direction: column; gap: 8px; }
.app-card {
  display: flex; align-items: center; gap: 10px; text-align: left;
  padding: 10px 12px; border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.06);
  color: #f8fafc; cursor: pointer; font: inherit;
  transition: background 0.15s ease, border-color 0.15s ease;
}
.app-card:hover { background: rgba(96, 165, 250, 0.22); border-color: #60a5fa; }
.app-icon { font-size: 22px; flex-shrink: 0; }
.app-info { display: flex; flex-direction: column; gap: 2px; }
.app-info strong { font-size: 13.5px; color: #f8fafc; }
.app-info small { font-size: 11.5px; color: #94a3b8; line-height: 1.35; }
</style>

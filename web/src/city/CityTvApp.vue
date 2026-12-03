<script setup lang="ts">
// 手機的「電視」分頁（2026-11-20 使用者：用手機控制客廳電視投影、放 YouTube 連結、多人一起看）：
// 只有人在住家裡才能操作（inHome）；貼連結播放、暫停／繼續、關掉。狀態由 CityView 交給場景並同步給大家。
// 夜店點歌（S185，club）共用這個畫面。二樓書房電腦（S193）由書桌底部工作列獨立控制，不走手機遙控。
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { fetchMediaTitle, formatTimestamp, mediaTitleFallback, mediaUrl, parseMedia, parseTimestamp, tvOn, tvPosition, type HomeTvState, type TvSource } from './homeTv';
import { canListenTab } from './tabBeat';
import { copyText } from '@/clipboard';

const beatSupported = canListenTab();

const props = defineProps<{ inHome: boolean; state: HomeTvState; beatOn?: boolean; club?: boolean; screenOn?: boolean }>();
const emit = defineEmits<{ play: [src: TvSource]; pause: []; resume: []; seek: [sec: number]; stop: []; beat: []; screen: [] }>();

const link = ref('');
const seekInput = ref('');
const error = ref('');
const fetchedTitle = ref<string | null>(null);
const copied = ref(false);
const nowMs = ref(Date.now());
let tickTimer: number | null = null;
onMounted(() => { tickTimer = window.setInterval(() => { nowMs.value = Date.now(); }, 500); });
onBeforeUnmount(() => { if (tickTimer !== null) clearInterval(tickTimer); });

const currentSec = computed(() => tvPosition(props.state, nowMs.value));
function skip(delta: number) {
  nowMs.value = Date.now();
  emit('seek', Math.max(0, tvPosition(props.state, nowMs.value) + delta));
}
function jumpTo() {
  const sec = parseTimestamp(seekInput.value);
  if (sec === null) {
    error.value = '時間格式請輸入如 1:30、12:00 或秒數 90';
    return;
  }
  error.value = '';
  seekInput.value = '';
  nowMs.value = Date.now();
  emit('seek', sec);
}

const currentUrl = computed(() => (tvOn(props.state) ? mediaUrl(props.state) : null));
const currentTitle = computed(() => {
  if (!tvOn(props.state)) return '';
  return props.state.title || fetchedTitle.value || mediaTitleFallback(props.state);
});

watch(
  [currentUrl, () => props.state.title],
  async ([url, known]) => {
    fetchedTitle.value = null;
    if (!url || known) return;
    const t = await fetchMediaTitle(url);
    if (currentUrl.value === url) fetchedTitle.value = t;
  },
  { immediate: true }
);

function copyUrl() {
  const url = currentUrl.value;
  if (!url) return;
  // 共用 copyText：內網 http 沒有 navigator.clipboard，它會退回舊式複製（architecture.test 擋直接用 navigator.clipboard）
  void copyText(url).then((ok) => {
    if (!ok) return void window.prompt('請手動複製網址', url);
    copied.value = true;
    setTimeout(() => { copied.value = false; }, 1800);
  });
}

function play() {
  const src = parseMedia(link.value);
  if (!src) {
    error.value = '看不懂這個連結，請貼 YouTube、Bilibili（B站）、SoundCloud 或 MP3 音檔網址';
    return;
  }
  error.value = '';
  emit('play', src);
}
</script>

<template>
  <div class="tv" :data-testid="props.club ? 'phone-club' : 'phone-tv'">
    <p v-if="props.club" class="tv-help">把 YouTube 歌曲、直播或整套歌單的網址貼上來，舞台後面的超大銀幕就會播；夜店裡的人聽到同一首、同一個進度，歌單會一首接一首放。</p>
    <p v-else class="tv-help">把 YouTube 影片、直播或整套歌單的網址貼上來，一樓客廳電視就會播；屋裡的人看到同一支、同一個進度，歌單會一首接一首放。</p>
    <p v-if="!props.inHome" class="tv-warn" data-testid="tv-not-home">{{ props.club ? '要在夜店裡才能點歌。' : '要在自己家裡才能控制客廳電視。' }}</p>
    <form class="tv-form" @submit.prevent="play">
      <input v-model="link" class="tv-input" type="text" placeholder="貼上 YouTube / B站 / SoundCloud / MP3 網址…" :disabled="!props.inHome" aria-label="影音連結" data-testid="tv-link" @keydown.stop />
      <button type="submit" class="tv-btn primary" :disabled="!props.inHome || !link.trim()" data-testid="tv-play">播放</button>
    </form>
    <p v-if="error" class="tv-error" role="alert">{{ error }}</p>
    <div v-if="tvOn(props.state)" class="tv-now-card">
      <div class="tv-now">
        <span class="tv-status">{{ props.state.playing ? '▶ 播放中' : '⏸ 已暫停' }} · {{ formatTimestamp(currentSec) }}<template v-if="props.state.list"> · 歌單{{ props.state.idx >= 0 ? `第 ${props.state.idx + 1} 首` : '' }}</template></span>
        <div class="tv-actions">
          <button v-if="props.state.playing" type="button" class="tv-btn" :disabled="!props.inHome" data-testid="tv-pause" @click="emit('pause')">暫停</button>
          <button v-else type="button" class="tv-btn" :disabled="!props.inHome" data-testid="tv-resume" @click="emit('resume')">繼續</button>
          <button type="button" class="tv-btn" :disabled="!props.inHome" data-testid="tv-stop" @click="emit('stop')">關掉</button>
        </div>
      </div>
      <div class="tv-seek-row">
        <button type="button" class="tv-seek-btn" :disabled="!props.inHome" @click="skip(-30)">⏪ 30s</button>
        <button type="button" class="tv-seek-btn" :disabled="!props.inHome" @click="skip(-10)">-10s</button>
        <button type="button" class="tv-seek-btn" :disabled="!props.inHome" @click="skip(10)">+10s</button>
        <button type="button" class="tv-seek-btn" :disabled="!props.inHome" @click="skip(30)">30s ⏩</button>
        <button type="button" class="tv-seek-btn" :disabled="!props.inHome" @click="skip(60)">+1分</button>
      </div>
      <form class="tv-jump-form" @submit.prevent="jumpTo">
        <input v-model="seekInput" class="tv-input tv-jump-input" type="text" placeholder="跳到指定時間（如 02:30 或 90）" :disabled="!props.inHome" @keydown.stop />
        <button type="submit" class="tv-seek-btn" :disabled="!props.inHome || !seekInput.trim()">跳轉</button>
      </form>
      <div v-if="currentUrl" class="tv-meta" data-testid="tv-meta">
        <div class="tv-title" :title="currentTitle">🎵 {{ currentTitle }}</div>
        <div class="tv-url-row">
          <a class="tv-url" :href="currentUrl" target="_blank" rel="noopener noreferrer" :title="currentUrl">{{ currentUrl }}</a>
          <button type="button" class="tv-copy" @click="copyUrl">{{ copied ? '✓ 已複製' : '📋 複製' }}</button>
        </div>
      </div>
    </div>
    <div v-if="props.club" class="tv-beat">
      <button type="button" class="tv-btn" :class="{ primary: props.screenOn }" :aria-pressed="props.screenOn" :disabled="!props.inHome" data-testid="club-screen" @click="emit('screen')">
        {{ props.screenOn ? '🖥 銀幕開著（按一下關掉）' : '🖥 銀幕關著（按一下打開）' }}
      </button>
      <p class="tv-note">銀幕關掉只是不顯示畫面，歌照樣放；舞台旁牆上的開關也能按 E 切換。</p>
    </div>
    <div v-else class="tv-beat">
      <button type="button" class="tv-btn" :class="{ primary: props.beatOn }" :aria-pressed="props.beatOn" :disabled="!beatSupported" data-testid="tv-beat" @click="emit('beat')">
        {{ props.beatOn ? '🎵 燈光跟著音樂中（按一下停止）' : '🎵 舞廳燈跟著音樂' }}
      </button>
      <p v-if="!beatSupported" class="tv-warn" data-testid="tv-beat-unsupported">這個網址是 http，瀏覽器不允許分享分頁音訊（要 https 才行），舞廳燈會照固定節奏閃。</p>
      <p v-else class="tv-note">瀏覽器會問要分享哪裡：選「這個分頁」並勾選分享分頁音訊。只在你的電腦分析節拍，不會傳出去；客廳牆上的開關要先打開舞廳燈。</p>
    </div>
    <p class="tv-note">有些影片作者不允許嵌入播放，這種會播不出來。</p>
  </div>
</template>

<style scoped>
.tv-help, .tv-note { margin: 0 0 10px; font-size: 13px; color: var(--iini-text-muted); line-height: 1.5; }
.tv-note { margin-top: 12px; font-size: 12px; }
.tv-warn { margin: 0 0 10px; font-size: 13px; color: #d97706; }
.tv-error { margin: 6px 0 0; font-size: 13px; color: #dc2626; }
.tv-form { display: flex; gap: 6px; }
.tv-input {
  flex: 1; min-width: 0; padding: 8px 10px; border: 1px solid var(--iini-border); border-radius: 8px;
  background: var(--iini-card); color: inherit; font: inherit; font-size: 13px;
}
.tv-btn {
  padding: 8px 12px; border: 1px solid var(--iini-border); border-radius: 8px;
  background: var(--iini-card); color: inherit; font: inherit; cursor: pointer; white-space: nowrap;
}
.tv-btn.primary { border-color: var(--iini-accent); color: var(--iini-accent); font-weight: 600; }
.tv-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.tv-btn:focus-visible, .tv-input:focus-visible { outline: 2px solid var(--iini-accent); outline-offset: 1px; }
.tv-now-card {
  margin-top: 12px; padding: 10px; border: 1px solid var(--iini-border); border-radius: 10px;
  background: var(--iini-card);
}
.tv-now { display: flex; justify-content: space-between; align-items: center; }
.tv-status { font-size: 13px; font-weight: 600; }
.tv-actions { display: flex; gap: 6px; }
.tv-meta { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--iini-border); display: flex; flex-direction: column; gap: 4px; }
.tv-title { font-size: 13px; font-weight: 600; word-break: break-word; line-height: 1.35; }
.tv-url-row { display: flex; align-items: center; gap: 6px; min-width: 0; }
.tv-url {
  flex: 1; min-width: 0; font-size: 11px; color: var(--iini-accent); text-decoration: none;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.tv-url:hover { text-decoration: underline; }
.tv-copy {
  padding: 3px 8px; font-size: 11px; border: 1px solid var(--iini-border); border-radius: 6px;
  background: transparent; color: inherit; cursor: pointer; white-space: nowrap;
}
.tv-copy:hover { border-color: var(--iini-accent); color: var(--iini-accent); }
.tv-seek-row { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 8px; }
.tv-seek-btn {
  padding: 4px 8px; font-size: 11.5px; border: 1px solid var(--iini-border); border-radius: 6px;
  background: transparent; color: inherit; cursor: pointer; white-space: nowrap;
}
.tv-seek-btn:hover:not(:disabled) { border-color: var(--iini-accent); color: var(--iini-accent); }
.tv-seek-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.tv-jump-form { display: flex; gap: 6px; margin-top: 6px; }
.tv-jump-input { padding: 4px 8px; font-size: 12px; }
.tv-beat { margin-top: 14px; }
.tv-beat .tv-btn { width: 100%; }
</style>

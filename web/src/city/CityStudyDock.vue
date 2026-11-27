<script setup lang="ts">
// S193：二樓書房電腦底部工作列（方案 A）
// 坐在書房電腦前按 E 時，只從畫面最底部滑出細長半透明工具列，完全不遮擋畫面中央的 3D 電腦螢幕。
// 支援貼任意 YouTube 影片／Shorts／直播／歌單連結直接投影在 3D 電腦螢幕上、暫停／繼續／關掉、快速頻道與我的收藏清單。
import { ref } from 'vue';
import { parseMedia, tvOn, type HomeTvState, type TvSource } from './homeTv';

interface SavedLink {
  id: string;
  title: string;
  url: string;
  src: TvSource;
}

const BOOKMARKS_KEY = 'iini.city.tv.bookmarks';
const PRESETS: SavedLink[] = [
  { id: 'pre-lofi', title: '🎧 Lo-Fi 讀書', url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk', src: { id: 'jfKfPfyJRdk', list: null, idx: -1 } },
  { id: 'pre-jazz', title: '☕ 爵士咖啡廳', url: 'https://www.youtube.com/watch?v=Dx5qFachd3A', src: { id: 'Dx5qFachd3A', list: null, idx: -1 } },
  { id: 'pre-rain', title: '🌧 雨夜白噪音', url: 'https://www.youtube.com/watch?v=mPZkdNFkNps', src: { id: 'mPZkdNFkNps', list: null, idx: -1 } },
];

const props = defineProps<{ state: HomeTvState }>();
const emit = defineEmits<{
  play: [src: TvSource];
  pause: [];
  resume: [];
  stop: [];
  close: [];
}>();

const link = ref('');
const titleInput = ref('');
const error = ref('');
const drawerOpen = ref(false);
const bookmarks = ref<SavedLink[]>(loadBookmarks());

function loadBookmarks(): SavedLink[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveBookmarks(): void {
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks.value));
  } catch {
    /* ignore */
  }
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

function saveAndPlay() {
  const src = parseMedia(link.value);
  if (!src) {
    error.value = '請先貼上有效的影音連結再收藏';
    return;
  }
  error.value = '';
  const name = titleInput.value.trim() || (src.list ? 'YouTube 歌單' : `影片 ${src.id}`);
  const item: SavedLink = { id: `bm-${Date.now()}`, title: name, url: link.value.trim(), src };
  bookmarks.value = [item, ...bookmarks.value.slice(0, 19)];
  saveBookmarks();
  titleInput.value = '';
  emit('play', src);
}

function removeBookmark(id: string) {
  bookmarks.value = bookmarks.value.filter((b) => b.id !== id);
  saveBookmarks();
}

function pickSaved(item: SavedLink) {
  error.value = '';
  link.value = item.url;
  emit('play', item.src);
}
</script>

<template>
  <div class="study-dock-wrap" data-testid="study-dock" @keydown.stop>
    <div v-if="drawerOpen" class="study-drawer" role="region" aria-label="書房電腦播放清單">
      <div class="drawer-head">
        <span>⭐ 書房電腦播放清單</span>
        <button type="button" class="dock-btn small" @click="drawerOpen = false">收起</button>
      </div>
      <div class="drawer-section">🎵 快速頻道</div>
      <div class="drawer-chips">
        <button v-for="p in PRESETS" :key="p.id" type="button" class="dock-chip" @click="pickSaved(p)">{{ p.title }}</button>
      </div>
      <div class="drawer-section">⭐ 我的收藏（{{ bookmarks.length }}）</div>
      <div class="drawer-save">
        <input v-model="titleInput" class="dock-input" type="text" placeholder="自訂書籤名稱（選填）" @keydown.stop />
        <button type="button" class="dock-btn" :disabled="!link.trim()" @click="saveAndPlay">收藏並播</button>
      </div>
      <div v-if="bookmarks.length" class="drawer-list">
        <div v-for="b in bookmarks" :key="b.id" class="drawer-row">
          <button type="button" class="drawer-pick" @click="pickSaved(b)">{{ b.title }}</button>
          <button type="button" class="drawer-del" title="移除收藏" @click="removeBookmark(b.id)">×</button>
        </div>
      </div>
      <p v-else class="drawer-empty">還沒有收藏，貼上連結後點「收藏並播」就能存下來。</p>
    </div>

    <div class="study-dock">
      <div class="dock-badge" title="直接在二樓書房 3D 螢幕上播放">💻 書房電腦</div>
      <form class="dock-form" @submit.prevent="play">
        <input
          v-model="link"
          class="dock-input"
          type="text"
          placeholder="貼上 YouTube / B站 / SoundCloud / MP3 網址…"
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
        <button type="button" class="dock-btn" :class="{ active: drawerOpen }" @click="drawerOpen = !drawerOpen">
          ⭐ 清單<template v-if="bookmarks.length"> ({{ bookmarks.length }})</template>
        </button>
        <button type="button" class="dock-btn" title="收起控制列（影片繼續在電腦螢幕播）" data-testid="study-close" @click="emit('close')">✕ Esc</button>
      </div>
    </div>
    <p v-if="error" class="dock-error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.study-dock-wrap {
  position: fixed;
  left: 50%;
  bottom: 18px;
  transform: translateX(-50%);
  z-index: 40;
  width: min(94vw, 880px);
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  pointer-events: auto;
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
.dock-badge {
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  color: #93c5fd;
  padding-right: 4px;
}
.dock-form {
  flex: 1;
  min-width: 0;
  display: flex;
  gap: 6px;
}
.dock-input {
  flex: 1;
  min-width: 0;
  padding: 7px 11px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.08);
  color: #f8fafc;
  font: inherit;
  font-size: 13px;
}
.dock-input::placeholder {
  color: rgba(226, 232, 240, 0.55);
}
.dock-input:focus-visible {
  outline: 2px solid #60a5fa;
  outline-offset: 1px;
}
.dock-controls,
.dock-right {
  display: flex;
  align-items: center;
  gap: 6px;
}
.dock-btn {
  padding: 7px 11px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.09);
  color: #f1f5f9;
  font: inherit;
  font-size: 12.5px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s ease, border-color 0.15s ease;
}
.dock-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.18);
}
.dock-btn.primary {
  background: rgba(59, 130, 246, 0.35);
  border-color: #60a5fa;
  color: #dbeafe;
  font-weight: 600;
}
.dock-btn.active {
  border-color: #fbbf24;
  color: #fde68a;
}
.dock-btn.danger {
  border-color: rgba(248, 113, 113, 0.5);
  color: #fecaca;
}
.dock-btn.small {
  padding: 3px 8px;
  font-size: 12px;
}
.dock-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.dock-error {
  align-self: center;
  margin: 0;
  padding: 5px 12px;
  border-radius: 8px;
  background: rgba(127, 29, 29, 0.9);
  color: #fecaca;
  font-size: 12.5px;
}
.study-drawer {
  width: min(92vw, 360px);
  padding: 12px 14px;
  border-radius: 14px;
  background: rgba(16, 20, 28, 0.92);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
  color: #f1f5f9;
}
.drawer-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  font-weight: 700;
  margin-bottom: 8px;
}
.drawer-section {
  font-size: 12px;
  color: #94a3b8;
  margin: 8px 0 6px;
  font-weight: 600;
}
.drawer-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.dock-chip {
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.08);
  color: #e2e8f0;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.dock-chip:hover {
  background: rgba(96, 165, 250, 0.25);
  border-color: #60a5fa;
}
.drawer-save {
  display: flex;
  gap: 6px;
  margin-bottom: 8px;
}
.drawer-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
  max-height: 150px;
  overflow-y: auto;
}
.drawer-row {
  display: flex;
  gap: 5px;
}
.drawer-pick {
  flex: 1;
  text-align: left;
  padding: 6px 9px;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.06);
  color: #f1f5f9;
  font: inherit;
  font-size: 12.5px;
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.drawer-pick:hover {
  background: rgba(96, 165, 250, 0.22);
}
.drawer-del {
  width: 28px;
  border-radius: 7px;
  border: 1px solid rgba(248, 113, 113, 0.35);
  background: rgba(127, 29, 29, 0.3);
  color: #fca5a5;
  cursor: pointer;
}
.drawer-empty {
  margin: 4px 0 0;
  font-size: 12px;
  color: #94a3b8;
}
</style>

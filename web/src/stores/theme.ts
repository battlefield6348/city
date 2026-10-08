import { computed, ref, watch } from 'vue';
import { defineStore } from 'pinia';

// 外觀：跟隨系統（預設）、淺色、深色（使用者決定）；選擇記在這個瀏覽器
export type ThemeMode = 'system' | 'light' | 'dark';

const MODE_KEY = 'iini.theme';
const MODES: ThemeMode[] = ['system', 'light', 'dark'];

export const THEME_LABELS: Record<ThemeMode, string> = {
  system: '跟隨系統',
  light: '淺色',
  dark: '深色'
};

function readMode(): ThemeMode {
  try {
    const v = localStorage.getItem(MODE_KEY);
    return MODES.includes(v as ThemeMode) ? (v as ThemeMode) : 'system';
  } catch {
    return 'system';
  }
}

function writeMode(mode: ThemeMode) {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // 存不了只是重新整理後回到跟隨系統
  }
}

export const useThemeStore = defineStore('theme', () => {
  const mode = ref<ThemeMode>(readMode());
  // 系統深淺色：跟隨系統時，系統切換畫面也跟著變
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const systemDark = ref(media.matches);
  media.addEventListener('change', (e) => (systemDark.value = e.matches));

  const isDark = computed(() => (mode.value === 'system' ? systemDark.value : mode.value === 'dark'));
  watch(mode, writeMode);

  // 頁首按鈕：跟隨系統 → 淺色 → 深色 → 跟隨系統
  function cycle() {
    mode.value = MODES[(MODES.indexOf(mode.value) + 1) % MODES.length]!;
  }

  return { mode, isDark, cycle };
});

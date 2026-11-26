export type PeachApp = 'hop' | 'tasks' | 'sprint' | 'legend' | 'gossip' | 'tv' | 'garage' | 'race' | 'kitchen' | 'club' | 'settings' | 'moment' | 'match' | 'messages';
export const peachApps: readonly { id: PeachApp; name: string }[] = [
  { id: 'hop', name: 'Hop' }, { id: 'tasks', name: '任務' }, { id: 'sprint', name: 'Sprint' }, { id: 'legend', name: '圖例' },
  { id: 'gossip', name: '八卦板' }, { id: 'tv', name: '電視' }, { id: 'garage', name: '我的車' },
  { id: 'race', name: '賽車' }, { id: 'kitchen', name: '廚房' }, { id: 'club', name: '夜店點歌' }, { id: 'settings', name: '設定' }, { id: 'messages', name: 'Messages' }, { id: 'moment', name: 'Moment' }, { id: 'match', name: 'Match' }
];

export const defaults = {
  theme: 'light', finish: 'peach', wallpaper: 'dusk', lockWallpaper: 'dusk', icons: 'original', size: 'regular',
  position: 'right', motion: true, dnd: false, brightness: 100, taskAlerts: true, gossipAlerts: true
};
export type PeachPreferences = typeof defaults;
export function readPreferences(raw: string | null): PeachPreferences {
  try {
    const value = JSON.parse(raw ?? 'null');
    if (value?.version !== 1) return { ...defaults };
    const next = { ...defaults };
    const options = {
      theme: ['light', 'dark'], finish: ['peach', 'black', 'silver', 'gray'], wallpaper: ['dusk', 'mist'], lockWallpaper: ['dusk', 'mist'],
      icons: ['original', 'peach', 'dark'], size: ['regular', 'compact'], position: ['right', 'left']
    } as const;
    for (const key of Object.keys(options) as (keyof typeof options)[]) {
      if ((options[key] as readonly string[]).includes(value[key])) next[key] = value[key];
    }
    for (const key of ['motion', 'dnd', 'taskAlerts', 'gossipAlerts'] as const) {
      if (typeof value[key] === 'boolean') next[key] = value[key];
    }
    if (typeof value.brightness === 'number' && value.brightness >= 55 && value.brightness <= 100) next.brightness = value.brightness;
    return next;
  } catch { return { ...defaults }; }
}

export type PeachSession = { tab: PeachApp | 'home'; locked: boolean; recent: PeachApp[]; dock: PeachApp[]; scroll: Partial<Record<PeachApp, number>> };
export function createPeachSession(): PeachSession {
  return { tab: 'home', locked: true, recent: [], dock: ['tasks', 'garage', 'moment', 'match'], scroll: {} };
}

export function peachTime(minute: number) {
  const t = Math.floor((minute % 1440 + 1440) % 1440);
  return [Math.floor(t / 60), t % 60].map(x => String(x).padStart(2, '0')).join(':');
}

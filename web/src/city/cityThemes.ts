// 團隊城市主題（S225）：一個主題一組參數，CityScene 只讀這張表、不寫 if (cyberpunk)。
// 賽博龐克照電馭叛客 2077 的美術（2026-12-02 使用者）：招牌黃、青、警示紅，青綠色的煙霧夜空，去綠化。
// 魔法學院城（S229）：原創的魔法學院城下鎮，石砌塔樓、尖屋頂、暖色窗光、浮空燈籠，固定晚上 8 點、不下雨雪。
// 鍵要跟後端 api/internal/user/team.go 的 Themes 一致，改一邊要改另一邊。
import type { TeamTheme } from '@/api/types';
import { MAGIC_DECOR, type DecorKind, type DecorModel } from './decor';

type Rgb = [number, number, number];

/**
 * 石板路（S229 魔法學院城）：路面、人行道換成石板貼圖、不畫標線。貼圖路徑相對 web/public/，tile 是一張貼圖鋪多大（世界單位）；
 * stone 是沒貼圖的路面（環城高架、郊區公路、停車場）改用的石色，標線也塗成這個色（等於不畫）；tint 乘在路面貼圖上。
 */
export interface Paving { road: string; walk: string; roadTile: number; walkTile: number; stone: string; tint: string }

export interface CityTheme {
  wall: number; // 牆（不是點綴、不是玻璃的色格）亮度倍率；1 是原樣
  wallTint: Rgb | null; // 牆再乘上的顏色（S229 魔法城的石砌暖米色）；null 不染
  windowHomes: number; // 夜間有人在家的棟比例（原本 0.75）
  windowLit: number; // 有人在家時每扇窗亮的機率（原本 0.55）
  windowGain: number; // 窗戶發光強度（原本 1.1）
  lamps: [Rgb, Rgb]; // 窗燈兩種顏色（大部分、少數），直接進著色器的數值
  night: boolean; // 永遠是夜晚：俯瞰當深色、遊玩模式固定 clock
  clock: number | null; // 遊玩模式固定的遊戲分鐘（null 照真實時間）；避開 20:00～23:30 的海上煙火
  rain: number; // 至少下多大的雨 0～1（不下雪）
  clear: boolean; // 永遠晴天：不下雨也不下雪（S231 巨人城）
  noWeather: boolean; // 不下雨雪也不落葉（S229 魔法城）；rain 照樣當最低雨量，兩個一起開時 rain 要是 0
  sky: string | null; // 天空、霧往這個顏色混
  green: number; // 草地、樹、街區地面留多少飽和度（1 原樣；賽博龐克 0.12，2077 夜城幾乎沒有綠）
  attractions: boolean; // 郊區景點：聖地、八卦山、好市多、實驗室、賽道、海邊與軍港（false 只留外環、機場、軍事基地；suburbs.ts 的 bare）
  base: boolean; // 郊區的軍事基地（S229：attractions 關掉時原本還留著，魔法城也拿掉）
  home: boolean; // 城市東南邊陲的住家（S160；S229 魔法城沒有）
  club: boolean; // 市政大樓後方的夜店 OFFICE（S185；S229 魔法城沒有）
  traffic: boolean; // 路上的車流與摩托車停車點（S229 魔法城沒有，只留走路的居民）
  accentTint: number; // 建築點綴色保留比例，1 使用原本負責人色
  accentGlow: number; // 建築點綴色格（負責人顏色）自己發光多強；0 不發光（賽博龐克像霓虹燈條）
  walled: boolean; // S231 巨人城：不建高架（捷運、機場、軍事基地跟著沒有），市中心外圍一圈城牆
  neon: boolean; // 只蓋大樓與摩天樓，外牆掛霓虹燈條、招牌、全息看板，天上有飛行車（cyberpunk.ts）
  castle: boolean; // 魔法學院城外觀（S229，magic.ts／magicModel.ts）：屋頂尖塔、旗幟、浮空燈籠取代路燈、市政大樓換學院城堡
  paving: Paving | null; // 石板路（S229 外觀第二輪）：null 照原本的柏油、標線、斑馬線
  decor: Record<DecorKind, DecorModel> | null; // 行道樹、花台換別的模型（S229 魔法樹）；null 照 decor.ts 的 Kenney 圓錐樹
  police: boolean; // 通緝與警力
  broom: boolean; // 只使用單人飛天掃把
  helicopters: boolean; // 私人直升機與停機坪
  portal: boolean; // 以魔法傳送門取代高架、捷運與機場
  guards: boolean; // 魔法衛兵（S229）：警察換成穿長袍的衛兵，徒步、傳送光圈現身、施法；不派警車、警用直升機、警方戰鬥機（magicGuards.ts）
  extras: boolean; // 額外玩法與元素（S229）：false 時沒有野生 UFO、可駕駛 UFO、異世界廢車場、秘技變怪獸／巨人，C 輪盤沒有 UFO 格；魔法城只留基本步行探索
  wand: boolean; // 只有魔杖（S229）：沒有槍、手榴彈、刀，換武器輪盤只有魔杖；左鍵光彈、按住右鍵畫符再左鍵發射（spells/wandSpell.ts）
}

const BASE: Omit<CityTheme, 'wall' | 'windowHomes' | 'windowLit' | 'windowGain' | 'lamps' | 'night' | 'clock' | 'rain' | 'sky' | 'green' | 'attractions' | 'accentTint' | 'accentGlow' | 'neon' | 'walled' | 'clear'> = {
  wallTint: null, noWeather: false, base: true, home: true, club: true, traffic: true, castle: false, wand: false, extras: true, guards: false, police: true, helicopters: true, broom: false, portal: false, paving: null, decor: null
};

export const CITY_THEMES: Record<TeamTheme, CityTheme> = {
  default: { ...BASE, wall: 1, windowHomes: 0.75, windowLit: 0.55, windowGain: 1.1, lamps: [[1, 0.72, 0.38], [0.85, 0.9, 1]], night: false, clock: null, rain: 0, clear: false, sky: null, green: 1, attractions: true, accentTint: 1, accentGlow: 0, walled: false, neon: false },
  // S227：牆暗、窗光密沿用同事原值（使用者 2026-12-03：市區照 2077 夜城、偏好原本霧中建築），燈色改暖白 #F2C46D 與科技青 #64CBD3；負責人色照原色並發光（同事的霓虹保留）；霧色、夜晚、雨量、時刻照舊
  cyberpunk: { ...BASE, wall: 0.32, windowHomes: 1, windowLit: 0.85, windowGain: 2.2, lamps: [[0.95, 0.77, 0.43], [0.39, 0.8, 0.83]], night: true, clock: 90, rain: 0.45, clear: false, sky: '#10303a', green: 0.82, attractions: false, accentTint: 1, accentGlow: 0.9, walled: false, neon: true },
  // S231 巨人城：固定 14:00 晴天、不放郊區景點；城牆、森林、中世紀建築等外觀在之後的小任務接上
  titan: { ...BASE, wall: 1, windowHomes: 0.75, windowLit: 0.55, windowGain: 1.1, lamps: [[1, 0.72, 0.38], [0.85, 0.9, 1]], night: false, clock: 840, rain: 0, clear: true, sky: null, green: 1, attractions: false, accentTint: 1, accentGlow: 0, walled: true, neon: false },
  // S229 魔法學院城（2026-12-08 使用者）：市區以傳送門連到其他城市、沒有車流；固定 20:00（我定的）、不下雨雪；牆染成暖米色石頭、窗光燭火橘，天空往深靛藍混
  // 通緝先關掉（2026-12-16 使用者）：police 改回 true 就恢復魔法衛兵、守護靈、噬光幽影
  magic: { ...BASE, clear: false, walled: false, wall: 0.78, wallTint: [1, 0.88, 0.7], windowHomes: 0.95, windowLit: 0.7, windowGain: 1.7, lamps: [[1, 0.66, 0.3], [1, 0.84, 0.52]], night: true, clock: 20 * 60, rain: 0, noWeather: true, sky: '#1c1a3c', green: 0.9, attractions: false, base: false, home: false, club: false, traffic: false, accentTint: 1, accentGlow: 0, neon: false, castle: true, wand: true, extras: false, police: false, guards: true, helicopters: false, broom: true, portal: true,
    // 外觀第二輪（2026-12-08 使用者）：石板路（ambientCG CC0）、魔法樹（Quaternius CC0）；天上的蠟燭與貓頭鷹跟著 castle
    paving: { road: 'textures/stone-paving/cobblestone.jpg', walk: 'textures/stone-paving/flagstone.jpg', roadTile: 0.9, walkTile: 1.4, stone: '#6e6862', tint: '#d8cfc2' },
    decor: MAGIC_DECOR }
};

export const themeOf = (name: string | undefined): CityTheme =>
  name !== undefined && Object.prototype.hasOwnProperty.call(CITY_THEMES, name) ? CITY_THEMES[name as TeamTheme] : CITY_THEMES.default;

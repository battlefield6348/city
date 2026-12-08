// 團隊城市主題（S225）：一個主題一組參數，CityScene 只讀這張表、不寫 if (cyberpunk)。
// 賽博龐克照電馭叛客 2077 的美術（2026-12-02 使用者）：招牌黃、青、警示紅，青綠色的煙霧夜空，去綠化。
// 鍵要跟後端 api/internal/user/team.go 的 Themes 一致，改一邊要改另一邊。
import type { TeamTheme } from '@/api/types';

type Rgb = [number, number, number];

export interface CityTheme {
  wall: number; // 牆（不是點綴、不是玻璃的色格）亮度倍率；1 是原樣
  windowHomes: number; // 夜間有人在家的棟比例（原本 0.75）
  windowLit: number; // 有人在家時每扇窗亮的機率（原本 0.55）
  windowGain: number; // 窗戶發光強度（原本 1.1）
  lamps: [Rgb, Rgb]; // 窗燈兩種顏色（大部分、少數），直接進著色器的數值
  night: boolean; // 永遠是夜晚：俯瞰當深色、遊玩模式固定 clock
  clock: number | null; // 遊玩模式固定的遊戲分鐘（null 照真實時間）；避開 20:00～23:30 的海上煙火
  rain: number; // 至少下多大的雨 0～1（不下雪）
  clear: boolean; // 永遠晴天：不下雨也不下雪（S231 巨人城）
  sky: string | null; // 天空、霧往這個顏色混
  green: number; // 草地、樹、街區地面留多少飽和度（1 原樣；賽博龐克 0.12，2077 夜城幾乎沒有綠）
  attractions: boolean; // 郊區景點：聖地、八卦山、好市多、實驗室、賽道、海邊與軍港（false 只留外環、機場、軍事基地；suburbs.ts 的 bare）
  accentTint: number; // 建築點綴色保留比例，1 使用原本負責人色
  accentGlow: number; // 建築點綴色格（負責人顏色）自己發光多強；0 不發光（賽博龐克像霓虹燈條）
  walled: boolean; // S231 巨人城：不建高架（捷運、機場、軍事基地跟著沒有），市中心外圍一圈城牆
  neon: boolean; // 只蓋大樓與摩天樓，外牆掛霓虹燈條、招牌、全息看板，天上有飛行車（cyberpunk.ts）
}

export const CITY_THEMES: Record<TeamTheme, CityTheme> = {
  default: { wall: 1, windowHomes: 0.75, windowLit: 0.55, windowGain: 1.1, lamps: [[1, 0.72, 0.38], [0.85, 0.9, 1]], night: false, clock: null, rain: 0, clear: false, sky: null, green: 1, attractions: true, accentTint: 1, accentGlow: 0, walled: false, neon: false },
  // S227：牆暗、窗光密沿用同事原值（使用者 2026-12-03：市區照 2077 夜城、偏好原本霧中建築），燈色改暖白 #F2C46D 與科技青 #64CBD3；負責人色照原色並發光（同事的霓虹保留）；霧色、夜晚、雨量、時刻照舊
  cyberpunk: { wall: 0.32, windowHomes: 1, windowLit: 0.85, windowGain: 2.2, lamps: [[0.95, 0.77, 0.43], [0.39, 0.8, 0.83]], night: true, clock: 90, rain: 0.45, clear: false, sky: '#10303a', green: 0.82, attractions: false, accentTint: 1, accentGlow: 0.9, walled: false, neon: true },
  // S231 巨人城：固定 14:00 晴天、不放郊區景點；城牆、森林、中世紀建築等外觀在之後的小任務接上
  titan: { wall: 1, windowHomes: 0.75, windowLit: 0.55, windowGain: 1.1, lamps: [[1, 0.72, 0.38], [0.85, 0.9, 1]], night: false, clock: 840, rain: 0, clear: true, sky: null, green: 1, attractions: false, accentTint: 1, accentGlow: 0, walled: true, neon: false }
};

export const themeOf = (name: string | undefined): CityTheme =>
  name !== undefined && Object.prototype.hasOwnProperty.call(CITY_THEMES, name) ? CITY_THEMES[name as TeamTheme] : CITY_THEMES.default;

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
  sky: string | null; // 天空、霧往這個顏色混
  green: number; // 草地、樹、街區地面留多少飽和度（1 原樣；賽博龐克 0.12，2077 夜城幾乎沒有綠）
  attractions: boolean; // 郊區景點：聖地、八卦山、好市多、實驗室、賽道、海邊與軍港（false 只留外環、機場、軍事基地；suburbs.ts 的 bare）
  accentGlow: number; // 建築點綴色格（負責人顏色）自己發光多強；0 不發光（賽博龐克像霓虹燈條）
  neon: boolean; // 只蓋大樓與摩天樓，外牆掛霓虹燈條、招牌、全息看板，天上有飛行車（cyberpunk.ts）
}

export const CITY_THEMES: Record<TeamTheme, CityTheme> = {
  default: { wall: 1, windowHomes: 0.75, windowLit: 0.55, windowGain: 1.1, lamps: [[1, 0.72, 0.38], [0.85, 0.9, 1]], night: false, clock: null, rain: 0, sky: null, green: 1, attractions: true, accentGlow: 0, neon: false },
  cyberpunk: { wall: 0.32, windowHomes: 1, windowLit: 0.85, windowGain: 2.2, lamps: [[1, 0.86, 0.2], [0.05, 0.92, 1]], night: true, clock: 90, rain: 0.45, sky: '#10303a', green: 0.12, attractions: false, accentGlow: 0.9, neon: true }
};

export const themeOf = (name: string | undefined): CityTheme => CITY_THEMES[name as TeamTheme] ?? CITY_THEMES.default;

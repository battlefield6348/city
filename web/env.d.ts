/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** `on` 才開遊玩模式，見 `src/play.ts` */
  readonly VITE_PLAY_MODE?: string;
  /** `on` 時正式建置也能用網址 ?bench 跑效能基準（S209），見 `src/city/bench.ts` */
  readonly VITE_BENCH?: string;
  /** `on` 時正式建置也有 Retro 2.5D 畫面模式（S213），見 `src/play.ts` 的 `RETRO` */
  readonly VITE_RETRO?: string;
  /** `on` 是 GitHub Pages 靜態展示版：沒有後端，API 由 `src/api/demo.ts` 回隨機假資料 */
  readonly VITE_STATIC?: string;
}

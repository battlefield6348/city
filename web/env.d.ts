/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** `on` 才開遊玩模式，見 `src/play.ts` */
  readonly VITE_PLAY_MODE?: string;
  /** `on` 時正式建置也能用網址 ?bench 跑效能基準（S209），見 `src/city/bench.ts` */
  readonly VITE_BENCH?: string;
}

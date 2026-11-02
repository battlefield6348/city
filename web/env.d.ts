/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** `on` 才開遊玩模式，見 `src/play.ts` */
  readonly VITE_PLAY_MODE?: string;
}

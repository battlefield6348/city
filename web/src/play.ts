/** 遊玩模式（S52）：build 時 `VITE_PLAY_MODE=on` 才開（走進城市、開車、武器、多人…）；沒設或其他值是關，城市只能俯瞰看單。 */
export const PLAY = import.meta.env.VITE_PLAY_MODE === 'on';

/**
 * Retro 2.5D 畫面模式（S213）：遊玩模式開著，而且 `VITE_RETRO=on`（2026-12-01 使用者：先隱藏，開發環境也不預設開；要測寫進 `web/.env.local`），右上「畫面」按鈕才多一個 Retro 選項。
 * 各項功能適配完成前（路線圖階段 06～15）正式版不開，現有 2D 照舊；見 docs/designs/2026-11-30-city-retro-25d.md。
 */
export const RETRO = PLAY && import.meta.env.VITE_RETRO === 'on'; // 沒開遊玩模式走不進城市，Retro 只在走路時接管畫面，選了也跟 3D 一樣

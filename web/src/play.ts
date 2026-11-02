/** 遊玩模式（S52）：build 時 `VITE_PLAY_MODE=on` 才開（走進城市、開車、武器、多人…）；沒設或其他值是關，城市只能俯瞰看單。 */
export const PLAY = import.meta.env.VITE_PLAY_MODE === 'on';

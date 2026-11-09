// 每個人的顏色（S35，使用者要求：ticket 掛誰，屋頂就用誰的顏色）：自己選的優先，沒選過的依帳號 id 從色盤輪流（同角色 avatarOf）。
// 色盤挑彼此分得開、深淺色模式都看得清楚的顏色（Sasha Trubetskoy 的 20 色挑 12 個）；沒指派的工單照舊用類型色（使用者決定）
export const USER_COLORS = ['#e6194b', '#f58231', '#ffe119', '#bfef45', '#3cb44b', '#42d4f4', '#4363d8', '#911eb4', '#f032e6', '#9a6324', '#800000', '#469990'];

/** 這個人的顏色（#rrggbb）。 */
export const colorOf = (p: { id: number; color: string | null }) => p.color ?? USER_COLORS[p.id % USER_COLORS.length]!;

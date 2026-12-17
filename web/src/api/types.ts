// newcomer 新人（S246）：權限同 member，城市裡結業前只能待在新人村
export type Role = 'admin' | 'member' | 'viewer' | 'newcomer';
// 新人職類（S246）
export type Track = 'frontend' | 'backend' | 'app' | 'ops' | 'uiux' | 'ai';

export interface User {
  id: number;
  username: string;
  display_name: string;
  email: string | null;
  role: Role;
  active: boolean;
  // 城市行走的角色（male-a～f、female-a～f）；null＝沒選過，畫面依 id 輪流（@/city/avatars 的 avatarOf）
  avatar: string | null;
  // 自己的顏色（#rrggbb，S35）：城市裡指派給他的工單屋頂用這個顏色；null＝沒選過，畫面依 id 從色盤輪流（@/city/userColors 的 colorOf）
  color: string | null;
  // 城市夜店門口的年齡確認（S195 彩蛋，不是真的年齡驗證）：adult／minor；沒帶＝尚未確認。只有 /me 會帶
  age_gate?: 'adult' | 'minor';
  // 城市裡砍倒過巨人（S197）：true 才能選調查兵團角色（avatar "scout"）
  titan_slayer?: boolean;
  // 調查兵團制服開關（S237）：titan_slayer 才能打開，打開後任何角色都套上制服與披風
  scout_uniform?: boolean;
  repulse_cast?: boolean;
  cloud_cloak?: boolean;
  // 所屬團隊（S225，一人一隊）；null＝沒有團隊，他的工單蓋在預設城市
  team_id: number | null;
  // 新人職類（S246）；null＝沒設，結業後保留
  track?: Track | null;
  // 從新人結業的時間（S246）；null＝不是從新人結業的
  graduated_at?: string | null;
  created_at: string;
  updated_at: string;
}

// 團隊（S225，/api/teams）：每隊一座城市，theme 是城市主題（city/cityThemes.ts 的鍵）
export type TeamTheme = 'default' | 'cyberpunk' | 'titan' | 'magic';
export interface Team {
  id: number;
  name: string;
  theme: TeamTheme;
}

// 個人 API token（/api/tokens）；原文只在建立當下回一次，清單只有開頭幾碼
export interface ApiToken {
  id: number;
  name: string;
  prefix: string;
  read_only: boolean;
  /** 績效評核 token（S152）：只有管理員能建，只能用在 /api/reviews/admin */
  reviews: boolean;
  expires_at: string | null;
  last_used_at: string | null;
  created_at: string;
}

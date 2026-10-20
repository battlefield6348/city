export type Role = 'admin' | 'member' | 'viewer';

export interface User {
  id: number;
  username: string;
  display_name: string;
  email: string | null;
  role: Role;
  active: boolean;
  created_at: string;
  updated_at: string;
}

// 個人 API token（/api/tokens）；原文只在建立當下回一次，清單只有開頭幾碼
export interface ApiToken {
  id: number;
  name: string;
  prefix: string;
  read_only: boolean;
  expires_at: string | null;
  last_used_at: string | null;
  created_at: string;
}

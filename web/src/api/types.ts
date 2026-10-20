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

import type { Role } from '@/api/types';
import { articlesForRole } from './access';
import { articleSearchText } from './articles';
export function searchArticles(query: string, category = '', role: Role = 'viewer') {
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return articlesForRole(role).filter(a => (!category || a.category === category) && words.every(w => articleSearchText(a).toLocaleLowerCase().includes(w)));
}

import { articles, articleSearchText } from './articles';
export function searchArticles(query: string, category = '') {
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return articles.filter(a => (!category || a.category === category) && words.every(w => articleSearchText(a).toLocaleLowerCase().includes(w)));
}

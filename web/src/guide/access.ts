import type { Role } from '@/api/types';
import { articles, type GuideArticle } from './articles';

export const canReadArticle = (article: GuideArticle, role?: Role | null) => !article.roles || !!role && article.roles.includes(role);
export const articlesForRole = (role?: Role | null) => articles.filter(article => canReadArticle(article, role));
export const articleForRole = (id: string, role?: Role | null) => articles.find(article => article.id === id && canReadArticle(article, role));

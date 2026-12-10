import type { Role } from '@/api/types';
import { articles, type GuideArticle } from './articles';

// 新人（S246）權限同成員，教學也照成員給
export const guideRole = <R extends Role | null | undefined>(role: R) => (role === 'newcomer' ? 'member' : role) as R;
export const canReadArticle = (article: GuideArticle, role?: Role | null) => !article.roles || !!role && article.roles.includes(guideRole(role));
export const articlesForRole = (role?: Role | null) => articles.filter(article => canReadArticle(article, role));
export const articleForRole = (id: string, role?: Role | null) => articles.find(article => article.id === id && canReadArticle(article, role));

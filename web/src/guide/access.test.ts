import { describe, expect, it } from 'vitest';
import { articleForRole, articlesForRole } from './access';
import { searchArticles } from './search';
import { stepsForRole } from './tours';

describe('role-restricted teaching', () => {
  it('shows manager articles only to admins, including direct links and categories', () => {
    for (const role of ['viewer', 'member', null, undefined] as const) {
      expect(articleForRole('reviews-admin',role)).toBeUndefined();
      expect(articleForRole('reviews-token',role)).toBeUndefined();
      expect(articlesForRole(role).some(a=>a.category==='管理者教學')).toBe(false);
    }
    expect(articleForRole('reviews-admin','admin')).toBeDefined();
    expect(articleForRole('reviews-token','admin')).toBeDefined();
  });
  it('does not leak admin-only teaching through search or introductory tours', () => {
    for (const role of ['viewer','member'] as const) {
      expect(searchArticles('開始評核','',role).some(a=>a.id==='reviews-admin')).toBe(false);
      expect(searchArticles('','管理者教學',role)).toHaveLength(0);
      expect(stepsForRole(role).some(s=>s.id==='reviews-admin')).toBe(false);
    }
    expect(searchArticles('開始評核','','admin').some(a=>a.id==='reviews-admin')).toBe(true);
    expect(stepsForRole('admin').some(s=>s.id==='reviews-admin')).toBe(true);
  });
  it('keeps member self-review out of viewer accounts', () => {
    for (const id of ['reviews-self']) {
      expect(articleForRole(id,'viewer')).toBeUndefined();
      expect(articleForRole(id,'member')).toBeDefined();
      expect(articleForRole(id,'admin')).toBeDefined();
    }
    expect(articleForRole('start','viewer')).toBeDefined();
  });
  it('keeps city gameplay out of work-guide categories, search and old direct links for every role',()=>{
    for(const role of ['admin','member','viewer'] as const){
      expect(articleForRole('city-sea',role)).toBeUndefined();
      expect(articlesForRole(role).some(a=>a.category==='城市探索')).toBe(false);
      expect(searchArticles('游泳','',role)).toHaveLength(0);
    }
  });

});

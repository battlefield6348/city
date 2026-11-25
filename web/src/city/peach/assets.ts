import avatars from './data/avatars.json';
import profiles from './data/matchProfiles.json';

export const assetUrl = (path: string) => `${import.meta.env.BASE_URL}peach/assets/${path}`;
export const developmentPreview = import.meta.env.DEV;
export function canRelease(item: { release_enabled?: boolean; enabled_in_production?: boolean }, preview = developmentPreview) {
  return preview || item.release_enabled === true || item.enabled_in_production === true;
}
// Stable identity, independent of display name, priority, gender, or list ordering.
export function avatarFor(id: string) {
  let hash = 2166136261;
  for (const c of id) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619) >>> 0;
  return assetUrl(`base/messages/${avatars.avatars[hash % avatars.avatars.length]!.file}`);
}
export const lifePhotos = ['rainy_window', 'city_bus', 'office_desk', 'supermarket', 'hot_spring', 'ferris_wheel', 'concert', 'sleeping_cat', 'night_market', 'sunset', 'home_office', 'mountains'];
export const matchPhotos: Record<string, string[]> = Object.fromEntries(Object.entries(profiles.profiles).map(([id, p]) => [id, p.photos]));

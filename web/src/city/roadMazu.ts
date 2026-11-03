// 媽祖廟進香大道（S50-4）：純函式。S50-1 先放直路，之後在這裡做這座的路
import { straightRoad, type CampusCtx, type CampusRoad } from './campusRoads';

export function roadMazu(c: CampusCtx, w: number): CampusRoad {
  return straightRoad(c, w);
}

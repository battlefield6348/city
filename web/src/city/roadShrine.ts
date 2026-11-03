// 神社千本鳥居參道（S50-3）：純函式。S50-1 先放直路，之後在這裡做這座的路
import { straightRoad, type CampusCtx, type CampusRoad } from './campusRoads';

export function roadShrine(c: CampusCtx, w: number): CampusRoad {
  return straightRoad(c, w);
}

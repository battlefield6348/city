// 教堂林蔭大道與噴水池圓環（S50-5）：純函式。S50-1 先放直路，之後在這裡做這座的路
import { straightRoad, type CampusCtx, type CampusRoad } from './campusRoads';

export function roadChurch(c: CampusCtx, w: number): CampusRoad {
  return straightRoad(c, w);
}

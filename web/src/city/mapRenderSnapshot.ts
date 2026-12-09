import type { MapWorld } from './mapDraw';
import type { Point } from './walk';

export interface MapPlayerView extends Point {
  heading: number;
  driving: boolean;
}

export interface MapRenderSource {
  mapView(): MapPlayerView | null;
  mapWorld(): MapWorld | null;
  peerDots(): readonly Point[];
  specialSpots(): { home: Point | null; costco: Point | null; office: Point | null };
}

/** Read the shared map overlays once for a canvas draw. Keep the world identity for the bitmap cache. */
export function mapRenderSnapshot(source: MapRenderSource | null, player = source?.mapView() ?? null) {
  return {
    player,
    world: source?.mapWorld() ?? null,
    peers: source?.peerDots() ?? [],
    spots: source?.specialSpots() ?? null,
  };
}

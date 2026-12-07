import { describe, expect, it, vi } from 'vitest';
import type { MapWorld } from './mapDraw';
import { mapRenderSnapshot } from './mapRenderSnapshot';

describe('mapRenderSnapshot', () => {
  const world = {} as MapWorld;
  const peers = [{ x: 2, z: 3 }];
  const spots = { home: null, costco: null, office: { x: 4, z: 5 } };

  it('preserves overlays and the cached world when the player is out of view', () => {
    const snapshot = mapRenderSnapshot({
      mapView: () => null,
      mapWorld: () => world,
      peerDots: () => peers,
      specialSpots: () => spots,
    });
    expect(snapshot).toEqual({ player: null, world, peers, spots });
    expect(snapshot.world).toBe(world);
  });

  it('reuses the pose already read to determine whether the minimap is visible', () => {
    const mapView = vi.fn();
    const player = { x: 1, z: 2, heading: Math.PI, driving: true };
    const snapshot = mapRenderSnapshot({
      mapView,
      mapWorld: () => world,
      peerDots: () => peers,
      specialSpots: () => spots,
    }, player);
    expect(snapshot.player).toBe(player);
    expect(mapView).not.toHaveBeenCalled();
  });
});

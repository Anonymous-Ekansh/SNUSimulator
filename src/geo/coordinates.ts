import type { Position2, WorldBounds } from '../data/types';

export const GEO_REFERENCE = Object.freeze({
  latitude: 28.524987547826086,
  longitude: 77.57429394782608,
  metresPerDegreeLongitude: 111_320 * Math.cos((28.524987547826086 * Math.PI) / 180),
  metresPerDegreeLatitude: 110_574,
  axes: '+X east, +Z south, +Y up',
  datum: 'WGS84',
});

export function wgs84ToLocal(latitude: number, longitude: number): Position2 {
  return [
    (longitude - GEO_REFERENCE.longitude) * GEO_REFERENCE.metresPerDegreeLongitude,
    -(latitude - GEO_REFERENCE.latitude) * GEO_REFERENCE.metresPerDegreeLatitude,
  ];
}

export function localToWgs84(x: number, z: number): Position2 {
  return [
    GEO_REFERENCE.latitude - z / GEO_REFERENCE.metresPerDegreeLatitude,
    GEO_REFERENCE.longitude + x / GEO_REFERENCE.metresPerDegreeLongitude,
  ];
}

export function localToMinimap(x: number, z: number, bounds: WorldBounds): Position2 {
  return [
    (x - bounds.minX) / (bounds.maxX - bounds.minX),
    (z - bounds.minZ) / (bounds.maxZ - bounds.minZ),
  ];
}

export function minimapToLocal(u: number, v: number, bounds: WorldBounds): Position2 {
  return [bounds.minX + u * (bounds.maxX - bounds.minX), bounds.minZ + v * (bounds.maxZ - bounds.minZ)];
}

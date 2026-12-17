import type { Position2 } from '../data/types';
import { CHUNK_SIZE_METRES } from './constants';
import type { PolygonRings } from './geometry';

export interface BuildingCollider {
  id: string;
  name: string | null;
  height: number;
  rings: PolygonRings;
}

function chunkKey(x: number, z: number): string {
  return `${Math.floor(x / CHUNK_SIZE_METRES)},${Math.floor(z / CHUNK_SIZE_METRES)}`;
}

function pointInRing(point: Position2, ring: Position2[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    const intersects = zi > point[1] !== zj > point[1]
      && point[0] < ((xj - xi) * (point[1] - zi)) / (zj - zi || Number.EPSILON) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

export class CampusCollisionIndex {
  private readonly chunks = new Map<string, BuildingCollider[]>();

  add(collider: BuildingCollider, centroid: Position2): void {
    const key = chunkKey(centroid[0], centroid[1]);
    const bucket = this.chunks.get(key) ?? [];
    bucket.push(collider);
    this.chunks.set(key, bucket);
  }

  buildingAt(x: number, z: number): BuildingCollider | null {
    const cellX = Math.floor(x / CHUNK_SIZE_METRES);
    const cellZ = Math.floor(z / CHUNK_SIZE_METRES);
    for (let dz = -1; dz <= 1; dz += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        for (const collider of this.chunks.get(`${cellX + dx},${cellZ + dz}`) ?? []) {
          if (!pointInRing([x, z], collider.rings[0])) continue;
          if (collider.rings.slice(1).some((hole) => pointInRing([x, z], hole))) continue;
          return collider;
        }
      }
    }
    return null;
  }
}

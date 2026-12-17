import type { BlockReason, MoveResult } from './collisionWorld';
import type { ObstacleCircle } from '../environment/props';

export interface CollisionRect { x0: number; z0: number; x1: number; z1: number; }

/**
 * Collision model for separately loaded public interiors. It mirrors the
 * CollisionWorld API used by the player controller, so the same movement,
 * sliding and camera pull-in code works inside a room.
 */
export class InteriorCollision {
  readonly obstacles: ObstacleCircle[];
  private readonly rects: CollisionRect[];

  constructor(
    private readonly bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
    rects: CollisionRect[] = [],
    obstacles: ObstacleCircle[] = [],
    private readonly ceiling = 5.2,
  ) {
    this.rects = rects;
    this.obstacles = obstacles;
  }

  insideBoundary(x: number, z: number): boolean {
    const b = this.bounds;
    return x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ;
  }

  blockReason(x: number, z: number, radius: number): BlockReason {
    const b = this.bounds;
    if (x - radius < b.minX || x + radius > b.maxX || z - radius < b.minZ || z + radius > b.maxZ) {
      return 'boundary';
    }
    for (const r of this.rects) {
      const nx = Math.max(r.x0, Math.min(x, r.x1));
      const nz = Math.max(r.z0, Math.min(z, r.z1));
      if ((x - nx) * (x - nx) + (z - nz) * (z - nz) < radius * radius) return 'obstacle';
    }
    for (const o of this.obstacles) {
      const reach = radius + o.r;
      if ((x - o.x) * (x - o.x) + (z - o.z) * (z - o.z) < reach * reach) return 'obstacle';
    }
    return null;
  }

  isFree(x: number, z: number, radius: number): boolean {
    return this.blockReason(x, z, radius) === null;
  }

  moveCircle(x: number, z: number, dx: number, dz: number, radius: number): MoveResult {
    const distance = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(distance / 0.2));
    const sx = dx / steps;
    const sz = dz / steps;
    let blockedX = false;
    let blockedZ = false;
    let hit: BlockReason = null;
    for (let i = 0; i < steps; i += 1) {
      if (this.blockReason(x + sx, z + sz, radius) === null) {
        x += sx;
        z += sz;
        continue;
      }
      hit = this.blockReason(x + sx, z + sz, radius);
      if (this.blockReason(x + sx, z, radius) === null) {
        x += sx;
        blockedZ = true;
      } else if (this.blockReason(x, z + sz, radius) === null) {
        z += sz;
        blockedX = true;
      } else {
        blockedX = true;
        blockedZ = true;
        break;
      }
    }
    return { x, z, blockedX, blockedZ, hit };
  }

  nearestFree(x: number, z: number, radius: number): { x: number; z: number; moved: boolean } {
    if (this.isFree(x, z, radius)) return { x, z, moved: false };
    for (const r of [0.4, 0.8, 1.4, 2.2, 3.2, 4.5]) {
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * Math.PI * 2;
        const px = x + Math.cos(a) * r;
        const pz = z + Math.sin(a) * r;
        if (this.isFree(px, pz, radius)) return { x: px, z: pz, moved: true };
      }
    }
    return { x, z, moved: false };
  }

  buildingHeightAt(): number {
    return 0;
  }

  groundHeight(_x: number, _z: number, base: number): number {
    return base;
  }

  cameraClearFraction(ax: number, ay: number, az: number, bx: number, by: number, bz: number): number {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const steps = Math.max(2, Math.ceil(Math.hypot(dx, dy, dz) / 0.25));
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      const x = ax + dx * t;
      const y = ay + dy * t;
      const z = az + dz * t;
      if (!this.insideBoundary(x, z) || y > this.ceiling) return Math.max(0.08, (i - 1) / steps);
    }
    return 1;
  }
}

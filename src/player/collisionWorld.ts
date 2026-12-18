import { courts, galleryClearance } from '../data/foodCourts';
import type { Amphitheatre } from '../landmarks/amphitheatre';
import type { Position2 } from '../data/types';
import type { ObstacleCircle } from '../environment/props';
import { footprintDistance, pointInPoly, type LandscapeIndex, type PolyShape } from '../environment/spatial';

export type BlockReason = 'building' | 'water' | 'boundary' | 'obstacle' | null;

export interface MoveResult {
  x: number;
  z: number;
  blockedX: boolean;
  blockedZ: boolean;
  hit: BlockReason;
}

const OBSTACLE_CELL = 16;

function pointInRing(x: number, z: number, ring: Position2[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi || Number.EPSILON) + xi) inside = !inside;
  }
  return inside;
}

function inBBox(poly: PolyShape, x: number, z: number, pad: number): boolean {
  const [minX, minZ, maxX, maxZ] = poly.bbox;
  return x >= minX - pad && x <= maxX + pad && z >= minZ - pad && z <= maxZ + pad;
}

/**
 * Player collision against the verified dataset: building footprints, water
 * polygons, the campus boundary and circular props (trees, lamps, benches,
 * signs). All shapes use the same local coordinates as the 3D world.
 */
export class CollisionWorld {
  readonly obstacles: ObstacleCircle[];
  readonly buildingCount: number;
  readonly waterCount: number;
  readonly worldLimit = 1600;
  private readonly buildings: PolyShape[];
  private readonly water: PolyShape[];
  private readonly boundary: Position2[];
  private readonly obstacleGrid = new Map<string, ObstacleCircle[]>();
  private readonly boundaryBox: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];

  constructor(index: LandscapeIndex, obstacles: ObstacleCircle[], private readonly amphitheatre?: Amphitheatre) {
    this.buildings = index.buildings;
    this.water = index.water;
    this.boundary = index.boundary;
    this.obstacles = obstacles;
    this.buildingCount = index.buildings.length;
    this.waterCount = index.water.length;
    for (const [x, z] of this.boundary) {
      this.boundaryBox[0] = Math.min(this.boundaryBox[0], x);
      this.boundaryBox[1] = Math.min(this.boundaryBox[1], z);
      this.boundaryBox[2] = Math.max(this.boundaryBox[2], x);
      this.boundaryBox[3] = Math.max(this.boundaryBox[3], z);
    }
    for (const obstacle of obstacles) {
      const key = this.cellKey(obstacle.x, obstacle.z);
      const bucket = this.obstacleGrid.get(key) ?? [];
      bucket.push(obstacle);
      this.obstacleGrid.set(key, bucket);
    }
  }

  private cellKey(x: number, z: number): string {
    return `${Math.floor(x / OBSTACLE_CELL)},${Math.floor(z / OBSTACLE_CELL)}`;
  }

  insideBoundary(x: number, z: number): boolean {
    const [minX, minZ, maxX, maxZ] = this.boundaryBox;
    if (x < minX || x > maxX || z < minZ || z > maxZ) return false;
    return pointInRing(x, z, this.boundary);
  }

  // Keep lake and farmland traversal independent of solid object collision.
  blockReason(x: number, z: number, radius: number): BlockReason {
    if (Math.abs(x) > this.worldLimit || Math.abs(z) > this.worldLimit) return 'boundary';
    return this.solidAt(x, z, radius);
  }

  /** Original evidence-dataset collision test. Used to pick clear landing spots. */
  blockReasonStrict(x: number, z: number, radius: number): BlockReason {
    // Campus boundary: keep the whole footprint inside the mapped boundary.
    if (!this.insideBoundary(x, z)) return 'boundary';
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4;
      if (!this.insideBoundary(x + Math.cos(a) * radius, z + Math.sin(a) * radius)) return 'boundary';
    }

    // Water: stop at the shoreline with a small margin inside the radius.
    for (const shape of this.water) {
      if (!inBBox(shape, x, z, radius)) continue;
      if (footprintDistance(shape, x, z) <= radius * 0.72) return 'water';
    }

    return this.solidAt(x, z, radius);
  }

  /** Explicit interaction at a facade, even if the mapped footprint prevents
   * walking the last few metres to a recessed entrance. No collision bypass. */
  nearbyBuilding(x:number,z:number,eligible:ReadonlySet<string>,reach:number):string | null {
    let best:string|null=null;
    for(const shape of this.buildings){
      if(!inBBox(shape,x,z,reach)||!eligible.has(shape.id))continue;
      const distance=footprintDistance(shape,x,z);
      if(distance<reach){best=shape.id;reach=distance;}
    }
    return best;
  }

  private solidAt(x: number, z: number, radius: number): BlockReason {
    // Buildings: circle edge may not overlap the footprint.
    for (const shape of this.buildings) {
      if (!inBBox(shape, x, z, radius) || courts.has(shape.id)) continue;
      if (footprintDistance(shape, x, z) <= radius) return 'building';
    }

    // Small props and tree trunks.
    const cx = Math.floor(x / OBSTACLE_CELL);
    const cz = Math.floor(z / OBSTACLE_CELL);
    for (let gz = -1; gz <= 1; gz += 1) {
      for (let gx = -1; gx <= 1; gx += 1) {
        for (const obstacle of this.obstacleGrid.get(`${cx + gx},${cz + gz}`) ?? []) {
          const dx = x - obstacle.x;
          const dz = z - obstacle.z;
          const reach = radius + obstacle.r;
          if (dx * dx + dz * dz < reach * reach) return 'obstacle';
        }
      }
    }
    return null;
  }

  isFree(x: number, z: number, radius: number): boolean {
    return this.blockReason(x, z, radius) === null;
  }

  /** Move a circle with axis sliding. Steps are small so fast movement cannot tunnel. */
  moveCircle(x: number, z: number, dx: number, dz: number, radius: number): MoveResult {
    const distance = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(distance / 0.2));
    const sx = dx / steps;
    const sz = dz / steps;
    let blockedX = false;
    let blockedZ = false;
    let hit: BlockReason = null;
    for (let i = 0; i < steps; i += 1) {
      const full = this.blockReason(x + sx, z + sz, radius);
      if (full === null) {
        x += sx;
        z += sz;
        continue;
      }
      hit = full;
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

  /** Find the nearest open spot around (x, z). Used for spawn safety and map travel. */
  nearestFree(x: number, z: number, radius: number): { x: number; z: number; moved: boolean } {
    if (this.blockReasonStrict(x, z, radius) === null) return { x, z, moved: false };
    const radii = [0.5, 1, 1.8, 3, 4.5, 6.5, 9, 12, 16, 22, 30, 42, 60, 90, 140];
    for (const r of radii) {
      const samples = r < 3 ? 12 : 24;
      for (let i = 0; i < samples; i += 1) {
        const a = (i / samples) * Math.PI * 2;
        const px = x + Math.cos(a) * r;
        const pz = z + Math.sin(a) * r;
        if (this.blockReasonStrict(px, pz, radius) === null) return { x: px, z: pz, moved: true };
      }
    }
    return { x, z, moved: false };
  }

  /** Ground height: campus datum inside the boundary, farmland level outside. */
  groundHeight(x: number, z: number, base: number): number {
    if (!this.insideBoundary(x, z)) return Math.min(base, -0.62);
    return Math.max(base, this.amphitheatre?.height(x, z) || base);
  }

  /** Highest building at (x, z), or 0 when in the open. */
  buildingHeightAt(x: number, z: number, cameraY = Infinity): number {
    let height = 0;
    for (const shape of this.buildings) {
      if (!inBBox(shape, x, z, 0)) continue;
      if (cameraY < galleryClearance - .15 && courts.has(shape.id)) continue;
      if (pointInPoly(shape, x, z)) height = Math.max(height, buildingHeightFromShape(shape));
    }
    return height;
  }

  /**
   * Fraction (0..1) of the segment from the player head (A) to the desired
   * camera position (B) that is clear of building walls. Returns 1 when clear.
   */
  cameraClearFraction(ax: number, ay: number, az: number, bx: number, by: number, bz: number): number {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const length = Math.hypot(dx, dz);
    const steps = Math.max(2, Math.ceil(length / 0.3));
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      const x = ax + dx * t;
      const z = az + dz * t;
      const y = ay + dy * t;
      if (this.buildingHeightAt(x, z, y) > y + 0.12) return Math.max(0, (i - 1) / steps);
    }
    return 1;
  }
}

/**
 * Building colliders do not store heights in PolyShape; the player only needs
 * a conservative wall height. The 3D land uses the same rule as buildWorld:
 * tags.height, then building:levels, then a conservative estimate. This helper
 * returns a safe wall height from the shape's tags (minimum 3 m).
 */
function buildingHeightFromShape(shape: PolyShape): number {
  const tags = shape.tags;
  const number = (value?: string): number | null => {
    if (!value) return null;
    const match = value.match(/[\d.]+/);
    return match ? Number(match[0]) : null;
  };
  const measured = number(tags.height);
  if (measured && measured > 2) return measured;
  const levels = number(tags['building:levels']);
  if (levels && levels > 0) return levels * 3.6 + 1.5;
  const kind = tags.building;
  if (['shed', 'kiosk', 'carport', 'roof'].includes(kind ?? '')) return 3.5;
  if (['garage', 'warehouse', 'industrial'].includes(kind ?? '')) return 9;
  return Math.min(9 + Math.sqrt(shape.area) / 6, 19);
}

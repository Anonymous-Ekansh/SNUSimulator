import type { BlockReason, MoveResult } from '../player/collisionWorld';

export interface LocalRect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export interface FloorWall extends LocalRect {
  id?: string;
}

export interface FloorObstacle {
  x: number;
  z: number;
  r: number;
}

/** A raised walkable slab (tier, landing, stage) inside a floor. */
export interface Platform extends LocalRect {
  h: number;
}

/**
 * A sloped walkable surface (stair flight). `from`/`to` are local coordinates
 * along `axis`; the surface height runs linearly from h0 (at from) to h1 (at to).
 */
export interface Ramp extends LocalRect {
  axis: 'x' | 'z';
  from: number;
  to: number;
  h0: number;
  h1: number;
}

export interface FloorData {
  level: number;
  y: number;
  walls: FloorWall[];
  obstacles: FloorObstacle[];
  walk: LocalRect[];
  platforms: Platform[];
  ramps: Ramp[];
}

interface DynamicRect {
  level: number;
  rect: LocalRect;
  active: boolean;
}

const STEP_TOLERANCE = 0.95;

function inRect(x: number, z: number, r: LocalRect): boolean {
  return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
}

function circleRect(x: number, z: number, radius: number, r: LocalRect): boolean {
  const nx = Math.max(r.x0, Math.min(x, r.x1));
  const nz = Math.max(r.z0, Math.min(z, r.z1));
  const dx = x - nx;
  const dz = z - nz;
  return dx * dx + dz * dz < radius * radius;
}

/**
 * Multi-storey collision model for a procedurally generated interior.
 *
 * All geometry data is stored in the interior's local axes (x along the
 * corridor, z across it). The collision lives in a far "pocket" position in
 * world space with the same rotation as the visible interior group, so the
 * player walks in pocket coordinates while the campus world stays hidden.
 *
 * Vertical movement is resolved through walkable floor rects, raised
 * platforms and stair ramps: the walker's current reference height selects
 * the nearest reachable surface within one small step, so stairs climb and
 * descend smoothly without a separate jump or teleport.
 */
export class OrientedMultiFloorCollision {
  readonly obstacles: { x: number; z: number; r: number }[] = [];
  readonly floors: FloorData[];
  readonly floorHeight: number;
  private readonly cos: number;
  private readonly sin: number;
  private readonly ox: number;
  private readonly oz: number;
  private readonly bounds: LocalRect;
  private readonly dynamic: DynamicRect[] = [];
  private readonly dynamicById = new Map<string, DynamicRect>();
  private refY = 0;
  private currentFloor = 0;

  constructor(
    origin: { x: number; z: number },
    angle: number,
    floors: FloorData[],
    bounds: LocalRect,
    floorHeight: number,
  ) {
    this.ox = origin.x;
    this.oz = origin.z;
    this.cos = Math.cos(angle);
    this.sin = Math.sin(angle);
    this.floors = floors;
    this.bounds = bounds;
    this.floorHeight = floorHeight;
  }

  toLocal(wx: number, wz: number): { x: number; z: number } {
    const dx = wx - this.ox;
    const dz = wz - this.oz;
    return { x: this.cos * dx - this.sin * dz, z: this.sin * dx + this.cos * dz };
  }

  toWorld(lx: number, lz: number): { x: number; z: number } {
    return {
      x: this.ox + this.cos * lx + this.sin * lz,
      z: this.oz - this.sin * lx + this.cos * lz,
    };
  }

  /** Set the vertical reference (for example after a teleport). */
  setReferenceY(y: number): void {
    this.refY = y;
    this.currentFloor = this.floorIndexAt(y);
  }

  get referenceY(): number {
    return this.refY;
  }
  get level(): number {
    return this.currentFloor;
  }
  levelY(level: number): number {
    return (this.floors[level] ?? this.floors[0]).y;
  }

  floorIndexAt(y: number): number {
    let best = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < this.floors.length; i += 1) {
      const base = this.floors[i].y;
      const diff = y >= base - 0.25 ? Math.abs(y - base) : base - y + 1000;
      if (diff < bestDiff) {
        bestDiff = diff;
        best = i;
      }
    }
    return best;
  }

  private surfaceHeights(lx: number, lz: number): { y: number; level: number }[] {
    const out: { y: number; level: number }[] = [];
    for (const floor of this.floors) {
      let has = false;
      for (const r of floor.walk) {
        if (inRect(lx, lz, r)) {
          has = true;
          break;
        }
      }
      let top = 0;
      for (const p of floor.platforms) {
        if (inRect(lx, lz, p)) {
          has = true;
          top = Math.max(top, p.h);
        }
      }
      if (has) out.push({ y: floor.y + top, level: floor.level });
      for (const ramp of floor.ramps) {
        if (!inRect(lx, lz, ramp)) continue;
        const coord = ramp.axis === 'x' ? lx : lz;
        const span = ramp.to - ramp.from;
        const t = span === 0 ? 0 : (coord - ramp.from) / span;
        const clamped = Math.max(0, Math.min(1, t));
        out.push({ y: floor.y + ramp.h0 + (ramp.h1 - ramp.h0) * clamped, level: floor.level });
      }
    }
    return out;
  }

  /** Surface height at the point, choosing the reachable surface nearest the current reference. */
  private surfaceAt(
    lx: number,
    lz: number,
    refY: number,
    tolerance: number,
  ): { y: number; level: number } | null {
    const candidates = this.surfaceHeights(lx, lz);
    let best: { y: number; level: number } | null = null;
    let bestDiff = Infinity;
    for (const c of candidates) {
      const diff = Math.abs(c.y - refY);
      if (diff > tolerance + 1e-6) continue;
      if (diff < bestDiff - 1e-6 || (Math.abs(diff - bestDiff) <= 1e-6 && best && c.y > best.y)) {
        best = c;
        bestDiff = diff;
      }
    }
    return best;
  }

  private activeFloors(refY: number): FloorData[] {
    return [this.floors[this.floorIndexAt(refY)]];
  }

  /** Collision model API used by PlayerController. */
  insideBoundary(wx: number, wz: number): boolean {
    const p = this.toLocal(wx, wz);
    return inRect(p.x, p.z, this.bounds);
  }

  cameraGround(wx: number, wz: number): number {
    const p = this.toLocal(wx, wz);
    return this.surfaceAt(p.x, p.z, this.refY, STEP_TOLERANCE)?.y ?? this.refY;
  }

  groundHeight(wx: number, wz: number, base: number): number {
    const p = this.toLocal(wx, wz);
    const found = this.surfaceAt(p.x, p.z, this.refY, STEP_TOLERANCE);
    if (!found) return base > 0 ? base : this.refY;
    this.refY = found.y;
    this.currentFloor = this.floorIndexAt(found.y);
    return found.y;
  }

  blockReason(wx: number, wz: number, radius: number): BlockReason {
    const p = this.toLocal(wx, wz);
    if (p.x < this.bounds.x0 || p.x > this.bounds.x1 || p.z < this.bounds.z0 || p.z > this.bounds.z1)
      return 'boundary';
    // Support check: the centre and four rim samples must all rest on a surface
    // reachable from the reference height (keeps the walker on floors and stairs).
    const probe = radius * 0.85;
    const samples: [number, number][] = [
      [p.x, p.z],
      [p.x + probe, p.z],
      [p.x - probe, p.z],
      [p.x, p.z + probe],
      [p.x, p.z - probe],
    ];
    for (const [sx, sz] of samples) {
      if (!this.surfaceAt(sx, sz, this.refY, STEP_TOLERANCE + 0.15)) return 'obstacle';
    }
    const active = this.activeFloors(this.refY);
    for (const floor of active) {
      for (const w of floor.walls) {
        if (circleRect(p.x, p.z, radius, w)) return 'obstacle';
      }
      for (const o of floor.obstacles) {
        const reach = radius + o.r;
        const dx = p.x - o.x;
        const dz = p.z - o.z;
        if (dx * dx + dz * dz < reach * reach) return 'obstacle';
      }
    }
    for (const d of this.dynamic) {
      if (!d.active) continue;
      const floor = this.floors[d.level];
      if (!floor) continue;
      if (floor !== active[0]) continue;
      if (circleRect(p.x, p.z, radius, d.rect)) return 'obstacle';
    }
    return null;
  }

  isFree(wx: number, wz: number, radius: number): boolean {
    return this.blockReason(wx, wz, radius) === null;
  }

  moveCircle(wx: number, wz: number, dx: number, dz: number, radius: number): MoveResult {
    const distance = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(distance / 0.16));
    const sx = dx / steps;
    const sz = dz / steps;
    let x = wx;
    let z = wz;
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

  nearestFree(wx: number, wz: number, radius: number): { x: number; z: number; moved: boolean } {
    if (this.isFree(wx, wz, radius)) return { x: wx, z: wz, moved: false };
    for (const r of [0.3, 0.6, 1.0, 1.6, 2.4, 3.4, 4.6]) {
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * Math.PI * 2;
        const px = wx + Math.cos(a) * r;
        const pz = wz + Math.sin(a) * r;
        if (this.isFree(px, pz, radius)) return { x: px, z: pz, moved: true };
      }
    }
    return { x: wx, z: wz, moved: false };
  }

  buildingHeightAt(): number {
    return 0;
  }

  /**
   * Pull the third-person camera in before it leaves the current room or
   * passes through an interior wall, ceiling or floor.
   */
  cameraClearFraction(ax: number, ay: number, az: number, bx: number, by: number, bz: number): number {
    const floor = this.floors[this.currentFloor] ?? this.floors[0];
    const ceiling = floor.y + this.floorHeight - 0.25;
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const length = Math.hypot(dx, dy, dz);
    const steps = Math.max(3, Math.ceil(length / 0.25));
    const active = this.activeFloors(this.refY);
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      const x = ax + dx * t;
      const y = ay + dy * t;
      const z = az + dz * t;
      const p = this.toLocal(x, z);
      if (!inRect(p.x, p.z, this.bounds) || y > ceiling || y < floor.y + 0.12) {
        return Math.max(0.06, (i - 1) / steps);
      }
      for (const f of active) {
        if (y < f.y - 0.05 || y > f.y + this.floorHeight) continue;
        for (const w of f.walls) {
          if (
            p.x > w.x0 - 0.08 &&
            p.x < w.x1 + 0.08 &&
            p.z > w.z0 - 0.08 &&
            p.z < w.z1 + 0.08 &&
            y < f.y + 2.7
          ) {
            return Math.max(0.06, (i - 1) / steps);
          }
        }
      }
      for (const d of this.dynamic) {
        if (!d.active) continue;
        const f = this.floors[d.level];
        if (!f || y < f.y || y > f.y + 2.4) continue;
        if (
          p.x > d.rect.x0 - 0.06 &&
          p.x < d.rect.x1 + 0.06 &&
          p.z > d.rect.z0 - 0.06 &&
          p.z < d.rect.z1 + 0.06
        ) {
          return Math.max(0.06, (i - 1) / steps);
        }
      }
    }
    return 1;
  }

  /** Register a toggleable collision rect (door leaf). */
  addDynamicRect(level: number, rect: LocalRect, active = true): string {
    const id = `dyn-${this.dynamic.length}`;
    const entry: DynamicRect = { level, rect, active };
    this.dynamic.push(entry);
    this.dynamicById.set(id, entry);
    return id;
  }

  setRectActive(id: string, active: boolean): void {
    const entry = this.dynamicById.get(id);
    if (entry) entry.active = active;
  }

  isRectActive(id: string): boolean {
    return this.dynamicById.get(id)?.active ?? false;
  }
}

/** Compatibility helpers so the interior collision can stand in for CollisionWorld. */
export type InteriorCollisionLike = OrientedMultiFloorCollision;

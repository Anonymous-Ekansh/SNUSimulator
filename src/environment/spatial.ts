import type { CampusDataset, CampusFeature, Position2 } from '../data/types';
import type { PolygonRings } from '../world/geometry';

export type BBox = [number, number, number, number]; // minX, minZ, maxX, maxZ

export interface PolyShape {
  id: string;
  rings: PolygonRings;
  bbox: BBox;
  area: number;
  tags: Record<string, string>;
  name: string | null;
}

export interface SegmentShape {
  ax: number; az: number; bx: number; bz: number;
  hw: number;
  road: boolean;
}

export interface FootprintFrame {
  longestEdge: number;
  cx: number; cz: number;
  ux: number; uz: number;
  vx: number; vz: number;
  halfU: number; halfV: number;
  yaw: number;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(ix: number, iz: number, seed = 0): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

/** Smooth value noise for deterministic clump masks (CPU only). */
export function valueNoise(x: number, z: number, seed = 0): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);
  return (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sz;
}

export function polygonsOf(feature: CampusFeature): PolygonRings[] {
  const geometry = feature.properties.local_geometry;
  if (geometry.type === 'Polygon') return [geometry.coordinates as PolygonRings];
  if (geometry.type === 'MultiPolygon') return geometry.coordinates as PolygonRings[];
  return [];
}

export function linesOf(feature: CampusFeature): Position2[][] {
  const geometry = feature.properties.local_geometry;
  if (geometry.type === 'LineString') return [geometry.coordinates as Position2[]];
  return [];
}

export function bboxOfRings(rings: PolygonRings): BBox {
  let minX = Infinity; let minZ = Infinity; let maxX = -Infinity; let maxZ = -Infinity;
  for (const [x, z] of rings[0] ?? []) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  return [minX, minZ, maxX, maxZ];
}

function pointInRing(x: number, z: number, ring: Position2[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi || Number.EPSILON) + xi) inside = !inside;
  }
  return inside;
}

export function distToSegment(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz || 1;
  const t = clamp(((x - ax) * dx + (z - az) * dz) / len2, 0, 1);
  return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
}

/** 0 inside, otherwise distance to the nearest edge (metres). */
export function polyDistance(poly: PolyShape, x: number, z: number): number {
  const [minX, minZ, maxX, maxZ] = poly.bbox;
  if (x < minX || x > maxX || z < minZ || z > maxZ) {
    const dx = x < minX ? minX - x : x > maxX ? x - maxX : 0;
    const dz = z < minZ ? minZ - z : z > maxZ ? z - maxZ : 0;
    return Math.hypot(dx, dz);
  }
  return footprintDistance(poly,x,z);
}

/** Exact even just outside the bounding box, where a box edge can be
 * many metres from the nearest wall of a diagonal or recessed facade. */
export function footprintDistance(poly: PolyShape, x:number, z:number):number {
  let inside = pointInRing(x, z, poly.rings[0]);
  if (inside && poly.rings.length > 1) {
    for (let i = 1; i < poly.rings.length; i += 1) {
      if (pointInRing(x, z, poly.rings[i])) { inside = false; break; }
    }
  }
  if (inside) return 0;
  let best = Infinity;
  for (const ring of poly.rings) {
    for (let i = 0; i < ring.length - 1; i += 1) {
      const d = distToSegment(x, z, ring[i][0], ring[i][1], ring[i + 1][0], ring[i + 1][1]);
      if (d < best) best = d;
    }
  }
  return best;
}

export function pointInPoly(poly: PolyShape, x: number, z: number): boolean {
  if (!pointInRing(x, z, poly.rings[0])) return false;
  for (let i = 1; i < poly.rings.length; i += 1) if (pointInRing(x, z, poly.rings[i])) return false;
  return true;
}

export function distToRings(ring: Position2[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i < ring.length - 1; i += 1) {
    const d = distToSegment(x, z, ring[i][0], ring[i][1], ring[i + 1][0], ring[i + 1][1]);
    if (d < best) best = d;
  }
  return best;
}

/** Oriented frame from the longest edge of a footprint ring. +u runs along that edge. */
export function footprintFrame(ring: Position2[]): FootprintFrame {
  let cx = 0; let cz = 0;
  const count = Math.max(1, ring.length - 1);
  for (let i = 0; i < count; i += 1) { cx += ring[i][0]; cz += ring[i][1]; }
  cx /= count; cz /= count;
  let bestIndex = 0; let bestLen = 0;
  for (let i = 0; i < ring.length - 1; i += 1) {
    const len = Math.hypot(ring[i + 1][0] - ring[i][0], ring[i + 1][1] - ring[i][1]);
    if (len > bestLen) { bestLen = len; bestIndex = i; }
  }
  const dx = ring[bestIndex + 1][0] - ring[bestIndex][0];
  const dz = ring[bestIndex + 1][1] - ring[bestIndex][1];
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len;
  const uz = dz / len;
  const vx = -uz;
  const vz = ux;
  let minU = Infinity; let maxU = -Infinity; let minV = Infinity; let maxV = -Infinity;
  for (const [x, z] of ring) {
    const u = (x - cx) * ux + (z - cz) * uz;
    const v = (x - cx) * vx + (z - cz) * vz;
    if (u < minU) minU = u; if (u > maxU) maxU = u;
    if (v < minV) minV = v; if (v > maxV) maxV = v;
  }
  return {
    longestEdge: bestIndex,
    cx, cz, ux, uz, vx, vz,
    halfU: (maxU - minU) / 2,
    halfV: (maxV - minV) / 2,
    yaw: Math.atan2(-uz, ux),
  };
}

export function framePoint(frame: FootprintFrame, u: number, v: number): [number, number] {
  return [frame.cx + u * frame.ux + v * frame.vx, frame.cz + u * frame.uz + v * frame.vz];
}

function featureWidth(feature: CampusFeature): number {
  const tags = feature.properties.tags;
  const explicit = tags.width ? Number(tags.width.match(/[\d.]+/)?.[0]) : null;
  if (explicit && explicit > 0) return Math.min(20, explicit);
  const lanes = tags.lanes ? Number(tags.lanes.match(/[\d.]+/)?.[0]) : null;
  if (lanes) return Math.min(18, lanes * 3.2 + 1.2);
  if (feature.properties.class === 'path') {
    return tags.highway === 'pedestrian' ? 4.5 : tags.highway === 'steps' ? 2.2 : 2.8;
  }
  if (tags.highway === 'primary' || tags.highway === 'trunk') return 11;
  if (tags.highway === 'secondary' || tags.highway === 'tertiary') return 8;
  if (tags.highway === 'service') return 5;
  return 6.5;
}

export interface WoodyPoly extends PolyShape {
  kind: 'forest' | 'scrub' | 'park' | 'recreation';
}

/**
 * Spatial lookup for rules-based landscape placement. Uses exact OSM polygons
 * and line widths, with a coarse grid for road/path proximity checks.
 */
export class LandscapeIndex {
  readonly buildings: PolyShape[] = [];
  readonly water: PolyShape[] = [];
  readonly sports: PolyShape[] = [];
  readonly parking: PolyShape[] = [];
  readonly amphitheatres: PolyShape[] = [];
  readonly lawns: PolyShape[] = [];      // landuse=grass (also tuft candidates)
  readonly parks: PolyShape[] = [];      // leisure=park, recreation_ground (tuft candidates)
  readonly woody: WoodyPoly[] = [];
  readonly roadSegments: SegmentShape[] = [];
  readonly pathSegments: SegmentShape[] = [];
  readonly roads: SegmentShape[] = [];
  readonly boundary: Position2[] = [];
  readonly bounds: BBox = [Infinity, Infinity, -Infinity, -Infinity];
  private readonly grid = new Map<string, SegmentShape[]>();
  private readonly cell = 40;

  constructor(dataset: CampusDataset) {
    const poly = (feature: CampusFeature, rings: PolygonRings): PolyShape => ({
      id: feature.id,
      rings,
      bbox: bboxOfRings(rings),
      area: feature.properties.area_m2 ?? 0,
      tags: feature.properties.tags,
      name: feature.properties.name,
    });
    for (const feature of dataset.features) {
      const cls = feature.properties.class;
      const polys = polygonsOf(feature);
      if (cls === 'campus_boundary' && polys.length > 0) {
        const outer = polys[0][0];
        this.boundary.push(...outer);
        for (const [x, z] of outer) {
          this.bounds[0] = Math.min(this.bounds[0], x);
          this.bounds[1] = Math.min(this.bounds[1], z);
          this.bounds[2] = Math.max(this.bounds[2], x);
          this.bounds[3] = Math.max(this.bounds[3], z);
        }
      } else if (cls === 'building') {
        for (const rings of polys) this.buildings.push(poly(feature, rings));
      } else if (cls === 'water') {
        for (const rings of polys) this.water.push(poly(feature, rings));
      } else if (cls === 'sports') {
        for (const rings of polys) this.sports.push(poly(feature, rings));
      } else if (cls === 'amenity') {
        for (const rings of polys) {
          if (feature.properties.tags.amenity === 'parking') this.parking.push(poly(feature, rings));
          if (feature.properties.tags.amenity === 'theatre') this.amphitheatres.push(poly(feature, rings));
        }
      } else if (cls === 'vegetation') {
        const tags = feature.properties.tags;
        for (const rings of polys) {
          const shape = poly(feature, rings);
          if (tags.natural === 'forest' || tags.natural === 'scrub') {
            this.woody.push({ ...shape, kind: tags.natural });
          } else if (tags.leisure === 'park') {
            this.woody.push({ ...shape, kind: 'park' });
            this.parks.push(shape);
          } else if (tags.landuse === 'grass') {
            this.lawns.push(shape);
          } else {
            this.parks.push(shape);
          }
        }
      } else if (cls === 'road' || cls === 'path') {
        const hw = featureWidth(feature) / 2;
        const road = cls === 'road';
        for (const line of linesOf(feature)) {
          for (let i = 0; i < line.length - 1; i += 1) {
            const [ax, az] = line[i];
            const [bx, bz] = line[i + 1];
            if (Math.hypot(bx - ax, bz - az) < 0.2) continue;
            const seg: SegmentShape = { ax, az, bx, bz, hw, road };
            (road ? this.roadSegments : this.pathSegments).push(seg);
            this.indexSegment(seg);
          }
        }
      }
    }
    // Recreation grounds count as open parkland for tufts and perimeter trees.
    for (const feature of dataset.features) {
      if (feature.properties.class !== 'vegetation') continue;
      if (feature.properties.tags.leisure !== 'recreation_ground') continue;
      for (const rings of polygonsOf(feature)) {
        const shape = poly(feature, rings);
        this.woody.push({ ...shape, kind: 'recreation' });
        this.parks.push(shape);
      }
    }
    // Large sports lawns (cricket, football, golf) can take perimeter trees.
    for (const feature of dataset.features) {
      if (feature.properties.class !== 'sports') continue;
      const sport = feature.properties.tags.sport;
      if (!['soccer', 'cricket', 'golf'].includes(sport ?? '')) continue;
      for (const rings of polygonsOf(feature)) {
        this.woody.push({ ...poly(feature, rings), kind: 'recreation' });
      }
    }
    this.roads.push(...this.roadSegments);
  }

  private segKey(cx: number, cz: number): string { return `${cx},${cz}`; }

  private indexSegment(seg: SegmentShape): void {
    const c = this.cell;
    const minX = Math.floor((Math.min(seg.ax, seg.bx) - seg.hw) / c);
    const maxX = Math.floor((Math.max(seg.ax, seg.bx) + seg.hw) / c);
    const minZ = Math.floor((Math.min(seg.az, seg.bz) - seg.hw) / c);
    const maxZ = Math.floor((Math.max(seg.az, seg.bz) + seg.hw) / c);
    for (let cx = minX; cx <= maxX; cx += 1) {
      for (let cz = minZ; cz <= maxZ; cz += 1) {
        const key = this.segKey(cx, cz);
        const bucket = this.grid.get(key) ?? [];
        bucket.push(seg);
        this.grid.set(key, bucket);
      }
    }
  }

  private segmentsAround(x: number, z: number, radius: number): Set<SegmentShape> {
    const c = this.cell;
    const result = new Set<SegmentShape>();
    const minX = Math.floor((x - radius) / c);
    const maxX = Math.floor((x + radius) / c);
    const minZ = Math.floor((z - radius) / c);
    const maxZ = Math.floor((z + radius) / c);
    for (let cx = minX; cx <= maxX; cx += 1) {
      for (let cz = minZ; cz <= maxZ; cz += 1) {
        for (const seg of this.grid.get(this.segKey(cx, cz)) ?? []) result.add(seg);
      }
    }
    return result;
  }

  /** Signed clearance from road/path surfaces: negative means on the surface. */
  pathClearance(x: number, z: number, road: boolean): number {
    let best = Infinity;
    for (const seg of this.segmentsAround(x, z, 12)) {
      if (seg.road !== road) continue;
      const d = distToSegment(x, z, seg.ax, seg.az, seg.bx, seg.bz) - seg.hw;
      if (d < best) best = d;
    }
    return best;
  }

  nearestPolyDistance(polys: PolyShape[], x: number, z: number, maxReach = Infinity): number {
    let best = Infinity;
    for (const p of polys) {
      const [minX, minZ, maxX, maxZ] = p.bbox;
      const dx = x < minX ? minX - x : x > maxX ? x - maxX : 0;
      const dz = z < minZ ? minZ - z : z > maxZ ? z - maxZ : 0;
      if (Math.hypot(dx, dz) > maxReach || Math.hypot(dx, dz) >= best) continue;
      const d = polyDistance(p, x, z);
      if (d < best) best = d;
    }
    return best;
  }

  pointInAny(polys: PolyShape[], x: number, z: number): boolean {
    for (const p of polys) {
      const [minX, minZ, maxX, maxZ] = p.bbox;
      if (x < minX || x > maxX || z < minZ || z > maxZ) continue;
      if (pointInPoly(p, x, z)) return true;
    }
    return false;
  }

  insideCampus(x: number, z: number): boolean {
    return pointInRing(x, z, this.boundary);
  }
}

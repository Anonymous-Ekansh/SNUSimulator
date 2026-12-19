import type { MobileView } from './mobileView';
import { leafMaterial, sprays, type BranchTip } from './leaves';
import * as THREE from 'three';
import { mergeColored, paintGeometry, type MaterialLibrary } from './materials';
import type { QualityPreset } from './quality';
import type { TreeRequest } from './requests';
import {
  LandscapeIndex,
  framePoint,
  footprintFrame,
  hash2,
  mulberry32,
  pointInPoly,
  polyDistance,
  valueNoise,
  type PolyShape,
} from './spatial';

export type TreeSpecies = 'broadleaf' | 'tall' | 'palm';

export interface ExclusionZone { x: number; z: number; r: number; }

export interface TreeDescriptor {
  id: number;
  x: number;
  z: number;
  species: TreeSpecies;
  height: number;
  crownScale: number;
  yaw: number;
  tint: THREE.Color;
  importance: number;
}

interface SpeciesBuffers {
  near: THREE.InstancedMesh;
  far: THREE.InstancedMesh;
  list: TreeDescriptor[];
  densityCount: number;
}

export interface TreeSystem {
  group: THREE.Group;
  trees: TreeDescriptor[];
  counts: Record<TreeSpecies, number>;
  update(camera: THREE.PerspectiveCamera): void;
  setQuality(preset: QualityPreset): void;
  setDensityVisible: () => void;
}

// ---------------------------------------------------------------------------
// Unit tree geometry. All species are built at unit height (base y = 0, top ~1)
// and unit crown scale, then instanced with (crown, height, crown).
// ---------------------------------------------------------------------------

const BARK = 0x765e49;

function limb(from: [number, number, number], to: [number, number, number], r: number, hex = BARK): THREE.BufferGeometry {
  const dir = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r * 0.65, r, len, 5, 1);
  g.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  g.applyQuaternion(q);
  g.translate(from[0], from[1], from[2]);
  return paintGeometry(g, hex);
}

function cylinder(rTop: number, rBottom: number, height: number, bottomY: number, radial: number, hex: number, x = 0, z = 0): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rTop, rBottom, height, radial, 1);
  g.translate(x, bottomY + height / 2, z);
  return paintGeometry(g, hex);
}

function frond(
  angle: number,
  length: number,
  droop: number,
  hex: number,
  crown: [number, number, number],
  detailed = false,
): THREE.BufferGeometry {
  const steps = detailed ? 22 : 8;
  const pts: { x: number; y: number; w: number }[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    pts.push({
      x: length * t,
      y: 0.26 * t - droop * 1.3 * t * t,
      w:
        (detailed ? 0.004 : 0.033) * Math.pow(Math.sin(Math.PI * Math.min(0.98, 0.04 + t * 0.94)), 0.55) +
        0.002,
    });
  }
  const pos: number[] = [];
  for (let i = 0; i < steps; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    pos.push(a.x, a.y, -a.w, a.x, a.y, a.w, b.x, b.y, b.w, a.x, a.y, -a.w, b.x, b.y, b.w, b.x, b.y, -b.w);
    if (detailed) {
      // Alternating pinnae follow the downward arc of each central rib.
      const t = (i + 0.5) / steps;
      const span = 0.068 * Math.sin(Math.PI * t) ** 0.58;
      for (const side of [-1, 1]) {
        const sweep = span * (0.55 + 0.13 * Math.cos(i * 19 + side));
        const drop = (sweep * (0.26 - droop * 2.6 * t)) / length;
        pos.push(a.x, a.y, 0, b.x, b.y, side * 0.003, a.x + sweep, a.y + drop - span * 0.43, side * span);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  g.rotateY(angle);
  g.translate(crown[0], crown[1], crown[2]);
  return paintGeometry(g, hex);
}

// Estimated visual profiles only. Keep the existing root transforms, crown
// scale and height. A separate seed leaves the campus placement stream intact.
function branchingTree(tall: boolean) {
  const rng = mulberry32(tall ? 451 : 927);
  const tips: BranchTip[] = [];
  const parts = [
    limb([0, 0, 0], [-0.012, 0.16, 0.006], 0.037),
    limb([-0.012, 0.15, 0.006], [0.009, 0.36, -0.004], 0.025),
    limb([0.009, 0.35, -0.004], [-0.016, 0.57, 0.016], 0.018),
    limb([-0.016, 0.56, 0.016], [0.01, 0.85, 0], 0.012),
  ];
  for(let i=0;i<5;i++){
    const a=i*2.4;
    parts.push(limb([0,.079,0],[Math.cos(a)*.085,-.009,Math.sin(a)*.085],.019));
  }
  // Stagger the scaffold branches. Open gaps in the lower crown reveal
  // the structure, with smaller angled shoots at the perimeter.
  for (let i = 0; i < 12; i++) {
    const angle = i * 2.4 + rng() * 0.48;
    const reach = (tall ? 0.121 : 0.368) * (0.68 + 0.32 * rng()) * (1 - 0.68 * (i / 12) ** 2);
    const h = 0.475 + 0.032 * i + rng() * 0.095;
    const fork: BranchTip = [Math.cos(angle) * reach * 0.52, h - 0.105, Math.sin(angle) * reach * 0.52];
    const start = 0.3 + i * 0.033;
    const stem: BranchTip =
      start < 0.36
        ? [0.004, start, 0]
        : start < 0.57
          ? [0.009 - (0.025 * (start - 0.35)) / 0.22, start, -0.004 + (0.02 * (start - 0.35)) / 0.22]
          : [-0.016 + (0.026 * (start - 0.56)) / 0.29, start, 0.016 - (0.016 * (start - 0.56)) / 0.29];
    parts.push(limb(stem, fork, 0.012));
    for (const side of [-1, 1]) {
      const a = angle + side * (0.16 + 0.34 * rng());
      const tip: BranchTip = [Math.cos(a) * reach, h + 0.041 * side, Math.sin(a) * reach];
      parts.push(limb(fork, tip, 0.006));
      tips.push(tip);
    }
    if (i % 3 === 0) tips.push([fork[0], h - 0.025, fork[2]]);
  }
  // Smaller lateral clusters interrupt the silhouette below the canopy.
  const tipCount = tips.length;
  for (let i = 0; i < tipCount; i += 6) {
    const [x, y, z] = tips[i];
    tips.push([x * 1.08, y - 0.052, z * 0.84]);
  }
  return { wood: mergeColored(parts), tips };
}

function palmDetail(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const trunkHex = 0x88745e;
  parts.push(limb([0, 0, 0], [0.018, 0.31, 0], 0.031, trunkHex));
  parts.push(limb([0.018, 0.3, 0], [0.061, 0.62, 0], 0.023, trunkHex));
  parts.push(limb([0.061, 0.61, 0], [0.075, 0.82, 0], 0.018, trunkHex));
  const crown: [number, number, number] = [0.075, 0.81, 0];
  const tones = [0x536339, 0x667346, 0x4b603c, 0x768155];
  for (let i = 0; i < 15; i += 1) {
    const angle = (i / 15) * Math.PI * 2 + (i % 2) * 0.22;
    parts.push(
      frond(angle, 0.4 + (i % 3) * 0.025, 0.18 + (i % 4) * 0.105, tones[i % tones.length], crown, true),
    );
  }
  return mergeColored(parts);
}

function palmSimple(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(cylinder(0.024, 0.034, 0.8, 0, 4, 0x88745e, 0.03, 0));
  const crown: [number, number, number] = [0.03, 0.8, 0];
  for (let i = 0; i < 5; i += 1) {
    parts.push(frond((i / 5) * Math.PI * 2, 0.42, 0.34, i % 2 ? 0x53633c : 0x6b7847, crown));
  }
  return mergeColored(parts);
}

/**
 * Mid-distance broadleaf silhouettes use a handful of irregular leaf masses
 * instead of intersecting flat cards. They retain gaps around the trunk and
 * share one instanced draw per species, so this improves the campus skyline
 * without adding per-tree objects or draw calls.
 */
function clusteredCanopy(tall: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    limb([0, 0, 0], [0.008, 0.25, 0], 0.029),
    limb([0.008, 0.24, 0], [-0.006, 0.51, 0.004], 0.019),
    limb([-0.006, 0.49, 0.004], [0.004, 0.77, 0], 0.012),
  ];
  const clusters: [number, number, number, number][] = tall
    ? [[0, 0.82, 0, 0.17], [-0.1, 0.65, 0.01, 0.16], [0.1, 0.61, -0.04, 0.16], [0, 0.46, 0.03, 0.13]]
    : [[0, 0.72, 0, 0.24], [-0.16, 0.64, 0.02, 0.22], [0.16, 0.65, -0.04, 0.22], [-0.08, 0.53, -0.15, 0.2], [0.09, 0.52, 0.15, 0.2], [0, 0.49, 0, 0.19]];
  const palette = tall
    ? [0x4a6043, 0x536b49, 0x40563c, 0x5d704c]
    : [0x4a603e, 0x566d46, 0x42583a, 0x60764b, 0x4e6640];
  clusters.forEach(([x, y, z, radius], i) => {
    const geometry = new THREE.IcosahedronGeometry(1, 2);
    const position = geometry.attributes.position;
    const base = new THREE.Color(palette[i % palette.length]);
    const colours = new Float32Array(position.count * 3);
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      const px = position.getX(vertex), py = position.getY(vertex), pz = position.getZ(vertex);
      const ripple = 1 + 0.075 * Math.sin(px * 9 + py * 7 + pz * 5 + i * 2.3);
      position.setXYZ(vertex, px * ripple, py * ripple, pz * ripple);
      const variation = 0.88 + 0.14 * Math.max(-0.4, py) + 0.045 * Math.sin(vertex * 12.989 + i * 78.23);
      colours[vertex * 3] = base.r * variation;
      colours[vertex * 3 + 1] = base.g * variation;
      colours[vertex * 3 + 2] = base.b * variation;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    geometry.computeVertexNormals();
    geometry.scale(radius * (tall ? 0.77 : 1.15), radius * (tall ? 1.65 : 0.9), radius * (tall ? 0.77 : 1.15));
    geometry.translate(x, y, z);
    parts.push(geometry);
  });
  return mergeColored(parts);
}

// Apply the same small lean to trunk and crown across all detail levels.
function orientTree(dummy: THREE.Object3D, yaw:number){
  dummy.updateMatrix();
  dummy.matrix.elements[4]+=dummy.scale.y*.052*Math.sin(yaw*3);
  dummy.matrix.elements[6]+=dummy.scale.y*.043*Math.cos(yaw*5);
}

function impostorGeometry(width = 1, detailed = false): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const normals: number[] = [];
  for (const angle of detailed ? [0, Math.PI/3, 2*Math.PI/3] : [0, Math.PI/2]) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const corners: [number, number][] = [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 0], [0.5, 1], [-0.5, 1]];
    const cornerUvs: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
    corners.forEach(([x, y], i) => {
      positions.push(width*x*c, y, -width*x*s);
      const uv = cornerUvs[i];
      uvs.push(((angle===0?0:2)+.01+uv[0]*.98)/3, uv[1]);
      normals.push(x*c, .48, -x*s);
    });
  }
  if (detailed) {
    // A shallow four-sided crown closes the top of the crossed silhouettes.
    for(let i=0;i<4;i++){
      for (const corner of [-1,i+1,i]) {
        const x = corner < 0 ? 0 : Math.cos(corner*Math.PI/2 + Math.PI/4)*Math.SQRT1_2;
        const z = corner < 0 ? 0 : Math.sin(corner*Math.PI/2 + Math.PI/4)*Math.SQRT1_2;
        positions.push(width*x,corner<0 ? .94 : .54,width*z);
        uvs.push(.5 + x*.326,.5+z);
        normals.push(x,.65,z);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return g;
}

// ---------------------------------------------------------------------------
// Deterministic placement from OSM land cover, roads, water and boundary.
// ---------------------------------------------------------------------------

class SpacingGrid {
  private readonly map = new Map<string, [number, number][]>();
  constructor(private readonly cell: number) {}
  tooClose(x: number, z: number, minDist: number): boolean {
    const cx = Math.floor(x / this.cell);
    const cz = Math.floor(z / this.cell);
    const reach = Math.ceil(minDist / this.cell);
    for (let ix = cx - reach; ix <= cx + reach; ix += 1) {
      for (let iz = cz - reach; iz <= cz + reach; iz += 1) {
        for (const [px, pz] of this.map.get(`${ix},${iz}`) ?? []) {
          if (Math.hypot(px - x, pz - z) < minDist) return true;
        }
      }
    }
    return false;
  }
  add(x: number, z: number): void {
    const key = `${Math.floor(x / this.cell)},${Math.floor(z / this.cell)}`;
    const bucket = this.map.get(key) ?? [];
    bucket.push([x, z]);
    this.map.set(key, bucket);
  }
}

function tintFor(rand: () => number, flowering: boolean): THREE.Color {
  if (flowering) {
    return rand() < 0.6
      ? new THREE.Color(1.49, 0.88, 0.65) // Gulmohar-like orange
      : new THREE.Color(1.22, 1.09, 0.68); // Amaltas-like yellow
  }
  const v = 0.82 + rand() * 0.28;
  return new THREE.Color(v * (0.93 + rand() * 0.13), v, v * (0.88 + rand() * 0.12));
}

function pickSpecies(rand: () => number, weights: [number, number, number]): TreeSpecies {
  const r = rand();
  if (r < weights[0]) return 'broadleaf';
  if (r < weights[0] + weights[1]) return 'tall';
  return 'palm';
}

export function planTrees(
  index: LandscapeIndex,
  requests: TreeRequest[],
  exclusions: ExclusionZone[],
): TreeDescriptor[] {
  const trees: TreeDescriptor[] = [];
  const spacing = new SpacingGrid(8);
  const rand = mulberry32(20261217);
  let nextId = 1;

  const inExclusion = (x: number, z: number): boolean => {
    for (const zone of exclusions) {
      const dx = x - zone.x;
      const dz = z - zone.z;
      if (dx * dx + dz * dz < zone.r * zone.r) return true;
    }
    return false;
  };

  const pushTree = (
    x: number, z: number, species: TreeSpecies, height: number, importance: number,
    opts: { floweringChance?: number; crownFactor?: number; fixedFlowering?: boolean } = {},
  ): void => {
    const flowering = opts.fixedFlowering ?? (species === 'broadleaf' && rand() < (opts.floweringChance ?? 0.05));
    const crownFactor = opts.crownFactor ?? (species === 'broadleaf'
      ? 0.6 + rand() * 0.18
      : species === 'tall' ? 0.36 + rand() * 0.12 : 0.56 + rand() * 0.16);
    trees.push({
      id: nextId++,
      x, z, species,
      height,
      crownScale: height * crownFactor,
      yaw: rand() * Math.PI * 2,
      tint: tintFor(rand, flowering),
      importance,
    });
    spacing.add(x, z);
  };

  interface ClearOptions {
    building?: number; path?: number; road?: number; water?: number; sport?: number; parking?: number;
    spacing?: number; skipExclusion?: boolean; ignoreSport?: boolean;
  }
  const clear = (x: number, z: number, o: ClearOptions): boolean => {
    if (!o.skipExclusion && inExclusion(x, z)) return false;
    if (o.spacing && spacing.tooClose(x, z, o.spacing)) return false;
    const pathMargin = o.path ?? 1.2;
    if (pathMargin > 0 && index.pathClearance(x, z, false) < pathMargin) return false;
    const roadMargin = o.road ?? 2.0;
    if (roadMargin > 0 && index.pathClearance(x, z, true) < roadMargin) return false;
    const buildingMargin = o.building ?? 5.0;
    if (buildingMargin > 0 && index.nearestPolyDistance(index.buildings, x, z, buildingMargin) <= buildingMargin) return false;
    const waterMargin = o.water ?? 2.5;
    if (waterMargin > 0 && index.nearestPolyDistance(index.water, x, z, waterMargin) <= waterMargin) return false;
    if (!o.ignoreSport) {
      // Keep playing surfaces and their run-offs clear; perimeter belts sit outside.
      const sportMargin = o.sport ?? 6.0;
      if (sportMargin > 0 && index.nearestPolyDistance(index.sports, x, z, sportMargin) <= sportMargin) return false;
    }
    const parkingMargin = o.parking ?? 1.5;
    if (parkingMargin > 0 && index.nearestPolyDistance(index.parking, x, z, parkingMargin) <= parkingMargin) return false;
    return true;
  };

  // 1. Landmark / photo-based tree requests (library forecourt, courtyards, vistas).
  // Requests must still respect playing fields, buildings and paths so a
  // supplied coordinate cannot place a tree on a pitch or through a wall.
  const requestBlocked = (x: number, z: number): boolean => {
    for (const sport of index.sports) {
      if (polyDistance(sport, x, z) <= 2.5) return true;
    }
    for (const poly of index.woody) {
      if (poly.kind === 'recreation' && polyDistance(poly, x, z) <= 3.0) return true;
    }
    if (index.nearestPolyDistance(index.buildings, x, z, 1.4) <= 1.4) return true;
    if (index.pathClearance(x, z, false) < 0.7) return true;
    if (index.pathClearance(x, z, true) < 1.2) return true;
    return false;
  };
  for (const req of requests) {
    if (requestBlocked(req.x, req.z)) continue;
    const species = req.species ?? 'broadleaf';
    const defaultCrown = species === 'broadleaf' ? (req.height < 6 ? 0.82 : 0.62) : 0.5;
    pushTree(
      req.x, req.z, species, req.height, req.importance ?? 9,
      {
        crownFactor: req.crownScale !== undefined ? req.crownScale / req.height : defaultCrown,
        fixedFlowering: req.flowering ?? false,
      },
    );
  }

  // 2. Woody land cover: forest, scrub, parks and recreation grounds.
  for (const poly of index.woody) {
    if (poly.kind === 'recreation') {
      // Perimeter belt only so playing fields and open grounds stay clear.
      const ring = poly.rings[0];
      for (let i = 0; i < ring.length - 1; i += 1) {
        const [ax, az] = ring[i];
        const [bx, bz] = ring[i + 1];
        const dx = bx - ax;
        const dz = bz - az;
        const len = Math.hypot(dx, dz);
        if (len < 4) continue;
        const ex = dx / len;
        const ez = dz / len;
        const count = Math.max(1, Math.floor(len / 15));
        for (let k = 0; k < count; k += 1) {
          const t = (k + 0.5) / count;
          const px = ax + dx * t;
          const pz = az + dz * t;
          const nx = ez;
          const nz = -ex;
          // Pick the outward side and step 4-10 m outside the field boundary.
          let side = 1;
          if (pointInPoly(poly, px + nx * 6, pz + nz * 6)) side = -1;
          const off = 4 + rand() * 6;
          const x = px + nx * off * side + (rand() - 0.5) * 3;
          const z = pz + nz * off * side + (rand() - 0.5) * 3;
          if (pointInPoly(poly, x, z)) continue;
          if (rand() > 0.7) continue;
          if (!clear(x, z, { spacing: 7.5, building: 6, path: 2.2, road: 2.6, water: 3, ignoreSport: true })) continue;
          const species = pickSpecies(rand, [0.72, 0.2, 0.08]);
          const height = species === 'palm' ? 6 + rand() * 3 : 6.5 + rand() * 4.5;
          pushTree(x, z, species, height, 5, { floweringChance: 0.08 });
        }
      }
      continue;
    }
    const [minX, minZ, maxX, maxZ] = poly.bbox;
    if (poly.kind === 'park' && poly.area < 9000) {
      // Small formal parks keep the central lawn open; trees hug the edge.
      const ring = poly.rings[0];
      for (let i = 0; i < ring.length - 1; i += 1) {
        const [ax, az] = ring[i];
        const [bx, bz] = ring[i + 1];
        const dx = bx - ax;
        const dz = bz - az;
        const len = Math.hypot(dx, dz);
        if (len < 4) continue;
        const ex = dx / len;
        const ez = dz / len;
        const count = Math.max(1, Math.floor(len / 12));
        for (let k = 0; k < count; k += 1) {
          const t = (k + 0.5) / count;
          const px = ax + dx * t;
          const pz = az + dz * t;
          const nx = ez;
          const nz = -ex;
          let side = 1;
          if (!pointInPoly(poly, px + nx * 6, pz + nz * 6)) side = -1;
          const off = 3 + rand() * 7;
          const x = px + nx * off * side + (rand() - 0.5) * 2;
          const z = pz + nz * off * side + (rand() - 0.5) * 2;
          if (!pointInPoly(poly, x, z)) continue;
          if (rand() > 0.56) continue;
          if (!clear(x, z, { spacing: 7, building: 6 })) continue;
          const species = pickSpecies(rand, [0.66, 0.2, 0.14]);
          pushTree(x, z, species, species === 'palm' ? 6 + rand() * 2.5 : 6.5 + rand() * 3.5, 5, { floweringChance: 0.1 });
        }
      }
      continue;
    }
    const config = poly.kind === 'forest'
      ? { cell: 7.2, clump: 26, clumpMin: 0.28, accept: 0.8, spacing: 4.4, weights: [0.55, 0.33, 0.12] as [number, number, number], minH: 7, maxH: 12.5, flower: 0.03 }
      : poly.kind === 'scrub'
        ? { cell: 10, clump: 30, clumpMin: 0.55, accept: 0.55, spacing: 6.5, weights: [0.6, 0.25, 0.15] as [number, number, number], minH: 4.5, maxH: 8.5, flower: 0.05 }
        : { cell: 9, clump: 34, clumpMin: 0.47, accept: 0.65, spacing: 5.6, weights: [0.62, 0.22, 0.16] as [number, number, number], minH: 6.5, maxH: 11.5, flower: 0.07 };
    for (let x0 = minX; x0 < maxX; x0 += config.cell) {
      for (let z0 = minZ; z0 < maxZ; z0 += config.cell) {
        const x = x0 + (0.5 + (rand() - 0.5) * 0.86) * config.cell;
        const z = z0 + (0.5 + (rand() - 0.5) * 0.86) * config.cell;
        if (!pointInPoly(poly, x, z)) continue;
        if (valueNoise(x / config.clump, z / config.clump, poly.kind.length) < config.clumpMin) continue;
        if (rand() > config.accept) continue;
        if (!clear(x, z, { spacing: config.spacing, building: poly.kind === 'forest' ? 6 : 7, path: poly.kind === 'park' ? 1.6 : 2.2, road: 2.6, water: 3 })) continue;
        const species = pickSpecies(rand, config.weights);
        const height = config.minH + rand() * (config.maxH - config.minH);
        pushTree(x, z, species, height, poly.kind === 'forest' ? 4 : 5, { floweringChance: config.flower });
      }
    }
  }

  // 3. Roadside tree lines along OSM service roads.
  for (const seg of index.roadSegments) {
    const dx = seg.bx - seg.ax;
    const dz = seg.bz - seg.az;
    const len = Math.hypot(dx, dz);
    if (len < 10) continue;
    const ex = dx / len;
    const ez = dz / len;
    const count = Math.max(1, Math.round(len / 9));
    const sideBase = hash2(Math.round(seg.ax), Math.round(seg.az), 3) > 0.5 ? 1 : -1;
    for (let k = 0; k < count; k += 1) {
      const t = (k + 0.5) / count;
      const side = sideBase * (k % 2 === 0 ? 1 : -1);
      const off = seg.hw + 1.9 + rand() * 1.3;
      const x = seg.ax + dx * t + ez * off * side + (rand() - 0.5) * 2.4;
      const z = seg.az + dz * t - ex * off * side + (rand() - 0.5) * 2.4;
      if (rand() > 0.88) continue;
      if (!clear(x, z, { spacing: 5.6, building: 5.5, path: 1.2, road: 0.8, water: 2.5 })) continue;
      const species = pickSpecies(rand, [0.62, 0.3, 0.08]);
      const height = species === 'palm' ? 7 + rand() * 3.5 : species === 'tall' ? 9 + rand() * 4.5 : 7.5 + rand() * 4;
      pushTree(x, z, species, height, 7, { floweringChance: 0.12 });
    }
  }

  // 4. Shoreline trees around the lake and ponds (reeds are handled in props).
  for (const poly of index.water) {
    let cx = 0; let cz = 0;
    const ring = poly.rings[0];
    for (let i = 0; i < ring.length - 1; i += 1) { cx += ring[i][0]; cz += ring[i][1]; }
    cx /= Math.max(1, ring.length - 1);
    cz /= Math.max(1, ring.length - 1);
    for (let i = 0; i < ring.length - 1; i += 1) {
      const [ax, az] = ring[i];
      const [bx, bz] = ring[i + 1];
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len < 3) continue;
      const count = Math.max(1, Math.floor(len / 9));
      for (let k = 0; k < count; k += 1) {
        const t = (k + 0.5) / count;
        const px = ax + dx * t;
        const pz = az + dz * t;
        let ox = px - cx;
        let oz = pz - cz;
        const olen = Math.hypot(ox, oz) || 1;
        ox /= olen; oz /= olen;
        const off = 6 + rand() * 11;
        const x = px + ox * off + (rand() - 0.5) * 4;
        const z = pz + oz * off + (rand() - 0.5) * 4;
        if (rand() > 0.48) continue;
        if (!clear(x, z, { spacing: 5.2, building: 6, path: 1.6, road: 2.4, water: 4.5 })) continue;
        const species = pickSpecies(rand, [0.58, 0.1, 0.32]);
        const height = species === 'palm' ? 6.5 + rand() * 3.5 : 6.5 + rand() * 4.5;
        pushTree(x, z, species, height, 6, { floweringChance: 0.08 });
      }
    }
  }

  // 5. Open lawn edges: trees stay near the perimeter so lawns remain open.
  for (const poly of index.lawns) {
    if (poly.area < 320) continue;
    const ring = poly.rings[0];
    for (let i = 0; i < ring.length - 1; i += 1) {
      const [ax, az] = ring[i];
      const [bx, bz] = ring[i + 1];
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len < 5) continue;
      const ex = dx / len;
      const ez = dz / len;
      const count = Math.max(1, Math.floor(len / 14));
      for (let k = 0; k < count; k += 1) {
        const t = (k + 0.5) / count;
        const px = ax + dx * t;
        const pz = az + dz * t;
        const nx = ez;
        const nz = -ex;
        let side = 1;
        if (!pointInPoly(poly, px + nx * 5, pz + nz * 5)) side = -1;
        const off = 3.5 + rand() * 4.5;
        const x = px + nx * off * side + (rand() - 0.5) * 2.2;
        const z = pz + nz * off * side + (rand() - 0.5) * 2.2;
        if (!pointInPoly(poly, x, z)) continue;
        if (rand() > 0.42) continue;
        if (!clear(x, z, { spacing: 5.8, building: 6 })) continue;
        const species = pickSpecies(rand, [0.7, 0.15, 0.15]);
        const height = species === 'palm' ? 6 + rand() * 3 : 6.5 + rand() * 4;
        pushTree(x, z, species, height, 6, { floweringChance: 0.1, crownFactor: species === 'broadleaf' ? 0.64 + rand() * 0.14 : undefined });
      }
    }
  }

  // 6. Campus boundary green belt, kept inside the OSM boundary.
  const boundary = index.boundary;
  for (let i = 0; i < boundary.length - 1; i += 1) {
    const [ax, az] = boundary[i];
    const [bx, bz] = boundary[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 6) continue;
    const ex = dx / len;
    const ez = dz / len;
    const count = Math.max(1, Math.floor(len / 12));
    for (let k = 0; k < count; k += 1) {
      const t = (k + 0.5) / count;
      const px = ax + dx * t;
      const pz = az + dz * t;
      const nx = ez;
      const nz = -ex;
      let side = 1;
      if (!index.insideCampus(px + nx * 22, pz + nz * 22)) side = -1;
      const off = 9 + rand() * 14;
      const x = px + nx * off * side + (rand() - 0.5) * 4;
      const z = pz + nz * off * side + (rand() - 0.5) * 4;
      if (!index.insideCampus(x, z)) continue;
      if (rand() > 0.55) continue;
      if (!clear(x, z, { spacing: 6.2, building: 6, path: 1.4, road: 1.6, water: 2.5, sport: 2 })) continue;
      const species = pickSpecies(rand, [0.48, 0.46, 0.06]);
      const height = species === 'tall' ? 9.5 + rand() * 4.5 : species === 'palm' ? 7 + rand() * 3 : 8 + rand() * 4;
      pushTree(x, z, species, height, 6, { floweringChance: 0.08 });
    }
  }

  trees.sort((a, b) => b.importance - a.importance || a.id - b.id);
  return trees;
}

// ---------------------------------------------------------------------------
// Instanced LOD renderer: detailed near mesh, simplified far mesh, billboard impostor.
// ---------------------------------------------------------------------------

export function createTreeSystem(trees: TreeDescriptor[], materials: MaterialLibrary, shadeRoots: (trees: TreeDescriptor[]) => void, view?:MobileView): TreeSystem {
  const group = new THREE.Group();
  group.name = 'environment-trees';

  const broadleaf = branchingTree(false);
  const tall = branchingTree(true);
  const detailGeo: Record<TreeSpecies, THREE.BufferGeometry> = {
    broadleaf: broadleaf.wood,
    tall: tall.wood,
    palm: palmDetail(),
  };
  const simpleGeo: Record<TreeSpecies, THREE.BufferGeometry> = {
    broadleaf: clusteredCanopy(false),
    tall: clusteredCanopy(true),
    palm: palmSimple(),
  };
  const counts: Record<TreeSpecies, number> = { broadleaf: 0, tall: 0, palm: 0 };
  for (const tree of trees) counts[tree.species] += 1;

  const speciesList: Record<TreeSpecies, TreeDescriptor[]> = { broadleaf: [], tall: [], palm: [] };
  for (const tree of trees) speciesList[tree.species].push(tree);

  const leaf = leafMaterial();
  const bark = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  bark.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vWood;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vWood = position;');
    shader.fragmentShader = 'varying vec3 vWood;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
      float visibility = 1. - smoothstep(.001, .009, fwidth(vWood.x)+fwidth(vWood.z));
      if (vColor.r > vColor.g) {
        float grain = sin(vWood.x*960. + vWood.z*560. + 2.*sin(vWood.y*29.));
        float ridge = sin(410. * vWood.z - vWood.x*740. + sin(vWood.y*61.));
        diffuseColor.rgb *= (.75+.25*smoothstep(0.,.12,vWood.y)) *
          (1.+visibility*(.16*grain+.13*ridge));
      }`);
  };
  const crowns = {
    broadleaf: sprays(broadleaf.tips, leaf, counts.broadleaf, false),
    tall: sprays(tall.tips, leaf, counts.tall, true),
    palm: null,
  };
  group.add(crowns.broadleaf, crowns.tall);
  const nearDummy = new THREE.Object3D();
  const farDummy = new THREE.Object3D();
  const impDummy = new THREE.Object3D();
  const white = new THREE.Color(1, 1, 1);

  const buffers: Record<TreeSpecies, SpeciesBuffers> = {} as Record<TreeSpecies, SpeciesBuffers>;
  for (const species of ['broadleaf', 'tall', 'palm'] as TreeSpecies[]) {
    const max = counts[species];
    const near = new THREE.InstancedMesh(detailGeo[species], bark, Math.max(1, max));
    near.name = `trees-${species}-detail`;
    near.castShadow = true;
    near.receiveShadow = true;
    near.frustumCulled = false;
    near.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    near.setColorAt(0, white);
    const far = new THREE.InstancedMesh(simpleGeo[species], bark, Math.max(1, max));
    far.name = `trees-${species}-simple`;
    far.castShadow = !view;
    far.receiveShadow = false;
    far.frustumCulled = false;
    far.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    far.setColorAt(0, white);
    group.add(near, far);
    buffers[species] = { near, far, list: speciesList[species], densityCount: Math.ceil(max * 0.8) };
  }

  const impostorCapacity = Math.max(1, counts.broadleaf + counts.tall);
  const impostor = new THREE.InstancedMesh(impostorGeometry(), materials.impostor, impostorCapacity);
  impostor.name = 'trees-impostors';
  impostor.castShadow = false;
  impostor.receiveShadow = false;
  impostor.frustumCulled = false;
  impostor.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  impostor.setColorAt(0, white);
  group.add(impostor);

  for (const species of ['broadleaf', 'tall', 'palm'] as TreeSpecies[]) {
    buffers[species].near.count = 0;
    buffers[species].far.count = 0;
    buffers[species].near.visible = false;
    buffers[species].far.visible = false;
  }
  impostor.count = 0;
  impostor.visible = false;

  let preset: QualityPreset | null = null;
  let lastX = Infinity; let lastY = Infinity; let lastZ = Infinity;
  let dirty = true;
  let revision=0;

  function rebuild(camera: THREE.PerspectiveCamera): void {
    if (!preset) return;
    const camX = camera.position.x;
    const camY = camera.position.y;
    const camZ = camera.position.z;
    const useImpostor = preset.impostors && camY < 45;
    const detailR2 = Math.max(0, preset.treeDetailRadius ** 2 - camY ** 2);
    const impR2 = preset.impostorDistance * preset.impostorDistance;
    let impCount = 0;

    for (const species of ['broadleaf', 'tall', 'palm'] as TreeSpecies[]) {
      const buf = buffers[species];
      const list = buf.list;
      const leaves = crowns[species];
      if (leaves) leaves.count = 0;
      let n = 0; let f = 0;
      for (let idx = 0; idx < buf.densityCount; idx += 1) {
        const t = list[idx];
        if (!t) break;
        if(view && !view.includes(t.x,t.height*.5,t.z)) continue;
        const dx = t.x - camX;
        const dz = t.z - camZ;
        const d2 = dx * dx + dz * dz;
        if (d2 < detailR2) {
          nearDummy.position.set(t.x, 0.04, t.z);
          nearDummy.rotation.set(0, t.yaw, 0);
          nearDummy.scale.set(t.crownScale, t.height, t.crownScale);
          orientTree(nearDummy,t.yaw);
          if (leaves) {
            leaves.setColorAt(leaves.count, t.tint);
            leaves.setMatrixAt(leaves.count++, nearDummy.matrix);
          }
          buf.near.setMatrixAt(n, nearDummy.matrix);
          buf.near.setColorAt(n, species === 'palm' ? t.tint : white);
          n += 1;
        } else if (useImpostor && species !== 'palm' && d2 > impR2) {
          impDummy.position.set(t.x, 0.04, t.z);
          impDummy.rotation.set(0, t.yaw, 0);
          const span = t.crownScale * (species === 'tall' ? .49 : .98);
          impDummy.scale.set(span,t.height,span);
          orientTree(impDummy,t.yaw);
          impostor.setMatrixAt(impCount, impDummy.matrix);
          impostor.setColorAt(impCount, t.tint);
          impCount += 1;
        } else {
          farDummy.position.set(t.x, 0.04, t.z);
          farDummy.rotation.set(0, t.yaw, 0);
          farDummy.scale.set(t.crownScale, t.height, t.crownScale);
          orientTree(farDummy,t.yaw);
          buf.far.setMatrixAt(f, farDummy.matrix);
          buf.far.setColorAt(f, t.tint);
          f += 1;
        }
      }
      if (leaves) {
        leaves.visible = leaves.count > 0;
        leaves.instanceMatrix.needsUpdate = true;
        if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
      }
      buf.near.count = n;
      buf.far.count = f;
      buf.near.visible = n > 0;
      buf.far.visible = f > 0;
      buf.near.instanceMatrix.needsUpdate = true;
      buf.far.instanceMatrix.needsUpdate = true;
      if (buf.near.instanceColor) buf.near.instanceColor.needsUpdate = true;
      if (buf.far.instanceColor) buf.far.instanceColor.needsUpdate = true;
    }
    impostor.count = impCount;
    impostor.visible = impCount > 0;
    impostor.instanceMatrix.needsUpdate = true;
    if (impostor.instanceColor) impostor.instanceColor.needsUpdate = true;
    lastX = camX; lastY = camY; lastZ = camZ;
    dirty = false;
  }

  let latestCamera: THREE.PerspectiveCamera | null = null;

  function update(camera: THREE.PerspectiveCamera): void {
    latestCamera = camera;
    const dx = camera.position.x - lastX;
    const dy = camera.position.y - lastY;
    const dz = camera.position.z - lastZ;
    if (dirty || (view && view.revision!==revision) || dx * dx + dz * dz > 144 || Math.abs(dy) > 6) {
      revision=view?.revision??0;
      rebuild(camera);
    }
  }

  function setQuality(next: QualityPreset): void {
    if (preset === next) return;
    preset = next;
    for (const species of ['broadleaf', 'tall', 'palm'] as TreeSpecies[]) {
      buffers[species].densityCount = Math.max(1, Math.ceil(buffers[species].list.length * next.treeDensity));
    }
    shadeRoots(Object.values(buffers).flatMap(buf => buf.list.slice(0, buf.densityCount)));
    dirty = true;
    if (latestCamera) rebuild(latestCamera);
  }

  return {
    group,
    trees,
    counts,
    update,
    setQuality,
    setDensityVisible: () => { dirty = true; },
  };
}

// Re-export helpers that other environment modules need for photo-based requests.
export { footprintFrame, framePoint, polyDistance, type PolyShape };

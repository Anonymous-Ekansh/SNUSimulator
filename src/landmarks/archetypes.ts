import { wallApproach, type LandscapeRequests } from '../environment/requests';
import { diningHall } from './dining';
import { buildAcademicBlocks } from './academic';
import { buildResearchBlock } from './researchBlock';
import * as THREE from 'three';
import type { CampusDataset, Position2 } from '../data/types';
import {
  DetailInstancer,
  centroidOf,
  extrudeRings,
  mergeParts,
  scaledRingOffset,
  wallBox,
  wallSegments,
  windowMatrix,
  type LandmarkMaterials,
  type WallSegment,
} from './facadeKit';

export interface BlockSpec {
  featureId: string;
  name: string | null;
  ring: Position2[];
  levels: number;
  /** Point the main entrance faces (e.g. the campus core). */
  anchor?: Position2;
  style?: 'academic' | 'management' | 'annexe' | 'dining';
}

function placeBox(bucket: THREE.BufferGeometry[], x: number, yCentre: number, z: number, yaw: number, w: number, h: number, d: number): void {
  const geo = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Matrix4().makeRotationY(yaw);
  m.setPosition(x, yCentre, z);
  geo.applyMatrix4(m);
  geo.deleteAttribute('uv');
  bucket.push(geo);
}

function pickEntranceWall(walls: WallSegment[], anchor: Position2 | undefined, lengthBias: number): WallSegment {
  if (!anchor) return walls.reduce((best, w) => (w.length > best.length ? w : best), walls[0]);
  return walls.reduce((best, w) => {
    const d = Math.hypot(w.midpoint[0] - anchor[0], w.midpoint[1] - anchor[1]) - w.length * lengthBias;
    const bestD = Math.hypot(best.midpoint[0] - anchor[0], best.midpoint[1] - anchor[1]) - best.length * lengthBias;
    return d < bestD ? w : best;
  }, walls[0]);
}

interface Buckets {
  cream: THREE.BufferGeometry[];
  trim: THREE.BufferGeometry[];
  brick: THREE.BufferGeometry[];
  roof: THREE.BufferGeometry[];
  metal: THREE.BufferGeometry[];
}

function newBuckets(): Buckets {
  return { cream: [], trim: [], brick: [], roof: [], metal: [] };
}

function emitBuckets(group: THREE.Group, name: string, buckets: Buckets, materials: LandmarkMaterials): void {
  const map: Record<keyof Buckets, THREE.Material> = {
    cream: materials.cream,
    trim: materials.creamTrim,
    brick: materials.brick,
    roof: materials.roofDark,
    metal: materials.metalShell,
  };
  for (const key of Object.keys(buckets) as (keyof Buckets)[]) {
    if (buckets[key].length === 0) continue;
    const mesh = new THREE.Mesh(mergeParts(buckets[key]), map[key]);
    mesh.name = `${name}-${key}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

function buildInstitutionalBlock(
  spec: BlockSpec,
  buckets: Buckets,
  windows: DetailInstancer,
  requests: LandscapeRequests,
): void {
  const rawRing = spec.ring;
  const ring = rawRing[0][0] === rawRing[rawRing.length - 1][0] && rawRing[0][1] === rawRing[rawRing.length - 1][1]
    ? rawRing
    : [...rawRing, rawRing[0]];
  const centre = centroidOf(ring);
  const levels = Math.max(2, Math.round(spec.levels));
  const floorHeight = spec.style === 'dining' ? 4.2 : 3.75;
  const wallHeight = levels * floorHeight;
  const parapet = 1.0;
  const topY = wallHeight + parapet;
  const walls = wallSegments(ring, centre);
  const baySpacing = spec.style === 'management' ? 4.4 : spec.style === 'annexe' ? 4.0 : 3.8;
  const entranceWall = pickEntranceWall(walls, spec.anchor, 0.03);
  requests.entrances.set(spec.featureId,[wallApproach(entranceWall)]);
  const entranceAlong = entranceWall.length * 0.5;
  const eX = entranceWall.ax + entranceWall.dx * entranceAlong;
  const eZ = entranceWall.az + entranceWall.dz * entranceAlong;
  const ex = entranceWall.nx;
  const ez = entranceWall.nz;
  const eYaw = entranceWall.yaw;

  // Body.
  buckets.cream.push(extrudeRings([[...ring]], topY));
  // Plinth / brick base course.
  const baseH = spec.style === 'dining' ? 2.3 : 1.1;
  buckets.brick.push(extrudeRings(scaledRingOffset(ring, centre, 0.12), baseH));
  // Parapet coping and floor bands.
  buckets.trim.push(extrudeRings(scaledRingOffset(ring, centre, 0.3), 0.34, topY - 0.08));
  buckets.trim.push(extrudeRings(scaledRingOffset(ring, centre, 0.2), 0.22, wallHeight + 0.0));
  for (let floor = 1; floor < levels; floor += 1) {
    buckets.trim.push(extrudeRings(scaledRingOffset(ring, centre, 0.16), 0.18, floor * floorHeight - 0.09));
  }
  // Flat roof and service equipment.
  buckets.roof.push(extrudeRings(scaledRingOffset(ring, centre, -0.3), 0.16, wallHeight));
  const roofY = wallHeight + 1.1;
  const serviceCount = spec.style === 'annexe' ? 3 : 2;
  for (let i = 0; i < serviceCount; i += 1) {
    const ox = centre[0] + (i === 0 ? 9 : i === 1 ? -11 : 2);
    const oz = centre[1] + (i === 0 ? -5 : i === 1 ? 6 : 12);
    placeBox(buckets.roof, ox, roofY, oz, 0.15 * i, 5.5, 2.2, 4.0);
  }

  // Tall glazed stair / atrium bay on the entrance façade.
  const atriumOffset = spec.style === 'academic' ? -0.28 : 0;
  const atriumAlong = entranceAlong + entranceWall.length * atriumOffset;
  const atriumWidth = spec.style === 'management' ? 11 : 4.2;
  windows.add(windowMatrix(entranceWall, atriumAlong, baseH, atriumWidth, wallHeight - baseH - 0.6, 0.06));
  // Vertical mullions across the atrium / stair glazing.
  for (let m = -1; m <= 1; m += 1) {
    if (spec.style === 'academic' && Math.abs(m) < 1) continue;
    const along = atriumAlong + (m * atriumWidth) / 3;
    buckets.trim.push(wallBox(entranceWall, along, baseH + (wallHeight - baseH) / 2, 0.22, 0.3, wallHeight - baseH - 0.4, 0));
  }

  // Entrance portal: projecting canopy, brick surround, steps, glazed doors.
  const portalWidth = spec.style === 'dining' ? 7 : spec.style === 'management' ? 8 : 4.6;
  const px = entranceWall.ax + entranceWall.dx * entranceAlong;
  const pz = entranceWall.az + entranceWall.dz * entranceAlong;
  placeBox(buckets.brick, px + ex * 0.45, baseH / 2, pz + ez * 0.45, eYaw, portalWidth + 1.2, baseH, 0.75);
  placeBox(buckets.trim, px + ex * 1.9, baseH + 2.75, pz + ez * 1.9, eYaw, portalWidth + 2.6, 0.38, 3.8);
  for (const side of [-1, 1]) {
    const along = entranceAlong + side * (portalWidth / 2 + 0.8);
    const cx = entranceWall.ax + entranceWall.dx * along + ex * 3.4;
    const cz = entranceWall.az + entranceWall.dz * along + ez * 3.4;
    placeBox(buckets.trim, cx, (baseH + 2.75) / 2, cz, eYaw, 0.45, baseH + 2.75, 0.45);
  }
  for (let s = 0; s < 2; s += 1) {
    placeBox(buckets.trim, px + ex * (0.95 + s * 0.45), 0.11 - s * 0.03, pz + ez * (0.95 + s * 0.45), eYaw, portalWidth + 0.8, 0.22, 0.5);
  }
  const shifted: WallSegment = { ...entranceWall, ax: px - entranceWall.dx * entranceAlong, az: pz - entranceWall.dz * entranceAlong };
  windows.add(windowMatrix(shifted, entranceAlong, 0.3, portalWidth - 1.4, baseH + 2.1, 0.09));

  // Punched window grid on every wall.
  for (const wall of walls) {
    if (wall.length < 6) continue;
    const margin = 1.6;
    const usable = wall.length - margin * 2;
    const bays = Math.max(1, Math.floor(usable / baySpacing));
    const step = usable / bays;
    // Brick piers dividing the bays on the plinth.
    for (let b = 0; b <= bays; b += 1) {
      const along = margin + b * step;
      buckets.brick.push(wallBox(wall, along, baseH / 2, 0.28, 0.55, baseH, 0.1));
    }
    for (let b = 0; b < bays; b += 1) {
      const along = margin + (b + 0.5) * step;
      const wx = wall.ax + wall.dx * along;
      const wz = wall.az + wall.dz * along;
      const inAtrium = Math.abs(along - atriumAlong) < atriumWidth / 2 + 0.9
        && Math.abs(wall.nx - ex) + Math.abs(wall.nz - ez) < 0.4;
      const inPortal = Math.hypot(wx - eX, wz - eZ) < portalWidth / 2 + 1.2
        && (wall.nx * ex + wall.nz * ez) > 0.5;
      if (inAtrium || inPortal) continue;
      if (spec.style === 'dining') {
        // Broad horizontal glazing bands typical of a dining pavilion upper storey.
        const winW = Math.min(step * 0.78, 3.1);
        windows.add(windowMatrix(wall, along, baseH + 1.0, winW, 2.2, 0.06));
        buckets.trim.push(wallBox(wall, along, baseH + 3.55, 0.24, winW + 0.3, 0.16, 0.02));
      } else {
        const winW = Math.min(step * 0.52, 1.95);
        for (let floor = 0; floor < levels; floor += 1) {
          const isGround = floor === 0;
          const winH = isGround ? Math.min(2.0, floorHeight - 1.8) : Math.min(2.05, floorHeight - 1.5);
          const y = floor * floorHeight + (isGround ? baseH + 0.35 : 0.95);
          windows.add(windowMatrix(wall, along, y, winW, winH, 0.06));
        }
      }
    }
  }
}

export function buildCampusArchetypes(
  specs: BlockSpec[],
  materials: LandmarkMaterials,
  windows: DetailInstancer,
  dataset: CampusDataset,
  vertexProps: THREE.MeshStandardMaterial,
  requests: LandscapeRequests,
) {
  const group = new THREE.Group();
  group.name = 'landmark-archetypes';
  const replacedIds: string[] = [];
  const institutional = newBuckets();
  const dining = newBuckets();
  const academic = buildAcademicBlocks(specs, materials, group, dataset, vertexProps, requests);
  replacedIds.push(...academic);
  for (const spec of specs) {
    if (academic.has(spec.featureId)) continue;
    // Research Annexe (R Block): dedicated photo-estimated design.
    if (spec.name === 'Research Annexe') {
      const research = buildResearchBlock(spec.ring, materials, vertexProps, wall => requests.entrances.set(spec.featureId,[wallApproach(wall)]));
      if (research) {
        group.add(research);
        replacedIds.push(spec.featureId);
        continue;
      }
    }
    replacedIds.push(spec.featureId);
    if (spec.style === 'dining') {
      const hall = diningHall(spec, vertexProps, requests);
      if (hall) group.add(hall);
      else buildInstitutionalBlock(spec, dining, windows, requests);
    } else buildInstitutionalBlock(spec, institutional, windows, requests);
  }
  emitBuckets(group, 'campus-institutional', institutional, materials);
  emitBuckets(group, 'campus-dining', dining, materials);
  return { group, replacedIds };
}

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
  // Deep projecting eave cornice with a row of dentils under the parapet.
  buckets.trim.push(extrudeRings(scaledRingOffset(ring, centre, 0.86), 0.32, topY - 0.5));
  buckets.trim.push(extrudeRings(scaledRingOffset(ring, centre, 0.58), 0.2, topY - 0.72));
  for (const wall of walls) {
    if (wall.length < 6) continue;
    const dentils = Math.floor((wall.length - 1.0) / 0.72);
    for (let i = 0; i <= dentils; i += 1) {
      const along = 0.5 + (i / Math.max(1, dentils)) * (wall.length - 1.0);
      buckets.cream.push(wallBox(wall, along, topY - 0.66, 0.42, 0.28, 0.2, 0.36));
    }
  }
  // Stepped parapet returns at building corners.
  for (const wall of walls) {
    if (wall.length < 8) continue;
    for (const along of [0.42, wall.length - 0.42]) {
      placeBox(
        buckets.cream,
        wall.ax + wall.dx * along + wall.nx * 0.34,
        topY - 0.9,
        wall.az + wall.dz * along + wall.nz * 0.34,
        wall.yaw,
        0.72,
        1.8,
        0.5,
      );
    }
  }
  const serviceCount = spec.style === 'annexe' ? 3 : 2;
  for (let i = 0; i < serviceCount; i += 1) {
    const ox = centre[0] + (i === 0 ? 9 : i === 1 ? -11 : 2);
    const oz = centre[1] + (i === 0 ? -5 : i === 1 ? 6 : 12);
    placeBox(buckets.roof, ox, roofY, oz, 0.15 * i, 5.5, 2.2, 4.0);
    // Louvred grille and fan cowl on each rooftop unit.
    for (let s = 0; s < 4; s += 1) {
      placeBox(buckets.metal, ox, roofY - 0.72 + s * 0.26, oz + 2.0 * Math.cos(0.15 * i), 0.15 * i, 4.9, 0.07, 0.12);
    }
    placeBox(buckets.metal, ox, roofY + 1.25, oz, 0.15 * i, 2.0, 0.28, 2.0);
  }
  // Raised roof monitor and stair bulkhead break the flat roofline.
  placeBox(buckets.cream, centre[0] + 0.5, wallHeight + 2.15, centre[1] - 1.5, eYaw, 9.0, 2.6, 5.2);
  placeBox(buckets.roof, centre[0] + 0.5, wallHeight + 2.35, centre[1] - 1.5, eYaw, 9.14, 0.95, 5.34);
  placeBox(buckets.trim, centre[0] + 0.5, wallHeight + 3.54, centre[1] - 1.5, eYaw, 9.6, 0.26, 5.8);
  // Pitched standing-seam roof and ridge cap over the roof monitor.
  const roofPitch = Math.atan2(1.05, 2.9);
  for (const side of [-1, 1]) {
    const slab = new THREE.BoxGeometry(9.9, 0.16, 3.24);
    slab.rotateX(side * roofPitch);
    slab.rotateY(eYaw);
    slab.translate(
      centre[0] + 0.5 + entranceWall.nx * side * 1.6,
      wallHeight + 4.06,
      centre[1] - 1.5 + entranceWall.nz * side * 1.6,
    );
    slab.deleteAttribute('uv');
    buckets.roof.push(slab);
  }
  const ridge = new THREE.BoxGeometry(9.98, 0.14, 0.26);
  ridge.rotateY(eYaw);
  ridge.translate(centre[0] + 0.5, wallHeight + 4.62, centre[1] - 1.5);
  ridge.deleteAttribute('uv');
  buckets.trim.push(ridge);
  placeBox(buckets.cream, centre[0] - 3.5, wallHeight + 2.55, centre[1] - 8, 0.04, 4.4, 4.5, 3.4);
  placeBox(buckets.trim, centre[0] - 3.5, wallHeight + 4.9, centre[1] - 8, 0.04, 4.9, 0.28, 3.9);
  placeBox(buckets.roof, centre[0] - 3.5, wallHeight + 3.4, centre[1] - 6.24, 0.04, 1.0, 2.6, 0.1);
  for (const [tx, tz] of [[-8, 10], [-4.6, 10]] as const) {
    const tank = new THREE.CylinderGeometry(1.15, 1.15, 2.3, 14);
    tank.translate(centre[0] + tx, wallHeight + 1.85, centre[1] + tz);
    tank.deleteAttribute('uv');
    buckets.metal.push(tank);
    placeBox(buckets.metal, centre[0] + tx, wallHeight + 3.08, centre[1] + tz, 0, 2.5, 0.2, 2.5);
  }
  placeBox(buckets.roof, centre[0] + 12, wallHeight + 2.0, centre[1] + 2, 0.02, 1.1, 3.9, 1.1);
  // Tilted solar water-heater panels above the south parapet.
  for (let i = 0; i < 5; i += 1) {
    const g = new THREE.BoxGeometry(1.9, 0.09, 1.25);
    g.rotateX(-0.42);
    g.rotateY(eYaw);
    g.translate(
      centre[0] + entranceWall.dx * (i - 2) * 2.15 - entranceWall.nx * 3.0,
      wallHeight + 0.98,
      centre[1] + entranceWall.dz * (i - 2) * 2.15 - entranceWall.nz * 3.0,
    );
    g.deleteAttribute('uv');
    buckets.roof.push(g);
  }

  // Tall glazed stair / atrium bay on the entrance façade.
  const atriumOffset = spec.style === 'academic' ? -0.28 : 0;
  const atriumAlong = entranceAlong + entranceWall.length * atriumOffset;
  const atriumWidth = spec.style === 'management' ? 11 : 4.2;
  const atriumHigh = wallHeight - baseH - 0.6;
  const atriumMid = baseH + atriumHigh / 2;
  windows.add(windowMatrix(entranceWall, atriumAlong, baseH, atriumWidth, atriumHigh, 0.06));
  // Projecting stone surround and a curtain-wall grid of mullions and transoms.
  for (const side of [-1, 1]) {
    buckets.trim.push(wallBox(entranceWall, atriumAlong + side * (atriumWidth / 2 + 0.14), atriumMid, 0.34, 0.34, atriumHigh + 0.5, 0));
  }
  buckets.trim.push(wallBox(entranceWall, atriumAlong, baseH + atriumHigh + 0.2, 0.42, atriumWidth + 0.72, 0.38, 0));
  buckets.brick.push(wallBox(entranceWall, atriumAlong, baseH - 0.18, 0.5, atriumWidth + 0.84, 0.36, 0));
  const mullionCount = Math.max(3, Math.round(atriumWidth / 1.15));
  for (let m = 0; m <= mullionCount; m += 1) {
    const along = atriumAlong + (m / mullionCount - 0.5) * atriumWidth;
    buckets.metal.push(wallBox(entranceWall, along, atriumMid, 0.16, 0.085, atriumHigh, 0.1));
  }
  for (let f = 0; f <= levels; f += 1) {
    const y = Math.max(baseH + 0.15, Math.min(wallHeight - 0.3, f * floorHeight));
    buckets.metal.push(wallBox(entranceWall, atriumAlong, y, 0.17, atriumWidth, 0.11, 0.1));
  }

  // Entrance portal: projecting canopy, brick surround, steps, glazed doors.
  const portalWidth = spec.style === 'dining' ? 7 : spec.style === 'management' ? 8 : 4.6;
  const px = entranceWall.ax + entranceWall.dx * entranceAlong;
  const pz = entranceWall.az + entranceWall.dz * entranceAlong;
  placeBox(buckets.brick, px + ex * 0.45, baseH / 2, pz + ez * 0.45, eYaw, portalWidth + 1.2, baseH, 0.75);
  // Deep canopy with a thick fascia, shadowed soffit and four slender columns.
  placeBox(buckets.trim, px + ex * 1.95, baseH + 2.82, pz + ez * 1.95, eYaw, portalWidth + 2.8, 0.46, 4.0);
  placeBox(buckets.cream, px + ex * 1.95, baseH + 2.52, pz + ez * 1.95, eYaw, portalWidth + 2.3, 0.14, 3.5);
  placeBox(buckets.trim, px + ex * 3.78, baseH + 2.98, pz + ez * 3.78, eYaw, portalWidth + 2.9, 0.14, 0.16);
  for (const side of [-1, 1]) {
    for (const d of [2.0, 3.5]) {
      const along = entranceAlong + side * (portalWidth / 2 + 0.9);
      buckets.trim.push(wallBox(entranceWall, along, (baseH + 2.6) / 2, 0.34, 0.34, baseH + 2.6, d - 0.17));
      buckets.metal.push(wallBox(entranceWall, along, 0.08, 0.44, 0.44, 0.16, d - 0.22));
    }
  }
  for (let s = 0; s < 3; s += 1) {
    placeBox(buckets.trim, px + ex * (0.85 + s * 0.42), 0.11 - s * 0.03, pz + ez * (0.85 + s * 0.42), eYaw, portalWidth + 0.9 + s * 0.2, 0.22, 0.5);
  }
  // Warm downlights in the canopy soffit.
  for (const side of [-0.3, 0, 0.3]) {
    const along = entranceAlong + side * portalWidth;
    const lx = entranceWall.ax + entranceWall.dx * along + ex * 2.1;
    const lz = entranceWall.az + entranceWall.dz * along + ez * 2.1;
    placeBox(buckets.metal, lx, baseH + 2.42, lz, eYaw, 0.26, 0.05, 0.26);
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
      // Full-height shallow pilasters give each bay a shadow line.
      const isCorner = b === 0 || b === bays;
      buckets.trim.push(
        wallBox(wall, along, baseH + (wallHeight - baseH) / 2, 0.26, isCorner ? 0.62 : 0.44, wallHeight - baseH, 0.06),
      );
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
        buckets.trim.push(wallBox(wall, along, baseH + 3.55, 0.3, winW + 0.42, 0.2, 0.02));
        buckets.trim.push(wallBox(wall, along, baseH - 0.12, 0.36, winW + 0.42, 0.16, 0.04));
      } else {
        const winW = Math.min(step * 0.54, 2.05);
        for (let floor = 0; floor < levels; floor += 1) {
          const isGround = floor === 0;
          const winH = isGround ? Math.min(2.0, floorHeight - 1.8) : Math.min(2.05, floorHeight - 1.5);
          const y = floor * floorHeight + (isGround ? baseH + 0.35 : 0.95);
          windows.add(windowMatrix(wall, along, y, winW, winH, 0.04));
          // Sill, lintel and jamb reveals that read as real openings.
          buckets.trim.push(wallBox(wall, along, y - winH / 2 - 0.01, 0.32, winW + 0.44, 0.15, 0.03));
          buckets.trim.push(wallBox(wall, along, y + winH / 2 + 0.1, 0.26, winW + 0.4, 0.2, 0.03));
          for (const side of [-1, 1]) {
            buckets.trim.push(wallBox(wall, along + side * (winW / 2 + 0.07), y, 0.2, 0.16, winH, 0.02));
          }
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

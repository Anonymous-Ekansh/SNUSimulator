import type * as THREE from 'three';
import type { CampusDataset, CampusFeature, Position2 } from '../data/types';
import type { RoomKind } from './builder';
import { InteriorAssembly, section, type BuiltInterior } from './builder';
import { pointInPolygon } from '../landmarks/facadeKit';
import { buildLinearBuilding, type LinearRoomSpec, type LinearFloorSpec } from './structures';
import {
  standardClassroom,
  lectureHall,
  seminarHall,
  computerLab,
  electronicsLab,
  physicsLab,
  researchLab,
} from './templatesAcademic';
import {
  facultyOffice,
  phdOffice,
  adminOffice,
  departmentOffice,
  hostelRoom,
  washroom,
  commonRoom,
  meetingRoom,
} from './templatesRooms';
import {
  healthReception,
  auditorium,
  diningHall,
  canteen,
  sportsHall,
  shop,
  libraryFloor,
} from './templatesFacilities';
import { PAL, type RoomArgs } from './shell';

export interface EnterableBuilding {
  id: string;
  name: string;
  kind: 'academic' | 'research' | 'hostel' | 'library' | 'dining' | 'sports' | 'commercial';
  footprintId: string;
  approaches?: import('../environment/requests').Approach[];
  /** World-space point outside the entrance where the prompt appears. */
  entrance: { x: number; z: number; yaw: number };
  /** Pocket position (far from the campus) where the interior is assembled. */
  pocket: { x: number; z: number };
  floors: number;
  floorHeight: number;
  levelCount: number;
  floorHeightUsed: number;
  entryLocal: { x: number; z: number; yaw: number };
  exitLocal: { x: number; z: number };
  directory: { code: string; name: string; level: number }[];
  build: (renderer?: THREE.WebGLRenderer) => BuiltInterior;
  /** Estimated source description recorded in documentation. */
  evidence: string;
}

interface Obb {
  cx: number;
  cz: number;
  ux: number;
  uz: number;
  halfU: number;
  halfV: number;
}

function asRings(feature: CampusFeature): Position2[][] {
  const g = feature.properties.local_geometry;
  // GeoJSON nesting: Polygon → rings → points; MultiPolygon → polygons → rings → points.
  if (g.type === 'Polygon') return g.coordinates as unknown as Position2[][];
  if (g.type === 'MultiPolygon') return (g.coordinates as unknown as Position2[][][]).map((poly) => poly[0]);
  return [];
}

/** Minimum-area oriented bounding box of a footprint ring (long axis first). */
function orientedBounds(ring: Position2[]): Obb {
  let best: Obb | null = null;
  let bestArea = Infinity;
  for (let i = 0; i < ring.length - 1; i += 1) {
    const dx = ring[i + 1][0] - ring[i][0];
    const dz = ring[i + 1][1] - ring[i][1];
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) continue;
    const ax = dx / len;
    const az = dz / len;
    const bx = -az;
    const bz = ax;
    let minA = Infinity,
      maxA = -Infinity,
      minB = Infinity,
      maxB = -Infinity;
    for (const [x, z] of ring) {
      const a = x * ax + z * az;
      const b = x * bx + z * bz;
      minA = Math.min(minA, a);
      maxA = Math.max(maxA, a);
      minB = Math.min(minB, b);
      maxB = Math.max(maxB, b);
    }
    const wA = maxA - minA;
    const wB = maxB - minB;
    const area = wA * wB;
    if (area < bestArea) {
      bestArea = area;
      const cA = (minA + maxA) / 2;
      const cB = (minB + maxB) / 2;
      const cx = cA * ax + cB * bx;
      const cz = cA * az + cB * bz;
      if (wA >= wB) {
        best = { cx, cz, ux: ax, uz: az, halfU: wA / 2, halfV: wB / 2 };
      } else {
        // Swap axes so the long axis is the primary "u" direction.
        best = { cx, cz, ux: bx, uz: bz, halfU: wB / 2, halfV: wA / 2 };
      }
    }
  }
  if (best) return best;
  // Degenerate footprint: fall back to an axis-aligned box.
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  for (const [x, z] of ring) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }
  const w = maxX - minX,
    d = maxZ - minZ;
  return w >= d
    ? { cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, ux: 1, uz: 0, halfU: w / 2, halfV: d / 2 }
    : { cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, ux: 0, uz: 1, halfU: d / 2, halfV: w / 2 };
}

function rectFits(
  ring: Position2[],
  cx: number,
  cz: number,
  Xx: number,
  Xz: number,
  W: number,
  D: number,
  margin: number,
): boolean {
  const Zx = -Xz,
    Zz = Xx;
  for (const sx of [-1, 0, 1]) {
    for (const sz of [-1, 0, 1]) {
      const lx = (sx * W) / 2;
      const lz = (sz * D) / 2;
      const wx = cx + Xx * lx + Zx * lz;
      const wz = cz + Xz * lx + Zz * lz;
      if (!pointInPolygon([wx, wz], ring)) return false;
      // Cheap clearance check: sample a little further toward the corner.
      if (sx !== 0 && sz !== 0) {
        const ex = wx + (Xx * sx + Zx * sz) * margin;
        const ez = wz + (Xz * sx + Zz * sz) * margin;
        if (!pointInPolygon([ex, ez], ring)) return false;
      }
    }
  }
  return true;
}

function nearestPublicPoint(ring: Position2[], cx: number, cz: number, pathPoints: Position2[]): Position2 {
  let best = Infinity;
  let bestPoint: Position2 = [cx, cz + 30];
  for (const p of pathPoints) {
    // Prefer points outside this footprint.
    if (pointInPolygon(p, ring)) continue;
    const d = Math.hypot(p[0] - cx, p[1] - cz);
    if (d < best) {
      best = d;
      bestPoint = p;
    }
  }
  return bestPoint;
}

function yawFacing(fx: number, fz: number): number {
  return Math.atan2(-fx, -fz);
}

/** True when a point is inside the footprint ring or within margin of its edge. */
function withinRing(p: Position2, ring: Position2[], margin: number): boolean {
  if (pointInPolygon(p, ring)) return true;
  if (margin <= 0) return false;
  for (let i = 0; i < ring.length - 1; i += 1) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / len2));
    if (Math.hypot(p[0] - (ax + dx * t), p[1] - (az + dz * t)) <= margin) return true;
  }
  return false;
}

/** Walk from a door centre along its outward normal until it is clear of the footprint, then add a standing gap. */
function entranceApproach(ring: Position2[], door: Position2, out: Position2, clearance = 1.8): Position2 {
  let t = 0;
  while (t < 90 && withinRing([door[0] + out[0] * t, door[1] + out[1] * t], ring, 0.8)) t += 0.25;
  return [door[0] + out[0] * (t + clearance), door[1] + out[1] * (t + clearance)];
}

interface FootprintContext {
  feature: CampusFeature;
  ring: Position2[];
  toPath: Position2;
}

function getFootprint(dataset: CampusDataset, id: string, pathPoints: Position2[]): FootprintContext | null {
  const feature = dataset.features.find((f) => f.id === id && f.properties.class === 'building');
  if (!feature) return null;
  const rings = asRings(feature);
  if (!rings.length) return null;
  const ring = rings[0];
  const c = feature.properties.centroid_local_xz_m;
  const cx = c ? c[0] : ring.reduce((s, p) => s + p[0], 0) / ring.length;
  const cz = c ? c[1] : ring.reduce((s, p) => s + p[1], 0) / ring.length;
  return { feature, ring, toPath: nearestPublicPoint(ring, cx, cz, pathPoints) };
}

interface LinearOptions {
  id: string;
  name: string;
  kind: EnterableBuilding['kind'];
  ctx: FootprintContext;
  pocket: { x: number; z: number };
  floorHeight: number;
  bandDepth: number;
  lobbyDepth: number;
  stairDepth: number;
  corridorW: number;
  plans: [LinearRoomSpec[], LinearRoomSpec[]][];
  entranceSign: string;
  lobbyStyle?: 'academic' | 'hostel' | 'dining' | 'sports' | 'commercial';
  seed: number;
  /** Optional explicit interior orientation (overrides path-based choice). */
  entranceOverride?: { x: number; z: number; yaw: number; Xx: number; Xz: number };
  evidence: string;
}

function makeLinearBuilding(opts: LinearOptions): EnterableBuilding {
  const { ctx, pocket } = opts;
  const obb = orientedBounds(ctx.ring);
  // Local +x runs from the entrance (at local -x) toward the far end.
  let Xx: number, Xz: number;
  if (opts.entranceOverride) {
    Xx = opts.entranceOverride.Xx;
    Xz = opts.entranceOverride.Xz;
  } else {
    const dx = ctx.toPath[0] - obb.cx;
    const dz = ctx.toPath[1] - obb.cz;
    const alongU = dx * obb.ux + dz * obb.uz;
    // Entrance at the short end nearest the path: local +x points away from the path.
    const sign = alongU > 0 ? -1 : 1;
    Xx = obb.ux * sign;
    Xz = obb.uz * sign;
  }
  const Zx = -Xz,
    Zz = Xx;
  const angle = Math.atan2(-Xz, Xx);
  let W = 2 * obb.halfU - 4;
  let D = Math.min(opts.bandDepth, 2 * obb.halfV - 2);
  // Fit the interior rectangle inside the real footprint polygon.
  for (let i = 0; i < 24; i += 1) {
    if (rectFits(ctx.ring, obb.cx, obb.cz, Xx, Xz, W, D, 0.4)) break;
    W *= 0.97;
    D *= 0.97;
  }
  const toWorld = (lx: number, lz: number) => ({
    x: obb.cx + Xx * lx + Zx * lz,
    z: obb.cz + Xz * lx + Zz * lz,
  });
  const entrance = opts.entranceOverride
    ? { x: opts.entranceOverride.x, z: opts.entranceOverride.z, yaw: opts.entranceOverride.yaw }
    : (() => {
        // Stand outside the footprint wall at the door, not inside the building footprint.
        const door = toWorld(-W / 2, 0);
        const p = entranceApproach(ctx.ring, [door.x, door.z], [-Xx, -Xz]);
        return { x: p[0], z: p[1], yaw: yawFacing(Xx, Xz) };
      })();
  // A representative wing in a separate scene, independent of the exterior portal.
  const levels = opts.plans.length;
  W =
    opts.lobbyDepth +
    opts.stairDepth +
    Math.max(...opts.plans.flat().map((side) => side.reduce((span, room) => span + (room.width ?? 1), 0)));
  D = opts.bandDepth;
  const directory = opts.kind === 'library' ? [] : opts.plans.flatMap(([left, right], level) =>
    [...left, ...right].map(({ def }) => ({ code: def.code, name: def.name, level })),
  );
  // Arrive before the counter, looking toward reception.
  const hostel = opts.kind === 'hostel';
  const entryLocal = {
    x: -W / 2 + (hostel ? opts.lobbyDepth / 2 : opts.lobbyDepth - 1.6), z: 0,
    yaw: hostel ? -Math.atan2(opts.lobbyDepth / 2 - 1.6, D / 4) : -Math.PI / 2,
  };
  const exitLocal = { x: -W / 2 + 1.0, z: 0 };

  return {
    id: opts.id,
    name: opts.name,
    kind: opts.kind,
    footprintId: ctx.feature.id,
    entrance,
    pocket,
    directory,
    floors: levels,
    floorHeight: opts.floorHeight,
    levelCount: levels,
    floorHeightUsed: opts.floorHeight,
    entryLocal,
    exitLocal,
    evidence: opts.evidence,
    build(renderer?: THREE.WebGLRenderer) {
      const assembly = new InteriorAssembly({
        id: opts.id,
        name: opts.name,
        origin: pocket,
        angle,
        levelCount: levels,
        floorHeight: opts.floorHeight,
        seed: opts.seed,
        entryLocal,
        exitLocal,
      });
      const floors: LinearFloorSpec[] = [];
      for (let level = 0; level < levels; level += 1) {
        const [left, right] = opts.plans[level];
        floors.push({
          level,
          left,
          right,
          corridorStyle: opts.lobbyStyle === 'hostel' ? 'hostel' : 'academic',
          corridorLabel: level === 0 ? `${opts.name} · Ground floor` : `${opts.name} · Floor ${level}`,
        });
      }

      buildLinearBuilding({
        assembly,
        W,
        D,
        floorHeight: opts.floorHeight,
        lobbyDepth: opts.lobbyDepth,
        stairDepth: opts.stairDepth,
        corridorW: opts.corridorW,
        floors,
        entranceSign: opts.entranceSign,
        seed: opts.seed,
        lobbyStyle: opts.lobbyStyle,
        openPlan: opts.kind === 'library',
      });
      return assembly.finish(renderer);
    },
  };
}

/** A single-hall building (dining hall, canteen, sports complex, shop). */
interface HallOptions {
  id: string;
  name: string;
  kind: EnterableBuilding['kind'];
  ctx: FootprintContext;
  pocket: { x: number; z: number };
  ceiling: number;
  inset?: number;
  maxDepth?: number;
  seed: number;
  template: (sec: import('./builder').FloorWriter, args: RoomArgs) => void;
  variant?: string;
  doorW?: number;
  /** Entrance anchor override (world), used for the Central Library D-Block side. */
  entranceOverride?: { x: number; z: number; yaw: number };
  entryYawMode?: 'hall' | 'linear';
  evidence: string;
}

function makeHallBuilding(opts: HallOptions): EnterableBuilding {
  const { ctx, pocket } = opts;
  const obb = orientedBounds(ctx.ring);
  let Zx: number, Zz: number;
  let anchor: { x: number; z: number; yaw: number };
  if (opts.entranceOverride) {
    anchor = opts.entranceOverride;
    const dx = obb.cx - anchor.x,
      dz = obb.cz - anchor.z;
    const len = Math.hypot(dx, dz) || 1;
    Zx = dx / len;
    Zz = dz / len;
  } else {
    const dx = ctx.toPath[0] - obb.cx;
    const dz = ctx.toPath[1] - obb.cz;
    const len = Math.hypot(dx, dz) || 1;
    Zx = dx / len;
    Zz = dz / len;
    anchor = { x: ctx.toPath[0], z: ctx.toPath[1], yaw: 0 };
  }
  // Local +z points toward the entrance side; local +x = (Zz, -Zx).
  const Xx = Zz,
    Xz = -Zx;
  const angle = Math.atan2(Zx, Zz);
  let W = 2 * obb.halfU - 2 * (opts.inset ?? 1.5);
  let D = Math.min(
    opts.maxDepth ?? 2 * obb.halfV - 2 * (opts.inset ?? 1.5),
    2 * obb.halfV - 2 * (opts.inset ?? 1.5),
  );
  for (let i = 0; i < 28; i += 1) {
    if (rectFits(ctx.ring, obb.cx, obb.cz, Xx, Xz, W, D, 0.4)) break;
    if (D > W * 0.6) D *= 0.96;
    else W *= 0.96;
    D *= 0.995;
  }
  W = Math.max(8, W * 0.96);
  D = Math.max(7, D * 0.96);
  const floorHeight = opts.ceiling + 0.3;
  const toWorld = (lx: number, lz: number) => ({
    x: obb.cx + Xx * lx + Zx * lz,
    z: obb.cz + Xz * lx + Zz * lz,
  });
  const doorW = opts.doorW ?? 2.0;
  const doorX = 0;
  const entrancePoint = opts.entranceOverride
    ? opts.entranceOverride
    : (() => {
        // Stand outside the footprint wall in front of the door.
        const door = toWorld(doorX, D / 2);
        const p = entranceApproach(ctx.ring, [door.x, door.z], [Zx, Zz]);
        return { x: p[0], z: p[1], yaw: yawFacing(-Zx, -Zz) };
      })();
  const entryLocal = { x: doorX, z: Math.max(-D / 2 + 2.0, D / 2 - 2.8), yaw: 0 };
  const exitLocal = { x: doorX, z: D / 2 - 0.55 };
  const hallAngle = angle;
  return {
    id: opts.id,
    name: opts.name,
    kind: opts.kind,
    footprintId: ctx.feature.id,
    entrance: { x: entrancePoint.x, z: entrancePoint.z, yaw: entrancePoint.yaw },
    directory: [],
    pocket,
    floors: 1,
    floorHeight,
    levelCount: 1,
    floorHeightUsed: floorHeight,
    entryLocal,
    exitLocal,
    evidence: opts.evidence,
    build(renderer?: THREE.WebGLRenderer) {
      const assembly = new InteriorAssembly({
        id: opts.id,
        name: opts.name,
        origin: pocket,
        angle: hallAngle,
        levelCount: 1,
        floorHeight,
        seed: opts.seed,
        entryLocal,
        exitLocal,
      });
      const f = assembly.floor(0);
      const sec = section(f, 0, 0, 0);
      const H = opts.ceiling;
      const args: RoomArgs = {
        w: W,
        d: D,
        H,
        doorX,
        doorW,
        code: opts.name,
        name: opts.name,
        kind: 'lobby',
        variant: opts.variant,
        seed: opts.seed,
      };
      opts.template(sec, args);
      return assembly.finish(renderer);
    },
  };
}

// ---------------------------------------------------------------------------
// Academic room helpers
// ---------------------------------------------------------------------------

// Illustrative room schedules. Widths are furniture clearances in the pocket scene,
// not measured dimensions. Only the named anchors in the evidence log are confirmed.
function room(
  code: string,
  name: string,
  kind: RoomKind,
  template: LinearRoomSpec['template'],
  width = 9,
  variant?: string,
): LinearRoomSpec {
  return { def: { code, name, kind, variant }, template, width };
}
const classroom = (code: string) => room(code, 'Classroom', 'classroom', standardClassroom);
const theatre = (code: string) => room(code, 'Lecture theatre', 'lectureHall', lectureHall, 14);
const wetLab = (code: string) => room(code, 'Research laboratory', 'researchLab', researchLab, 13);
const computing = (code: string) => room(code, 'Computing lab', 'computerLab', computerLab, 11);
const seminar = (code: string) => room(code, 'Seminar room', 'seminarHall', seminarHall);
const faculty = (code: string) => room(code, 'Faculty office', 'facultyOffice', facultyOffice, 6);
const study = (code: string) => room(code, 'Study lounge', 'readingRoom', meetingRoom, 6);

export interface BuildingRegistryOptions {
  libraryEntrance?: { x: number; z: number; yaw: number };
  pocketBase?: { x: number; z: number };
}

export function createBuildingRegistry(
  dataset: CampusDataset,
  options: BuildingRegistryOptions = {},
): EnterableBuilding[] {
  const pathPoints: Position2[] = [];
  for (const f of dataset.features) {
    if (f.properties.class !== 'path' && f.properties.class !== 'road') continue;
    const g = f.properties.local_geometry;
    if (g.type === 'LineString') {
      for (const p of g.coordinates as Position2[]) pathPoints.push(p);
    } else if (g.type === 'Polygon') {
      for (const p of (g.coordinates as Position2[][])[0]) pathPoints.push(p);
    }
  }
  const pocketBase = options.pocketBase ?? { x: 20000, z: 20000 };
  let pocketIndex = 0;
  const nextPocket = () => {
    const p = {
      x: pocketBase.x + (pocketIndex % 12) * 500,
      z: pocketBase.z + Math.floor(pocketIndex / 12) * 500,
    };
    pocketIndex += 1;
    return p;
  };

  const list: EnterableBuilding[] = [];
  const add = (b: EnterableBuilding | null) => {
    if (b) list.push(b);
  };

  // ---------------- D Block: classrooms, D016 Academic Office, D317/D319 labs ----------------
  {
    const ctx = getFootprint(dataset, 'way/369149868', pathPoints);
    if (ctx) {
      add(
        makeLinearBuilding({
          id: 'block-d',
          name: 'D Block',
          kind: 'academic',
          ctx,
          pocket: nextPocket(),
          floorHeight: 3.95,
          bandDepth: 25.4,
          lobbyDepth: 6,
          stairDepth: 6.4,
          corridorW: 3.6,
          entranceSign: 'Block D',
          lobbyStyle: 'academic',
          seed: 1101,
          evidence:
            'Firsthand room count and numbering (estimated range); D016 Academic Office; D317/D319 labs. Layout estimated.',
          plans: [
            [
              [classroom('D001'), classroom('D003')],
              [classroom('D002'), room('D016', 'Academic Office', 'adminOffice', adminOffice)],
            ],
            [[theatre('D101')], [classroom('D102'), seminar('D104')]],
            [[seminar('D201'), faculty('D203')], [theatre('D202')]],
            [
              [computing('D317'), room('D319', 'Electronics lab', 'electronicsLab', electronicsLab)],
              [classroom('D302'), classroom('D304')],
            ],
          ],
        }),
      );
    }
  }

  // ---------------- A Block: classrooms, PhD offices, departmental offices ----------------
  {
    const ctx = getFootprint(dataset, 'way/369216635', pathPoints);
    if (ctx) {
      add(
        makeLinearBuilding({
          id: 'block-a',
          name: 'A Block',
          kind: 'academic',
          ctx,
          pocket: nextPocket(),
          floorHeight: 3.95,
          bandDepth: 25.4,
          lobbyDepth: 6,
          stairDepth: 6.4,
          corridorW: 3.6,
          entranceSign: 'Block A',
          lobbyStyle: 'academic',
          seed: 2202,
          evidence:
            'Footprint from OSM way/369216635. Classroom, PhD office and departmental office mix is estimated.',
          plans: [
            [[classroom('A001'), faculty('A003')], [theatre('A002')]],
            [
              [room('A101', 'PhD workspace', 'phdOffice', phdOffice), faculty('A103')],
              [seminar('A102'), room('A104', 'Department office', 'adminOffice', departmentOffice)],
            ],
          ],
        }),
      );
    }
  }

  // ---------------- B Block: research labs with B012, B016 and B315 large classrooms ----------------
  {
    const ctx = getFootprint(dataset, 'way/369216634', pathPoints);
    if (ctx) {
      add(
        makeLinearBuilding({
          id: 'block-b',
          name: 'B Block',
          kind: 'academic',
          ctx,
          pocket: nextPocket(),
          floorHeight: 3.95,
          bandDepth: 25.4,
          lobbyDepth: 6,
          stairDepth: 6.4,
          corridorW: 3.6,
          entranceSign: 'Block B',
          lobbyStyle: 'academic',
          seed: 3303,
          evidence:
            'B012, B016 (large ground classrooms) and B315 (very large lecture hall) from firsthand report. Laboratory assignments estimated.',
          plans: [
            [[theatre('B012')], [theatre('B016')]],
            [[wetLab('B101')], [computing('B102')]],
            [[room('B201', 'Instrumentation', 'electronicsLab', electronicsLab)], [wetLab('B202')]],
            [[theatre('B315')], [seminar('B302'), faculty('B304')]],
          ],
        }),
      );
    }
  }

  // ---------------- C Block: teaching laboratories ----------------
  {
    const ctx = getFootprint(dataset, 'way/369149869', pathPoints);
    if (ctx) {
      add(
        makeLinearBuilding({
          id: 'block-c',
          name: 'C Block',
          kind: 'academic',
          ctx,
          pocket: nextPocket(),
          floorHeight: 3.95,
          bandDepth: 25.4,
          lobbyDepth: 6,
          stairDepth: 6.4,
          corridorW: 3.6,
          entranceSign: 'Block C',
          lobbyStyle: 'academic',
          seed: 4404,
          evidence:
            'C Block primarily teaching laboratories (electronics, physics, computer). Room-by-room assignments estimated.',
          plans: [
            [
              [room('C001', 'Physics lab', 'physicsLab', physicsLab, 12)],
              [room('C002', 'Electronics lab', 'electronicsLab', electronicsLab, 12)],
            ],
            [[computing('C101')], [room('C102', 'Engineering lab', 'electronicsLab', electronicsLab)]],
          ],
        }),
      );
    }
  }

  // ---------------- G Block: auditorium (level 1), classrooms right side, staff offices, Finance & IT ----------------
  {
    const ctx = getFootprint(dataset, 'way/1330195551', pathPoints);
    if (ctx) {
      add(
        makeLinearBuilding({
          id: 'block-g',
          name: 'G Block',
          kind: 'academic',
          ctx,
          pocket: nextPocket(),
          floorHeight: 4.8,
          bandDepth: 30.5,
          lobbyDepth: 7,
          stairDepth: 6.6,
          corridorW: 4.4,
          entranceSign: 'Block G',
          lobbyStyle: 'academic',
          seed: 5505,
          evidence:
            'Auditorium on first floor, classrooms G101–G105 / G201–G205 / G301–G305 on the right, staff offices in the middle, Finance and IT on the ground floor (firsthand). Layout estimated.',
          plans: [
            [
              [
                room('G001', 'Finance', 'adminOffice', departmentOffice),
                room('G003', 'IT services', 'adminOffice', departmentOffice, 9, 'it'),
              ],
              [room('G002', 'Staff offices', 'adminOffice', adminOffice), seminar('G004')],
            ],
            [
              [room('G100', 'Auditorium', 'auditorium', auditorium, 19)],
              [classroom('G101'), classroom('G102')],
            ],
            [[faculty('G211'), room('G213', 'Staff lounge', 'commonRoom', commonRoom)], [theatre('G201')]],
            [
              [seminar('G311'), faculty('G313')],
              [classroom('G301'), classroom('G302')],
            ],
          ],
        }),
      );
    }
  }

  // ---------------- Research Block (R Block) ----------------
  {
    const ctx = getFootprint(dataset, 'way/369231611', pathPoints);
    if (ctx) {
      add(
        makeLinearBuilding({
          id: 'research-block',
          name: 'Research Block',
          kind: 'research',
          ctx,
          pocket: nextPocket(),
          floorHeight: 3.9,
          bandDepth: 24,
          lobbyDepth: 6,
          stairDepth: 6.4,
          corridorW: 3.6,
          entranceSign: 'Research Block',
          lobbyStyle: 'academic',
          seed: 6606,
          evidence:
            'Research Annexe footprint from OSM way/369231611. Research laboratory interiors modelled from Image 5; room layout estimated.',
          plans: [
            [[wetLab('R001')], [room('R002', 'Instrumentation', 'physicsLab', physicsLab, 12)]],
            [[room('R101', 'Research scholars', 'phdOffice', phdOffice), study('R103')], [wetLab('R102')]],
          ],
        }),
      );
    }
  }

  // ---------------- Central Library (two open levels) ----------------
  {
    const ctx = getFootprint(dataset, 'way/369149870', pathPoints);
    if (ctx && options.libraryEntrance) {
      const entrance = options.libraryEntrance;
      const c = ctx.feature.properties.centroid_local_xz_m ?? [0, 0];
      let dx = c[0] - entrance.x,
        dz = c[1] - entrance.z;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      add(
        makeLinearBuilding({
          id: 'central-library',
          name: 'Central Library',
          kind: 'library',
          ctx,
          pocket: nextPocket(),
          floorHeight: 4.7,
          bandDepth: 27,
          lobbyDepth: 6.5,
          stairDepth: 6.6,
          corridorW: 3.6,
          entranceSign: 'Central Library',
          lobbyStyle: 'academic',
          seed: 7707,
          evidence:
            'Two open floors confirmed by campus user. Existing estimated furniture zones and staircase retained.',
          entranceOverride: { x: entrance.x, z: entrance.z, yaw: entrance.yaw, Xx: dx, Xz: dz },
          // Each pair furnishes opposite sides of the same uninterrupted floor.
          plans: [
            [[room('', 'Reader services', 'library', libraryFloor, 15, 'main')],
             [room('', 'Reading', 'library', libraryFloor, 15)]],
            [[room('', 'Book stacks', 'library', libraryFloor, 15, 'stacks')],
             [room('', 'Quiet reading', 'library', libraryFloor, 15)]],
          ],
        }),
      );
    }
  }

  // ---------------- Hostels (all dormitory footprints) ----------------
  const hostelFeatures = dataset.features.filter(
    (f) =>
      f.properties.class === 'building' &&
      (f.properties.tags.building === 'dormitory' || /^Hostel\b/i.test(f.properties.name ?? '')),
  );
  hostelFeatures.forEach((feature, index) => {
    const c = feature.properties.centroid_local_xz_m;
    if (!c) return;
    const ring = asRings(feature)[0];
    if (!ring) return;
    const ctx: FootprintContext = { feature, ring, toPath: nearestPublicPoint(ring, c[0], c[1], pathPoints) };
    const name = feature.properties.name ?? `Student Residence ${index + 1}`;
    const slug = `hostel-${(feature.properties.name ?? `res-${index}`).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${index}`;
    add(
      makeLinearBuilding({
        id: slug,
        name,
        kind: 'hostel',
        ctx,
        pocket: nextPocket(),
        floorHeight: 3.35,
        bandDepth: 13.2,
        lobbyDepth: 4.6,
        stairDepth: 6.0,
        corridorW: 3.3,
        entranceSign: name,
        lobbyStyle: 'hostel',
        seed: 8800 + index * 37,
        evidence:
          'Entrance lobby, teal-bordered corridors, numbered rooms, washrooms and common room estimated from the user photos and hostel references. Room numbers provisional.',
        plans: [
          [
            [
              room('001', 'Common room', 'commonRoom', commonRoom, 7),
              room('003', 'Washroom', 'washroom', washroom, 5),
            ],
            [room('002', 'Shared room', 'hostelRoom', hostelRoom, 5, 'shared'), study('004')],
          ],
          [
            [
              room('101', 'Single room', 'hostelRoom', hostelRoom, 4),
              room('103', 'Shared room', 'hostelRoom', hostelRoom, 5, 'shared'),
              room('105', 'Common room', 'commonRoom', commonRoom, 7),
            ],
            [study('102'), room('104', 'Washroom', 'washroom', washroom, 5)],
          ],
        ],
      }),
    );
  });

  // ---------------- Dining halls ----------------
  const dining = [
    ['dining-hall-1', 'Dining Hall 1', 'way/369149872', 'I', 8.2],
    ['dining-hall-2', 'Dining Hall 2', 'way/394600733', 'II', 8.2],
    ['dining-hall-3', 'Dining Hall 3', 'way/1473676593', 'III', 8.2],
  ] as const;
  for (const [id, name, way, numeral, ceiling] of dining) {
    const ctx = getFootprint(dataset, way, pathPoints);
    if (!ctx) continue;
    add(
      makeHallBuilding({
        id,
        name,
        kind: 'dining',
        ctx,
        pocket: nextPocket(),
        ceiling,
        inset: 1.2,
        seed: 9100 + numeral.length * 11,
        template: diningHall,
        variant: numeral,
        doorW: 2.2,
        evidence:
          'Dining hall interior modelled from the supplied dining hall photo (steel trusses, pendant lamps, long tables, blue chairs). Exact footprint seating estimated.',
      }),
    );
  }

  // ---------------- Food courts / canteens ----------------
  const canteens: [string, string, string, string, number][] = [
    ['uac-food-court', 'UAC Food Court', 'way/1283357960', 'large', 4.9],
    ['cnd-food-court', 'CnD Food Court', 'way/393954586', 'small', 4.2],
    ['anb-food-court', 'AnB Food Court', 'way/393954587', 'small', 4.2],
  ];
  for (const [id, name, way, variant, ceiling] of canteens) {
    const ctx = getFootprint(dataset, way, pathPoints);
    if (!ctx) continue;
    add(
      makeHallBuilding({
        id,
        name,
        kind: 'commercial',
        ctx,
        pocket: nextPocket(),
        ceiling,
        inset: 1.0,
        seed: 9200 + name.length * 13,
        template: canteen,
        variant,
        doorW: 2.2,
        evidence:
          'Food court interior modelled from the supplied UAC canteen photo (colourful outlets, yellow chairs, round pendant lamps). Outlet names are generic placeholders.',
      }),
    );
  }

  // ---------------- Shops and services ----------------
  const shops: [string, string, string, string, number][] = [
    ['shopping-arcade', 'Shopping Arcade · Pharmacy', 'way/1330195549', 'pharmacy', 3.5],
    ['auctus-supermarket', 'Auctus Supermarket', 'way/1330195550', 'store', 3.8],
  ];
  for (const [id, name, way, variant, ceiling] of shops) {
    const ctx = getFootprint(dataset, way, pathPoints);
    if (!ctx) continue;
    add(
      makeHallBuilding({
        id,
        name,
        kind: 'commercial',
        ctx,
        pocket: nextPocket(),
        ceiling,
        inset: 0.8,
        maxDepth: 22,
        seed: 9300 + name.length * 7,
        template: shop,
        variant,
        doorW: 1.8,
        evidence: 'Shop/pharmacy interior is a plausible generic retail fit-out; not a surveyed shop plan.',
      }),
    );
  }

  // ---------------- Indoor Sports Complex and Gym ----------------
  {
    const ctx = getFootprint(dataset, 'way/454615138', pathPoints);
    if (ctx) {
      add(
        makeHallBuilding({
          id: 'indoor-sports-complex',
          name: 'Indoor Sports Complex & Gym',
          kind: 'sports',
          ctx,
          pocket: nextPocket(),
          ceiling: 9.2,
          inset: 2.0,
          seed: 9400,
          template: sportsHall,
          variant: 'gym',
          doorW: 2.6,
          evidence:
            'Gym interior modelled from the supplied gym photo (timber floor, red ceiling panels, equipment). Court layout and dimensions are estimated.',
        }),
      );
    }
  }

  // ---------------- Health and Wellness Centre reception ----------------
  {
    const ctx = getFootprint(dataset, 'way/1330195548', pathPoints);
    if (ctx) {
      add(
        makeHallBuilding({
          id: 'health-centre',
          name: 'Health & Wellness Centre',
          kind: 'commercial',
          ctx,
          pocket: nextPocket(),
          ceiling: 3.6,
          inset: 0.8,
          maxDepth: 18,
          seed: 9500,
          template: healthReception,
          doorW: 1.8,
          evidence:
            'Public reception and waiting area only; consulting rooms are not modelled (restricted). Layout estimated.',
        }),
      );
    }
  }

  return list;
}

export function findBuildingByEntrance(
  registry: EnterableBuilding[],
  x: number,
  z: number,
  radius: number,
): EnterableBuilding | null {
  let best: EnterableBuilding | null = null;
  let bestD = radius;
  for (const b of registry) {
    const d = Math.hypot(x - b.entrance.x, z - b.entrance.z);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

/** Placeholder export kept for the shared shell palette. */
export const INTERIOR_PALETTE = PAL;

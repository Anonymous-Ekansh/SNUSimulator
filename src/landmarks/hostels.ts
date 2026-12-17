import * as THREE from 'three';
import type { Position2 } from '../data/types';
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

export interface HostelSpec {
  featureId: string;
  name: string | null;
  ring: Position2[];
  levels: number;
  /** Courtyard / cluster point that the main entrance should face, when known. */
  anchor?: Position2;
  styleKey?: string;
}

const BRICK_FLOORS = 2;
const FLOOR_HEIGHT = 3.35;
const BRICK_HEIGHT = BRICK_FLOORS * FLOOR_HEIGHT; // 6.7 m red-brick lower storeys
const PARAPET_HEIGHT = 1.15;
const BAY_SPACING = 3.4;

function pushBox(bucket: THREE.BufferGeometry[], w: number, h: number, d: number, matrix: THREE.Matrix4): void {
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.applyMatrix4(matrix);
  geo.deleteAttribute('uv');
  bucket.push(geo);
}

function placeBox(bucket: THREE.BufferGeometry[], x: number, yCentre: number, z: number, yaw: number, w: number, h: number, d: number): void {
  const m = new THREE.Matrix4().makeRotationY(yaw);
  m.setPosition(x, yCentre, z);
  pushBox(bucket, w, h, d, m);
}

function cornerTowers(ring: Position2[], centre: Position2): { pos: Position2; yaw: number }[] {
  const pts = ring.slice(0, -1);
  const scored: { pos: Position2; turn: number; yaw: number }[] = [];
  for (let i = 0; i < pts.length; i += 1) {
    const prev = pts[(i - 1 + pts.length) % pts.length];
    const cur = pts[i];
    const next = pts[(i + 1) % pts.length];
    const a1 = Math.atan2(cur[1] - prev[1], cur[0] - prev[0]);
    const a2 = Math.atan2(next[1] - cur[1], next[0] - cur[0]);
    let turn = Math.abs(a2 - a1);
    if (turn > Math.PI) turn = 2 * Math.PI - turn;
    const len1 = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]);
    const len2 = Math.hypot(next[0] - cur[0], next[1] - cur[1]);
    if (len1 < 8 || len2 < 8) continue;
    scored.push({ pos: cur, turn, yaw: Math.atan2(next[0] - cur[0], next[1] - cur[1]) });
  }
  scored.sort((a, b) => b.turn - a.turn);
  const picked: { pos: Position2; yaw: number }[] = [];
  for (const s of scored) {
    if (picked.some((p) => Math.hypot(p.pos[0] - s.pos[0], p.pos[1] - s.pos[1]) < 22)) continue;
    // Pull the tower slightly inside the footprint so it reads as part of the massing.
    const dx = centre[0] - s.pos[0];
    const dz = centre[1] - s.pos[1];
    const len = Math.hypot(dx, dz) || 1;
    picked.push({ pos: [s.pos[0] + (dx / len) * 2.2, s.pos[1] + (dz / len) * 2.2], yaw: s.yaw });
    if (picked.length === 2) break;
  }
  return picked;
}

export function buildHostelSystem(
  specs: HostelSpec[],
  materials: LandmarkMaterials,
  windows: DetailInstancer,
  hedges: DetailInstancer,
) {
  const group = new THREE.Group();
  group.name = 'landmark-hostels';
  const buckets: Record<'cream' | 'trim' | 'brick' | 'roof', THREE.BufferGeometry[]> = {
    cream: [], trim: [], brick: [], roof: [],
  };
  const replacedIds: string[] = [];

  for (const spec of specs) {
    replacedIds.push(spec.featureId);
    const ring = spec.ring[0][0] === spec.ring[spec.ring.length - 1][0] && spec.ring[0][1] === spec.ring[spec.ring.length - 1][1]
      ? spec.ring
      : [...spec.ring, spec.ring[0]];
    const centre = centroidOf(ring);
    const fullRing = [[...ring]] as Position2[][];
    const levels = Math.max(3, Math.round(spec.levels));
    const wallHeight = levels * FLOOR_HEIGHT;
    const topY = wallHeight + PARAPET_HEIGHT;
    const brickH = Math.min(BRICK_HEIGHT, wallHeight - FLOOR_HEIGHT);
    const walls = wallSegments(ring, centre);

    // Cream upper massing, including parapet.
    buckets.cream.push(extrudeRings(fullRing, topY));

    // Red-brick lower storeys, slightly proud of the cream wall.
    buckets.brick.push(extrudeRings(scaledRingOffset(ring, centre, 0.12), brickH));

    // Flat roof slab and parapet cap.
    buckets.roof.push(extrudeRings(scaledRingOffset(ring, centre, -0.35), 0.18, wallHeight));
    buckets.trim.push(extrudeRings(scaledRingOffset(ring, centre, 0.44), 0.52, topY - 0.14));
    // Cornice band at the brick/cream junction and at every upper floor division.
    buckets.trim.push(extrudeRings(scaledRingOffset(ring, centre, 0.34), 0.38, brickH - 0.18));
    buckets.trim.push(extrudeRings(scaledRingOffset(ring, centre, 0.22), 0.2, brickH + 0.35));
    for (let floor = BRICK_FLOORS + 1; floor < levels; floor += 1) {
      buckets.trim.push(extrudeRings(scaledRingOffset(ring, centre, 0.18), 0.2, floor * FLOOR_HEIGHT - 0.1));
    }
    // Decorative notched parapet blocks along the roofline.
    buckets.trim.push(extrudeRings(scaledRingOffset(ring, centre, 0.22), 0.24, topY + 0.28));

    // Decorative parapet merlons along the two longest walls.
    const longest = [...walls].sort((a, b) => b.length - a.length).slice(0, 4);
    for (const wall of longest) {
      const step = 1.9;
      const count = Math.floor((wall.length - 1) / step);
      for (let k = 1; k < count; k += 2) {
        const t = k * step + 0.6;
        if (t > wall.length - 0.8) continue;
        const geo = wallBox(wall, t, topY + 0.7, 0.34, 0.95, 0.55, 0.2);
        buckets.trim.push(geo);
      }
    }

    // Stair / lift towers rising above the parapet at major wing corners.
    const towers = cornerTowers(ring, centre);
    for (const tower of towers) {
      const towerH = topY + 3.4;
      placeBox(buckets.cream, tower.pos[0], towerH / 2, tower.pos[1], tower.yaw, 5.4, towerH, 5.6);
      placeBox(buckets.trim, tower.pos[0], towerH + 0.2, tower.pos[1], tower.yaw, 6.0, 0.45, 6.2);
      placeBox(buckets.trim, tower.pos[0], topY - 0.4, tower.pos[1], tower.yaw, 5.9, 0.35, 6.1);
    }

    // Rooftop service volumes and water tanks.
    const roofSpots: [number, number][] = [
      [centre[0] + 8, centre[1] - 6], [centre[0] - 9, centre[1] + 5],
    ];
    for (const [rx, rz] of roofSpots) {
      placeBox(buckets.trim, rx, wallHeight + 1.1, rz, 0.2, 4.2, 2.2, 3.4);
      placeBox(buckets.roof, rx + 2.5, wallHeight + 0.9, rz + 1.2, 0.2, 2.2, 1.8, 2.2);
    }

    // Main entrance wall: faces the courtyard anchor when known, else the longest wall.
    let entranceWall: WallSegment;
    if (spec.anchor) {
      entranceWall = walls.reduce((best, w) => {
        const d = Math.hypot(w.midpoint[0] - spec.anchor![0], w.midpoint[1] - spec.anchor![1])
          / Math.max(w.length, 12);
        const bestD = Math.hypot(best.midpoint[0] - spec.anchor![0], best.midpoint[1] - spec.anchor![1])
          / Math.max(best.length, 12);
        return d < bestD ? w : best;
      }, walls[0]);
    } else {
      entranceWall = walls.reduce((best, w) => (w.length > best.length ? w : best), walls[0]);
    }
    const entranceAlong = entranceWall.length * 0.5;
    const eX = entranceWall.ax + entranceWall.dx * entranceAlong;
    const eZ = entranceWall.az + entranceWall.dz * entranceAlong;
    const ex = entranceWall.nx;
    const ez = entranceWall.nz;
    const eYaw = entranceWall.yaw;
    const portalWidth = 5.2;
    // Portal frame, projecting canopy, steps and glazed lobby door.
    placeBox(buckets.trim, eX + ex * 0.35, (wallHeight * 0.42) / 2, eZ + ez * 0.35, eYaw, portalWidth + 1.6, brickH + 0.4, 0.7);
    placeBox(buckets.brick, eX + ex * 0.75, brickH / 2, eZ + ez * 0.75, eYaw, portalWidth, brickH, 0.6);
    placeBox(buckets.trim, eX + ex * 2.1, 4.6, eZ + ez * 2.1, eYaw, portalWidth + 2.4, 0.42, 3.6);
    // Two slim columns supporting the entrance canopy.
    for (const side of [-1, 1]) {
      const along = entranceAlong + side * (portalWidth / 2 + 0.7);
      const cx = entranceWall.ax + entranceWall.dx * along + ex * 3.5;
      const cz = entranceWall.az + entranceWall.dz * along + ez * 3.5;
      placeBox(buckets.trim, cx, 2.3, cz, eYaw, 0.5, 4.6, 0.5);
    }
    // Steps.
    for (let s = 0; s < 3; s += 1) {
      const h = 0.45 - s * 0.15;
      placeBox(buckets.trim, eX + ex * (0.9 + s * 0.42), h / 2, eZ + ez * (0.9 + s * 0.42), eYaw, portalWidth + 1, h, 0.5);
    }
    // Glazed double door + transom light.
    windows.add(windowMatrix(
      { ...entranceWall, ax: eX - entranceWall.dx * entranceAlong, az: eZ - entranceWall.dz * entranceAlong },
      entranceAlong, 0.5, portalWidth - 1.1, 3.0, 1.06,
    ));
    windows.add(windowMatrix(
      { ...entranceWall, ax: eX - entranceWall.dx * entranceAlong, az: eZ - entranceWall.dz * entranceAlong },
      entranceAlong, 3.55, portalWidth - 1.1, 0.75, 1.06,
    ));

    // Windows, brick piers and cream recessed panels on every wall.
    for (const wall of walls) {
      if (wall.length < 6) continue;
      const margin = 1.5;
      const usable = wall.length - margin * 2;
      const bays = Math.max(1, Math.floor(usable / BAY_SPACING));
      const step = usable / bays;
      for (let b = 0; b <= bays; b += 1) {
        const along = margin + b * step;
        // Brick piers between bays on the lower brick storeys.
        if (b > 0 && b < bays) {
          buckets.brick.push(wallBox(wall, along, brickH / 2, 0.34, 0.62, brickH, 0.14));
        }
      }
      for (let b = 0; b < bays; b += 1) {
        const along = margin + (b + 0.5) * step;
        const wx = wall.ax + wall.dx * along;
        const wz = wall.az + wall.dz * along;
        const nearEntrance = Math.hypot(wx - eX, wz - eZ) < portalWidth / 2 + 1.3
          && (wall.nx * ex + wall.nz * ez) > 0.5;
        for (let floor = 0; floor < levels; floor += 1) {
          if (floor < BRICK_FLOORS) {
            if (nearEntrance) continue;
            // Cream recessed panel in the brick base with a dark window inside.
            const panelW = Math.min(1.5, step * 0.5);
            buckets.trim.push(wallBox(wall, along, brickH / 2 - 0.15, 0.18, panelW, brickH - 1.3, 0.14));
            windows.add(windowMatrix(wall, along, floor * FLOOR_HEIGHT + 1.05, 1.05, 1.5, 0.36));
          } else {
            windows.add(windowMatrix(wall, along, floor * FLOOR_HEIGHT + 1.0, 1.08, 1.42, 0.06));
            // Thin projecting cream sill under every upper window.
            buckets.trim.push(wallBox(wall, along, floor * FLOOR_HEIGHT + 0.9, 0.2, 1.32, 0.13, 0.02));
          }
        }
      }
    }

    // Low hedge strips along the courtyard-facing wall base (estimated landscaping).
    const hedgeWall = entranceWall;
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k += 1) {
        const along = entranceAlong + side * (portalWidth / 2 + 3.2 + k * 3.4);
        if (along < 2 || along > hedgeWall.length - 2) continue;
        const hx = hedgeWall.ax + hedgeWall.dx * along + ex * 2.0;
        const hz = hedgeWall.az + hedgeWall.dz * along + ez * 2.0;
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(hx, 0.55, hz),
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), hedgeWall.yaw),
          new THREE.Vector3(2.8, 0.8, 1.1),
        );
        hedges.add(m);
      }
    }
  }

  const materialMap: Record<keyof typeof buckets, THREE.Material> = {
    cream: materials.cream,
    trim: materials.creamTrim,
    brick: materials.brick,
    roof: materials.roofDark,
  };
  for (const key of Object.keys(buckets) as (keyof typeof buckets)[]) {
    if (buckets[key].length === 0) continue;
    const mesh = new THREE.Mesh(mergeParts(buckets[key]), materialMap[key]);
    mesh.name = `hostels-${key}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return { group, replacedIds };
}

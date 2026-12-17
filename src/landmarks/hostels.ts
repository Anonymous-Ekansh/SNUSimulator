import * as THREE from 'three';
import type { Position2 } from '../data/types';
import {
  DetailInstancer,
  centroidOf,
  extrudeRings,
  signedArea,
  wallBox,
  wallSegments,
  type LandmarkMaterials,
} from './facadeKit';

import { mergeColored, paintGeometry } from '../environment/materials';

export interface HostelSpec {
  featureId: string;
  name: string | null;
  ring: Position2[];
  levels: number;
  /** Courtyard / cluster point that the main entrance should face, when known. */
  anchor?: Position2;
  styleKey?: string;
}

// Proportional estimates from the hostel photographs and contemporary footage.
// See research/hostels.md for limits on transferring the reference to other wings.
const FLOOR = 3.35;
const BASE = FLOOR * 2;
const PITCH = 3.4;
const PLASTER = 0xf2e9d8;
const TRIM = 0xfff6e2;
const BRICK = 0xba604d;
const REVEAL = 0xb5a58d;
const FRAME = 0x433436;
const GLASS = 0x53616a;

// Single repeated bay in metre units. The outer face looks along +Z.
// Build only visible faces, including the inside returns of the openings.
function roomBay(levels: number): THREE.BufferGeometry {
  const vertices: number[] = [],
    colors: number[] = [];
  type Point = [number, number, number];
  function quad(tint: number, a: Point, b: Point, c: Point, d: Point) {
    const color = new THREE.Color(tint);
    for (const p of [a, b, c, a, c, d]) {
      vertices.push(...p);
      colors.push(color.r, color.g, color.b);
    }
  }
  function panel(tint: number, x: number, w: number, bottom: number, top: number, z: number) {
    const l = x - w / 2,
      r = x + w / 2;
    quad(tint, [l, bottom, z], [r, bottom, z], [r, top, z], [l, top, z]);
  }
  function opening(x: number, bottom: number, top: number, depth: number, front: number, arch: number) {
    for (const sign of [-1, 1]) {
      const a = sign * x;
      const side: [Point, Point, Point, Point] = [
        [a, bottom, depth],
        [a, bottom, front],
        [a, top, front],
        [a, top, depth],
      ];
      if (sign < 0) side.reverse();
      quad(REVEAL, ...side);
      const l = Math.min(0, a),
        r = Math.max(0, a);
      const h = top + arch;
      const y0 = sign < 0 ? top : h,
        y1 = sign < 0 ? h : top;
      quad(0x8c7765, [l, y0, depth], [r, y1, depth], [r, y1, front], [l, y0, front]);
      if (arch) quad(PLASTER, [l, y0, front], [r, y1, front], [r, h + 0.05, front], [l, h + 0.05, front]);
    }
    quad(REVEAL, [-x, bottom, front], [x, bottom, front], [x, bottom, depth], [-x, bottom, depth]);
  }
  // Double-height brick colonnade, continuous plaster panel behind.
  for (const side of [-1, 1]) {
    panel(BRICK, side * 1.31, 0.78, 0, BASE, 0.68);
  }
  opening(0.92, 0.15, BASE - 0.4, 0.015, 0.68, 0);
  panel(BRICK, 0, 1.84, 0, 0.15, 0.68);
  panel(BRICK, 0, 1.84, BASE - 0.4, BASE, 0.68);
  panel(TRIM, 0, 0.24, BASE - 0.39, BASE - 0.18, 0.69);
  panel(0xbaa994, 0, 1.84, 0.15, BASE - 0.4, 0.015);

  for (let i = 0; i < levels; i++) {
    const low = i < 2;
    const y = i * FLOOR;
    const sill = y + (low ? 0.83 : 0.95);
    const head = y + (low ? 2.73 : 2.58);
    const arch = i === levels - 1 || low ? 0 : 0.105;
    const half = low ? 0.71 : 0.79;
    if (!low) {
      for (const side of [-1, 1]) panel(PLASTER, side * 1.245, 0.91, y, y + FLOOR, 0.24);
      panel(PLASTER, 0, half * 2, y, sill, 0.24);
      opening(half, sill, head, 0.035, 0.24, arch);
      panel(PLASTER, 0, half * 2, head + (arch ? arch + 0.05 : 0), y + FLOOR, 0.24);
    }
    panel(FRAME, 0, half * 2, sill, head + arch, 0.035);
    for (const side of [-1, 1]) panel(GLASS, side * half * 0.48, half - 0.1, sill + 0.08, head - 0.065, 0.05);
  }
  const roof = FLOOR * levels;
  for (const sign of [-1, 1]) panel(0x887462, sign * 0.36, 0.2, roof + 0.65, roof + 0.84, 0.02);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function buildHostelSystem(
  specs: HostelSpec[],
  materials: LandmarkMaterials,
  _windows: DetailInstancer,
  hedges: DetailInstancer,
) {
  const group = new THREE.Group();
  group.name = 'landmark-hostels';
  const shell: THREE.BufferGeometry[] = [];
  const surface = materials.cream.clone();
  surface.color.set(0xffffff);
  surface.vertexColors = true;
  const modules = new Map<number, DetailInstancer>();
  const replacedIds: string[] = [];

  for (const spec of specs) {
    replacedIds.push(spec.featureId);
    const ring =
      spec.ring[0][0] === spec.ring[spec.ring.length - 1][0] &&
      spec.ring[0][1] === spec.ring[spec.ring.length - 1][1]
        ? spec.ring
        : [...spec.ring, spec.ring[0]];
    const centre = centroidOf(ring);
    const levels = spec.levels;
    const roof = levels * FLOOR;
    if (!modules.has(levels)) modules.set(levels, new DetailInstancer(roomBay(levels), surface));
    const bays = modules.get(levels)!;
    const walls = wallSegments(ring, centre);
    // A centroid test incorrectly reverses inward-facing courtyard walls.
    const winding = Math.sign(signedArea(ring));
    for (const w of walls) {
      w.nx = winding * w.dz;
      w.nz = -winding * w.dx;
      w.yaw = Math.atan2(w.nx, w.nz);
    }
    shell.push(paintGeometry(extrudeRings([ring], roof + 1.05), PLASTER));
    const anchor = spec.anchor;
    const eligible = walls.filter(
      (w) =>
        w.length >= 9 &&
        anchor &&
        (anchor[0] - w.midpoint[0]) * w.nx + (anchor[1] - w.midpoint[1]) * w.nz > 0,
    );
    const distance = (w: (typeof walls)[number]) =>
      anchor ? Math.hypot(w.midpoint[0] - anchor[0], w.midpoint[1] - anchor[1]) : Infinity;
    const entranceWall = eligible.sort((a, b) => distance(a) - distance(b))[0];

    for (const [index, wall] of walls.entries()) {
      // Extend trim and end piers to the mitre at each convex corner.
      function miter(delta: number) {
        const other = walls[(index + walls.length + delta) % walls.length];
        const turn = delta * winding * (wall.dx * other.dz - wall.dz * other.dx);
        const dot = wall.dx * other.dx + wall.dz * other.dz;
        return THREE.MathUtils.clamp(turn / Math.max(0.01, 1 + dot), 0, 1.5);
      }
      const left = miter(-1),
        right = miter(1);
      const mid = wall.length / 2;
      function part(
        color: number,
        along: number,
        y: number,
        depth: number,
        width: number,
        height: number,
        offset = 0,
      ) {
        shell.push(paintGeometry(wallBox(wall, along, y, depth, width, height, offset), color));
      }
      // Projecting string courses, a deep frieze under the top floor, flat coping.
      function course(color: number, y: number, d: number, h: number) {
        part(color, mid + ((right - left) * d) / 2, y, d, wall.length + (right + left) * d, h);
      }
      course(TRIM, BASE + 0.005, 0.82, 0.16);
      course(BRICK, BASE + 0.29, 0.74, 0.41);
      course(TRIM, BASE + 0.54, 0.79, 0.1);
      course(TRIM, roof - FLOOR, 0.48, 0.24);
      course(TRIM, roof, 0.42, 0.19);
      course(TRIM, roof + 1.04, 0.36, 0.16);
      for (const [extension, direction, at] of [
        [left, -1, 0],
        [right, 1, wall.length],
      ]) {
        if (extension < 0.001) continue;
        part(BRICK, at + direction * extension * 0.34, BASE / 2, 0.68, extension * 0.68, BASE);
        part(
          PLASTER,
          at + direction * extension * 0.12,
          (BASE + roof) / 2,
          0.24,
          extension * 0.24,
          roof - BASE,
        );
      }
      const portal = wall === entranceWall;
      const spans = portal ? 2 : 1;
      const length = (wall.length - (portal ? 5.4 : 0)) / spans;
      for (let side = 0; side < spans; side++) {
        const start = side ? mid + 2.7 : 0;
        const count = length < 3.1 ? 0 : Math.round(length / PITCH);
        const width = count ? (length - 0.42) / count : 0;
        if (!count) {
          part(BRICK, start + length / 2, BASE / 2, 0.68, length, BASE);
          continue;
        }
        for (const edge of [start + 0.105, start + length - 0.105]) {
          part(BRICK, edge, BASE / 2, 0.68, 0.21, BASE);
          part(PLASTER, edge, (BASE + roof) / 2, 0.24, 0.21, roof - BASE);
        }
        for (let b = 0; b < count; b++) {
          const along = start + 0.21 + (b + 0.5) * width;
          bays.box(wall.ax + wall.dx * along, 0, wall.az + wall.dz * along, wall.yaw, width / PITCH, 1, 1);
        }
      }
      if (!portal) continue;
      // Recessed metal-framed vestibule and transom, contemporary 05:51.
      part(FRAME, mid, BASE / 2, 0.08, 5.4, BASE);
      for (let p = -1.5; p <= 1.5; p++) {
        part(GLASS, mid + p * 1.2, 1.77, 0.035, 1.14, 2.77, 0.08);
        part(0x749198, mid + p * 1.2, 4.83, 0.035, 1.14, 1.9, 0.08);
      }
      part(PLASTER, mid, 3.51, 0.14, 4.84, 0.65, 0.08);
      part(BRICK, mid, BASE - 0.33, 0.68, 5.4, 0.66);
      for (const side of [-1, 1]) part(BRICK, mid + side * 2.55, BASE / 2, 0.68, 0.3, BASE);
      for (let i = 0; i < 3; i++)
        part(0x766e64, mid, 0.06 * (3 - i), 0.4, 4.8, 0.12 * (3 - i), 0.12 + 0.4 * i);
    }

    if (!entranceWall) continue;
    const entranceAlong = entranceWall.length / 2;
    const ex = entranceWall.nx,
      ez = entranceWall.nz;
    const portalWidth = 5.4;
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

  if (shell.length) {
    const mesh = new THREE.Mesh(mergeColored(shell), surface);
    mesh.name = 'hostels-shell';
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  for (const [levels, bays] of modules) {
    const mesh = bays.build('hostels-bays-' + levels);
    if (mesh) group.add(mesh);
  }
  return { group, replacedIds };
}

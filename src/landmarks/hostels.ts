import * as THREE from 'three';
import { wallApproach, type LandscapeRequests } from '../environment/requests';
import { LandscapeIndex } from '../environment/spatial';
import type { CampusDataset, Position2 } from '../data/types';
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
const PLASTER = 0xf1e4cb;
const TRIM = 0xfff8ea;
const BRICK = 0xc85f47;
const REVEAL = 0xb5a58d;
const FRAME = 0x433436;
const GLASS = 0x53616a;

// Mipmapped running bond, generated once for every residential wing.
// Neutral white at the origin lets untextured trim share the same batch.
function brickTile() {
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const row = y >> 3;
      const sx = (x + 16 * (row % 2)) % size;
      const mortar = sx % 32 === 0 || y % 8 === 0;
      const tone = 173 + ((row * 53 + (sx >> 5) * 31) % 51) + ((sx * 19 + y * 7) % 9);
      const k = (y * size + x) * 4;
      pixels[k] = mortar ? 255 : tone;
      pixels[k + 1] = mortar ? 255 : tone;
      pixels[k + 2] = mortar ? 255 : tone;
      pixels[k + 3] = 255;
    }
  const tile = new THREE.DataTexture(pixels, size, size);
  tile.generateMipmaps = true;
  tile.minFilter = THREE.LinearMipmapLinearFilter;
  tile.magFilter = THREE.LinearFilter;
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  tile.needsUpdate = true;
  return tile;
}

// Project along the face tangent so that the brick courses stay level on
// curved wings. Bake a soft contact gradient below the courses and at grade.
function finish(g: THREE.BufferGeometry) {
  const { position: p, normal: n, color: c } = g.attributes;
  const uv = new THREE.BufferAttribute(new Float32Array(p.count * 2), 2);
  const brick = new THREE.Color(BRICK);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const isBrick = Math.abs(c.getX(i) - brick.r) < 0.0001 && Math.abs(c.getY(i) - brick.g) < 0.0001;
    if (isBrick && Math.abs(n.getY(i)) < 0.1) {
      const u = p.getX(i) * n.getZ(i) - p.getZ(i) * n.getX(i);
      uv.setXY(i, u / 1.92, y / 2.56);
    } else uv.setXY(i, 0.5 / 256, 0.5 / 256);
    const shade = (y < 0.25 ? 0.75 : y < 0.9 ? 0.85 : 1) * (y >= BASE - 0.45 && y <= BASE ? 0.78 : 1);
    c.setXYZ(i, c.getX(i) * shade, c.getY(i) * shade, c.getZ(i) * shade);
  }
  g.setAttribute('uv', uv);
  return g;
}

// Clipped shrubs, with small irregularities around the pruning envelope.
function hedgeModule() {
  const g = new THREE.BoxGeometry(1, 1, 1, 6, 2, 3);
  const pos = g.attributes.position;
  const color = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const f = Math.sin(x * 147 + y * 41 + z * 77) * 0.5 + 0.5;
    const edge = Math.max(0, Math.abs(x) - 0.37) + Math.max(0, Math.abs(z) - 0.3);
    pos.setXYZ(i, x * (1 + 0.045 * f), y * (1 - 0.48 * edge) + 0.06 * f, z * (1 + 0.09 * f));
    const tint = new THREE.Color(0x81945c).multiplyScalar((y + 0.84) * (0.52 + f * 0.62));
    color.setXYZ(i, tint.r, tint.g, tint.b);
  }
  g.computeVertexNormals();
  g.setAttribute('color', color);
  return g;
}

// Single repeated bay in metre units. The outer face looks along +Z.
// Build only visible faces, including the inside returns of the openings.
function roomBay(levels: number) {
  const panes: number[] = [];
  const vertices: number[] = [],
    colors: number[] = [];
  type Point = [number, number, number];
  function quad(tint: number, a: Point, b: Point, c: Point, d: Point) {
    if (tint === GLASS) {
      panes.push(...a, ...b, ...c, ...a, ...c, ...d);
      return;
    }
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
    const half = low ? 0.71 : 0.6;
    if (!low) {
      // Horizontal string course at every upper floor line, as in hostel1.jpeg.
      panel(0xe3d2b4, 0, 3.4, y - 0.075, y + 0.065, 0.262);
      panel(0xfdf6e8, 0, 3.4, y - 0.115, y - 0.075, 0.256);
      for (const side of [-1, 1]) panel(PLASTER, side * 1.35, 0.7, y, y + FLOOR, 0.24);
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
  const glazing = new THREE.BufferGeometry();
  glazing.setAttribute('position', new THREE.Float32BufferAttribute(panes, 3));
  glazing.computeVertexNormals();
  return { opaque: finish(geometry), glazing };
}

export function buildHostelSystem(
  specs: HostelSpec[],
  materials: LandmarkMaterials,
  dataset: CampusDataset,
  requests: LandscapeRequests,
  shrubMaterial: THREE.MeshStandardMaterial,
) {
  const group = new THREE.Group();
  group.name = 'landmark-hostels';
  const shell: THREE.BufferGeometry[] = [];
  const entranceSigns: { geometry: THREE.BufferGeometry; texture: THREE.CanvasTexture }[] = [];
  const signNames: Record<string, string> = {
    'way/369149873': 'SUNDERBANS  ·  1A', 'way/369149871': 'CHILIKA  ·  1B',
    'way/369216636': 'HEMIS  ·  2A', 'way/369217548': 'KAZIRANGA  ·  2B / 2BX',
    'way/369249655': 'PERIYAR  ·  2C', 'way/369376660': 'GIR  ·  3A',
    'way/369386752': 'DIBANG  ·  3B', 'way/369376659': 'KANHA  ·  3C',
    'way/1473676591': 'MANAS  ·  4A', 'way/1473676590': 'MARINE  ·  4B',
    'way/1473676586': 'MUDUMALAI  ·  4C', 'way/1473676588': 'BETLA  ·  5A',
    'way/1473676589': 'BANDIPUR  ·  5B', 'way/1473676587': 'BANDHAVGARH  ·  5C',
    'way/1473676598': 'SARISKA  ·  6A', 'way/1473676597': 'SATPURA  ·  6B',
    'way/369149874': 'EAGLE NEST',
  };
  const surface = materials.cream.clone();
  surface.color.set(0xffffff);
  surface.vertexColors = true;
  surface.map = brickTile();
  const modules = new Map<number, { walls: DetailInstancer; glass: DetailInstancer }>();
  const garden = new LandscapeIndex(dataset);
  const hedges = new DetailInstancer(hedgeModule(), shrubMaterial);
  const clear = (x: number, z: number, r: number) =>
    garden.pathClearance(x, z, false) > r &&
    garden.pathClearance(x, z, true) > r &&
    garden.nearestPolyDistance(garden.buildings, x, z, r) > r;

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
    if (!modules.has(levels)) {
      const { opaque, glazing } = roomBay(levels);
      modules.set(levels, {
        walls: new DetailInstancer(opaque, surface),
        glass: new DetailInstancer(glazing, materials.glassDark),
      });
    }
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

    if (entranceWall) requests.entrances.set(spec.featureId, [wallApproach(entranceWall)]);
    if (entranceWall) {
      const label = signNames[spec.featureId] ?? spec.name?.replace(/^Hostel\s*/i, 'HOSTEL ') ?? 'HOSTEL';
      const canvas = document.createElement('canvas');
      canvas.width = 1024; canvas.height = 160;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#fffdf7'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#343b42'; ctx.font = 'bold 62px Arial, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label.toUpperCase(), 512, 80, 990);
      const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
      const plane = new THREE.PlaneGeometry(4.65, 0.62);
      plane.rotateY(entranceWall.yaw).translate(
        entranceWall.midpoint[0] + entranceWall.nx * 0.24,
        3.51,
        entranceWall.midpoint[1] + entranceWall.nz * 0.24,
      );
      entranceSigns.push({ geometry: plane, texture });
    }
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
      const portal = wall === entranceWall;
      if (portal) {
        // The central two-storey glazing interrupts the top string course.
        const halfWidth = mid - 2.27;
        part(TRIM, (halfWidth - left * 0.48) / 2, roof - FLOOR, 0.48, halfWidth + left * 0.48, 0.24);
        part(
          TRIM,
          wall.length - (halfWidth - right * 0.48) / 2,
          roof - FLOOR,
          0.48,
          halfWidth + right * 0.48,
          0.24,
        );
      } else course(TRIM, roof - FLOOR, 0.48, 0.24);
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
          for (const layer of [bays.walls, bays.glass])
            layer.box(wall.ax + wall.dx * along, 0, wall.az + wall.dz * along, wall.yaw, width / PITCH, 1, 1);
        }
      }
      // Courtyard planting follows clear wall runs, broken wherever a mapped
      // path crosses a prospective hedge. Never obstruct the proxy entrance.
      if (
        anchor &&
        (anchor[0] - wall.midpoint[0]) * wall.nx + (anchor[1] - wall.midpoint[1]) * wall.nz > 0 &&
        distance(wall) < 45
      ) {
        for (let k = 2; k < wall.length - 1.5; k += 2.5) {
          if (portal && Math.abs(k - mid) < 4.2) continue;
          const x = wall.ax + wall.dx * k + wall.nx * 2.1;
          const z = wall.az + wall.dz * k + wall.nz * 2.1;
          if ([-1, 0, 1].every((d) => clear(x + wall.dx * d, z + wall.dz * d, 0.75))) {
            hedges.box(x, 0.48, z, wall.yaw, 2.52, 0.83, 1);
          }
          const tx = x + wall.nx * 2.3,
            tz = z + wall.nz * 2.3;
          if (
            clear(tx, tz, 1.45) &&
            garden.nearestPolyDistance(garden.buildings, tx, tz, 2.8) > 2.8 &&
            requests.trees.every((t) => Math.hypot(t.x - tx, t.z - tz) > 9)
          ) {
            requests.trees.push({
              x: tx,
              z: tz,
              height: 5.6 + (index % 3) * 0.6,
              crownScale: 3.2,
              flowering: index % 3 === 0,
            });
          }
        }
      }
      if (!portal) continue;
      // Paired lower windows and a two-level gridded light over the lobby.
      // See hostel1.jpeg and contemporary 04:33, 05:51.
      for (let i = 2; i < levels - 2; i++) {
        for (let j = -1; j <= 1; j++) {
          const x = mid + j * 1.65;
          part(FRAME, x, (i + 0.52) * FLOOR, 0.06, 1.42, 1.68);
          for (const side of [-1, 1])
            part(GLASS, x + side * 0.33, (i + 0.52) * FLOOR, 0.025, 0.59, 1.52, 0.06);
        }
      }
      part(FRAME, mid, roof - FLOOR, 0.09, 4.58, 4.95);
      for (let p = -1.5; p <= 1.5; p++)
        for (const sign of [-1, 1]) {
          part(0x587583, mid + p * 1.12, roof - FLOOR + sign * 1.22, 0.04, 1.05, 2.34, 0.09);
        }
      part(TRIM, mid, roof + 1.28, 0.4, 5.4, 0.46);
      part(TRIM, mid, roof + 1.55, 0.56, 5.6, 0.14);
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
  }
  const hedgeMesh = hedges.build('landmark-hedges');
  if (hedgeMesh) group.add(hedgeMesh);
  for (const { geometry, texture } of entranceSigns) {
    const sign = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
    sign.name = 'hostel-entrance-name';
    group.add(sign);
  }
  if (shell.length) {
    const mesh = new THREE.Mesh(finish(mergeColored(shell)), surface);
    mesh.name = 'hostels-shell';
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  for (const [levels, bays] of modules) {
    for (const [name, layer] of Object.entries(bays)) {
      const mesh = layer.build('hostels-' + name + '-' + levels);
      if (mesh) {
        if (name === 'glass') mesh.castShadow = false;
        group.add(mesh);
      }
    }
  }
  return { group, replacedIds };
}

import * as THREE from 'three';
import { mergeColored, paintGeometry } from '../environment/materials';
import type { Position2 } from '../data/types';
import {
  centroidOf, extrudeRings, mergeParts, scaledRingOffset, wallBox, wallSegments,
  type LandmarkMaterials, type WallSegment,
} from './facadeKit';

/**
 * Research Annexe / R Block (OSM way/369231611).
 *
 * Style and design are estimated from the supplied Research Block photograph:
 * four cream-clad storeys, a double-height dark teal curtain wall centred on
 * the long curved front, paired punched windows with pale frames, a taller
 * square tower at the left end, a shorter tower at the right end, brackets
 * under the cornice, and small upper-floor windows with wall air conditioners.
 * The 100 m x 42 m OSM footprint is unchanged. Levels and details are estimated.
 */

type Parts = THREE.BufferGeometry[];
interface Skin { stone: Parts; trim: Parts; glass: Parts; frame: Parts }

const FLOOR_HEIGHT = 3.85;
const LEVELS = 4;
const WALL_HEIGHT = FLOOR_HEIGHT * LEVELS;
const PARAPET = 1.05;
const TOP_Y = WALL_HEIGHT + PARAPET;
const WHITE = 0xf4f1e8;
const MULLION = 0x3b4a4c;
const AC_UNIT = 0xb4b1a8;
const JOINT = 0xd7ccb7;

function addFrame(skin: Skin, geo: THREE.BufferGeometry, colour: number): void {
  skin.frame.push(paintGeometry(geo, colour));
}

/** Rectangular glazed opening with a pale frame, centre mullion and sill. */
function addWindow(
  skin: Skin, wall: WallSegment, along: number, y: number, width: number, height: number,
  options: { frame?: number; mullion?: boolean; ac?: boolean } = {},
): void {
  const frame = options.frame ?? WHITE;
  skin.glass.push(wallBox(wall, along, y, 0.05, width, height, 0.03));
  const border = 0.11;
  addFrame(skin, wallBox(wall, along, y + height / 2 - border / 4, 0.1, width + border, border * 0.9, 0.07), frame);
  addFrame(skin, wallBox(wall, along, y - height / 2 + border / 4, 0.1, width + border, border * 0.9, 0.07), frame);
  addFrame(skin, wallBox(wall, along - width / 2 + border / 4, y, 0.1, border * 0.9, height, 0.07), frame);
  addFrame(skin, wallBox(wall, along + width / 2 - border / 4, y, 0.1, border * 0.9, height, 0.07), frame);
  if (options.mullion !== false) {
    addFrame(skin, wallBox(wall, along, y, 0.09, 0.07, height, 0.09), frame);
  }
  if (options.ac) {
    addFrame(skin, wallBox(wall, along, y - height / 2 - 0.42, 0.34, 0.8, 0.46, 0.06), AC_UNIT);
    addFrame(skin, wallBox(wall, along, y - height / 2 - 0.2, 0.36, 0.86, 0.07, 0.05), 0x7d7c76);
  }
}

/** Square tower pier with three tall louvre slots near the head. */
function addTower(
  skin: Skin, wall: WallSegment, along: number, width: number, depth: number,
  top: number, slots: boolean,
): void {
  const centreY = top / 2;
  skin.stone.push(wallBox(wall, along, centreY, depth, width, top, 0));
  // Pale cladding bands and head trim.
  for (const y of [FLOOR_HEIGHT, FLOOR_HEIGHT * 2, FLOOR_HEIGHT * 3, top - 0.22, top - 1.05]) {
    addFrame(skin, wallBox(wall, along, y, depth + 0.06, width + 0.06, 0.12, 0.01), JOINT);
  }
  addFrame(skin, wallBox(wall, along, top + 0.12, depth + 0.26, width + 0.34, 0.28, 0.02), WHITE);
  addFrame(skin, wallBox(wall, along, top - 0.58, depth + 0.2, width + 0.24, 0.16, 0.02), WHITE);
  for (const side of [-1, 1]) {
    addFrame(skin, wallBox(wall, along + side * (width / 2 - 0.16), top / 2, depth + 0.07, 0.24, top - 0.3, 0.01), JOINT);
  }
  if (slots) {
    for (let i = -1; i <= 1; i += 1) {
      addFrame(skin, wallBox(wall, along + i * width * 0.26, top - 1.55, depth + 0.03, 0.34, 1.15, 0.09), MULLION);
    }
    // Stepped central crown block seen on the taller left tower.
    skin.stone.push(wallBox(wall, along, top + 0.62, depth * 0.62, width * 0.6, 0.82, 0));
    addFrame(skin, wallBox(wall, along, top + 1.06, depth * 0.64 + 0.1, width * 0.66, 0.14, 0.02), WHITE);
  }
}

/** Double-height dark teal curtain wall with white framing and glass doors. */
function addCurtainWall(skin: Skin, wall: WallSegment): void {
  const width = wall.length;
  const height = FLOOR_HEIGHT * 2 - 0.22;
  const centre = wall.length / 2;
  // Dark glass field, slightly recessed behind the frame line.
  skin.glass.push(wallBox(wall, centre, height / 2 + 0.1, 0.12, width, height, 0.05));
  // Grid of strong pale mullions.
  const columns = Math.max(4, Math.round(width / 1.75));
  for (let i = 0; i <= columns; i += 1) {
    const along = (i / columns) * width;
    addFrame(skin, wallBox(wall, along, height / 2 + 0.1, 0.11, 0.1, height + 0.1, 0.12), WHITE);
  }
  const rows = Math.max(3, Math.round(height / 1.28));
  for (let j = 0; j <= rows; j += 1) {
    const y = 0.1 + (j / rows) * height;
    addFrame(skin, wallBox(wall, centre, y, 0.11, width + 0.1, 0.1, 0.13), WHITE);
  }
  // Cream stone surround.
  addFrame(skin, wallBox(wall, centre, height + 0.34, 0.34, width + 0.5, 0.3, 0.07), WHITE);
  addFrame(skin, wallBox(wall, centre, 0.02, 0.34, width + 0.5, 0.2, 0.05), WHITE);
  for (const side of [-1, 1]) {
    addFrame(skin, wallBox(wall, centre + side * (width / 2 + 0.16), height / 2 + 0.2, 0.34, 0.34, height + 0.4, 0.06), WHITE);
  }
  // Central double glass doors in white frames.
  const doorW = Math.min(3.4, width * 0.34);
  const doorH = 2.7;
  skin.glass.push(wallBox(wall, centre, doorH / 2 + 0.02, 0.2, doorW, doorH, 0.11));
  addFrame(skin, wallBox(wall, centre, doorH + 0.08, 0.3, doorW + 0.22, 0.18, 0.12), WHITE);
  addFrame(skin, wallBox(wall, centre, doorH / 2, 0.3, 0.09, doorH, 0.13), WHITE);
  for (const side of [-1, 1]) {
    addFrame(skin, wallBox(wall, centre + side * doorW / 2, doorH / 2, 0.3, 0.15, doorH, 0.13), WHITE);
    addFrame(skin, wallBox(wall, centre + side * doorW / 4, doorH * 0.72, 0.26, doorW / 2 - 0.08, 0.08, 0.12), WHITE);
  }
  // Low step at the door.
  addFrame(skin, wallBox(wall, centre, 0.07, 1.5, doorW + 1.8, 0.14, 0.02), 0xc9c2b2);
}

export function buildResearchBlock(
  rawRing: Position2[],
  materials: LandmarkMaterials,
  vertexProps: THREE.MeshStandardMaterial,
  onDoor?: (wall: WallSegment) => void,
): THREE.Group | null {
  if (rawRing.length < 4) return null;
  const ring = rawRing[0][0] === rawRing.at(-1)![0] && rawRing[0][1] === rawRing.at(-1)![1]
    ? rawRing
    : [...rawRing, rawRing[0]];
  const centre = centroidOf(ring);
  const walls = wallSegments(ring, centre);
  if (walls.length < 4) return null;

  // The long front is the contiguous run of walls with the strongest average
  // outward normal. On this footprint the south arc faces the lawn and photo.
  let frontScore = 0;
  let frontNz = 0;
  for (const w of walls) {
    frontScore += w.length;
    frontNz += w.nz * w.length;
  }
  frontScore = frontNz / Math.max(1, frontScore) >= 0 ? 1 : -1;
  const frontWalls = walls.filter((w) => w.nz * frontScore > 0.35);
  if (frontWalls.length < 2) return null;
  const frontLength = frontWalls.reduce((sum, w) => sum + w.length, 0);
  const frontSet = new Set(frontWalls.map((w) => w.midpoint[0] + ',' + w.midpoint[1]));

  const skin: Skin = { stone: [], trim: [], glass: [], frame: [] };

  // Body, plinth band, string courses and flat roof.
  skin.stone.push(extrudeRings([ring], TOP_Y));
  skin.trim.push(extrudeRings(scaledRingOffset(ring, centre, 0.16), 0.3, 0.0));
  for (let level = 1; level <= LEVELS; level += 1) {
    skin.trim.push(extrudeRings(scaledRingOffset(ring, centre, 0.08), 0.09, level * FLOOR_HEIGHT - 0.05));
  }
  skin.trim.push(extrudeRings(scaledRingOffset(ring, centre, 0.32), 0.26, TOP_Y - 0.16));
  skin.stone.push(extrudeRings(scaledRingOffset(ring, centre, -0.5), 0.24, WALL_HEIGHT + 0.25));

  // Central double-height curtain wall: spans the two middle front segments.
  let frontArc = 0;
  let curtainCentre = -1;
  for (const w of frontWalls) {
    const mid = frontArc + w.length / 2;
    if (curtainCentre < 0 || Math.abs(mid - frontLength / 2) < Math.abs(curtainCentre - frontLength / 2)) {
      curtainCentre = mid;
    }
    frontArc += w.length;
  }
  const curtainWidth = Math.min(18.5, frontLength * 0.2);
  const curtainStart = Math.max(0, curtainCentre - curtainWidth / 2);
  const curtainEnd = Math.min(frontLength, curtainStart + curtainWidth);
  // Build the curtain wall on a straight frame whose chord follows the front.
  const pointOnFront = (s: number): { x: number; z: number; nx: number; nz: number; dx: number; dz: number } => {
    let acc = 0;
    for (const w of frontWalls) {
      if (s <= acc + w.length || w === frontWalls[frontWalls.length - 1]) {
        const along = Math.max(0, Math.min(w.length, s - acc));
        return {
          x: w.ax + w.dx * along, z: w.az + w.dz * along,
          nx: w.nx, nz: w.nz, dx: w.dx, dz: w.dz,
        };
      }
      acc += w.length;
    }
    return { x: 0, z: 0, nx: 0, nz: 1, dx: 1, dz: 0 };
  };
  {
    const a = pointOnFront(curtainStart);
    const b = pointOnFront(curtainEnd);
    const chordDx = b.x - a.x;
    const chordDz = b.z - a.z;
    const chordLen = Math.hypot(chordDx, chordDz) || 1;
    const dx = chordDx / chordLen;
    const dz = chordDz / chordLen;
    let nx = dz;
    let nz = -dx;
    if (nx * a.nx + nz * a.nz < 0) { nx = -nx; nz = -nz; }
    // Sample the arc's greatest outward bulge to seat the glass outside the curve.
    let offset = 0;
    for (let i = 0; i <= 8; i += 1) {
      const p = pointOnFront(curtainStart + (i / 8) * (curtainEnd - curtainStart));
      const out = (p.x - a.x) * nx + (p.z - a.z) * nz;
      offset = Math.max(offset, out);
    }
    const ox = a.x + nx * (offset + 0.08);
    const oz = a.z + nz * (offset + 0.08);
    const curtainWall: WallSegment = {
      ax: ox, az: oz, bx: ox + dx * chordLen, bz: oz + dz * chordLen,
      dx, dz, length: chordLen, nx, nz, yaw: Math.atan2(nx, nz),
      midpoint: [ox + dx * chordLen / 2, oz + dz * chordLen / 2],
    };
    onDoor?.(curtainWall);
    addCurtainWall(skin, curtainWall);
  }

  // Front towers at the two ends of the long facade.
  {
    const left = pointOnFront(2.7);
    const right = pointOnFront(frontLength - 2.7);
    const mkTowerWall = (p: typeof left): WallSegment => ({
      ax: p.x, az: p.z, bx: p.x + p.dx, bz: p.z + p.dz,
      dx: p.dx, dz: p.dz, length: 1, nx: p.nx, nz: p.nz,
      yaw: Math.atan2(p.nx, p.nz), midpoint: [p.x, p.z],
    });
    addTower(skin, mkTowerWall(left), 0, 4.2, 1.55, TOP_Y + 3.4, true);
    addTower(skin, mkTowerWall(right), 0, 3.8, 1.35, TOP_Y + 1.7, true);
  }

  // Facade bays and cladding.
  for (const w of walls) {
    const isFront = frontSet.has(w.midpoint[0] + ',' + w.midpoint[1]);
    if (isFront) {
      // Cornice brackets and parapet slots along the long front.
      const count = Math.max(2, Math.floor(w.length / 2.25));
      for (let i = 0; i <= count; i += 1) {
        const along = (i / count) * w.length;
        addFrame(skin, wallBox(w, along, WALL_HEIGHT - 0.18, 0.54, 0.2, 0.62, 0.12), WHITE);
        addFrame(skin, wallBox(w, along, TOP_Y - 0.02, 0.42, 0.46, 0.52, 0.05), JOINT);
      }
    }
    // Continuous pale cornice and base band on every wall.
    skin.trim.push(wallBox(w, w.length / 2, TOP_Y - 0.28, 0.5, w.length + 0.2, 0.34));
    skin.trim.push(wallBox(w, w.length / 2, 0.36, 0.2, w.length + 0.1, 0.62));

    const baySpacing = isFront ? 5.35 : 5.6;
    const bays = Math.max(1, Math.round(w.length / baySpacing));
    const step = w.length / bays;
    for (let bay = 0; bay < bays; bay += 1) {
      const along = (bay + 0.5) * step;
      // Vertical cladding joint and slim pier at bay boundaries.
      addFrame(skin, wallBox(w, bay * step, WALL_HEIGHT / 2, 0.06, 0.05, WALL_HEIGHT, 0.03), JOINT);
      addFrame(skin, wallBox(w, bay * step, WALL_HEIGHT / 2, 0.17, 0.28, WALL_HEIGHT, 0.03), WHITE);

      if (isFront) {
        // Skip the curtain-wall zone and the tower footprints.
        let arc = 0;
        for (const fw of frontWalls) {
          if (fw.midpoint[0] === w.midpoint[0] && fw.midpoint[1] === w.midpoint[1]) break;
          arc += fw.length;
        }
        const absAlong = arc + along;
        // Skip bays that fall inside the curtain wall or the end towers.
        const towerL = 2.7;
        const towerR = frontLength - 2.7;
        if ((absAlong > curtainStart - 0.9 && absAlong < curtainEnd + 0.9)
          || Math.abs(absAlong - towerL) < 2.6 || Math.abs(absAlong - towerR) < 2.4) continue;
        for (let floor = 0; floor < LEVELS; floor += 1) {
          const y = floor * FLOOR_HEIGHT;
          if (floor === LEVELS - 1) {
            // Small paired upper windows with air-conditioning units below some.
            for (const side of [-1, 1]) {
              addWindow(skin, w, along + side * step * 0.14, y + 2.0, 0.9, 1.15, { ac: side > 0 && bay % 3 === 0 });
            }
          } else {
            const winW = floor === 0 ? 1.32 : 1.24;
            const winH = floor === 0 ? 1.95 : 1.72;
            const winY = floor === 0 ? 2.35 : y + 2.05;
            for (const side of [-1, 1]) {
              addWindow(skin, w, along + side * 0.82, winY, winW, winH, { mullion: true });
            }
          }
        }
      } else {
        // Rear and end walls: simpler punched window grid with the same language.
        for (let floor = 0; floor < LEVELS; floor += 1) {
          const small = floor === LEVELS - 1;
          const winW = small ? 1.0 : 1.35;
          const winH = small ? 1.2 : 1.85;
          const y = small ? floor * FLOOR_HEIGHT + 1.95 : floor * FLOOR_HEIGHT + (floor === 0 ? 2.3 : 2.05);
          addWindow(skin, w, along, y, winW, winH, { ac: small && (bay % 2 === 0) });
        }
      }
    }
    // A few extra pilasters on the rear for a finished spread.
    if (!isFront && w.length > 18) {
      const piers = Math.max(2, Math.round(w.length / 8));
      for (let i = 1; i < piers; i += 1) {
        addFrame(skin, wallBox(w, (i / piers) * w.length, WALL_HEIGHT / 2, 0.18, 0.36, WALL_HEIGHT, 0.03), WHITE);
      }
    }
  }

  // Parapet cap on top of the body.
  skin.trim.push(extrudeRings(scaledRingOffset(ring, centre, 0.1), 0.18, TOP_Y));

  const group = new THREE.Group();
  group.name = 'landmark-research-block';
  // Fold the pale trim into the vertex-coloured frame mesh so the block uses
  // three draw calls: stone, glass and frame.
  for (const part of skin.trim) {
    if (!part.hasAttribute('color')) paintGeometry(part, 0xf6efe0);
    skin.frame.push(part);
  }
  for (const [key, mat, parts] of [
    ['stone', materials.cream, skin.stone],
    ['glass', materials.glassTeal, skin.glass],
  ] as const) {
    if (!parts.length) continue;
    const mesh = new THREE.Mesh(mergeParts([...parts]), mat);
    mesh.name = 'research-' + key;
    mesh.castShadow = key !== 'glass';
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  if (skin.frame.length) {
    const frame = new THREE.Mesh(mergeColored(skin.frame), vertexProps);
    frame.name = 'research-frame';
    frame.castShadow = true;
    frame.receiveShadow = true;
    group.add(frame);
  }
  return group;
}

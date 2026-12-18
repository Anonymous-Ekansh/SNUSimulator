import * as THREE from 'three';
import { mergeColored, paintGeometry } from '../environment/materials';
import type { Position2 } from '../data/types';
import {
  centroidOf, extrudeRings, scaledRingOffset, wallBox, wallSegments, type WallSegment,
} from './facadeKit';

/**
 * F Block (OSM way/1330195548, tagged "Health and wellness centre, SNU").
 *
 * The user described F Block as the simple rectangular white building between
 * the Cricket Ground and Auctus Supermarket / Pharmacy, which fixes the name
 * to this existing OSM footprint. The white finish and simple flat-roofed box
 * follow that description. Two storeys (7.4 m wall height), the window rhythm
 * and the entrance side are estimates; no survey or photo is available.
 */

const LEVELS = 2;
const FLOOR_HEIGHT = 3.7;
const WALL_HEIGHT = LEVELS * FLOOR_HEIGHT;
const PARAPET = 0.45;
const TOP_Y = WALL_HEIGHT + PARAPET;

const WALL_WHITE = 0xf5f3ed;
const TRIM_WHITE = 0xffffff;
const PLINTH = 0xd9d6ce;
const ROOF = 0xcfcbc2;
const GLASS = 0x3d4f55;
const FRAME = 0xe2ded4;
const DOOR = 0x2f3d42;

export function buildFBlock(
  rawRing: Position2[],
  vertexProps: THREE.MeshStandardMaterial,
  entranceAnchor: Position2 = [-144, -263],
  onDoor?: (wall: WallSegment) => void,
): THREE.Group | null {
  if (rawRing.length < 4) return null;
  const ring = rawRing[0][0] === rawRing.at(-1)![0] && rawRing[0][1] === rawRing.at(-1)![1]
    ? rawRing
    : [...rawRing, rawRing[0]];
  const centre = centroidOf(ring);
  const walls = wallSegments(ring, centre);
  if (walls.length < 4) return null;

  const parts: THREE.BufferGeometry[] = [];
  // Plain white rectangular body, low plinth, flat roof and a simple parapet.
  parts.push(paintGeometry(extrudeRings([ring], TOP_Y), WALL_WHITE));
  parts.push(paintGeometry(extrudeRings(scaledRingOffset(ring, centre, 0.07), 0.45), PLINTH));
  parts.push(paintGeometry(extrudeRings(scaledRingOffset(ring, centre, 0.22), 0.2, TOP_Y - 0.02), TRIM_WHITE));
  parts.push(paintGeometry(extrudeRings(scaledRingOffset(ring, centre, 0.05), 0.12, FLOOR_HEIGHT - 0.06), TRIM_WHITE));
  parts.push(paintGeometry(extrudeRings(scaledRingOffset(ring, centre, -0.35), 0.14, WALL_HEIGHT), ROOF));

  // One small rooftop service box.
  {
    const box = new THREE.BoxGeometry(4.2, 1.0, 3.0);
    box.translate(centre[0] + 2, wallHeightRoof(), centre[1] - 1);
    box.deleteAttribute('uv');
    parts.push(paintGeometry(box, 0xd5d1c8));
  }

  // Entrance wall: wall nearest the Auctus / road side.
  let entrance: WallSegment = walls[0];
  let best = Infinity;
  for (const w of walls) {
    const d = Math.hypot(w.midpoint[0] - entranceAnchor[0], w.midpoint[1] - entranceAnchor[1]);
    if (d < best) { best = d; entrance = w; }
  }
  onDoor?.(entrance);
  const eAlong = entrance.length / 2;

  for (const w of walls) {
    const isEntrance = w === entrance;
    const bays = Math.max(1, Math.round(w.length / 3.4));
    const step = w.length / bays;
    for (let bay = 0; bay < bays; bay += 1) {
      const along = (bay + 0.5) * step;
      if (isEntrance && Math.abs(along - eAlong) < 1.4) continue;
      for (let floor = 0; floor < LEVELS; floor += 1) {
        const y = floor * FLOOR_HEIGHT + 1.95;
        // Slim pale frame around a dark pane with a single centre mullion.
        parts.push(paintGeometry(wallBox(w, along, y, 0.06, 1.72, 1.25, 0.02), FRAME));
        parts.push(paintGeometry(wallBox(w, along, y, 0.07, 1.46, 1.02, 0.055), GLASS));
        parts.push(paintGeometry(wallBox(w, along, y, 0.085, 0.06, 1.02, 0.06), FRAME));
      }
    }
  }

  // Door, flat canopy and low step on the entrance wall.
  parts.push(paintGeometry(wallBox(entrance, eAlong, 1.35, 0.08, 2.5, 2.5, 0.03), FRAME));
  parts.push(paintGeometry(wallBox(entrance, eAlong, 1.28, 0.1, 2.1, 2.3, 0.06), DOOR));
  parts.push(paintGeometry(wallBox(entrance, eAlong, 2.6, 0.12, 0.08, 2.3, 0.075), FRAME));
  parts.push(paintGeometry(wallBox(entrance, eAlong, 3.05, 1.3, 3.4, 0.18, 0.02), TRIM_WHITE));
  parts.push(paintGeometry(wallBox(entrance, eAlong, 0.08, 1.2, 3.0, 0.16, 0.02), PLINTH));

  const mesh = new THREE.Mesh(mergeColored(parts), vertexProps);
  mesh.name = 'landmark-f-block';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const group = new THREE.Group();
  group.name = 'landmark-f-block-group';
  group.add(mesh);
  return group;
}

function wallHeightRoof(): number {
  return WALL_HEIGHT + PARAPET + 0.4;
}

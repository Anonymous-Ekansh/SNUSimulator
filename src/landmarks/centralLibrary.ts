import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Position2 } from '../data/types';
import type { LandscapeRequests } from '../environment/requests';
import {
  centroidOf, extrudeRings, mergeParts, scaledRing, scaledRingOffset,
  unitColumnGeometry, wallBox, wallSegments, type LandmarkMaterials,
} from './facadeKit';

// See research/library.md for photo ratios, placement and unresolved details.
const DECK = 1.6;
const LANDING = 2.6;
const TREAD = 0.42;
const STEPS = 10;
const END = LANDING + STEPS * TREAD;
const RAMP = 9;
let inverseEntry: THREE.Matrix4 | undefined;

export function librarySurfaceHeight(x: number, z: number): number {
  if (!inverseEntry) return 0;
  const m = inverseEntry.elements;
  const u = m[0] * x + m[8] * z + m[12];
  const v = m[2] * x + m[10] * z + m[14];
  if (v < 0 || v > RAMP + LANDING) return 0;
  if (u >= 5 && u <= 7) return DECK * Math.min(1, 1 - (v - LANDING) / RAMP);
  if (Math.abs(u) > 5 || v > END) return 0;
  return DECK * Math.min(1, Math.ceil((END - v) / TREAD) / STEPS);
}

function signTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#28221f';
  ctx.font = 'bold 108px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CENTRAL', 256, 72, 490);
  ctx.fillText('LIBRARY', 256, 188, 490);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function buildCentralLibrary(ring: Position2[], materials: LandmarkMaterials, requests: LandscapeRequests) {
  const group = new THREE.Group();
  group.name = 'landmark-central-library';
  const closed = ring[0][0] === ring.at(-1)![0] && ring[0][1] === ring.at(-1)![1] ? ring : [...ring, ring[0]];
  const centre = centroidOf(closed);
  const walls = wallSegments(closed, centre);
  // Nearest suitable segment to the OSM pedestrian approach endpoint.
  const distance = (w: typeof walls[number]) => Math.hypot(w.midpoint[0] + 28.38, w.midpoint[1] + 26.1);
  const entrance = walls.filter(w => w.length > 10).sort((a, b) => distance(a) - distance(b))[0];
  const frame = new THREE.Matrix4().makeRotationY(entrance.yaw);
  frame.setPosition(entrance.midpoint[0], 0, entrance.midpoint[1]);
  inverseEntry = frame.clone().invert();

  // Bake opaque colour changes into one shared vertex stream. Keep glazing
  // separate so its night emission follows the campus lighting model.
  const parts: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  const stone = materials.libraryWall.color;
  const white = materials.concrete.color;
  const steel = 0x3c4a4a;
  const add = (geo: THREE.BufferGeometry, tint: THREE.ColorRepresentation) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    const c = new THREE.Color(tint);
    const colours = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colours.length; i += 3) c.toArray(colours, i);
    g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    parts.push(g);
  };
  const box = (x: number, y: number, z: number, w: number, h: number, d: number) =>
    new THREE.BoxGeometry(w, h, d).translate(x, y, z).applyMatrix4(frame);

  const soffit = 10.15;
  const slab = 0.65;
  const parapet = scaledRing(closed, centre, 0.74)[0];
  add(extrudeRings([closed], soffit), stone);
  add(extrudeRings(scaledRingOffset(closed, centre, 0.09), 1.43), materials.libraryBase.color);
  add(extrudeRings(scaledRingOffset(closed, centre, 5.6), slab, soffit), white);
  add(extrudeRings(scaledRingOffset(closed, centre, 5.65), 0.1, soffit + slab - 0.1), 0xd1c9bf);
  add(extrudeRings([parapet], 1.07, soffit + slab), stone);
  add(extrudeRings(scaledRingOffset(parapet, centre, 0.12), 0.13, 11.87), white);
  for (const wall of wallSegments(parapet, centre)) {
    const count = Math.round(wall.length / 0.85);
    for (let i = 0; i < count; i++) {
      add(wallBox(wall, (i + 0.5) * wall.length / count, 11.65, 0.02, 0.2, 0.31), 0x615449);
    }
  }
  const column = unitColumnGeometry(0.42, soffit, 20);
  for (const [x, z] of scaledRingOffset(closed, centre, 4.3)[0].slice(0, -1)) {
    const local = new THREE.Vector3(x, 0, z).applyMatrix4(inverseEntry);
    if (Math.abs(local.x) < 7.5 && local.z > 0) continue;
    add(column.clone().translate(x, 0, z), white);
    add(new THREE.BoxGeometry(1.35, 0.38, 1.35).translate(x, 0.19, z), white);
  }
  for (const wall of walls) {
    // Shallow cladding joints, hidden beneath the glazing and entry surround.
    for (const y of [2.9, 4.5, 6.1, 7.7, 9.3]) {
      add(wallBox(wall, wall.length / 2, y, 0.014, wall.length, 0.03), 0xc09a80);
    }
    if (wall === entrance) continue;
    const bays = Math.max(1, Math.round(wall.length / 5.1));
    for (let i = 0; i < bays; i++) {
      const along = wall.length * (i + 0.5) / bays;
      const width = Math.min(2.05, wall.length / bays * 0.43);
      glass.push(wallBox(wall, along, 5.68, 0.09, width, 8.48, 0.02));
      for (const side of [-1, 1]) {
        add(wallBox(wall, along + side * (width / 2 + 0.05), 5.68, 0.23, 0.1, 8.48), white);
      }
      add(wallBox(wall, along, 5.68, 0.06, 0.045, 8.48, 0.11), steel);
      for (const y of [4.0, 7.13]) {
        add(wallBox(wall, along, y, 0.02, width, 0.84, 0.113), 0x80b7ae);
        add(wallBox(wall, along, y + 0.45, 0.05, width, 0.06, 0.11), steel);
      }
    }
  }

  // Double-height glazed portal, fascia, transoms and projecting door hood.
  glass.push(box(0, 4.5, 0.11, 6, 5.8, 0.2));
  add(box(0, 8.775, 0.34, 7.1, 2.75, 0.65), stone);
  for (let i = -4; i <= 4; i++) {
    add(box(i * 0.75, 4.5, 0.245, 0.056, 5.8, 0.09), steel);
    add(box(i * 0.75, 8.775, 0.67, 0.025, 2.75, 0.03), 0xead3b6);
  }
  for (const side of [-1, 1]) {
    add(box(side * 3.275, 4.5, 0.34, 0.55, 5.8, 0.65), stone);
  }
  add(box(0, 4.57, 0.22, 6, 0.84, 0.04), 0x9ccdc3);
  add(box(0, 3.9, 0.77, 4.4, 0.12, 1.19), steel);
  add(box(0, 3.8, 0.39, 4.4, 0.15, 0.38), steel);
  add(box(0, DECK / 2, LANDING / 2, 10, DECK, LANDING), white);
  add(box(6, DECK / 2, LANDING / 2, 2, DECK, LANDING), white);
  for (let s = 0; s < STEPS; s++) {
    const height = DECK * (STEPS - s) / STEPS;
    const z = LANDING + (s + 0.5) * TREAD;
    add(box(0, height / 2, z, 10, height, TREAD), 0xc4bdb2);
    add(box(0, height - 0.024, z + TREAD / 2, 10, 0.048, 0.04), white);
  }
  const wedge = new THREE.Shape();
  wedge.moveTo(0, 0);
  wedge.lineTo(-RAMP, 0);
  wedge.lineTo(0, DECK);
  wedge.closePath();
  add(new THREE.ExtrudeGeometry(wedge, { depth: 2, bevelEnabled: false })
    .rotateY(Math.PI / 2).translate(5, 0, LANDING).applyMatrix4(frame), white);

  const signMat = materials.sign.clone();
  signMat.map = signTexture();
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 1.32).translate(-4.72, 6.16, 0.05).applyMatrix4(frame), signMat);
  sign.name = 'library-signage';
  group.add(sign);

  // Terminate paving at the existing mapped footway instead of overlaying
  // a second estimated promenade across the adjacent road.
  add(box(0, 0.065, 9, 19, 0.13, 6), 0xd3cbbf);
  for (const side of [-1, 1]) {
    add(box(side * 8.15, 0.45, 8.65, 1.95, 0.66, 1.42), materials.hedge.color);
    const lamp = new THREE.Vector3(side * 8, 0, 11.5).applyMatrix4(frame);
    requests.lamps.push({ x: lamp.x, z: lamp.z });
  }
  // Estimated small ornamental row, offset from the verified approach
  // centreline. Shared tree placement rejects obstructed requests.
  const approach = new THREE.Vector2(-28.38, -26.1);
  const axis = new THREE.Vector2(-4.21, -50.36).sub(approach).normalize();
  for (const side of [-1, 1]) {
    for (const distance of [9, 16, 23]) {
      const point = approach.clone().addScaledVector(axis, distance);
      requests.trees.push({
        x: point.x - side * axis.y * 5, z: point.y + side * axis.x * 5,
        height: 3.7, crownScale: 2.7, species: 'broadleaf', importance: 10,
      });
    }
  }
  const info = new THREE.Vector3(-6, 0, 11).applyMatrix4(frame);
  requests.signs.push({ x: info.x, z: info.z, yaw: entrance.yaw });

  const opaque = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.89 });
  const structure = new THREE.Mesh(mergeGeometries(parts), opaque);
  const panes = new THREE.Mesh(mergeParts(glass), materials.glassTeal);
  structure.name = 'library-masonry';
  panes.name = 'library-teal-glazing';
  structure.castShadow = structure.receiveShadow = panes.receiveShadow = true;
  group.add(structure, panes);
  return { group, replacedIds: [] as string[] };
}

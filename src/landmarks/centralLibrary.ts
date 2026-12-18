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
const APRON = 0.18;
const RISE = (DECK - APRON) / STEPS;
let inverseEntry: THREE.Matrix4 | undefined;

export function librarySurfaceHeight(x: number, z: number): number {
  if (!inverseEntry) return 0;
  const m = inverseEntry.elements;
  const u = m[0] * x + m[8] * z + m[12];
  const v = m[2] * x + m[10] * z + m[14];
  if (v < 0 || v > 13) return 0;
  const apron = v >= 4 && Math.abs(u) <= 9.5 ? APRON : 0;
  if (u >= 5 && u <= 7) return DECK - (DECK - APRON) * THREE.MathUtils.clamp((v - LANDING) / RAMP, 0, 1);
  if (Math.abs(u) > 5 || v > END) return apron;
  return APRON + RISE * Math.min(STEPS, Math.ceil((END - v) / TREAD));
}

function signTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#241b17';
  ctx.shadowColor = 'rgba(0,0,0,.5)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 6;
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
  // User-confirmed D Block side. Estimate the bay from the junction of
  // OSM ways 454615136 and 547223021, keeping the original footprint.
  const approach = new THREE.Vector2(50.68, -29.61);
  const distance = (w: typeof walls[number]) => Math.hypot(w.midpoint[0] - approach.x, w.midpoint[1] - approach.y);
  const entrance = walls.filter(w => w.length > 10).sort((a, b) => distance(a) - distance(b))[0];
  const frame = new THREE.Matrix4().makeRotationY(entrance.yaw);
  frame.setPosition(entrance.midpoint[0], 0, entrance.midpoint[1]);
  inverseEntry = frame.clone().invert();

  // Bake opaque colour changes into one shared vertex stream. Keep glazing
  // separate so its night emission follows the campus lighting model.
  const parts: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  const stone = materials.libraryWall.color.clone().lerp(new THREE.Color(0xedcdb0), 0.66);
  const white = materials.concrete.color;
  const steel = 0x3c4a4a;
  const add = (geo: THREE.BufferGeometry, tint: THREE.ColorRepresentation, shade?: (y: number, i: number) => number) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    const c = new THREE.Color(tint);
    const colours = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colours.length; i += 3) {
      const v = shade ? shade(g.attributes.position.getY(i / 3), i / 3) : 1;
      colours[i] = c.r * v;
      colours[i + 1] = c.g * v;
      colours[i + 2] = c.b * v;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    parts.push(g);
  };
  const box = (x: number, y: number, z: number, w: number, h: number, d: number) =>
    new THREE.BoxGeometry(w, h, d).translate(x, y, z).applyMatrix4(frame);

  // Refine only the projected canopy, preserving every vertex of the
  // building itself. Two corner cuts follow the eave visible in frames 10–11.
  function smoothLoop(loop: Position2[]): Position2[] {
    const refined: Position2[] = [];
    for (let i = 1; i < loop.length; i++) {
      const [x, z] = loop[i - 1];
      const [u, v] = loop[i];
      for (const t of [0.25, 0.75]) refined.push([x + (u - x) * t, z + (v - z) * t]);
    }
    return [...refined, refined[0]];
  }
  const soffit = 10.0;
  const slab = 0.61;
  const parapet = smoothLoop(scaledRing(closed, centre, 0.74)[0]);
  const canopy = smoothLoop(smoothLoop(scaledRingOffset(closed, centre, 5.6)[0].map(([x, z]): Position2 => {
    const local = new THREE.Vector3(x, 0, z).applyMatrix4(inverseEntry!);
    if (local.z > 0) {
      // The entry portico projects beyond the stepped approach.
      local.z += 5.2 * (1 - THREE.MathUtils.smoothstep(Math.abs(local.x), 7, 29));
    }
    local.applyMatrix4(frame);
    return [local.x, local.z];
  })));
  add(extrudeRings([closed], soffit), stone, y => y > 5 ? 0.91 : 1.06);
  add(extrudeRings(scaledRingOffset(closed, centre, 0.09), 1.43), materials.libraryBase.color);
  add(extrudeRings([canopy], slab - 0.09, soffit), white, y => y > soffit + 0.1 ? 1 : 0.69);
  add(extrudeRings(scaledRingOffset(canopy, centre, 0.11), 0.09, soffit + slab - 0.09), white);
  add(extrudeRings([parapet], 0.77, soffit + slab), stone);
  add(extrudeRings(scaledRingOffset(parapet, centre, 0.12), 0.12, 11.38), white);
  for (const wall of wallSegments(parapet, centre)) {
    const count = Math.round(wall.length / 0.85);
    for (let i = 0; i < count; i++) {
      add(wallBox(wall, (i + 0.5) * wall.length / count, 11.18, 0.02, 0.19, 0.24), 0x615449);
    }
  }
  // Pair of capped rectangular housings centred on the long roof axis,
  // scaled by the apparent width and spacing in the two aerial views.
  const tips = [...closed].sort((a, b) => a[0] - b[0]);
  const [x0, z0] = tips[0], [x1, z1] = tips[tips.length - 1];
  const axisYaw = Math.atan2(z0 - z1, x1 - x0);
  const span = Math.hypot(x1 - x0, z1 - z0);
  for (const t of [0.35, 0.65]) {
    const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
    const roofBlock = (y: number, h: number, lip: number) =>
      new THREE.BoxGeometry(span * 0.14 + lip, h, span * 0.105 + lip).rotateY(axisYaw).translate(x, y, z);
    add(roofBlock(11.64, 0.52, 0), stone);
    add(roofBlock(11.92, 0.16, 0.55), white);
  }
  const column = unitColumnGeometry(0.42, soffit, 20);
  function support(x: number, z: number) {
    requests.solids.push({ x, z, r: 0.69 });
    add(column.clone().translate(x, 0, z), white, y => y > 9 ? 0.84 : 1.07);
    add(new THREE.BoxGeometry(1.35, 0.38, 1.35).translate(x, 0.19, z), white);
    add(unitColumnGeometry(0.475, 0.18, 16).translate(x, soffit - 0.18, z), 0xdad6c6);
  }
  // Service-road centre lines from the same local OSM extract. Allow for
  // half of the rendered 5 m carriageway, its kerb and the plinth radius.
  const west = new THREE.Vector2(-37.01, -62.79);
  const bend = new THREE.Vector2(-67.46, 10.8);
  const south = new THREE.Vector2(41.69, 54.84);
  const clearance = (p: THREE.Vector2, a: THREE.Vector2, b: THREE.Vector2) => {
    const dir = b.clone().sub(a).normalize();
    return Math.abs(dir.cross(p.clone().sub(a)));
  };
  const setback = (offset: number, margin: number) =>
    scaledRingOffset(closed, centre, offset)[0].map(([x, z], i): Position2 => {
      const anchor = new THREE.Vector2(...closed[i]);
      const road = Math.min(clearance(anchor, west, bend), clearance(anchor, bend, south));
      // The smoothed eave cuts back sharply at the two pointed ends.
      const end = anchor.x === x0 || anchor.x === x1;
      const amount = Math.min(offset, road - 2.5 - margin, end ? 3.3 - margin : offset);
      anchor.lerp(new THREE.Vector2(x, z), THREE.MathUtils.clamp(amount / offset, 0, 1));
      return [anchor.x, anchor.y];
    });
  for (const [x, z] of setback(4.3, 1.36).slice(0, -1)) {
    const local = new THREE.Vector3(x, 0, z).applyMatrix4(inverseEntry);
    if (Math.abs(local.x) < 7.5 && local.z > 0) continue;
    support(x, z);
  }
  for (const side of [-1, 1]) {
    const pier = new THREE.Vector3(side * 8.1, 0, side < 0 ? 6.1 : 8.3).applyMatrix4(frame);
    support(pier.x, pier.z);
  }
  for (const wall of walls) {
    // Shallow cladding joints, hidden beneath the glazing and entry surround.
    for (const y of [2.9, 4.5, 6.1, 7.7, 9.3]) {
      add(wallBox(wall, wall.length / 2, y, 0.014, wall.length, 0.03), 0xc09a80);
    }
    if (wall === entrance) continue;
    // Alternate full-height glass and split lights next to the entrance.
    const adjacent = wall.ax === entrance.bx || wall.bx === entrance.ax;
    const joints = Math.round(wall.length / 1.35);
    for (let j = 1; j < joints; j++) {
      const joint = wallBox(wall, wall.length * j / joints, 5.69, 0.013, 0.022, 8.52, 0.004);
      add(joint, 0xe7c9ae);
    }
    const bays = Math.max(1, Math.round(wall.length / 5.1));
    for (let i = 0; i < bays; i++) {
      const along = wall.length * (i + 0.5) / bays;
      const width = Math.min(1.72, wall.length / bays * 0.32);
      glass.push(wallBox(wall, along, 5.68, 0.09, width, 8.48, 0.02));
      for (const side of [-1, 1]) {
        add(wallBox(wall, along + side * (width / 2 + 0.05), 5.68, 0.23, 0.1, 8.48), white);
      }
      add(wallBox(wall, along, 5.68, 0.06, 0.045, 8.48, 0.11), steel);
      if (adjacent) {
        add(wallBox(wall, along, 3.86, 0.21, width + 0.22, 1.76, 0.03), stone);
      }
      for (const y of adjacent ? [7.13] : [4.0, 7.13]) {
        add(wallBox(wall, along, y, 0.02, width, 0.84, 0.113), 0x93cfc7);
        add(wallBox(wall, along, y + 0.45, 0.05, width, 0.06, 0.11), steel);
      }
    }
  }

  // Double-height glazed portal, fascia, transoms and projecting door hood.
  glass.push(box(0, 4.5, 0.11, 6, 5.8, 0.2));
  add(box(0, 8.7, 0.34, 7.1, 2.6, 0.65), stone);
  for (let i = -4; i <= 4; i++) {
    add(box(i * 0.75, 4.5, 0.245, 0.056, 5.8, 0.09), steel);
    add(box(i * 0.75, 8.7, 0.67, 0.025, 2.6, 0.03), 0xead3b6);
  }
  for (const side of [-1, 1]) {
    add(box(side * 3.275, 4.5, 0.34, 0.55, 5.8, 0.65), stone);
  }
  add(box(0, 4.57, 0.22, 6, 0.84, 0.04), 0xafdbd5);
  add(box(0, 7.11, 0.22, 6, 0.58, 0.04), 0xa0c7bd);
  for (const side of [-1, 1]) {
    add(box(side * 2.74, 4.5, 0.215, 0.44, 5.8, 0.055), 0x81aca3);
    add(box(side * 0.09, 2.64, 0.335, 0.04, 0.56, 0.065), 0xb9bcb5);
  }
  for (const y of [2.48, 3.56, 5.01, 6.78]) {
    add(box(0, y, 0.258, 5.48, 0.045, 0.075), steel);
  }
  add(box(0, 3.9, 0.77, 4.4, 0.12, 1.19), steel);
  for (let i = -2; i <= 2; i++) {
    add(new THREE.BoxGeometry(0.035, 0.04, 1.31).rotateX(0.5)
      .translate(i * 0.98, 4.26, 0.8).applyMatrix4(frame), steel);
  }
  add(box(0, 3.8, 0.39, 4.4, 0.15, 0.38), steel);
  add(box(0, DECK / 2, LANDING / 2, 10, DECK, LANDING), white);
  add(box(6, DECK / 2, LANDING / 2, 2, DECK, LANDING), white);
  for (let s = 0; s < STEPS; s++) {
    const height = DECK - RISE * s;
    const z = LANDING + (s + 0.5) * TREAD;
    add(box(0, height / 2, z, 10, height, TREAD), 0xc4bdb2);
    add(box(0, height - 0.024, z + TREAD / 2, 10, 0.048, 0.04), white);
  }
  const wedge = new THREE.Shape();
  wedge.moveTo(0, 0);
  wedge.lineTo(-RAMP, 0);
  wedge.lineTo(-RAMP, APRON);
  wedge.lineTo(0, DECK);
  wedge.closePath();
  add(new THREE.ExtrudeGeometry(wedge, { depth: 2, bevelEnabled: false })
    .rotateY(Math.PI / 2).translate(5, 0, LANDING).applyMatrix4(frame), white);

  const signMat = materials.sign.clone();
  signMat.map = signTexture();
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.32, 1.52).translate(-4.76, 6.16, 0.075).applyMatrix4(frame), signMat);
  sign.name = 'library-signage';
  group.add(sign);

  // The reference has continuous pale paving beneath the colonnade
  // and a broad apron covering the last metres of the mapped path.
  const apron = setback(5.55, 0.48);
  add(extrudeRings([apron, closed], 0.15), 0xd4cabb);
  add(extrudeRings([scaledRingOffset(apron, centre, 0.22)[0], apron], 0.16), 0xb2a79a);
  add(box(0, APRON / 2, 8.5, 19, APRON, 9), 0xe0d7cb);
  for (let u = -9; u <= 9; u++) {
    add(box(u, 0.182, 8.5, 0.018, 0.008, 9), 0xb8ad9f);
  }
  for (let v = 5; v <= 12; v++) {
    add(box(0, 0.183, v, 19, 0.008, 0.021), 0xb8ad9f);
  }

  // Bevel the clipped crowns and shade the bases. Perturb shared corners
  // identically to keep the foliage silhouette closed at every viewing angle.
  const hedge = (u: number, v: number, width: number, depth: number, base = 0.14) => {
    const count = Math.ceil(width / depth);
    for (let i = 0; i < count; i++) {
      const p = new THREE.Vector3(u + width * ((i + 0.5) / count - 0.5), 0, v).applyMatrix4(frame);
      requests.solids.push({ x: p.x, z: p.z, r: depth / 2 });
    }
    const crown = new THREE.BoxGeometry(width, 0.7, depth, Math.ceil(width * 1.75), 2, 3);
    const pos = crown.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const delta = Math.sin(x * 29 + z * 11 + u) * 0.05;
      const bevel = y > 0 ? 0.12 : 0;
      pos.setXYZ(i, x * (1 - bevel / width), y + delta, z * (1 - bevel / depth) + delta);
    }
    crown.computeVertexNormals();
    crown.translate(u, base + 0.35, v).applyMatrix4(frame);
    add(crown, 0x687842, (y, i) =>
      (0.33 + 0.85 * THREE.MathUtils.clamp((y - base) / 0.7, 0, 1)) * (1 + 0.13 * Math.sin(i * 43)));
  };
  // Flanking stair planters leave the centre of the approach clear.
  for (const side of [-1, 1]) {
    add(box(side * 4.37, 0.78, 5.18, 1.26, 1.56, 2.2), 0xd6cfc3);
    hedge(side * 4.37, 5.18, 1.16, 2.04, 1.56);
    const lamp = new THREE.Vector3(side * 7.9, 0, side < 0 ? 13.3 : 11.5).applyMatrix4(frame);
    requests.lamps.push({ x: lamp.x, z: lamp.z });
  }
  hedge(12.4, 6.35, 5.5, 1.4);
  hedge(17.9, 5.38, 4.5, 1.45);
  hedge(-13.9, 5.1, 7.8, 1.22);
  hedge(-22.8, 3.08, 6.8, 1.22);
  hedge(4.9, 13.9, 3.9, 1.5);
  hedge(0.92, 13.9, 2.8, 1.5);

  // Estimated ornamentals offset from the approach and beside the
  // colonnade. Keep the mapped footway and service road clear.
  for (const [u, v, h] of [[11.5, 9.5, 4.3], [16.3, 8.5, 3.9], [20.3, 7.2, 4.7]]) {
    const tree = new THREE.Vector3(u, 0, v).applyMatrix4(frame);
    requests.trees.push({ x: tree.x, z: tree.z, height: h, crownScale: h * 0.78,
      species: 'broadleaf', importance: 10 });
  }
  const axis = new THREE.Vector2(57.28, -46.09).sub(approach).normalize();
  for (const side of [-1, 1]) {
    for (const distance of [11, 17, 23]) {
      const point = approach.clone().addScaledVector(axis, distance);
      requests.trees.push({
        x: point.x - side * axis.y * 5, z: point.y + side * axis.x * 5,
        height: 3.7, crownScale: 2.7, species: 'broadleaf', importance: 10,
      });
    }
  }
  const info = new THREE.Vector3(-4.8, 0, 12.6).applyMatrix4(frame);
  requests.signs.push({ x: info.x, z: info.z, yaw: entrance.yaw });

  const opaque = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.89 });
  const structure = new THREE.Mesh(mergeGeometries(parts), opaque);
  const panes = new THREE.Mesh(mergeParts(glass), materials.glassTeal);
  structure.name = 'library-masonry';
  panes.name = 'library-teal-glazing';
  structure.castShadow = structure.receiveShadow = panes.receiveShadow = true;
  group.add(structure, panes);
  // Interaction point just outside the main entrance, on the forecourt apron.
  const entrancePoint = {
    x: entrance.midpoint[0] + Math.sin(entrance.yaw) * 5.0,
    z: entrance.midpoint[1] + Math.cos(entrance.yaw) * 5.0,
    yaw: entrance.yaw,
  };
  return { group, replacedIds: [] as string[], entrance: entrancePoint };
}

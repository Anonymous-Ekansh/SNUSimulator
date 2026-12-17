import * as THREE from 'three';
import type { Position2 } from '../data/types';
import type { BlockSpec } from './archetypes';
import { centroidOf, extrudeRings, mergeParts, signedArea, wallBox, wallSegments,
  type LandmarkMaterials, type WallSegment } from './facadeKit';

// See research/academic.md. These are indices of the recessed end pavilions
// in the pinned OSM rings, not positions synthesised from a campus centre.
const fronts = new Map([['Block A', 12], ['Block B', 0], ['Block C', 0], ['Block D', 14]]);

type Parts = THREE.BufferGeometry[];
interface Skin { stone: Parts; glass: Parts; frame: Parts }

function face(wall: WallSegment, x: number, y: number, width: number, height: number, depth: number) {
  const g = new THREE.PlaneGeometry(width, height);
  g.rotateY(wall.yaw);
  g.translate(wall.ax + x * wall.dx + depth * wall.nx, y, wall.az + x * wall.dz + depth * wall.nz);
  return g;
}

const lettering: Record<string, number[][]> = {
  A: [[0,0, .5,1, 1,0], [.22,.4,.78,.4]],
  B: [[0,0, 0,1, .7,1, .92,.89, .92,.64, .72,.52, 0,.52], [.72,.52,1,.37,1,.14,.75,0,0,0]],
  C: [[1,.82, .78,1, .26,1, 0,.76, 0,.24, .26,0, .78,0, 1,.18]],
  D: [[0,0, 0,1, .62,1, 1,.76, 1,.24, .62,0, 0,0]],
};

function portal(s: Skin, w: WallSegment, top: number, letter: string) {
  const x = w.length / 2;
  const width = w.length * .48;
  const high = top * .74;
  // The body is recessed behind the glazing and the open head of the pavilion.
  s.glass.push(wallBox(w, x, high / 2, .15, width, high, -.24));
  for (let i = 0; i <= 10; i++) {
    s.frame.push(wallBox(w, x + (i / 10 - .5) * width, high / 2, .12, .085, high, -.10));
  }
  for (let i = 1; i <= 6; i++) {
    s.frame.push(wallBox(w, x, high * i / 6, .1, width, .09, -.09));
  }
  const beam = top * .085;
  for (const y of [high + beam / 2, top - beam / 2]) {
    s.stone.push(wallBox(w, x, y, 2.35, width, beam, -2.35));
  }
  for (let i = 0; i < 16; i++) {
    s.stone.push(wallBox(w, x + width * ((i + .5) / 16 - .5), top - .12, 2, .27, .23, -2.06));
  }
  for (const side of [-1, 1]) {
    const pier = x + side * w.length * .36;
    s.stone.push(wallBox(w, pier, (top + 1) / 2, 2.2, w.length * .145, top + 1, -1.45));
    s.stone.push(wallBox(w, pier, top + 1, 2.4, w.length * .156, .17, -1.55));
    for (let i = 0; i < 4; i++) {
      s.frame.push(face(w, pier, (i + .52) * top / 4.25, 1.23, top * .13, .78));
    }
    for (let i = -1; i <= 1; i++) s.frame.push(face(w, pier + i * .79, top, .22, 1.26, .78));
    for (const shift of [1.6, 3.3]) {
      s.stone.push(wallBox(w, x + shift * side, 1.49, .2, .14, 2.78, -.09));
    }
  }
  s.stone.push(wallBox(w, x, 2.93, 1.74, 7.45, .13, -.12));
  for (let i = 0; i < 2; i++) s.stone.push(wallBox(w, x, .12 - i * .06, .45, 8, .24 - i * .12, -.1 + .45 * i));

  for (const stroke of lettering[letter]) {
    for (let i = 2; i < stroke.length; i += 2) {
      const dx = stroke[i] - stroke[i-2], dy = 1.15 * (stroke[i+1] - stroke[i-1]);
      const g = new THREE.BoxGeometry(Math.hypot(dx, dy) + .065, .15, .09);
      g.rotateZ(Math.atan2(dy, dx));
      g.translate(stroke[i] - dx/2 - .5, top - beam/2 + 1.15 * (stroke[i+1] - .5) - dy/2, .055);
      g.rotateY(w.yaw);
      g.translate(w.midpoint[0], 0, w.midpoint[1]);
      s.frame.push(g);
    }
  }
}

function wing(s: Skin, w: WallSegment, floor: number, levels: number, court: boolean) {
  if (w.length < 5) return;
  const count = Math.max(1, Math.round(w.length / (court ? 5.6 : 4.8)));
  const step = w.length / count;
  const top = floor * levels;
  s.stone.push(wallBox(w, w.length/2, top + .68, .41, w.length, .2));
  if (!court && w.length > 20) {
    s.stone.push(wallBox(w, w.length/2, top - .2, .18, w.length, .22, 1.28));
    for (let i = 0; i < count * 6; i++) {
      s.stone.push(wallBox(w, (i + .5) * step/6, top - .2, 1.28, .19, .18));
    }
  }
  for (let bay = 0; bay < count; bay++) {
    const x = (bay + .5) * step;
    const tower = count >= 5 && bay % 5 === 2;
    if (tower) {
      s.stone.push(wallBox(w, x, top/2 + .82, .89, step * .84, top + 1.64));
      for (let i = 0; i < levels; i++) s.frame.push(face(w, x, (i + .53) * floor, .96, floor * .55, .92));
      for (let i = -1; i <= 1; i++) s.frame.push(face(w, x + i * .7, top + .75, .23, 1.1, .92));
      continue;
    }
    const stair = court && count >= 4 && bay % 5 === 1;
    const width = step * (court ? .82 : .52);
    if (court) s.stone.push(wallBox(w, x - step/2 + .15, top/2, .48, .32, top));
    for (let i = 0; i < levels;) {
      const span = stair ? levels : court && !i ? 2 : 1;
      const h = floor * span - (stair ? .8 : court ? 1.31 : 1.97);
      const y = floor * (i + span/2);
      s.glass.push(face(w, x, y, width, h, .05));
      const trim = court ? s.frame : s.stone;
      for (const side of [-1, 1]) trim.push(face(w, x + side * width/6, y, .084, h, .085));
      for (let j = 0; j < span; j++) trim.push(face(w, x, y - h/2 + h * (j + .7)/span, width, .085, .09));
      s.stone.push(wallBox(w, x, y + h/2 + .08, .25, width + .25, .16));
      i += span;
    }
  }
}

export function buildAcademicBlocks(specs: BlockSpec[], materials: LandmarkMaterials, group: THREE.Group) {
  const skin: Skin = { stone: [], glass: [], frame: [] };
  const placed = new Set<string>();
  const blocks = specs.filter(b => b.name && fronts.has(b.name));
  const edges = blocks.flatMap(b => wallSegments(b.ring, centroidOf(b.ring)));
  function shared(w: WallSegment) {
    return edges.filter(e => e.midpoint[0] === w.midpoint[0] && e.midpoint[1] === w.midpoint[1]).length > 1;
  }
  for (const b of blocks) {
    const name = b.name!;
    const ring = b.ring;
    const winding = Math.sign(signedArea(ring));
    const walls = wallSegments(ring, centroidOf(ring));
    // Centroid-facing tests invert normals on the concave returns.
    for (const wall of walls) {
      wall.nx = wall.dz * winding;
      wall.nz = -wall.dx * winding;
      wall.yaw = Math.atan2(wall.nx, wall.nz);
    }
    const idx = fronts.get(name)!;
    const front = walls[idx];
    if (!front || front.length < 22 || front.length > 28 || walls.length !== ring.length - 1) continue;
    const floor = 4.35;
    const top = b.levels * floor + .78;
    const inset = (frac: number, depth: number): Position2 => [
      front.ax + frac * front.length * front.dx - depth * front.nx,
      front.az + frac * front.length * front.dz - depth * front.nz,
    ];
    const body = [...ring];
    body.splice(idx+1, 0, inset(.26,0), inset(.26,2.3), inset(.74,2.3), inset(.74,0));
    skin.stone.push(extrudeRings([body], top));
    portal(skin, front, top, name.slice(-1));
    const peer = blocks.find(p => p.name === ({'Block A':'Block B','Block B':'Block A','Block C':'Block D','Block D':'Block C'} as Record<string,string>)[name]);
    const centre = centroidOf(peer?.ring ?? ring);
    for (const w of walls) {
      if (w === front || shared(w)) continue;
      const court = (centre[0]-w.midpoint[0])*w.nx + (centre[1]-w.midpoint[1])*w.nz > 0;
      wing(skin, w, floor, b.levels, court);
    }
    placed.add(b.featureId);
  }
  for (const [key, mat] of [['stone',materials.cream],['glass',materials.glassTeal],['frame',materials.roofDark]] as const) {
    if (!skin[key].length) continue;
    const mesh = new THREE.Mesh(mergeParts(skin[key]), mat);
    mesh.name = 'academic-' + key;
    mesh.castShadow = key === 'stone';
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return placed;
}

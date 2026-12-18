import { academicFloor, courts } from '../data/foodCourts';
import { foodCourt } from './foodCourts';
import { wallApproach, type LandscapeRequests } from '../environment/requests';
import * as THREE from 'three';
import { paintGeometry, mergeColored } from '../environment/materials';
import type { CampusDataset, Position2 } from '../data/types';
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

// Portal cladding joints, narrow recessed screens and the square lights below
// the head. Use planar inlays for fine detail and real returns on the reveals.
function cladding(s: Skin, w: WallSegment, top: number, width: number) {
  const mid = w.length / 2;
  const pierWidth = w.length * .145;
  const seam = (x: number, y: number, len: number, h: number, d: number) =>
    s.frame.push(paintGeometry(face(w, x, y, len, h, d), 0xb4aa98));
  for (const side of [-1,1]) {
    const pier = mid + side * w.length * .36;
    for (let i = 1; i <= 8; i++) {
      const y = i * top / 8.5;
      seam(pier, y, pierWidth, .024, .761);
      seam(mid + side * .37 * w.length, y, .26*w.length, .024, .017);
    }
    for (const off of [-1,1]) {
      seam(pier + off * .71, top/2, .025, top, .762);
      for (let i = 0; i < 4; i++) {
        const y = (i + .52) * top / 4.25;
        s.stone.push(wallBox(w, pier + off * .64, y, .125, .09, top * .13, .745));
        s.stone.push(wallBox(w, pier, y + off * top * .065, .125, 1.37, .08, .745));
      }
    }
    for (let i = -1; i <= 1; i++) {
      s.frame.push(face(w, pier + i*.79, top - 1.21, .21, .23, .77));
    }
  }
  for (let i = 0; i <= 6; i++) {
    const x = mid + width * (i / 6 - .5);
    for (const y of [top * .7825, top * .9575]) seam(x, y, .024, top * .085, .012);
    s.frame.push(face(w, x, top * .808, .21, .2, .023));
  }
  // The narrow bands seen through D's glazing track the occupied floors.
  for (const y of [top*.239, top*.478]) {
    s.frame.push(paintGeometry(face(w, mid, y, width, .29, -.075), 0x57747b));
    s.frame.push(paintGeometry(face(w, mid, y-.17, width, .06, -.069), 0x354a51));
  }
  for (let i = -2; i <= 2; i++) {
    s.frame.push(paintGeometry(wallBox(w, mid + i * 1.26, 1.66, .12, .093, 2.47, .04), 0x9b9e97));
  }
  for (const y of [.44, 2.85]) s.frame.push(paintGeometry(wallBox(w, mid, y, .15, 5.14, .11, .05), 0x9b9e97));
  for (const side of [-1,1]) s.frame.push(paintGeometry(wallBox(w, mid + side*.16, 1.56, .17, .046, .68, .11), 0xdad6cd));
}

function forecourt(s: Skin, w: WallSegment, road: Position2[]) {
  // Intersect each edge of the apron with Circular Road. The transport layer
  // covers the far end so the paving stops at the curved kerb.
  const ends: Position2[] = [];
  for (const sign of [-1, 1]) {
    const edge = w.length * (.5 + sign*.31);
    const x = w.ax + w.dx * edge, z = w.az + w.dz * edge;
    let len = Infinity;
    for (let i = 1; i < road.length; i++) {
      const [ax,az] = road[i-1], [bx,bz] = road[i];
      const da = (ax-x)*w.dx + (az-z)*w.dz;
      const db = (bx-x)*w.dx + (bz-z)*w.dz;
      if (da*db > 0 || da === db) continue;
      const t = da/(da-db);
      const d = (ax-x + t*(bx-ax))*w.nx + (az-z + t*(bz-az))*w.nz;
      if (d > 0) len = Math.min(d, len);
    }
    if (!Number.isFinite(len)) return;
    ends.push([x,z],[x + w.nx * len, z + w.nz * len]);
  }
  const [a,b,c,d] = ends;
  s.frame.push(paintGeometry(extrudeRings([[a,b,d,c,a]], .13, .015), 0xc3b9a8));
  for (let i = 0; i < 3; i++) {
    const h = .46 - i*.105;
    s.frame.push(paintGeometry(wallBox(w, w.length/2, h/2, .46, 8.3 + i*.31, h, -.1 + .46*i), 0x9b9487));
  }
}

// Slabs follow each vertex of the mapped arc. OSM end walls meeting the
// neighbouring blocks are left clear. No spans are generated from centroids.
function link(s: Skin, ring: Position2[], floor: number, count: number, open: boolean) {
  const n = Math.ceil((ring.length-1)/2);
  const top = (count + 1) * floor;
  for (let level = 1; level <= count; level++) {
    const y = level * floor;
    s.stone.push(extrudeRings([ring], 1.52, y - .41));
    s.frame.push(paintGeometry(extrudeRings([ring], .11, y-.52), 0x958d81));
  }
  s.stone.push(extrudeRings([ring], .65, top - .52));
  for (let i = 1; i < n-1; i++) {
    // The A/B span has one fewer vertex on the inner edge.
    const j = ring.length - 2 - i * (ring.length-2-n)/(n-1);
    const left = Math.floor(j), right = Math.ceil(j);
    const a = ring[i];
    const b = ring[left].map((v,k) => v + (j-left) * (ring[right][k]-v));
    const yaw = Math.atan2(b[0]-a[0], b[1]-a[1]);
    const depth = Math.hypot(b[0]-a[0], b[1]-a[1]);
    const base = open || Math.abs(i - (n-1)/2) < 1 ? floor : 0;
    const g = new THREE.BoxGeometry(.88, top-base, depth);
    g.rotateY(yaw);
    g.translate((a[0]+b[0])/2, (top+base)/2, (a[1]+b[1])/2);
    s.stone.push(g);
  }
}

function planting(s: Skin, ring: Position2[], dataset: CampusDataset) {
  // Some OSM path centrelines run through the grass polygon at A/B.
  const crossings: THREE.Line3[] = [];
  const [cx,cz] = centroidOf(ring);
  for (const { properties: p } of dataset.features) {
    if (p.class !== 'path' || p.local_geometry.type !== 'LineString') continue;
    const path = p.local_geometry.coordinates as Position2[];
    for (let i = 1; i < path.length; i++) {
      const [ax,az] = path[i-1], [bx,bz] = path[i];
      if (Math.min(ax,bx)>cx+50 || Math.max(ax,bx)<cx-50 || Math.min(az,bz)>cz+50 || Math.max(az,bz)<cz-50) continue;
      crossings.push(new THREE.Line3(new THREE.Vector3(ax,0,az),new THREE.Vector3(bx,0,bz)));
    }
  }
  const centre = new THREE.Vector3(), closest = new THREE.Vector3();
  // Low, discontinuous clipped borders on the inside of mapped lawn edges.
  const winding = Math.sign(signedArea(ring));
  for (const w of wallSegments(ring, centroidOf(ring))) {
    if (w.length < 8) continue;
    w.nx = -w.dz*winding;
    w.nz = w.dx*winding;
    w.yaw = Math.atan2(w.nx,w.nz);
    const count = Math.floor(w.length/1.18);
    for (let i = 1; i < count-1; i++) {
      if (Math.abs((i+.5)/count - .5) < .08) continue;
      const t = (i+.5)/count;
      centre.set(w.ax + w.dx*t*w.length + w.nx*.9, 0, w.az + w.dz*t*w.length + w.nz*.9);
      if (crossings.some(line => line.closestPointToPoint(centre, true, closest).distanceToSquared(centre) < 4)) continue;
      s.frame.push(paintGeometry(wallBox(w, t*w.length, .24, .72, w.length/count, .47, .54), 0x514832));
      for (let j = 0; j < 3; j++) {
        const g = new THREE.IcosahedronGeometry(1, 0);
        g.scale(.39,.29+.055*Math.sin(3*i+j),.52);
        g.rotateY(w.yaw);
        const along = t*w.length + (j-1)*.4;
        g.translate(w.ax + w.dx*along + w.nx*.9,.44,w.az + w.dz*along + w.nz*.9);
        s.frame.push(paintGeometry(g, [0x717e47, 0x7f8b54, 0x596937][(i+j)%3]));
      }
    }
  }
}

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
      s.frame.push(paintGeometry(face(w, pier, (i + .52) * top / 4.25, 1.23, top * .13, .78), 0x7a3f35));
    }
    for (let i = -1; i <= 1; i++) s.frame.push(paintGeometry(face(w, pier + i * .79, top, .22, 1.26, .78), 0x5f342d));
    for (const shift of [1.6, 3.3]) {
      s.stone.push(wallBox(w, x + shift * side, 1.49, .2, .14, 2.78, -.09));
    }
  }
  s.stone.push(wallBox(w, x, 2.93, 1.74, 7.45, .13, -.12));
  cladding(s, w, top, width);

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
    const width = step * (court ? .77 : .52);
    if (court) s.stone.push(wallBox(w, x - step/2 + .15, top/2, .48, .32, top));
    for (let i = 0; i < levels;) {
      const span = stair ? levels : court && !i ? 2 : 1;
      const h = floor * span - (stair ? .8 : court ? 1.31 : 1.97);
      const y = floor * (i + span/2);
      s.glass.push(face(w, x, y, width, h, .05));
      const trim = court ? s.frame : s.stone;
      if (court) {
        for (const side of [-1, 1]) {
          s.stone.push(wallBox(w, x + side*(width/2+.08), y, .23, .16, h));
          s.frame.push(paintGeometry(face(w, x + side*(width/2-.05), y, .1, h, .067), 0x263b44));
        }
        s.stone.push(wallBox(w, x, y-h/2-.07, .23, width+.32, .14));
      }
      for (const side of [-1, 1]) trim.push(face(w, x + side * width/6, y, .084, h, .085));
      for (let j = 0; j < span; j++) trim.push(face(w, x, y - h/2 + h * (j + .7)/span, width, .085, .09));
      s.stone.push(wallBox(w, x, y + h/2 + .08, .25, width + .25, .16));
      i += span;
    }
  }
}

export function buildAcademicBlocks(specs: BlockSpec[], materials: LandmarkMaterials, group: THREE.Group,
  dataset: CampusDataset, vertexProps: THREE.MeshStandardMaterial, requests: LandscapeRequests) {
  const skin: Skin = { stone: [], glass: [], frame: [] };
  const placed = new Set<string>();
  const floor = academicFloor;
  const road = dataset.features.find(f => f.id === 'way/369151490')?.properties.local_geometry.coordinates as Position2[] | undefined;
  const bridges = new Set([393954586, 393954587, 454615134]);
  for (const feature of dataset.features) {
    const p = feature.properties;
    if (p.local_geometry.type !== 'Polygon') continue;
    const ring = (p.local_geometry.coordinates as Position2[][])[0];
    if (bridges.has(p.osm_id)) {
      const open = courts.has(feature.id);
      link(skin, ring, floor, 3, open);
      if (open) group.add(foodCourt(feature.id, ring, p.centroid_local_xz_m ?? centroidOf(ring), vertexProps, requests));
      placed.add(feature.id);
    }
    if (p.osm_id === 547899239 || p.osm_id === 547899265) planting(skin, ring, dataset);
  }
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
    const top = b.levels * floor + .78;
    const inset = (frac: number, depth: number): Position2 => [
      front.ax + frac * front.length * front.dx - depth * front.nx,
      front.az + frac * front.length * front.dz - depth * front.nz,
    ];
    const body = [...ring];
    body.splice(idx+1, 0, inset(.26,0), inset(.26,2.3), inset(.74,2.3), inset(.74,0));
    skin.stone.push(extrudeRings([body], top));
    requests.entrances.set(b.featureId,[wallApproach(front)]);
    portal(skin, front, top, name.slice(-1));
    if (road) forecourt(skin, front, road);
    const peer = blocks.find(p => p.name === ({'Block A':'Block B','Block B':'Block A','Block C':'Block D','Block D':'Block C'} as Record<string,string>)[name]);
    const centre = centroidOf(peer?.ring ?? ring);
    for (const w of walls) {
      if (w === front || shared(w)) continue;
      const court = (centre[0]-w.midpoint[0])*w.nx + (centre[1]-w.midpoint[1])*w.nz > 0;
      wing(skin, w, floor, b.levels, court);
    }
    placed.add(b.featureId);
  }
  for (const part of skin.frame) {
    if (!part.hasAttribute('color')) paintGeometry(part, 0x35373a);
  }
  for (const [key, mat] of [['stone',materials.cream],['glass',materials.glassTeal],['frame',vertexProps]] as const) {
    if (!skin[key].length) continue;
    const mesh = new THREE.Mesh(key === 'frame' ? mergeColored(skin.frame) : mergeParts(skin[key]), mat);
    mesh.name = 'academic-' + key;
    mesh.castShadow = key === 'stone';
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return placed;
}

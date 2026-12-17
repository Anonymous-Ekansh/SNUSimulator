import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Position2 } from '../data/types';
import type { PolygonRings } from '../world/geometry';

/** Shared flat-colour materials for landmark geometry. No textures, no PBR stacks. */
export interface LandmarkMaterials {
  libraryWall: THREE.MeshStandardMaterial;
  libraryBase: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  glassTeal: THREE.MeshStandardMaterial;
  glassDark: THREE.MeshStandardMaterial;
  cream: THREE.MeshStandardMaterial;
  creamTrim: THREE.MeshStandardMaterial;
  brick: THREE.MeshStandardMaterial;
  roofDark: THREE.MeshStandardMaterial;
  metalShell: THREE.MeshStandardMaterial;
  paving: THREE.MeshStandardMaterial;
  lawn: THREE.MeshStandardMaterial;
  hedge: THREE.MeshStandardMaterial;
  sign: THREE.MeshBasicMaterial;
  treeFoliage: THREE.MeshStandardMaterial;
}

export function createLandmarkMaterials(): LandmarkMaterials {
  const flat = (color: number, roughness = 0.95, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  return {
    libraryWall: flat(0xe0bea2),
    libraryBase: flat(0xb4503a),
    concrete: flat(0xf1ede4),
    glassTeal: flat(0x2f6b73, 0.3, 0.15),
    glassDark: flat(0x262b29, 0.35, 0.1),
    cream: flat(0xf3e9d4),
    creamTrim: flat(0xfbf6ea),
    brick: flat(0xb04f38),
    roofDark: flat(0x6f706a),
    metalShell: flat(0xdfe2df, 0.82, 0.06),
    paving: flat(0xc4bca9),
    lawn: flat(0x6f9160),
    hedge: flat(0x3f6a3c),
    sign: new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }),
    treeFoliage: flat(0x4f7a45),
  };
}

/** Collects transforms for repeated details and builds one InstancedMesh per detail type. */
export class DetailInstancer {
  private readonly matrices: THREE.Matrix4[] = [];
  private readonly colour: number | null;
  constructor(private readonly geometry: THREE.BufferGeometry, private readonly material: THREE.Material, colour: number | null = null) {
    this.colour = colour;
  }

  add(matrix: THREE.Matrix4): void { this.matrices.push(matrix.clone()); }

  box(x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz: number): void {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
    this.add(m);
  }

  build(name: string): THREE.InstancedMesh | null {
    if (this.matrices.length === 0) return null;
    const mesh = new THREE.InstancedMesh(this.geometry, this.material, this.matrices.length);
    const color = this.colour === null ? null : new THREE.Color(this.colour);
    this.matrices.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      if (color) mesh.setColorAt(i, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }
}

/** Rounded-top window: 1 unit wide, 1 unit tall, 0.1 unit deep, base at y=0, front at +z. */
export function archedWindowGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const w = 0.5;
  const archStart = 0.9;
  shape.moveTo(-w, 0);
  shape.lineTo(w, 0);
  shape.lineTo(w, archStart);
  const segments = 6;
  for (let i = 1; i < segments; i += 1) {
    const a = (i / segments) * Math.PI;
    shape.lineTo(Math.cos(a) * w, archStart + Math.sin(a) * (1 - archStart));
  }
  shape.lineTo(-w, archStart);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false, curveSegments: 1 });
  geometry.computeVertexNormals();
  return geometry;
}

export function unitColumnGeometry(radius: number, height: number, sides = 14): THREE.BufferGeometry {
  const geometry = new THREE.CylinderGeometry(radius, radius, height, sides, 1, false);
  geometry.translate(0, height / 2, 0);
  return geometry;
}

export function unitBoxGeometry(): THREE.BufferGeometry {
  return new THREE.BoxGeometry(1, 1, 1);
}

export function ringToPoints(rings: PolygonRings): Position2[] {
  return rings[0] ?? [];
}

export function signedArea(ring: Position2[]): number {
  let area = 0;
  for (let i = 0; i < ring.length - 1; i += 1) area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  return area * 0.5;
}

export function pointInPolygon(point: Position2, ring: Position2[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    const hit = zi > point[1] !== zj > point[1]
      && point[0] < ((xj - xi) * (point[1] - zi)) / (zj - zi || Number.EPSILON) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

export interface WallSegment {
  ax: number; az: number; bx: number; bz: number;
  dx: number; dz: number; length: number;
  nx: number; nz: number; yaw: number;
  midpoint: [number, number];
}

/** Outward-facing wall segments of a closed ring, with yaw so local +z points outward. */
export function wallSegments(ring: Position2[], centroid: Position2): WallSegment[] {
  const segments: WallSegment[] = [];
  for (let i = 0; i < ring.length - 1; i += 1) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[i + 1];
    const rawDx = bx - ax;
    const rawDz = bz - az;
    const length = Math.hypot(rawDx, rawDz);
    if (length < 0.5) continue;
    // Unit tangent so `along` distances are in metres.
    const dx = rawDx / length;
    const dz = rawDz / length;
    let nx = dz;
    let nz = -dx;
    const mx = (ax + bx) / 2;
    const mz = (az + bz) / 2;
    if ((mx - centroid[0]) * nx + (mz - centroid[1]) * nz < 0) { nx = -nx; nz = -nz; }
    segments.push({
      ax, az, bx, bz, dx, dz, length, nx, nz,
      yaw: Math.atan2(nx, nz),
      midpoint: [mx, mz],
    });
  }
  return segments;
}

export function centroidOf(ring: Position2[]): Position2 {
  let x = 0;
  let z = 0;
  const count = Math.max(1, ring.length - 1);
  for (let i = 0; i < count; i += 1) { x += ring[i][0]; z += ring[i][1]; }
  return [x / count, z / count];
}

/** Scale a ring about a point (used for overhangs, copings and cladding bands). */
export function scaledRing(ring: Position2[], centre: Position2, factor: number): PolygonRings {
  return [ring.map(([x, z]) => [centre[0] + (x - centre[0]) * factor, centre[1] + (z - centre[1]) * factor] as Position2)];
}

export function scaledRingOffset(ring: Position2[], centre: Position2, offset: number): PolygonRings {
  // Offset each vertex along the average outward normal of its two adjacent walls.
  const pts: Position2[] = ring.slice(0, -1);
  const n = pts.length;
  const out: Position2[] = [];
  for (let i = 0; i < n; i += 1) {
    const prev = pts[(i - 1 + n) % n];
    const cur = pts[i];
    const next = pts[(i + 1) % n];
    const normal = (a: Position2, b: Position2): Position2 => {
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz) || 1;
      let nx = dz / len;
      let nz = -dx / len;
      if ((cur[0] - centre[0]) * nx + (cur[1] - centre[1]) * nz < 0) { nx = -nx; nz = -nz; }
      return [nx, nz];
    };
    const n1 = normal(prev, cur);
    const n2 = normal(cur, next);
    let ox = n1[0] + n2[0];
    let oz = n1[1] + n2[1];
    const len = Math.hypot(ox, oz) || 1;
    ox /= len; oz /= len;
    out.push([cur[0] + ox * offset, cur[1] + oz * offset]);
  }
  out.push([out[0][0], out[0][1]]);
  return [out];
}

export function extrudeRings(rings: PolygonRings, height: number, baseY = 0): THREE.BufferGeometry {
  // Match buildWorld's shape convention: shape y = -z, then rotateX(-PI/2) puts extrusion on +y.
  const shape = new THREE.Shape();
  const outer = rings[0] ?? [];
  outer.forEach(([x, z], index) => (index === 0 ? shape.moveTo(x, -z) : shape.lineTo(x, -z)));
  shape.closePath();
  for (const hole of rings.slice(1)) {
    const path = new THREE.Path();
    hole.forEach(([x, z], index) => (index === 0 ? path.moveTo(x, -z) : path.lineTo(x, -z)));
    path.closePath();
    shape.holes.push(path);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 1 });
  geometry.rotateX(-Math.PI / 2);
  if (baseY !== 0) geometry.translate(0, baseY, 0);
  geometry.deleteAttribute('uv');
  geometry.computeVertexNormals();
  return geometry;
}

export function flatRings(rings: PolygonRings, y: number): THREE.BufferGeometry {
  const geometry = extrudeRings(rings, 0.02, y);
  return geometry;
}

export function cleanGeometry(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geometry.deleteAttribute('uv');
  geometry.deleteAttribute('uv1');
  if (!geometry.index) geometry.setIndex(null);
  return geometry;
}

export function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (parts.length === 1) return parts[0];
  // Normalise to non-indexed position+normal geometry so indexed boxes and
  // non-indexed extrusions can share one merged draw call.
  const prepared = parts.map((g) => {
    const c = g.index ? g.toNonIndexed() : g.clone();
    for (const name of Object.keys(c.attributes)) {
      if (name !== 'position' && name !== 'normal') c.deleteAttribute(name);
    }
    if (!c.attributes.normal) c.computeVertexNormals();
    return c;
  });
  return mergeGeometries(prepared, false) ?? prepared[0];
}

/** A box aligned to a wall: width along the wall, height, depth projecting outward along the normal. */
export function wallBox(
  wall: WallSegment,
  along: number,
  yCentre: number,
  depth: number,
  width: number,
  height: number,
  proud = 0,
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(width, height, depth);
  geo.translate(0, yCentre, depth / 2 + proud);
  const m = new THREE.Matrix4().makeRotationY(wall.yaw);
  m.setPosition(wall.ax + wall.dx * along, 0, wall.az + wall.dz * along);
  geo.applyMatrix4(m);
  geo.deleteAttribute('uv');
  return geo;
}

/** Window instance matrix from a wall, along-distance + outward normal offset. */
export function windowMatrix(wall: WallSegment, along: number, y: number, width: number, height: number, proud = 0.04): THREE.Matrix4 {
  const pos = new THREE.Vector3(
    wall.ax + wall.dx * along + wall.nx * proud,
    y,
    wall.az + wall.dz * along + wall.nz * proud,
  );
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), wall.yaw);
  return new THREE.Matrix4().compose(pos, q, new THREE.Vector3(width, height, 1));
}

export interface LandmarkBuildResult {
  group: THREE.Group;
  replacedIds: string[];
  triangles: number;
  calls: number;
}

export function countGroup(group: THREE.Group): { triangles: number; calls: number } {
  let triangles = 0;
  let calls = 0;
  group.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    calls += 1;
    const geo = mesh.geometry as THREE.BufferGeometry;
    const count = geo.index ? geo.index.count : geo.attributes.position.count;
    const instances = (mesh as THREE.InstancedMesh).isInstancedMesh
      ? (mesh as THREE.InstancedMesh).count
      : 1;
    triangles += (count / 3) * instances;
  });
  return { triangles: Math.round(triangles), calls };
}

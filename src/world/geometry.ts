import * as THREE from 'three';
import type { Position2 } from '../data/types';

export type PolygonRings = Position2[][];

function ringToPath(ring: Position2[]): THREE.Path {
  const path = new THREE.Path();
  ring.forEach(([x, z], index) => (index === 0 ? path.moveTo(x, -z) : path.lineTo(x, -z)));
  path.closePath();
  return path;
}

export function polygonShape(rings: PolygonRings): THREE.Shape {
  const outer = rings[0] ?? [];
  const path = ringToPath(outer);
  const shape = new THREE.Shape(path.getPoints());
  for (const hole of rings.slice(1)) shape.holes.push(ringToPath(hole));
  return shape;
}

export function flatPolygonGeometry(rings: PolygonRings, y = 0): THREE.BufferGeometry {
  const geometry = new THREE.ShapeGeometry(polygonShape(rings));
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, y, 0);
  return geometry;
}

export function extrudedPolygonGeometry(rings: PolygonRings, height: number): THREE.BufferGeometry {
  const geometry = new THREE.ExtrudeGeometry(polygonShape(rings), {
    depth: height,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

export function lineRibbonGeometries(points: Position2[], width: number, y: number): THREE.BufferGeometry[] {
  const geometries: THREE.BufferGeometry[] = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const [ax, az] = points[index];
    const [bx, bz] = points[index + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const length = Math.hypot(dx, dz);
    if (length < 0.05) continue;
    const px = (-dz / length) * width * 0.5;
    const pz = (dx / length) * width * 0.5;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [ax + px, y, az + pz, ax - px, y, az - pz, bx - px, y, bz - pz, bx + px, y, bz + pz],
        3,
      ),
    );
    // World-metre UVs so textured ground materials tile continuously across merged ribbons.
    geometry.setAttribute(
      'uv',
      new THREE.Float32BufferAttribute(
        [ax + px, az + pz, ax - px, az - pz, bx - px, bz - pz, bx + px, bz + pz],
        2,
      ),
    );
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.computeVertexNormals();
    geometries.push(geometry);
  }
  return geometries;
}

export function ringCentroid(ring: Position2[]): Position2 {
  let x = 0;
  let z = 0;
  for (const point of ring) {
    x += point[0];
    z += point[1];
  }
  return [x / Math.max(1, ring.length), z / Math.max(1, ring.length)];
}

export function polygonArea(ring: Position2[]): number {
  let area = 0;
  for (let index = 0; index < ring.length - 1; index += 1) {
    area += ring[index][0] * ring[index + 1][1] - ring[index + 1][0] * ring[index][1];
  }
  return Math.abs(area) * 0.5;
}

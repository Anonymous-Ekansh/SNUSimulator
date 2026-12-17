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
  const positions: number[] = [], uv: number[] = [], indices: number[] = [];
  function vertex(x: number, z: number) {
    positions.push(x, y, z);
    uv.push(x, z);
  }
  const r = width / 2;
  for (let i = 0; i < points.length; i++) {
    const [x,z] = points[i];
    // Rounded junctions share the ribbon UVs and fill wedges on the outside of turns.
    const center = positions.length / 3;
    vertex(x,z);
    for (let j = 0; j <= 12; j++) {
      const angle = j * Math.PI / 6;
      vertex(x + r*Math.cos(angle), z + r*Math.sin(angle));
      if (j) indices.push(center, center+j+1, center+j);
    }
    if (!i) continue;
    const [ax,az] = points[i-1];
    const dx = x-ax, dz = z-az, length = Math.hypot(dx,dz);
    if (length < .05) continue;
    const px = -dz*r/length, pz = dx*r/length;
    const k = positions.length / 3;
    vertex(ax+px, az+pz);
    vertex(ax-px, az-pz);
    vertex(x-px, z-pz);
    vertex(x+px, z+pz);
    indices.push(k,k+2,k+1,k,k+3,k+2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return [g];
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

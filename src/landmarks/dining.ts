import { clippedPlant } from '../environment/planting';
import type { LandscapeRequests } from '../environment/requests';
import * as THREE from 'three';
import type { BlockSpec } from './archetypes';
import { extrudeRings } from './facadeKit';
import { frontage, lettering, PhotoModel } from './photoModel';

// Estimated frontage ends on the mapped east projection. DH1 and DH2
// have connecting footways. For DH3 use the corresponding road-facing bay.
const fronts: Record<string, [number, number, string]> = {
  'way/369149872': [4, 2, 'I'],
  'way/394600733': [18, 16, 'II'],
  'way/1473676593': [14, 13, 'III'],
};

export function diningHall(spec: BlockSpec, material: THREE.Material, requests: LandscapeRequests) {
  const edge = fronts[spec.featureId];
  if (!edge) return null;
  const [i, j, numeral] = edge;
  const a = spec.ring[i],
    b = spec.ring[j];
  const p = new PhotoModel();
  const stone = 0xc1a884,
    glass = 0x304f6c,
    silver = 0xdedcd1;
  // Image 1: portal, reveal, sidelights and dark lettering below the fanlight.
  const width = Math.hypot(a[0] - b[0], a[1] - b[1]);
  const w = width * 0.82;
  p.glazing(0, 3, 1, width, 5.9, 18, 2, 0x354c50);
  p.glazing(0, 1.59, 1.16, width * 0.114, 2.97, 2, 1, 0x526664);
  p.box(0, 2.66, 1.24, width * 0.114, 0.08, 0.12, silver);
  for (const s of [-1, 1]) {
    p.box(s * w * 0.39, 1.6, 1.7, w * 0.22, 3.2, 1.1, stone);
    p.box(s * w * 0.343, 3.26, 2.3, 0.21, 0.27, 0.13, 0x292727);
    p.box(s * width * 0.56, 2.91, 0.32, width * 0.13, 5.82, 1.45, 0x874638);
    p.parts.push(clippedPlant(w * 0.29, 0.95, 1.1, 0x657343).translate(s * w * 0.45, 0.51, 2.95));
  }
  p.box(0, 4.57, 1.7, w, 2.74, 1.1, stone);
  p.box(0, 5.98, 1.7, w + 0.15, 0.13, 1.34, 0xab926f);
  p.box(0, 0.085, 2.23, w * 0.59, 0.17, 2.5, 0x99948a);
  // Faceted shallow arch, with individual seams following the glazing divisions.
  const step = width / 18;
  const arc = (x: number) => 7.68 - 1.04 * ((2 * x) / width) ** 2;
  for (let k = 0; k < 18; k++) {
    const x = (k - 8.5) * step;
    const h = arc(x);
    const slope = Math.atan2(arc(x + step / 2) - arc(x - step / 2), step);
    p.box(x, (h + 5.86) / 2, 0.48, step, h - 5.86, 1.05, glass);
    p.box(x - step / 2, (arc(x - step / 2) + 5.9) / 2, 1.05, 0.06, arc(x - step / 2) - 5.9, 0.1, silver);
    p.box(x, h + 0.32, -1, step / Math.cos(slope) + 0.02, 0.88, 5, silver, slope);
    p.box(x - step / 2, arc(x - step / 2) + 0.32, 1.51, 0.026, 0.87, 0.03, 0x989a95, slope);
  }
  const mesh = frontage(a, b, material, p, 'dining-' + numeral);
  const door = mesh.localToWorld(new THREE.Vector3(0,0,2.6));
  requests.entrances.set(spec.featureId,[{x:door.x,z:door.z,yaw:mesh.rotation.y}]);
  // The entrance projects beyond the mapped shell.
  for (let u = -width * 0.62; u <= width * 0.62; u += 0.45) {
    const extent = Math.abs(u) / w;
    const depth = extent < 0.28 ? 1.2 : extent < 0.595 ? 3.5 : 1.05;
    for (let v = 0.25; v < depth; v += 0.5) {
      const { x, z } = mesh.localToWorld(new THREE.Vector3(u, 0, v));
      requests.solids.push({ x, z, r: 0.27 });
    }
  }
  lettering(mesh, 'DINING HALL ' + numeral, 3.62, 2.27, w * 0.29, 0.81);
  // Preserve the irregular OSM body in its original world coordinates.
  const body = new PhotoModel();
  body.add(extrudeRings([spec.ring], 6.22), 0xb59e82);
  body.add(extrudeRings([spec.ring], 0.23, 6.22), silver);
  const group = new THREE.Group();
  group.add(body.mesh('dining-body', material), mesh);
  return group;
}

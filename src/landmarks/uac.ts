import * as THREE from 'three';
import { centroidOf, wallSegments } from './facadeKit';
import { PhotoModel } from './photoModel';
import type { Position2 } from '../data/types';
import { flatPolygonGeometry } from '../world/geometry';

/**
 * Photo-derived, estimated sandstone and shaded-glass treatment on the mapped
 * UAC/SARC footprint. The storey plates, glazing bands and parapet follow the
 * reference photo; the pier rhythm, balcony rail and roof plant are design
 * inferences that add believable depth to the existing massing.
 */
export function buildUac(ring: Position2[], material: THREE.Material) {
  const model = new PhotoModel();
  const closedRing = ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
    ? ring : [...ring, ring[0]];
  const walls = wallSegments(ring, centroidOf(ring));
  // Full floor and roof plates.
  model.add(flatPolygonGeometry([closedRing], 4.9), 0x756f64);
  model.add(flatPolygonGeometry([closedRing], 9.8), 0xb5a98f);

  for (const wall of walls) {
    const [x, z] = wall.midpoint;
    const w = wall.length;
    const start = model.parts.length;
    // Warm stone plinth with shallow rustication and a shaded glazing reveal.
    model.box(0, 0.56, 0.16, w, 1.12, 0.32, 0x978a72);
    model.box(0, 0.9, 0.25, w + 0.05, 0.1, 0.24, 0x817663);
    model.box(0, 0.34, 0.23, w + 0.05, 0.055, 0.2, 0x817663);
    // Wall fields behind the deeply recessed glazing bands.
    model.box(0, 2.78, 0.08, w, 3.1, 0.2, 0xb5a58a);
    model.box(0, 7.3, 0.08, w, 2.4, 0.2, 0xb5a58a);
    model.box(0, 4.9, 0.22, w + 0.2, 1.0, 0.56, 0xa99979);
    model.glazing(0, 2.72, 0.03, w * 0.86, 2.12, Math.max(3, Math.floor(w / 1.8)), 1, 0x243a42);
    model.glazing(0, 7.28, 0.03, w * 0.86, 2.02, Math.max(3, Math.floor(w / 1.8)), 1, 0x243a42);
    // Sill bands under each glazing row.
    model.box(0, 1.62, 0.34, w * 0.9, 0.14, 0.34, 0xd2c3a4);
    model.box(0, 6.2, 0.32, w * 0.9, 0.12, 0.34, 0xd2c3a4);
    // Projecting stone piers give the long facades a strong light and shadow rhythm.
    const piers = Math.max(2, Math.round(w / 3.4));
    for (let i = 0; i <= piers; i += 1) {
      const u = -w / 2 + (i / piers) * w;
      model.box(u, 4.28, 0.42, 0.52, 6.22, 0.72, 0xc3b28e);
      model.box(u, 0.62, 0.38, 0.66, 1.24, 0.68, 0xb4a383);
      model.box(u, 8.86, 0.42, 0.52, 1.68, 0.72, 0xc3b28e);
      model.box(u, 4.78, 0.5, 0.64, 0.2, 0.86, 0xe0d4bc);
      model.box(u, 9.62, 0.48, 0.62, 0.18, 0.82, 0xe0d4bc);
    }
    // Deep horizontal sunshade fins above the glass shade the upper storey.
    model.box(0, 4.08, 0.72, w * 0.92, 0.14, 0.88, 0xcbb996);
    model.box(0, 8.56, 0.72, w * 0.92, 0.14, 0.88, 0xcbb996);
    // Mid-level balcony with a slim metal-and-glass balustrade.
    if (w > 12) {
      model.box(0, 5.02, 0.6, w * 0.94, 0.16, 1.15, 0xcbbd9f);
      model.box(0, 5.16, 1.16, w * 0.94, 0.06, 0.07, 0x5c5952);
      for (let u = -w * 0.47; u <= w * 0.47; u += 1.6) {
        model.box(u, 5.62, 1.16, 0.055, 1.0, 0.055, 0x5c5952);
      }
      model.box(0, 5.98, 1.16, w * 0.94, 0.05, 0.06, 0x6c6860);
      model.box(0, 5.56, 1.16, w * 0.93, 0.68, 0.018, 0x7d9597);
    }
    // Stepped crown and dentil course under the overhanging roof.
    model.box(0, 9.42, 0.2, w, 0.16, 0.36, 0x34383a);
    model.box(0, 9.72, 0.34, w + 0.9, 0.36, 1.25, 0x433f38);
    model.box(0, 9.94, 0.42, w + 1.08, 0.14, 1.48, 0x5b5448);
    model.box(0, 9.53, 0.96, w + 0.68, 0.08, 0.14, 0xc6ae7c);
    for (let u = -w / 2 + 0.42; u <= w / 2 - 0.42; u += 0.86) {
      model.box(u, 9.5, 0.84, 0.24, 0.2, 0.24, 0xb3a487);
    }
    for (let i = start; i < model.parts.length; i += 1) {
      model.parts[i].rotateY(wall.yaw).translate(x, 0, z);
    }
  }

  // Roofscape: stair bulkhead, louvred plant, water tank and a shaded pergola
  // along the longest facade, all set relative to the mapped footprint.
  const main = walls.reduce((best, w) => (w.length > best.length ? w : best), walls[0]);
  if (main) {
    const local = (u: number, v: number): [number, number] => [
      main.midpoint[0] + main.dx * u + main.nx * v,
      main.midpoint[1] + main.dz * u + main.nz * v,
    ];
    const addBox = (u: number, v: number, y: number, w: number, h: number, d: number, color: number): void => {
      const [px, pz] = local(u, v);
      const g = new THREE.BoxGeometry(w, h, d).rotateY(main.yaw);
      g.translate(px, y, pz);
      model.add(g, color);
    };
    const addCyl = (u: number, v: number, y: number, rTop: number, rBottom: number, h: number, color: number): void => {
      const [px, pz] = local(u, v);
      const g = new THREE.CylinderGeometry(rTop, rBottom, h, 16);
      g.translate(px, y, pz);
      model.add(g, color);
    };
    // Stair / lift overrun with a louvred band and overhanging cap.
    addBox(-3, -1.8, 11.3, 6.2, 3.0, 4.4, 0xb0a184);
    addBox(-3, 0.42, 11.55, 4.7, 0.9, 0.1, 0x343b3d);
    addBox(-3, -1.8, 12.95, 6.9, 0.3, 5.1, 0x433f38);
    // Two louvred air-handling units.
    for (const [u, v] of [[5.5, 1.6], [8.6, -2.2]] as const) {
      addBox(u, v, 10.65, 3.6, 1.75, 2.7, 0x78756b);
      for (let s = 0; s < 3; s += 1) addBox(u, v + 1.38, 10.22 + s * 0.42, 3.1, 0.07, 0.12, 0x2f3436);
      addBox(u, v, 11.62, 2.2, 0.22, 1.8, 0x8a867b);
    }
    // Elevated water tank on a braced steel stand.
    addCyl(-8.2, -1.2, 11.45, 1.45, 1.45, 2.5, 0x9a9a93);
    addCyl(-8.2, -1.2, 12.95, 0.15, 1.55, 0.55, 0x7e7f7a);
    for (const [du, dv] of [[-1.05, -1.05], [1.05, -1.05], [-1.05, 1.05], [1.05, 1.05]] as const) {
      addBox(-8.2 + du, -1.2 + dv, 10.25, 0.16, 0.95, 0.16, 0x5c5b55);
    }
    // Tilted solar collector rows on the roof slope.
    for (let i = 0; i < 6; i += 1) {
      const [px, pz] = local(-8.0 + i * 1.75, 2.6);
      const g = new THREE.BoxGeometry(1.55, 0.08, 1.5);
      g.rotateX(-0.5);
      g.rotateY(main.yaw);
      g.translate(px, 10.7, pz);
      model.add(g, 0x333d46);
    }
    // Shaded rooftop pergola on the longest facade breaks the silhouette.
    const pl = main.length * 0.82;
    for (let u = -pl / 2; u <= pl / 2; u += 2.4) {
      addBox(u, 0.95, 11.15, 0.18, 2.7, 0.18, 0x7f6f52);
    }
    addBox(0, 0.95, 12.52, pl + 0.5, 0.2, 0.24, 0x8b7a5b);
    addBox(0, 0.95, 11.95, pl + 0.5, 0.14, 0.18, 0x8b7a5b);
    for (let u = -pl / 2; u <= pl / 2; u += 1.2) {
      addBox(u, 0.35, 12.66, 0.12, 0.12, 1.75, 0x7b6b4f);
    }
  }
  return model.mesh('uac-sandstone-glass-facade', material);
}

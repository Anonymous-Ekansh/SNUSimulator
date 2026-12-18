import { clippedPlant } from '../environment/planting';
import * as THREE from 'three';
import type { Position2 } from '../data/types';
import type { LandscapeRequests } from '../environment/requests';
import { frontage, PhotoModel } from './photoModel';

// Estimated from images 4–6. Use the long elevation visible from B Block,
// with a recessed gallery between the glazed and solid wings.
export function gBlock(ring: Position2[], material: THREE.Material, requests: LandscapeRequests) {
  const [, b, c, a] = ring;
  const w = Math.hypot(c[0] - a[0], c[1] - a[1]);
  const depth = Math.hypot(c[0] - b[0], c[1] - b[1]);
  const p = new PhotoModel();
  const pale = 0xd6c9b8,
    sand = 0xcbb499,
    slab = 0xbab5aa,
    rail = 0xe8e4d9;
  const floor = 4.2;
  const left = 4,
    right = 24;
  // Side wings enclose a shaded passage under the upper link.
  for (const [start, end, inset] of [
    [-w / 2, left, 8],
    [right, w / 2, 4],
  ]) {
    const length = depth - inset - 9;
    const x = (start + end) / 2;
    p.box(x, 9, -inset - length / 2, end - start, 18, length, sand);
    p.box(x, 19, -inset - length / 2, end - start - 2, 2, length, pale);
    p.glazing(x, 19, -inset + 0.09, end - start - 5, 2.1, 18);
  }
  p.box(14, 10, -depth / 2 - 15, 22, 19.98, depth - 48, pale);
  for (const y of [4.2, 8.4]) {
    p.box(14, y, -37, 14, 0.47, 4, slab);
    for (let j = 1; j <= 3; j++) p.box(14, y + 0.25 + j * 0.31, -34.96, 14, 0.075, 0.09, rail);
  }
  p.box(0, 20.72, -4.5, w, 1.66, 3, pale);
  p.box(-w / 4 + 2, 20.72, -16, w / 2 + 4, 1.66, 20, pale);
  p.box(w / 4 + 12, 20.72, -16, w / 2 - 24, 1.66, 20, pale);
  p.box(-14, 8, -4.2, 36, 16, 8, sand);
  p.glazing(-14, 11.5, -0.1, 36, 8.2, 24, 3);
  p.box(-14, 16.16, -4.1, 38, 0.52, 8.6, pale);
  p.box(40, 9, -2.2, 32, 18, 4.35, pale);
  for (let k = 0; k < 4; k++) p.glazing(31, k * floor + 2.1, 0.04, 2.65, 2.91, 1);
  // Open end tower, horizontal walkways and slatted shade.
  for (const x of [-w / 2 + 0.55, -46]) p.box(x, 10.8, -4, 1.1, 21.6, 8, pale);
  for (let k = 1; k <= 5; k++) {
    p.box(-51, k * floor, -4, 10.9, 1.17, 8, pale);
    if (k < 5) {
      p.box(-39, k * floor, -5, 13, 0.51, 6, slab);
      for (let j = 1; j <= 3; j++) p.box(-39, k * floor + 0.3 * j, -2, 13, 0.07, 0.08, rail);
    }
  }
  for (let i = 0; i < 16; i++) p.box(-45 + i * 0.84, 18, -3, 0.16, 0.17, 7, rail);

  // Five rear bays with recessed ribbon windows and pergola links.
  const rear = new PhotoModel();
  const step = w / 5;
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * step;
    rear.box(x, 6.3, -4.84, step * 0.81, 12.6, 9.68, sand);
    rear.box(x, 14.9, -4.85, step * 0.81, 4.6, 9.7, slab);
    rear.glazing(x, 14.75, 0.06, step * 0.58, 2.31, 12);
    rear.glazing(x, 1.69, 0.06, step * 0.61, 2.47, 11);
    rear.box(x, 18.7, -5.84, step * 0.63, 3, 8, slab);
    rear.glazing(x, 18.44, -1.73, step * 0.54, 1.57, 12);
    rear.box(x, 20.72, -4.49, step * 0.69, 1.85, 10.7, pale);
    if (i < 4)
      for (let j = 0; j < 7; j++) rear.box(x + step / 2, 20.18, -j * 1.19, step * 0.32, 0.14, 0.13, rail);
  }
  // Walkable courtyard, gallery decks, contrasting balustrades and bridge.
  p.box(14, 0.065, -19.5, 20, 0.13, 39, 0xdfd5bd);
  for (let i = 0; i < 10; i++) p.box(14, 0.14, -i * 4, 20, 0.018, 0.16, slab);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) p.box(14 + s * 7.43, 8.45, -5 - i * 5, 0.58, 16.9, 0.58, pale);
    for (let k = 1; k <= 4; k++) {
      p.box(14 + s * 8.49, k * floor, -21, 3.04, 0.47, 36, slab);
      if (s < 0) p.box(7, k * floor + 0.73, -21, 0.09, 1, 36, 0x8fa7a0);
      else for (let j = 1; j <= 3; j++) p.box(21, k * floor + 0.25 + j * 0.31, -21, 0.09, 0.075, 36, rail);
    }
  }
  p.box(14, 16.21, -27, 20, 8.45, 10, pale);
  for (const x of [6.9, 10.55, 17.45, 21.1]) p.box(x, 16.21, -21.7, 0.86, 8.45, 0.64, pale);
  for (const y of [12.45, 16.21, 20]) p.box(14, y, -21.68, 14, 0.87, 0.67, pale);
  for (const y of [14.21, 18.28])
    for (const x of [9, 14, 19]) {
      p.glazing(x, y, -21.92, x === 14 ? 5.34 : 2.4, 2.91, x === 14 ? 4 : 2, 1, 0x52716f);
    }
  for (const x of [12, 18]) p.box(x, 0.142, -19, 0.14, 0.022, 38, 0xb4976c);
  for (let i = 0; i < 4; i++) {
    const z = -5 - i * 5;
    p.box(10.76, 1.96, z, 0.088, 3.8, 0.088, 0x333533);
    p.add(new THREE.CylinderGeometry(0.32, 0.08, 0.48, 8).translate(10.76, 4, z), 0xeee9cf);
    p.add(new THREE.CylinderGeometry(0.34, 0.34, 0.09, 8).translate(10.76, 4.27, z), 0x333533);
  }
  p.box(9, 0.39, -12, 3, 0.6, 17, slab);
  p.parts.push(clippedPlant(2.88, 0.68, 16.9, 0x737b49).translate(9, 0.9, -12));
  const mesh = frontage(a, c, material, p, 'g-block');
  const back = rear.mesh('g-block-rear', material);
  back.rotation.y = Math.PI;
  back.position.z = -depth;
  mesh.add(back);
  for (let i = 0; i < 4; i++) {
    const tree = mesh.localToWorld(new THREE.Vector3(9, 0, -6 - i * 4));
    requests.trees.push({ x: tree.x, z: tree.z, height: 7, species: 'palm', crownScale: 3.3 });
  }
  return mesh;
}

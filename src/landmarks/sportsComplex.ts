import type { LandscapeRequests } from '../environment/requests';
import * as THREE from 'three';
import type { Position2 } from '../data/types';
import { frontage, lettering, PhotoModel } from './photoModel';

// Image 2: long elevation facing the playing field and Chess Garden.
// Scale the screen grid and six pairs of struts to the mapped span.
export function sportsComplex(
  ring: Position2[],
  material: THREE.Material,
  lampGlass: THREE.Material,
  requests: LandscapeRequests,
) {
  const p = new PhotoModel();
  const lights = new PhotoModel();
  const [a, b, c] = ring;
  const w = Math.hypot(a[0] - b[0], a[1] - b[1]);
  const d = Math.hypot(c[0] - b[0], c[1] - b[1]);
  const metal = 0x444849,
    warm = 0xc29f70,
    trim = 0xe3daca;
  p.box(0, 5.3, -d / 2 - 2, w, 10.6, d - 4, 0xb59c79);
  p.box(0, 11.43, -d / 2 - 2, w * 0.84, 1.66, d - 4, metal);
  p.box(0, 12.5, -d / 2 + 2, w * 1.19, 0.52, d + 6, metal);
  p.box(0, 13.5, -d / 2, w * 0.44, 1.56, d * 0.66, metal);
  p.glazing(0, 11.21, -3.9, w * 0.79, 1.12, 35);
  p.glazing(0, 2.05, -0.48, w, 4.1, 56, 1, 0x587b7c);
  // Ceiling lights behind the mullions follow the shared day/night lantern control.
  for (let i = 0; i < 56; i++) {
    const x = ((i + 0.5) / 56 - 0.5) * w;
    lights.box(x, 3.52, -0.414, w / 56 - 0.14, 0.28, 0.022, 0xfff1d6);
    lights.box(x, 1.69, -0.414, w / 56 - 0.26, 2.65, 0.015, 0xfff1d6);
  }
  p.box(0, 4.45, -1.29, w, 0.73, 5.52, metal);
  p.box(0, 7.68, -2.47, w * 0.93, 5.73, 3.12, warm);
  for (const s of [-1, 1]) {
    p.box(s * (w / 2 - 0.23), 2, -2.25, 0.46, 4, 3.5, metal);
    for (let i = 0; i < 4; i++) {
      const x = s * (12.65 + i * 9.7);
      p.glazing(x, 6.11, -0.81, 7.3, 2.49, 5, 1, 0x739193);
      for (let pane = -2; pane <= 2; pane++) {
        lights.box(x + pane * 1.46, 6.15, -0.744, 1.27, 1.86, 0.015, 0xfff1d6);
      }
      lights.box(x - s * 4.73, 6.89, -0.76, 0.23, 0.37, 0.32, 0xffe6ae);
    }
    for (let i = 0; i < 3; i++) {
      const base = s * w * (0.094 + i * 0.19);
      for (const t of [-1, 1]) {
        const dx = t * w * 0.047;
        p.box(base + dx / 2, 6.15, 4.18, 0.24, Math.hypot(dx, 12.3), 0.26, trim, -Math.atan2(dx, 12.3));
      }
    }
    for (let i = 0; i < 25; i++) p.box(s * (6 + i * 1.86), 5.34, 1.38, 0.06, 1.13, 0.06, metal);
    p.box(s * (w / 4 + 3), 5.92, 1.38, w / 2 - 6, 0.09, 0.1, metal);
  }
  // Perforated entrance screen around a clear central door.
  p.glazing(0, 2, 0.04, 4.2, 4, 3);
  for (let i = -4; i <= 4; i++)
    for (let j = 0; j < 4; j++) {
      if (Math.abs(i) < 2 && j < 2) continue;
      const x = i * 1.34,
        y = 1 + j * 2;
      lights.box(x, y, 0.61, 1.34, 2, 2.95, 0xffe4ac);
      p.box(x, y, 2.1, 1.19, 1.83, 0.06, 0x886f51);
      for (const s of [-1, 1]) p.box(x, y, 2.16, 0.09, 1.89, 0.09, trim, s * 0.53);
    }
  const mesh = frontage(b, a, material, p, 'indoor-sports-complex');
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const base = side * w * (0.094 + i * 0.19);
      for (const offset of [-0.45, 0, 0.45]) {
        const { x, z } = mesh.localToWorld(new THREE.Vector3(base + offset, 0, 4.18));
        requests.solids.push({ x, z, r: 0.19 });
      }
    }
    for (let u = 2.35; u < 6; u += 0.5) {
      for (let v = 0.25; v < 2.2; v += 0.5) {
        const { x, z } = mesh.localToWorld(new THREE.Vector3(side * u, 0, v));
        requests.solids.push({ x, z, r: 0.3 });
      }
    }
  }
  mesh.add(lights.mesh('sports-screen-lights', lampGlass));
  lettering(mesh, 'INDOOR SPORTS COMPLEX', 9.22, -0.86, 10.4, 1.09);
  return mesh;
}

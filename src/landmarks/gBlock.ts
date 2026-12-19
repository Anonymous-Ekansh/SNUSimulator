import * as THREE from 'three';
import type { Position2 } from '../data/types';
import type { LandscapeRequests } from '../environment/requests';
import { frontage, PhotoModel } from './photoModel';

// Estimated from the user-supplied G Block photos (18 December 2026).
// The long face toward the canopies / B Block carries the open stair tower,
// the blue two-storey curtain wall and the porch. The rear face has stone
// cladding joints, the "G" letter, deep roof overhangs and slatted screens.
const PALE = 0xe2d8c6,
  SAND = 0xd4c2a8,
  SAND_DEEP = 0xc7b394,
  SLAB = 0xe9e4d8,
  RAIL = 0xdedad0,
  SEAM = 0xbba98f,
  FRAME = 0xc9c7be,
  GLASS = 0x4f7f95,
  GLASS_DEEP = 0x44708a,
  WIN = 0x2f4d5c,
  DARK = 0x2e3338;

/** Horizontal ribbon window with mullions on a +z-facing wall. */
function band(p: PhotoModel, x0: number, x1: number, y: number, h: number, z: number, cols: number, glass = WIN) {
  const mid = (x0 + x1) / 2;
  const w = x1 - x0;
  const face = z + 0.06;
  p.box(mid, y, z, w, h, 0.1, glass);
  p.box(mid, y + h / 2, face, w + 0.16, 0.1, 0.1, FRAME);
  p.box(mid, y - h / 2, face, w + 0.16, 0.1, 0.1, FRAME);
  for (let i = 0; i <= cols; i++) p.box(x0 + (w * i) / cols, y, face, 0.075, h, 0.08, FRAME);
}

/** Tall framed window with transom on a +z-facing wall. */
function tallWindow(p: PhotoModel, x: number, y: number, h: number, z: number, w = 2.4) {
  const face = z + 0.06;
  p.box(x, y, z, w, h, 0.12, WIN);
  p.box(x - w / 2 - 0.04, y, face, 0.13, h + 0.26, 0.1, FRAME);
  p.box(x + w / 2 + 0.04, y, face, 0.13, h + 0.26, 0.1, FRAME);
  p.box(x, y + h / 2 + 0.06, face, w + 0.24, 0.14, 0.1, FRAME);
  p.box(x, y - h / 2 - 0.08, face, w + 0.32, 0.16, 0.12, FRAME);
  p.box(x, y, face, 0.07, h, 0.08, FRAME);
  p.box(x, y + h * 0.16, face, w, 0.07, 0.08, FRAME);
}

/** Framed window on an end wall whose outward normal points toward dir on x. */
function endWindow(p: PhotoModel, x: number, y: number, z: number, h: number, len: number, dir: -1 | 1) {
  const f = x + dir * 0.1;
  p.box(x, y, z, 0.14, h, len, WIN);
  p.box(f, y, z - len / 2 - 0.07, 0.12, h + 0.22, 0.13, FRAME);
  p.box(f, y, z + len / 2 + 0.07, 0.12, h + 0.22, 0.13, FRAME);
  p.box(f, y + h / 2 + 0.09, z, 0.12, 0.15, len + 0.28, FRAME);
  p.box(f, y - h / 2 - 0.09, z, 0.15, 0.17, len + 0.34, SLAB);
  p.box(f, y, z, 0.12, h, 0.075, FRAME);
}

/** Block letter "G" built from bars on a +z-facing wall. */
function letterG(p: PhotoModel, x: number, y: number, z: number, s: number, color: number) {
  const t = s * 0.17;
  p.box(x - s / 2, y, z, t, s, 0.09, color);
  p.box(x, y + s / 2, z, s, t, 0.09, color);
  p.box(x, y - s / 2, z, s, t, 0.09, color);
  p.box(x + s / 2, y - s * 0.22, z, t, s * 0.56, 0.09, color);
  p.box(x + s * 0.12, y + s * 0.02, z, s * 0.82, t, 0.09, color);
}

export function gBlock(ring: Position2[], material: THREE.Material, requests: LandscapeRequests) {
  const [, b, c, a] = ring;
  const w = Math.hypot(c[0] - a[0], c[1] - a[1]);
  const depth = Math.hypot(c[0] - b[0], c[1] - b[1]);
  const H = 21;
  const p = new PhotoModel();

  // Solid volumes: stone right wing, glazed centre hall under a stone frieze,
  // and the left wing behind the open stair tower.
  p.box(30.4, H / 2, -depth / 2, 52.6, H, depth, SAND);
  p.box(-20, 5.9, -depth / 2, 48, 11.8, depth, SAND);
  p.box(-20, 16.4, -depth / 2, 48, 9.2, depth, SAND);
  p.box(-50.35, H / 2, -depth / 2 - 4.5, 12.7, H, depth - 9, SAND);
  p.box(30.4, H + 0.32, -depth / 2 + 0.25, 53.2, 0.6, depth + 0.5, SLAB);
  p.box(-20, H + 0.3, -depth / 2 + 0.15, 48.4, 0.55, depth + 0.3, SLAB);
  p.box(-50.35, H + 0.3, -depth / 2 - 4.5, 13.1, 0.55, depth - 8.6, SLAB);
  // Deep projecting eaves with a dark soffit and dentil blocks.
  p.box(30.4, H - 0.18, 0.95, 53.6, 0.16, 2.5, DARK);
  p.box(-20, H - 0.18, 0.85, 48.8, 0.16, 2.3, DARK);
  p.box(30.4, H + 0.66, 0.5, 53.9, 0.16, 1.9, SLAB);
  p.box(-20, H + 0.62, 0.45, 49.2, 0.14, 1.7, SLAB);
  for (let x = 4.7; x <= 56; x += 1.65) p.box(x, H - 0.17, 2.14, 0.34, 0.24, 0.32, SLAB);
  for (let x = -43.6; x <= 3.6; x += 1.65) p.box(x, H - 18.2, 1.98, 0.34, 0.24, 0.32, SLAB);

  // Two-storey blue curtain wall of the centre hall.
  for (const [x, col] of [[-36, GLASS], [-20, GLASS_DEEP], [-4, GLASS]] as const) {
    p.box(x, 6.15, 0.02, 16, 11.3, 0.12, col);
  }
  for (let i = 0; i <= 20; i++) p.box(-44 + i * 2.4, 6.15, 0.1, 0.085, 11.3, 0.09, FRAME);
  for (let j = 0; j <= 6; j++) p.box(-20, 0.5 + j * 1.883, 0.1, 48.2, 0.085, 0.09, FRAME);
  p.box(-20, 4.2, 0.11, 48, 0.5, 0.1, 0x3d4c57);
  p.box(-20, 8.4, 0.11, 48, 0.5, 0.1, 0x3d4c57);
  p.box(-20, 12.08, 0.1, 48.8, 0.55, 0.26, SLAB);

  // Stone frieze with cladding joints and the top-floor ribbon window.
  for (let x = -40.8; x < 2; x += 3.2) p.box(x, 16.6, 0.035, 0.045, 8.6, 0.04, SEAM);
  p.box(-20, 12.55, 0.035, 47.8, 0.045, 0.04, SEAM);
  p.box(-20, 19.4, 0.035, 47.8, 0.045, 0.04, SEAM);
  band(p, -42, 2, 17.8, 2.4, 0.05, 17);

  // Right wing: joints, slab band, ribbon windows, tall windows and roof pergola.
  for (let x = 5.9; x < 55.5; x += 3.3) p.box(x, 10.6, 0.035, 0.045, 20.4, 0.04, SEAM);
  for (const y of [4.2, 8.4, 16.8]) p.box(30.4, y, 0.035, 52.4, 0.045, 0.04, SEAM);
  p.box(30.4, 12.78, 0.16, 52.9, 0.45, 0.42, SLAB);
  band(p, 7.5, 53.5, 18.4, 2.3, 0.05, 17);
  band(p, 18, 53.5, 14.0, 1.6, 0.05, 13);
  band(p, 8, 53.5, 2.75, 2.3, 0.05, 16);
  for (const x of [11.5, 22, 33, 44]) {
    tallWindow(p, x, 6.7, 3.9, 0.05);
    tallWindow(p, x, 10.9, 3.1, 0.05);
  }
  // Full-height stone piers with reveals and plinths break the long wing.
  for (const x of [9.8, 19.7, 29.6, 39.5, 49.4]) {
    p.box(x, 10.45, 0.28, 0.92, 20.5, 0.52, PALE);
    p.box(x + 0.68, 10.45, 0.22, 0.18, 20.3, 0.4, 0x9d8c76);
    p.box(x, 0.62, 0.36, 1.12, 1.24, 0.62, SAND_DEEP);
    p.box(x, 20.4, 0.38, 1.08, 0.38, 0.66, SLAB);
  }
  // Projecting sunshades with drip edges over the ribbon windows.
  for (const [y, x0, x1] of [[4.06, 6.2, 54.4], [15.16, 16.4, 54.4], [19.8, 6.2, 54.4]] as const) {
    p.box((x0 + x1) / 2, y, 0.44, x1 - x0, 0.14, 0.8, SLAB);
    p.box((x0 + x1) / 2, y - 0.09, 0.82, x1 - x0, 0.06, 0.06, SEAM);
  }
  p.box(30.4, H + 0.02, 0.55, 53.8, 0.52, 1.5, SLAB);
  for (let x = 8; x <= 54; x += 2) p.box(x, 22.1, -0.9, 0.16, 0.24, 3.6, RAIL);
  p.box(31, 22.0, -2.4, 46.4, 0.15, 0.2, RAIL);
  p.box(31, 22.0, 0.55, 46.4, 0.15, 0.2, RAIL);

  // Wall behind the stair tower.
  for (const x of [-53.4, -50.2]) p.box(x, 14.5, -8.94, 0.045, 12.2, 0.04, SEAM);
  band(p, -56.2, -45.2, 6.0, 2.2, -8.92, 4);
  band(p, -56.2, -45.2, 16.4, 2.0, -8.92, 4);

  // Open stair tower at the left end.
  for (const z of [-0.45, -8.55]) {
    p.box(-56.25, 11.7, z, 0.9, 23.4, 0.9, PALE);
    p.box(-52.1, 11.7, z, 0.8, 23.4, 0.8, PALE);
    p.box(-47.95, 11.7, z, 0.9, 23.4, 0.9, PALE);
  }
  p.box(-52.1, 0.15, -4.5, 10.2, 0.3, 9.6, SLAB);
  for (const k of [1, 2, 3, 4]) p.box(-52.1, k * 4.2 - 0.2, -4.5, 9.6, 0.4, 9.6, SLAB);
  p.box(-52.1, 23.15, -4.5, 10.6, 0.5, 10.2, SLAB);
  for (let k = 0; k < 5; k++) {
    p.box(-54.2, k * 4.2 + 2.0, -3.0, 5.4, 0.24, 1.3, SLAB, -0.82);
    p.box(-50.1, k * 4.2 + 2.0, -6.0, 5.4, 0.24, 1.3, SLAB, 0.82);
  }

  // Ground-level porch with columns, slatted canopy and glass doors.
  p.box(-19.5, 4.55, 1.7, 51, 0.42, 3.5, SLAB);
  p.box(-19.5, 4.36, 3.46, 51.2, 0.3, 0.12, DARK);
  for (const x of [-43.5, -37.5, -31.5, -25.5, -19.5, -13.5, -7.5, -1.5, 4.5]) {
    p.box(x, 2.19, 3.05, 0.42, 4.34, 0.42, PALE);
  }
  for (let x = -43.2; x <= 5; x += 1.7) p.box(x, 4.9, 1.1, 0.14, 0.22, 2.9, PALE);
  p.box(-19.5, 0.12, 3.9, 52, 0.24, 1.2, 0xe6dfd1);
  p.box(-20, 1.85, 0.1, 4.4, 3.3, 0.16, WIN);
  p.box(-20, 3.55, 0.18, 4.7, 0.18, 0.18, FRAME);
  for (const x of [-22.3, -20, -17.7]) p.box(x, 1.85, 0.18, 0.1, 3.3, 0.1, FRAME);

  // Wall letters, rooftop plant and the main entrance on the right short end
  // (matches the interior entrance prompt position).
  letterG(p, -40.5, 20.0, 0.11, 2.0, DARK);
  p.box(-28, 22.1, -30, 7, 1.5, 5.4, 0xeeeae0);
  p.box(24, 22.4, -44, 6, 1.9, 4.6, 0xeeeae0);
  // Rooftop plant with louvred bands, caps and a steel water tank.
  p.box(-28, 22.25, -27.26, 6.0, 0.62, 0.1, WIN);
  p.box(-28, 23.0, -30, 7.9, 0.24, 6.1, SLAB);
  p.box(24, 22.6, -41.66, 5.1, 0.7, 0.1, WIN);
  p.box(24, 23.5, -44, 6.9, 0.26, 5.3, SLAB);
  p.box(42, 22.25, -22, 3.6, 1.5, 2.8, 0x8a867b);
  for (let s = 0; s < 3; s += 1) p.box(42, 21.92 + s * 0.36, -20.55, 3.1, 0.07, 0.12, 0x2f3436);
  const tank = new THREE.CylinderGeometry(1.45, 1.45, 2.4, 14);
  tank.translate(50, 23.35, -52);
  p.add(tank, 0x9c9b94);
  const tankCap = new THREE.CylinderGeometry(0.15, 1.55, 0.5, 14);
  tankCap.translate(50, 24.8, -52);
  p.add(tankCap, 0x7f7f7a);

  for (let z = -76; z <= -12; z += 3.3) p.box(-56.73, 10.5, z, 0.04, 20.6, 0.045, SEAM);
  for (const y of [4.2, 8.4, 12.6, 16.8, 20.3]) p.box(-56.73, y, -44.35, 0.04, 0.045, 70.4, SEAM);
  for (const z of [-16, -26, -60, -70]) {
    endWindow(p, -56.7, 8.6, z, 2.6, 2.2, -1);
    endWindow(p, -56.7, 13.0, z, 2.6, 2.2, -1);
    endWindow(p, -56.7, 17.3, z, 2.4, 2.2, -1);
  }
  // Right short end: joints, window rows and the entrance porch at the
  // interior entrance prompt position (local z = -39.85).
  for (let z = -76.5; z <= -4; z += 3.3) p.box(56.73, 10.5, z, 0.04, 20.6, 0.045, SEAM);
  for (const y of [4.2, 8.4, 12.6, 16.8, 20.3]) p.box(56.73, y, -39.85, 0.04, 0.045, 79.4, SEAM);
  for (const z of [-11, -23, -57, -70]) {
    endWindow(p, 56.7, 2.8, z, 2.4, 2.2, 1);
    endWindow(p, 56.7, 8.6, z, 2.8, 2.2, 1);
    endWindow(p, 56.7, 13.4, z, 2.8, 2.2, 1);
  }
  const ez = -39.85;
  p.box(56.68, 2.2, ez, 0.16, 4.4, 7.4, WIN);
  for (const z of [ez - 3.7, ez, ez + 3.7]) p.box(56.82, 2.2, z, 0.12, 4.4, 0.12, FRAME);
  p.box(56.82, 3.35, ez, 0.14, 0.16, 7.5, FRAME);
  p.box(56.82, 4.45, ez, 0.18, 0.2, 7.8, FRAME);
  p.box(56.86, 2.2, ez - 4.05, 0.5, 4.9, 0.6, SAND_DEEP);
  p.box(56.86, 2.2, ez + 4.05, 0.5, 4.9, 0.6, SAND_DEEP);
  p.box(56.86, 4.75, ez, 0.5, 0.6, 8.6, SAND_DEEP);
  p.box(58.4, 5.1, ez, 3.7, 0.42, 9.6, SLAB);
  p.box(60.25, 4.9, ez, 0.12, 0.34, 9.64, DARK);
  p.box(59.8, 2.3, ez - 4.4, 0.42, 4.6, 0.42, PALE);
  p.box(59.8, 2.3, ez + 4.4, 0.42, 4.6, 0.42, PALE);
  p.box(57.5, 0.1, ez, 1.8, 0.2, 9.4, 0xe6dfd1);
  p.box(58.2, 0.05, ez, 1.4, 0.1, 10.0, 0xe9e2d5);

  // Rear face: stone wall with joints, the "G" letter, deep eave, roof
  // penthouses, slatted pergolas and the stepped right-hand bay.
  const rear = new PhotoModel();
  rear.box(0, H + 0.34, -3.8, w + 0.9, 0.62, 14.2, SLAB);
  rear.box(-24, 22.9, -6.4, 40, 2.9, 5.2, PALE);
  rear.box(28, 22.6, -6.6, 48, 1.9, 4.8, SLAB);
  rear.box(-20, 24.7, -6.4, 5, 0.7, 3, 0xf0eee7);
  for (let x = 6; x <= 53; x += 1.35) rear.box(x, 22.15, 1.8, 0.16, 0.24, 3.4, RAIL);
  rear.box(29.5, 22.05, 0.25, 48, 0.15, 0.2, RAIL);
  rear.box(29.5, 22.05, 3.35, 48, 0.15, 0.2, RAIL);
  for (let x = -48; x <= -6; x += 1.6) rear.box(x, 22.15, 1.8, 0.15, 0.22, 3.0, RAIL);
  rear.box(-27, 22.05, 0.4, 43, 0.14, 0.2, RAIL);
  rear.box(-27, 22.05, 3.1, 43, 0.14, 0.2, RAIL);
  for (let x = -53; x <= 53; x += 3.35) rear.box(x, 10.5, 0.035, 0.045, 20.5, 0.04, SEAM);
  for (const y of [4.2, 8.4, 12.6, 16.8, 20.4]) rear.box(0, y, 0.035, w - 0.2, 0.045, 0.04, SEAM);
  band(rear, -42, 46, 18.6, 2.3, 0.06, 26);
  band(rear, 20, 53, 16.0, 1.5, 0.06, 12);
  band(rear, -52, -36, 14.4, 1.5, 0.06, 5);
  band(rear, -47, -8, 2.9, 2.4, 0.06, 12);
  band(rear, 8, 25, 2.8, 2.2, 0.06, 6);
  for (const x of [-47, -33, -19, 4, 18]) {
    tallWindow(rear, x, 7.0, 3.6, 0.06);
    tallWindow(rear, x, 11.6, 3.6, 0.06);
  }
  rear.box(36, 6.4, 0.8, 15, 12.8, 1.6, SAND);
  rear.box(36, 13.1, 1.1, 15.9, 0.46, 3.1, SLAB);
  for (let x = 29; x <= 43; x += 1.4) rear.box(x, 13.55, 1.5, 0.14, 0.2, 2.6, RAIL);
  rear.box(36, 13.45, 0.4, 14.4, 0.14, 0.2, RAIL);
  rear.box(36, 13.45, 2.6, 14.4, 0.14, 0.2, RAIL);
  rear.box(-53.4, 6.8, 0.12, 6.0, 11.2, 0.14, GLASS_DEEP);
  for (let i = 0; i <= 3; i++) rear.box(-56.2 + i * 1.87, 6.8, 0.22, 0.09, 11.2, 0.1, FRAME);
  for (let j = 0; j <= 6; j++) rear.box(-53.4, 1.2 + j * 1.867, 0.22, 6.1, 0.09, 0.1, FRAME);
  rear.box(52.4, 11.6, 0.12, 6.4, 6.4, 0.14, GLASS);
  for (let i = 0; i <= 4; i++) rear.box(49.2 + i * 1.6, 11.6, 0.22, 0.09, 6.4, 0.1, FRAME);
  for (let j = 0; j <= 4; j++) rear.box(52.4, 8.4 + j * 1.6, 0.22, 6.5, 0.09, 0.1, FRAME);
  letterG(rear, -49.5, 19.9, 0.11, 2.2, DARK);

  const mesh = frontage(a, c, material, p, 'g-block');
  const porch = mesh.localToWorld(new THREE.Vector3(-20,0,2));
  const sideDoor = mesh.localToWorld(new THREE.Vector3(58.7,0,ez));
  requests.entrances.set('way/1330195551',[
    {x:porch.x,z:porch.z,yaw:mesh.rotation.y},
    {x:sideDoor.x,z:sideDoor.z,yaw:mesh.rotation.y+Math.PI/2},
  ]);
  const back = rear.mesh('g-block-rear', material);
  back.rotation.y = Math.PI;
  back.position.z = -depth;
  mesh.add(back);
  // Palms on the lawn in front of the porch and beside the entrance end.
  for (const [lx, lz] of [[-32, 7.5], [-12, 8.2], [10, 7.6], [32, 8], [-63, -30], [-63, -49], [63.5, -34], [63.5, -46]]) {
    const tree = mesh.localToWorld(new THREE.Vector3(lx, 0, lz));
    requests.trees.push({ x: tree.x, z: tree.z, height: 7, species: 'palm', crownScale: 3.1 });
  }
  return mesh;
}

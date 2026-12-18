import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PolyShape } from '../environment/spatial';
import type { Approach } from '../environment/requests';
import { centroidOf, wallSegments } from './facadeKit';
import { PhotoModel } from './photoModel';

// Estimated simulator wayfinding, not a reconstruction of shop branding.
// Fit the wrap to mapped wall lengths and the existing interior ceiling.
export function storefront(shape: PolyShape, entry: Approach, ceiling: number, material: THREE.Material) {
  const pharmacy = shape.id === 'way/1330195549';
  const walls = wallSegments(shape.rings[0], centroidOf(shape.rings[0]));
  const model = new PhotoModel();
  const labels: THREE.BufferGeometry[] = [];
  const ink = pharmacy ? 0x14653d : 0x1e2e33;
  const trim = pharmacy ? 0x92cbb0 : 0xe5a348;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff9eb';
  ctx.font = pharmacy ? 'bold 144px Arial, sans-serif' : 'bold 107px Arial, sans-serif';
  ctx.fillText(pharmacy ? 'PHARMACY' : 'AUCTUS', 512, pharmacy ? 82 : 62);
  if (!pharmacy) {
    ctx.fillStyle = '#ffc679';
    ctx.font = 'bold 42px Arial, sans-serif';
    ctx.fillText('S U P E R M A R K E T', 512, 133);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  for (const wall of walls) {
    const start = model.parts.length;
    const [x, z] = wall.midpoint;
    const width = wall.length;
    const height = ceiling * 0.44;
    const y = ceiling + height / 2;
    model.box(0, y, 0.09, width + 0.18, height, 0.18, ink);
    model.box(0, ceiling, 0.18, width + 0.35, 0.09, 0.36, trim);
    model.box(0, ceiling + height, 0.13, width + 0.26, 0.08, 0.26, 0xd9d4c3);
    // Corner strips carry the colour down to eye level on the side elevations.
    for (const side of [-1, 1]) {
      model.box(side * (width / 2 - 0.21), ceiling / 2, 0.065, 0.42, ceiling, 0.13, ink);
      model.box(side * (width / 2 - 0.35), ceiling / 2, 0.144, 0.044, ceiling, 0.035, trim);
    }
    model.box(0, 0.19, 0.045, width, 0.38, 0.09, ink);
    // Repeated emblem on the corners is legible even at oblique angles.
    for (const side of [-1, 1]) {
      const u = side * (width / 2 - height * 0.62);
      if (pharmacy) {
        model.box(u, y, 0.21, height * 0.64, height * 0.21, 0.06, 0xf6fff6);
        model.box(u, y, 0.21, height * 0.21, height * 0.64, 0.065, 0xf6fff6);
      } else {
        for (let i = -1; i <= 1; i++) model.box(u + i * 0.27, y, 0.21, 0.16, 0.76, 0.06, trim, -0.36);
      }
    }
    const sign = new THREE.PlaneGeometry(Math.min(width - height * 2.3, height * 5.6), height * 0.93);
    sign.translate(0, y, 0.195).rotateY(wall.yaw).translate(x, 0, z);
    labels.push(sign);
    // Frame only the existing playable entrance, projected onto this wall.
    const dx = entry.x - x,
      dz = entry.z - z;
    const offset = dx * wall.nz - dz * wall.nx;
    const depth = dx * wall.nx + dz * wall.nz;
    if (depth > 0 && Math.abs(offset) < width / 2) {
      const u = THREE.MathUtils.clamp(offset, 1.3 - width / 2, width / 2 - 1.3);
      model.box(0, ceiling - 0.12, 0.52, width, 0.15, 1.04, ink);
      model.box(0, ceiling - 0.12, 1.05, width, 0.09, 0.035, trim);
      model.glazing(u, ceiling * 0.42, 0.08, 2.1, ceiling * 0.84, 2, 1, 0x243c40);
      for (const side of [-1, 1]) {
        // Modular display panels flank the existing portal. Use the same
        // tinted finish and mullions as other campus glazing.
        const span = width / 2 - side * u - 1.67;
        if (span > 0.5) {
          const cx = u + side * (1.2 + span / 2);
          const h = ceiling * 0.67;
          model.glazing(cx, ceiling * 0.5, 0.085, span, h, Math.ceil(span / 1.6), 1, 0x355165);
          model.box(cx, ceiling * 0.17, 0.18, span, 0.085, 0.24, ink);
          model.box(cx, ceiling * 0.37, 0.2, span, 0.19, 0.024, pharmacy ? 0xe1f1e7 : ink);
          model.box(cx, ceiling * 0.33, 0.2, span, 0.044, 0.026, trim);
          for (let i = 0; i < Math.floor(span / 1.6); i++) {
            const px = cx - span / 2 + 0.8 + 1.6 * i;
            if (pharmacy) {
              model.box(px, ceiling * 0.37, 0.22, 0.15, 0.05, 0.022, ink);
              model.box(px, ceiling * 0.37, 0.22, 0.05, 0.15, 0.025, ink);
            } else {
              for (let j = -1; j <= 1; j++)
                model.box(px + j * 0.08, ceiling * 0.37, 0.22, 0.045, 0.13, 0.025, trim, -0.36);
            }
          }
        }
        model.box(u + side * 0.14, 1.12, 0.21, 0.045, 0.58, 0.05, 0xe4ded1);
        model.box(u + side * 1.12, ceiling / 2, 0.12, 0.14, ceiling, 0.24, ink);
      }
    }
    for (let i = start; i < model.parts.length; i++) model.parts[i].rotateY(wall.yaw).translate(x, 0, z);
  }
  const mesh = model.mesh(pharmacy ? 'pharmacy-front' : 'auctus-front', material);
  mesh.add(
    new THREE.Mesh(
      mergeGeometries(labels),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    ),
  );
  return mesh;
}

import { clippedPlant } from '../environment/planting';
import * as THREE from 'three';
import type { CampusDataset, Position2 } from '../data/types';
import type { LandscapeRequests } from '../environment/requests';
import { mulberry32 } from '../environment/spatial';
import { PhotoModel } from './photoModel';

// Images 7–8. Estimate paired uprights and seat depth using a 45 cm seat.
function pergola() {
  const p = new PhotoModel(),
    pale = 0xe4d2b8;
  const random = mulberry32(71);
  p.box(0, 0.055, 0, 5.6, 0.11, 4.7, 0xd9ccb7);
  for (const s of [-1, 1]) {
    p.box(1.67 * s, 0.31, 0, 1.28, 0.4, 4.25, 0x777874);
    p.box(1.67 * s, 0.53, 0, 1.31, 0.065, 4.29, 0xbab8a9);
    p.box(2.08 * s, 0.76, 0, 0.44, 0.42, 3.3, 0x868681);
    p.box(2.08 * s, 0.99, 0, 0.46, 0.05, 3.35, 0xbcb7a9);
    for (const t of [-1, 1])
      for (const u of [1.13, 1.72]) p.box(u * s, 1.72, 1.58 * t, 0.23, 2.35, 0.23, pale);
    p.box(0, 3, 1.58 * s, 3.68, 0.23, 0.24, pale);
    p.box(1.72 * s, 3, 0, 0.23, 0.23, 2.93, pale);

    // Irregular masses of climbing foliage, keeping the central sightline clear.
    for (let i = 0; i < 65; i++) {
      const top = i < 36;
      const x = s * (top ? random() * 2.18 : 2.17 + random() * 0.35);
      const y = top ? 3.22 + random() * 0.31 : 0.38 + random() * 2.89;
      const z = (random() - 0.5) * 3.11;
      const r = 0.22 + random() * 0.27;
      p.add(
        new THREE.IcosahedronGeometry(r).scale(1, 0.82, 1.25).rotateY(i).translate(x, y, z),
        [0x47592e, 0x5b683c, 0x73804f, 0x39472e, 0x647843][i % 5],
      );
    }
  }
  for (let i = 0; i < 5; i++) p.box((i - 2) * 0.56, 3.18, 0, 0.11, 0.14, 3.67, pale);
  return p;
}

export function buildVista(dataset: CampusDataset, material: THREE.Material, requests: LandscapeRequests) {
  // Verified OSM transverse paths, ordered Library to G. Use alternate
  // roadside lawn corners, inset from both edges of the mapped walks.
  const paths = [543, 544, 545, 546, 547, 548, 549, 553, 552, 551, 550, 554].map((id) => {
    const line = dataset.features.find((f) => f.id === 'way/706854' + id)?.properties.local_geometry;
    return line?.type === 'LineString' ? (line.coordinates as Position2[]) : [];
  });
  const matrices: THREE.Matrix4[] = [];
  const beds = new PhotoModel();
  for (const [i, [a, b]] of paths.entries()) {
    if (!a || !b) continue;
    const yaw = Math.atan2(a[1] - b[1], b[0] - a[0]);
    const frame = new THREE.Matrix4().makeRotationY(yaw).setPosition(a[0], 0, a[1]);
    const local = (x: number, z: number) => new THREE.Vector3(x, 0, z).applyMatrix4(frame);
    if (i % 2 === 0) {
      const centre = local(6, -4.3);
      requests.pergolaClearances.push({ x: centre.x, z: centre.z, r: 4.2 });
      for (const side of [-1, 1]) {
        const seat = local(6, -4.3 - side * 1.27);
        requests.seats.push({ x: seat.x, z: seat.z, yaw: yaw + (side < 0 ? Math.PI : 0), height: 0.563 });
        for (let j = -3; j <= 3; j++) {
          const point = local(6 + j * 0.52, -4.3 - side * 1.67);
          requests.solids.push({ x: point.x, z: point.z, r: 0.65 });
        }
      }
      matrices.push(
        frame
          .clone()
          .multiply(new THREE.Matrix4().makeTranslation(6, 0, -4.3))
          .multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)),
      );
    }
    const width = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (i % 2 === 0) {
      const walk = local(width / 2, -4.3);
      beds.add(
        new THREE.BoxGeometry(width, 0.08, 2.16).rotateY(yaw).translate(walk.x, 0.035, walk.z),
        0xddd1b6,
      );
    }
    const tree = local(width - 6.1, -8.1);
    if (i < paths.length - 1) requests.trees.push({ x: tree.x, z: tree.z, height: 4.6, crownScale: 3.3 });
    const lamp = local(width + 2, -3);
    requests.lamps.push({ x: lamp.x, z: lamp.z });
    for (const [u, color] of [
      [width - 3.4, 0x58663c],
      [width + 4, 0x7d894d],
    ]) {
      const start = i % 2 === 0 && u < width ? 5.6 : 1.8;
      const end = i === paths.length - 1 ? 6 : 10.35;
      for (let v = start + 1; v < end; v += 1) {
        const point = local(u, -v);
        requests.solids.push({ x: point.x, z: point.z, r: 1.15 });
      }
      const pos = local(u, -(start + end) / 2);
      beds.parts.push(clippedPlant(2.4, 0.63, end - start, color)
        .rotateY(yaw).translate(pos.x, 0.315, pos.z));
    }
  }
  const group = new THREE.Group();
  if (!matrices.length) return group;
  const mesh = new THREE.InstancedMesh(
    pergola().mesh('pergola', material).geometry,
    material,
    matrices.length,
  );
  mesh.name = 'vista-pergolas';
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh, beds.mesh('vista-hedges', material));
  return group;
}

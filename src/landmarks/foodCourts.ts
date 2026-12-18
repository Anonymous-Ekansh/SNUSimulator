import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Position2 } from '../data/types';
import { courts, galleryClearance } from '../data/foodCourts';
import type { LandscapeRequests } from '../environment/requests';
import { extrudeRings } from './facadeKit';
import { PhotoModel } from './photoModel';

// Fit to the two curved edges of each OSM link. +Z faces the planted court.
// The edges have different vertex counts, so sample by distance along each.
export function foodCourt(
  id: string,
  ring: Position2[],
  centre: Position2,
  material: THREE.Material,
  requests: LandscapeRequests,
) {
  const court = courts.get(id)!;
  const mid = Math.ceil((ring.length - 1) / 2);
  function edge(points: Position2[]) {
    const path = new THREE.CurvePath<THREE.Vector2>();
    const nodes = points.map(([x, z]) => new THREE.Vector2(x, z));
    for (let i = 1; i < nodes.length; i++) path.add(new THREE.LineCurve(nodes[i - 1], nodes[i]));
    return path;
  }
  const back = edge(ring.slice(0, mid)),
    front = edge(ring.slice(mid, -1).reverse());
  const length = (back.getLength() + front.getLength()) / 2;
  const reverse = court.name === 'CnD';
  function frame(u: number) {
    const t = reverse ? 1 - u : u;
    const a = back.getPoint(t),
      b = front.getPoint(t);
    const v = b.clone().sub(a);
    const yaw = Math.atan2(v.x, v.y);
    return {
      yaw,
      depth: v.length(),
      matrix: new THREE.Matrix4().makeRotationY(yaw).setPosition((a.x + b.x) / 2, 0, (a.y + b.y) / 2),
    };
  }
  // Keep the aisle centred on the map arrival point, independent of the
  // unequal number and spacing of vertices on the two gallery edges.
  const normal = front.getPoint(0).add(front.getPoint(1)).sub(back.getPoint(0)).sub(back.getPoint(1));
  const aisleYaw = Math.atan2(normal.x, normal.y);
  const model = new PhotoModel();
  const labels: THREE.BufferGeometry[] = [];
  const canvas = document.createElement('canvas');
  const rows = court.left.length + court.right.length + 4;
  canvas.width = 512;
  canvas.height = rows * 64;
  const ctx = canvas.getContext('2d')!;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.scale(0.5, 0.5);
  let nextRow = 0;
  function sign(text: string, w: number, h: number, y: number, z: number, turn = false, colour?: number) {
    const row = nextRow++;

    ctx.fillStyle =
      text === court.name ? '#233333' : '#' + (colour ?? accents[row]).toString(16).padStart(6, '0');
    ctx.fillRect(0, row * 128, 1024, 128);
    ctx.fillStyle = '#fff4d8';
    ctx.font = 'bold 88px Arial, sans-serif';
    // Correct the atlas aspect ratio before fitting longer names to the fascia.
    const stretch = Math.min((8 * h) / w, 920 / ctx.measureText(text).width);
    ctx.save();
    ctx.translate(512, 0);
    ctx.scale(stretch, 1);
    ctx.fillText(text, 0, 64 + 128 * row, 938);
    ctx.restore();
    const plane = new THREE.PlaneGeometry(w, h);
    const uv = plane.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (row + 1 - uv.getY(i)) / rows);
    if (turn) plane.rotateY(Math.PI);
    plane.translate(0, y, z);
    labels.push(plane);
  }
  function section(
    u: number,
    build: (
      depth: number,
      solid: (x: number, z: number, r: number) => void,
      yaw: number,
      m: THREE.Matrix4,
    ) => void,
    offset?: number,
  ) {
    const { matrix, depth, yaw } = frame(u);
    if (offset !== undefined)
      matrix
        .makeRotationY(aisleYaw)
        .setPosition(centre[0], 0, centre[1])
        .multiply(new THREE.Matrix4().makeTranslation(offset, 0, 0));
    const start = model.parts.length,
      first = labels.length;
    build(
      depth,
      (x, z, r) => {
        const p = new THREE.Vector3(x, 0, z).applyMatrix4(matrix);
        requests.solids.push({ x: p.x, z: p.z, r });
      },
      offset === undefined ? yaw : aisleYaw,
      matrix,
    );
    for (const part of model.parts.slice(start)) part.applyMatrix4(matrix);
    for (const label of labels.slice(first)) label.applyMatrix4(matrix);
  }
  const wood = 0x99613e,
    ink = 0x293637,
    trim = 0xe2ad62,
    stone = 0xe2d6be;
  model.add(extrudeRings([ring], 0.07, 0.035), 0xbfb6a6);
  const accents = [0x185e5f, 0x8a3649, 0x944724, 0x1e596b, 0x355547, 0x853d29];
  let outlet = 0;
  for (const side of [-1, 1]) {
    const stalls = side < 0 ? court.left : court.right;
    const pitch = Math.min(8, (length * 0.32) / stalls.length);
    stalls.forEach((name, i) => {
      const u = 0.5 + side * (0.16 + ((i + 0.5) * pitch) / length);
      section(u, (depth, solid) => {
        const w = pitch - 0.12,
          z = -depth / 2 + 0.54;
        const accent = accents[outlet++];
        const drinks = name === 'Quench' || name === 'Surya Beverages';
        model.box(0, 1.86, z, w, 3.56, 0.16, ink);
        model.box(0, 1.76, z + 0.1, w - 0.18, 1.54, 0.08, 0xb99a76);
        for (const s of [-1, 1]) model.box(s * (w / 2 - 0.075), 1.47, z + 0.68, 0.15, 2.82, 1.41, wood);
        model.box(0, 3.04, z + 0.72, w, 0.74, 1.64, accent);
        model.box(0, 2.66, z + 1.5, w, 0.055, 0.09, trim);
        sign(name, w, 0.72, 3.04, z + 1.55, false, accent);
        // The innermost return is what walkers see first from the tables.
        if (i === 0) {
          sign(name, 1.58, 0.72, 3.04, 0, false, accent);
          labels[labels.length - 1]
            .rotateY((-side * Math.PI) / 2)
            .translate(-side * (w / 2 + 0.01), 0, z + 0.72);
        }
        model.box(0, 0.56, z + 1.18, w, 0.93, 0.69, accent);
        model.box(0, 1.05, z + 1.18, w + 0.03, 0.09, 0.82, stone);
        for (let j = 0; j < Math.floor(w / 0.16); j++)
          model.box(-w / 2 + 0.09 + j * 0.16, 0.56, z + 1.54, 0.05, 0.8, 0.035, wood);
        for (const y of [1.35, 1.85]) {
          model.box(0, y, z + 0.32, w - 0.24, 0.05, 0.4, wood);
          for (let j = 0; j < Math.floor(w / 0.32) - 1; j++) {
            const x = -w / 2 + 0.32 + j * 0.32;
            const tint = [0xe9ce8d, 0xb44a39, 0x397675, 0xe8e0ce][j % 4];
            if (drinks) {
              model.add(
                new THREE.CylinderGeometry(0.065, 0.085, 0.26, 8).translate(x, y + 0.16, z + 0.32),
                tint,
              );
              model.box(x, y + 0.33, z + 0.32, 0.07, 0.085, 0.07, trim);
            } else model.box(x, y + 0.16, z + 0.32, 0.16, 0.27, 0.15, tint);
            model.box(x, y + 0.18, z + 0.4, 0.13, 0.09, 0.01, 0xffedcc);
          }
        }
        // Display case with trays of baked snacks and a separate till.
        const cx = -w * 0.14;
        for (const y of [1.12, 1.36, 1.6]) model.box(cx, y, z + 1.22, w * 0.5, 0.035, 0.49, ink);
        for (const s of [-1, 1]) model.box(cx + s * w * 0.24, 1.36, z + 1.43, 0.03, 0.49, 0.03, trim);
        for (let j = 0; j < Math.floor(w * 1.75); j++) {
          const x = cx - w * 0.23 + 0.13 + j * 0.255;
          if (drinks || name.includes('Tea')) {
            model.add(
              new THREE.CylinderGeometry(0.075, 0.055, 0.18, 10).translate(x, 1.235, z + 1.3),
              0xfff2ce,
            );
            model.add(new THREE.CylinderGeometry(0.068, 0.05, 0.155, 10).translate(x, 1.46, z + 1.3), accent);
            continue;
          }
          if (name === 'Monginis') {
            model.add(
              new THREE.CylinderGeometry(0.105, 0.105, 0.045, 12).translate(x, 1.27, z + 1.3),
              0xffedd5,
            );
            model.add(new THREE.SphereGeometry(0.034, 6, 4).translate(x, 1.32, z + 1.3), 0xb02237);
          }
          model.add(new THREE.CylinderGeometry(0.09, 0.105, 0.115, 8).translate(x, 1.2, z + 1.3), 0xd0893e);
          model.box(x, 1.45, z + 1.29, 0.2, 0.13, 0.23, j % 2 ? 0xf1ce94 : 0x714335);
        }
        model.box(w * 0.31, 1.24, z + 1.2, 0.34, 0.29, 0.09, ink);
        if (name.includes('Tea') || name.includes('Cafe')) {
          const x = -w * 0.33;
          model.add(new THREE.CylinderGeometry(0.2, 0.21, 0.56, 16).translate(x, 1.36, z + 0.63), 0xb5b5ab);
          model.add(new THREE.CylinderGeometry(0.09, 0.23, 0.09, 16).translate(x, 1.68, z + 0.63), ink);
          model.box(x, 1.32, z + 0.91, 0.05, 0.065, 0.2, ink);
        }
        for (let j = 0; j <= Math.ceil(w / 0.56); j++)
          for (const offset of [0.37, 1.14])
            solid((w - 0.77) * (j / Math.ceil(w / 0.56) - 0.5), z + offset, 0.44);
      });
    });
  }
  // Paired islands leave a continuous cross-passage through the centre.
  for (const side of [-1, 1]) {
    section(
      0.5,
      (_, solid, yaw, m) => {
        const disc = (r: number, y: number, h: number, color: number) =>
          model.add(new THREE.CylinderGeometry(r, r, h, 32).translate(0, y, 0), color);
        disc(0.75, 0.86, 0.09, wood);
        disc(0.72, 0.91, 0.025, stone);
        disc(0.12, 0.49, 0.72, ink);
        disc(0.4, 0.15, 0.08, ink);
        solid(0, 0, 0.75);
        for (const s of [-1, 1]) {
          const x = s * 1.19;
          for (const z of [-0.79, 0.79]) model.box(x, 0.31, z, 0.48, 0.42, 0.085, ink);
          for (let j = -2; j <= 2; j++) model.box(x + j * 0.107, 0.56, 0, 0.096, 0.08, 2.1, wood);
          for (const z of [-0.88, 0.88]) model.box(x + s * 0.24, 0.8, z, 0.065, 0.64, 0.07, ink);
          for (const y of [0.83, 1.04]) model.box(x + s * 0.24, y, 0, 0.08, 0.17, 2.1, wood);
          for (let j = -2; j <= 2; j++) solid(x, 0.4 * j, 0.3);
          for (const z of [-0.52, 0.52]) {
            const seat = new THREE.Vector3(x, 0, z).applyMatrix4(m);
            requests.seats.push({ x: seat.x, z: seat.z, yaw: yaw - (s * Math.PI) / 2, height: 0.6 });
          }
        }
        disc(0.025, 3.35, 0.96, ink);
        model.add(new THREE.CylinderGeometry(0.12, 0.37, 0.28, 16).translate(0, 2.85, 0), 0xc18b45);
        disc(0.34, 2.7, 0.035, 0xffedbb);
      },
      side * 2.84,
    );
  }
  section(0.5, (depth) => {
    for (const s of [-1, 1]) {
      const z = s * (depth / 2 - 0.3);
      model.box(0, galleryClearance - 0.34, z, 3.65, 0.68, 0.2, ink);
      model.box(0, galleryClearance - 0.68, z, 3.65, 0.04, 0.21, trim);
      sign(court.name, 2.2, 0.64, galleryClearance - 0.34, z + s * 0.11, s < 0);
    }
  });
  const mesh = model.mesh(court.name + '-cafes', material);
  const atlas = new THREE.CanvasTexture(canvas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 4;
  mesh.add(new THREE.Mesh(mergeGeometries(labels), new THREE.MeshBasicMaterial({ map: atlas })));
  return mesh;
}

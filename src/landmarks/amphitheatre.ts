import * as THREE from 'three';
import type { Position2 } from '../data/types';
import { footprintFrame, pointInPoly, type PolyShape } from '../environment/spatial';
import type { LandscapeRequests } from '../environment/requests';
import { flatPolygonGeometry } from '../world/geometry';
import { PhotoModel } from './photoModel';

// Photo estimates fitted to the D-shaped OSM way. Local +Z faces the
// straight edge, with angles measured from the centre of the stair aisle.
const FLOOR = 0.12;
const RISE = 0.39;
const ROWS = 7;
const AISLE = 0.116;
const END = Math.PI * 0.57;
const DECK = FLOOR + 0.34;

export class Amphitheatre {
  readonly centre: Position2;
  readonly yaw: number;
  readonly stage: number;
  readonly first: number;
  readonly outer: number;
  readonly tread: number;
  private readonly cos: number;
  private readonly sin: number;

  constructor(readonly shape: PolyShape) {
    const frame = footprintFrame(shape.rings[0]);
    // Orient the inward normal using the average of the mapped vertices.
    const a = shape.rings[0][frame.longestEdge];
    const b = shape.rings[0][frame.longestEdge + 1];
    const x = (a[0] + b[0]) / 2,
      z = (a[1] + b[1]) / 2;
    const inward = (frame.cx - x) * frame.vx + (frame.cz - z) * frame.vz;
    this.yaw = frame.yaw + (inward > 0 ? Math.PI : 0);
    this.cos = Math.cos(this.yaw);
    this.sin = Math.sin(this.yaw);
    const inset = frame.halfV * 0.48;
    this.centre = [x - inset * this.sin, z - inset * this.cos];
    this.stage = inset * 0.85;
    this.first = this.stage * 1.57;
    this.outer = (frame.halfV * 2 - inset) * 0.95;
    this.tread = (this.outer - this.first) / ROWS;
  }

  point(angle: number, radius: number): Position2 {
    return [
      this.centre[0] + Math.sin(angle - this.yaw) * radius,
      this.centre[1] - Math.cos(angle - this.yaw) * radius,
    ];
  }

  get approach() {
    const [x, z] = this.point(0, this.outer - this.tread * 1.2);
    return { x, z, yaw: this.yaw + Math.PI };
  }

  height(x: number, z: number): number {
    const dx = x - this.centre[0],
      dz = z - this.centre[1];
    const r = Math.hypot(dx, dz);
    if (r > this.outer + 5 || !pointInPoly(this.shape, x, z)) return 0;
    if (r <= this.stage) return DECK;
    const angle = Math.abs(Math.atan2(dx * this.cos - dz * this.sin, -dx * this.sin - dz * this.cos));
    if (r < this.first || r >= this.outer || angle > END) return FLOOR;
    const row = (r - this.first) / this.tread;
    if (angle < AISLE) return FLOOR + ((Math.floor(row * 2) + 1) * RISE) / 2;
    return FLOOR + (Math.floor(row) + 1) * RISE + ((row % 1) * this.tread < 0.4 ? 0.055 : 0);
  }
}

// One non-indexed batch for the curved masonry, seat slats and paving joints.
class Arcs {
  private vertices: number[] = [];
  private colours: number[] = [];
  band(
    inner: number,
    outer: number,
    start: number,
    end: number,
    y: number,
    colour: number,
    segments: number,
    base = y,
    face = colour,
  ) {
    const point = (a: number, r: number, h: number) => [r * Math.sin(a), h, -r * Math.cos(a)];
    const top = new THREE.Color(colour),
      side = new THREE.Color(face);
    const quad = (a: number[], b: number[], c: number[], d: number[], tint: THREE.Color) => {
      this.vertices.push(...a, ...b, ...c, ...a, ...c, ...d);
      for (let i = 0; i < 6; i++) this.colours.push(tint.r, tint.g, tint.b);
    };
    for (let i = 0; i < segments; i++) {
      const left = start + ((end - start) * i) / segments,
        right = start + ((end - start) * (i + 1)) / segments;
      const a = point(left, inner, y),
        b = point(right, inner, y);
      const c = point(right, outer, y),
        d = point(left, outer, y);
      quad(a, b, c, d, top);
      if (base === y) continue;
      const e = point(left, inner, base),
        f = point(right, inner, base);
      const g = point(right, outer, base),
        h = point(left, outer, base);
      quad(e, f, b, a, side);
      quad(g, h, d, c, side);
      if (i === 0) quad(h, e, a, d, side);
      if (i === segments - 1) quad(f, g, c, b, side);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.vertices, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    g.computeVertexNormals();
    return g;
  }
}

export function buildAmphitheatre(plan: Amphitheatre, material: THREE.Material, requests: LandscapeRequests) {
  const model = new PhotoModel(),
    arcs = new Arcs();
  const { stage, first, tread, outer, yaw, centre } = plan;
  const stone = 0xd9cfc3,
    shadow = 0x998e86;
  const polar = (a: number, r: number, y: number) => new THREE.Vector3(r * Math.sin(a), y, -r * Math.cos(a));
  const obstacle = (angle: number, r: number, size: number) => {
    const [x, z] = plan.point(angle, r);
    requests.solids.push({ x, z, r: size });
  };
  const floor = flatPolygonGeometry(plan.shape.rings, FLOOR);
  floor.translate(-centre[0], 0, -centre[1]).rotateY(-yaw);
  model.add(floor, 0xc9bfb3);

  // Paving rings stop at the straight boundary behind the circular deck.
  for (let i = 0; i < 9; i++) {
    const r = stage + 0.1 + i * 0.22;
    const angle = Math.acos(-Math.min(1, stage / 0.85 / r));
    arcs.band(r, r + 0.016, -angle, angle, FLOOR + 0.008, 0x928981, 90);
  }
  const disc = (r: number, y: number, h: number, tint: number) => {
    model.add(new THREE.CylinderGeometry(r, r, h, 80).translate(0, y + h / 2, 0), tint);
  };
  disc(stage - 0.09, FLOOR, 0.29, 0xb4aaa0);
  disc(stage, FLOOR + 0.29, 0.04, 0x614c42);
  // Parallel boards clipped to the round stage, with narrow shadow gaps.
  const boards = 44;
  for (let i = 0; i < boards; i++) {
    const z = stage * (((i + 0.5) * 2) / boards - 1);
    const span = 2 * Math.sqrt(stage * stage - (Math.abs(z) + stage / boards - 0.01) ** 2);
    model.box(
      0,
      DECK - 0.007,
      z,
      span,
      0.014,
      (stage * 2) / boards - 0.012,
      [0xaa8c76, 0xb49a87, 0xa98e7d, 0xb69a84][i % 4],
    );
  }
  arcs.band(stage - 0.09, stage + 0.015, 0, 2 * Math.PI, DECK + 0.005, 0x806858, 80, DECK - 0.06);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6,
      pos = polar(a, stage - 0.085, FLOOR + 0.16);
    model.add(new THREE.BoxGeometry(0.19, 0.078, 0.025).rotateY(-a).translate(pos.x, pos.y, pos.z), 0x443e3c);
  }

  // Low planter visible off-centre on the stage.
  const pot = polar(-0.95, stage * 0.56, DECK);
  model.add(new THREE.CylinderGeometry(0.42, 0.32, 0.16, 12).translate(pot.x, DECK + 0.08, pot.z), 0x67584e);
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4;
    model.add(
      new THREE.IcosahedronGeometry(0.15).translate(
        pot.x + 0.29 * Math.sin(a),
        DECK + 0.2,
        pot.z + 0.29 * Math.cos(a),
      ),
      [0x9baf43, 0x677f37, 0xc2bd55][i % 3],
    );
  }
  obstacle(-0.95, stage * 0.56, 0.4);

  for (let row = 0; row < ROWS; row++) {
    const r = first + row * tread,
      y = FLOOR + RISE * (row + 1);
    for (const side of [-1, 1]) {
      const from = side < 0 ? -END : AISLE,
        to = side < 0 ? -AISLE : END;
      arcs.band(r, r + tread, from, to, y, stone, 32, FLOOR, shadow);
      // Inset dark boards on the leading edge, split at the stair opening.
      arcs.band(r - 0.015, r + 0.4, from, to, y + 0.042, 0x543f35, 32, y);
      for (let j = 0; j < 3; j++)
        arcs.band(
          r + j * 0.136,
          r + j * 0.136 + 0.124,
          from,
          to,
          y + 0.055,
          [0x927968, 0x80685b, 0x947e6c][j],
          32,
        );
      const count = Math.floor(((to - from) * r) / 1.35);
      for (let i = 0; i < count; i++) {
        const angle = from + ((to - from) * (i + 0.5)) / count;
        const [x, z] = plan.point(angle, r + 0.18);
        requests.seats.push({ x, z, height: y + 0.055, yaw: yaw - angle });
        if (i % 2 === 0) {
          const pos = polar(angle, r - 0.006, y - 0.17);
          model.add(
            new THREE.BoxGeometry(0.156, 0.065, 0.026).rotateY(-angle).translate(pos.x, pos.y, pos.z),
            0x504c48,
          );
        }
      }
      // Keep players off the steep outer returns while leaving every tread accessible.
      if (row > 0) for (let k = 0; k < 3; k++) obstacle(side * END, r + (tread * k) / 3, 0.1);
    }
    for (let half = 0; half < 2; half++) {
      const start = r + (tread * half) / 2;
      arcs.band(
        start,
        start + tread / 2,
        -AISLE,
        AISLE,
        y - ((1 - half) * RISE) / 2,
        0xe5d8ca,
        6,
        FLOOR,
        shadow,
      );
    }
  }
  // Small dark posts follow the rim, within the outer collision line.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const angle = side * (AISLE + (END - AISLE) * (i + 0.25) / 5);
      const pos = polar(angle, outer - 0.1, FLOOR + ROWS * RISE);
      model.add(new THREE.CylinderGeometry(0.065, 0.07, 0.5, 8).translate(pos.x, pos.y + 0.25, pos.z), 0x36393a);
      model.add(new THREE.CylinderGeometry(0.07, 0.07, 0.035, 8).translate(pos.x, pos.y + 0.44, pos.z), 0xb7aea1);
    }
  }
  for (let i = 0; i <= 100; i++) obstacle((i / 50 - 1) * END, outer, 0.095);
  model.parts.push(arcs.geometry());
  const mesh = model.mesh('dh1-amphitheatre', material);
  mesh.rotation.y = yaw;
  mesh.position.set(centre[0], 0, centre[1]);
  return mesh;
}

import * as THREE from 'three';
import type { Position2 } from '../data/types';
import {
  bboxOfRings,
  distToSegment,
  footprintDistance,
  footprintFrame,
  type LandscapeIndex,
  type PolyShape,
} from '../environment/spatial';
import type { LandscapeRequests } from '../environment/requests';
import { flatPolygonGeometry } from '../world/geometry';
import { PhotoModel } from './photoModel';

// Retain the original stage centre and aisle orientation from the mapped
// straight edge, with angles measured from the centre of the stair aisle.
// Clear the existing 0.215 m pedestrian paving where it meets the aisles.
const FLOOR = 0.23;
const RISE = 0.39;
const ROWS = 7;
const AISLE = 0.116;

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

  readonly shape: PolyShape;
  readonly sectors: [number, number][] = [];

  constructor(shape: PolyShape, index: LandscapeIndex) {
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
    // User-confirmed full circle. Estimate the largest clear radius inside
    // the surrounding road and buildings, leaving a pedestrian margin.
    const [cx, cz] = this.centre;
    let clearance = Math.min(...index.buildings.map((b) => footprintDistance(b, cx, cz)));
    for (const seg of index.roadSegments) {
      clearance = Math.min(clearance, distToSegment(cx, cz, seg.ax, seg.az, seg.bx, seg.bz) - seg.hw);
    }
    const parking = Math.min(...index.parking.map((p) => footprintDistance(p, cx, cz)));
    this.outer = Math.min(clearance - 1.5, parking - 0.25);
    this.stage = (this.outer * (0.48 * 0.85)) / (1.52 * 0.95);
    this.first = this.stage * 1.57;
    this.tread = (this.outer - this.first) / ROWS;
    const rim = Array.from({ length: 128 }, (_, i) => this.point((i * Math.PI) / 64, this.outer));
    rim.push(rim[0]);
    const rings = [rim];
    this.shape = { ...shape, rings, bbox: bboxOfRings(rings), area: Math.PI * this.outer ** 2 };

    // Intersect the path centreline with the rim. Both cuts lead through
    // the tiers at plaza level so walkers can enter from either direction.
    const gaps: [number, number][] = [];
    for (const seg of index.pathSegments) {
      const dx = seg.bx - seg.ax,
        dz = seg.bz - seg.az;
      const len = Math.hypot(dx, dz);
      if (!len) continue;
      const u = dx / len,
        v = dz / len;
      const along = (cx - seg.ax) * u + (cz - seg.az) * v;
      const across = (cx - seg.ax) * v - (cz - seg.az) * u;
      if (Math.abs(across) >= this.outer) continue;
      const delta = Math.sqrt(this.outer ** 2 - across ** 2);
      for (const t of [along - delta, along + delta]) {
        if (t < 0 || t > len) continue;
        const angle = this.angle(seg.ax + t * u - cx, seg.az + t * v - cz);
        const half = Math.max(AISLE, Math.asin(seg.hw / this.outer));
        gaps.push([angle - half, angle + half]);
      }
    }
    let from = AISLE;
    for (const [a, b] of gaps.sort((l, r) => l[0] - r[0])) {
      if (a > from) this.sectors.push([from, a]);
      from = Math.max(from, b);
    }
    this.sectors.push([from, 2 * Math.PI - AISLE]);
  }

  private angle(dx: number, dz: number) {
    return (
      (Math.atan2(dx * this.cos - dz * this.sin, -dx * this.sin - dz * this.cos) + 2 * Math.PI) %
      (2 * Math.PI)
    );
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
    if (r > this.outer) return 0;
    if (r <= this.stage) return DECK;
    if (r < this.first) return FLOOR;
    const angle = this.angle(dx, dz);
    const row = Math.min(ROWS - 0.001, (r - this.first) / this.tread);
    if (Math.min(angle, 2 * Math.PI - angle) < AISLE) return FLOOR + ((Math.floor(row * 2) + 1) * RISE) / 2;
    if (!this.sectors.some(([a, b]) => angle >= a && angle <= b)) return FLOOR;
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
  // Close the plinth at the two walk-in cuts.
  arcs.band(outer - 0.03, outer, 0, 2 * Math.PI, FLOOR - 0.001, shadow, 128, 0);

  // Concentric joints around the enlarged deck.
  for (let i = 0; i < 9; i++) {
    const r = stage + ((i + 1) * (first - stage)) / 10;
    const angle = Math.PI;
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
    for (const [from, to] of plan.sectors) {
      const segments = Math.ceil((to - from) * 13);
      arcs.band(r, r + tread, from, to, y, stone, segments, FLOOR, shadow);
      // Inset dark boards on the leading edge, split at the stair opening.
      arcs.band(r - 0.015, r + 0.4, from, to, y + 0.042, 0x543f35, segments, y);
      for (let j = 0; j < 3; j++)
        arcs.band(
          r + j * 0.136,
          r + j * 0.136 + 0.124,
          from,
          to,
          y + 0.055,
          [0x927968, 0x80685b, 0x947e6c][j],
          segments,
        );
      const count = Math.floor(((to - from) * r) / 1.35);
      for (let i = 0; i < count; i++) {
        const angle = from + ((to - from) * (i + 0.5)) / count;
        const [x, z] = plan.point(angle, r + 0.18);
        requests.seats.push({ x, z, height: y + 0.055, yaw: yaw - angle });
        if (i % 4 === 0) {
          const pos = polar(angle, r - 0.006, y - 0.17);
          model.add(
            new THREE.BoxGeometry(0.156, 0.065, 0.026).rotateY(-angle).translate(pos.x, pos.y, pos.z),
            0x504c48,
          );
        }
      }
      // Keep players off the steep outer returns while leaving every tread accessible.
      for (const edge of [from, to]) {
        if (edge === AISLE || edge === 2 * Math.PI - AISLE) continue;
        for (let k = 0; k < 3; k++) obstacle(edge, r + (tread * k) / 3, 0.1);
      }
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
  for (const [from, to] of plan.sectors) {
    const samples = Math.ceil(((to - from) * outer) / 0.72);
    for (let i = 0; i <= samples; i++) obstacle(from + ((to - from) * i) / samples, outer, 0.095);
    const posts = Math.ceil((to - from) * 2);
    for (let i = 0; i < posts; i++) {
      const angle = from + ((to - from) * (i + 0.5)) / posts;
      const pos = polar(angle, outer - 0.1, FLOOR + ROWS * RISE);
      model.add(
        new THREE.CylinderGeometry(0.065, 0.07, 0.5, 8).translate(pos.x, pos.y + 0.25, pos.z),
        0x36393a,
      );
      model.add(
        new THREE.CylinderGeometry(0.07, 0.07, 0.035, 8).translate(pos.x, pos.y + 0.44, pos.z),
        0xb7aea1,
      );
    }
  }
  // The raised stair crest is closed at the back like the rest of the rim.
  const crest = Math.ceil((2 * AISLE * outer) / 0.72);
  for (let i = 0; i <= crest; i++) obstacle(AISLE * ((2 * i) / crest - 1), outer, 0.095);
  model.parts.push(arcs.geometry());
  const mesh = model.mesh('dh1-amphitheatre', material);
  mesh.rotation.y = yaw;
  mesh.position.set(centre[0], 0, centre[1]);
  return mesh;
}

import * as THREE from 'three';
import type { FootprintFrame } from '../environment/spatial';
import { PhotoModel } from './photoModel';

// Image 3: ranks run across the field view, white on the observer's left.
// The long edge of the mapped garden runs west. Fit a standard starting set.
export function chessSet(frame: FootprintFrame, tile: number, y: number) {
  const p = new PhotoModel();
  const order = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  const heights: Record<string, number> = { P: 0.89, R: 1.12, N: 1.19, B: 1.36, Q: 1.5, K: 1.61 };
  for (const side of [-1, 1])
    for (let j = 0; j < 8; j++) {
      const color = side < 0 ? 0xfaf6e8 : 0x22212a;
      const z = (j - 3.5) * tile;
      for (const kind of ['P', order[j]]) {
        const x = side * (kind === 'P' ? 2.5 : 3.5) * tile;
        const h = heights[kind];
        const profile = [
          [0, 0],
          [0.27, 0],
          [0.27, 0.07],
          [0.22, 0.11],
          [0.24, 0.16],
          [0.16, 0.22],
          [0.107, 0.47],
          [0.15, 0.59],
          [0.21, 0.61],
          [0.21, 0.66],
          [0.14, 0.69],
          [0, 0.69],
        ];
        p.add(
          new THREE.LatheGeometry(
            profile.map(([r, v]) => new THREE.Vector2(r, v * h)),
            12,
          ).translate(x, 0, z),
          color,
        );
        if (kind === 'R') {
          p.add(new THREE.CylinderGeometry(0.24, 0.17, 0.29, 10).translate(x, h * 0.8, z), color);
          for (let i = 0; i < 6; i++)
            p.box(
              x + 0.18 * Math.cos((i * Math.PI) / 3),
              h,
              0.18 * Math.sin((i * Math.PI) / 3),
              0.12,
              0.15,
              0.12,
              color,
            );
        } else if (kind === 'N') {
          p.box(x, h * 0.79, z, 0.22, 0.42, 0.24, color, side * 0.32);
          p.box(x - side * 0.12, h * 0.93, z, 0.44, 0.2, 0.22, color, side * 0.21);
          p.box(x + 0.05 * side, h * 1.05, z, 0.09, 0.16, 0.15, color);
        } else {
          p.add(
            new THREE.SphereGeometry(0.177, 10, 7)
              .scale(1, kind === 'B' ? 1.45 : 1, 1)
              .translate(x, h * 0.68 + 0.16, z),
            color,
          );
          if (kind === 'K') {
            p.box(x, h - 0.06, z, 0.065, 0.29, 0.065, color);
            p.box(x, h - 0.03, z, 0.07, 0.065, 0.23, color);
          }
          if (kind === 'Q' || kind === 'B')
            p.add(new THREE.SphereGeometry(0.079, 8, 5).translate(x, h * 0.962, z), color);
        }
      }
    }
  for (const s of [-1, 1]) {
    p.box(s * 5.8, 0.34, -4.84 * tile, 4.25, 0.68, 0.61, 0x57742c);
    p.box(s * 2.28, 0.23, -4.82 * tile, 2.59, 0.46, 0.64, 0x9a978c);
  }
  // Raised contrast border and rank numerals, batched with the pitch.
  const ink = 0x292b38;
  for (const side of [-1, 1]) {
    p.box(0, 0, 4.28 * tile * side, tile * 9, 0.012, 0.52 * tile, 0xf2efe9);
    p.box(4.28 * tile * side, 0, 0, 0.52 * tile, 0.012, 8 * tile, 0xf2efe9);
    for (const edge of [4, 4.55]) {
      p.box(0, 0.01, edge * tile * side, 2 * edge * tile, 0.016, 0.105, ink);
      p.box(edge * tile * side, 0.01, 0, 0.105, 0.016, 2 * edge * tile, ink);
    }
    ['bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg'].forEach((digits, i) => {
      const x = (i - 3.5) * tile;
      const z = side * 4.27 * tile;
      const strokes = [
        [0, -2],
        [1, -1],
        [1, 1],
        [0, 2],
        [-1, 1],
        [-1, -1],
        [0, 0],
      ];
      strokes.forEach(([u, v], k) => {
        if (digits.includes('abcdefg'[k]))
          p.box(
            x + side * u * 0.115,
            0.014,
            z + side * v * 0.115,
            u ? 0.06 : 0.28,
            0.01,
            u ? 0.25 : 0.06,
            ink,
          );
      });
    });
  }
  return p.parts.map((g) => g.rotateY(frame.yaw).translate(frame.cx, y, frame.cz));
}

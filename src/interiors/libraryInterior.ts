import * as THREE from 'three';
import { mergeColored, paintGeometry } from '../environment/materials';
import { InteriorCollision, type CollisionRect } from '../player/interiorCollision';
import type { Seat } from '../environment/requests';
import type { ObstacleCircle } from '../environment/props';

/**
 * Public ground-floor interior of the Central Library: entrance lobby, help
 * desk, reading hall, shelves and the library café. The university handbook
 * documents the café inside the library building; the room layout, furniture
 * and finishes here are an estimated design, not a measured plan.
 *
 * The interior is loaded on demand and placed far outside the campus terrain,
 * so it costs nothing during normal exploration.
 */
export const LIBRARY_INTERIOR_ORIGIN = { x: 12000, z: 12000 };

const HALF_W = 13;
const HALF_D = 8;
const HEIGHT = 5.4;

export interface LibraryInteriorHandle {
  group: THREE.Group;
  collision: InteriorCollision;
  seats: Seat[];
  /** Safe standing point just inside the doors. */
  entry: { x: number; z: number; yaw: number };
  /** Trigger point beside the exit doors. */
  exit: { x: number; z: number };
}

function box(w: number, h: number, d: number, x: number, y: number, z: number, hex: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return paintGeometry(g, hex);
}

function cyl(rTop: number, rBottom: number, h: number, x: number, y: number, z: number, hex: number, seg = 12): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rTop, rBottom, h, seg);
  g.translate(x, y, z);
  return paintGeometry(g, hex);
}

function sphere(r: number, x: number, y: number, z: number, hex: number, sy = 1): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(r, 10, 8);
  g.scale(1, sy, 1);
  g.translate(x, y, z);
  return paintGeometry(g, hex);
}

function signTexture(lines: string[], bg: string, fg: string, w = 512, h = 160): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const size = lines.length > 1 ? 46 : 62;
  ctx.font = `bold ${size}px Arial, sans-serif`;
  lines.forEach((line, i) => {
    const y = h / 2 + (i - (lines.length - 1) / 2) * (size + 6);
    ctx.fillText(line, w / 2, y, w - 32);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function buildLibraryInterior(): LibraryInteriorHandle {
  const seats: Seat[] = [];
  const { x: ox, z: oz } = LIBRARY_INTERIOR_ORIGIN;
  const group = new THREE.Group();
  group.name = 'library-interior';
  group.position.set(ox, 0, oz);
  group.visible = false;

  const solid: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  const light: THREE.BufferGeometry[] = [];
  const rects: CollisionRect[] = [];
  const obstacles: ObstacleCircle[] = [];
  const world = (r: { x0: number; z0: number; x1: number; z1: number }): CollisionRect => ({
    x0: r.x0 + ox, z0: r.z0 + oz, x1: r.x1 + ox, z1: r.z1 + oz,
  });

  // ---- Shell: floor, walls and ceiling ----
  solid.push(
    box(HALF_W * 2 + 0.8, 0.2, HALF_D * 2 + 0.8, 0, -0.1, 0, 0xcfc3ad),
    box(HALF_W * 2 + 0.4, 0.25, HALF_D * 2 + 0.4, 0, HEIGHT + 0.125, 0, 0xe6e0d3),
    // Side walls
    box(0.35, HEIGHT, HALF_D * 2 + 0.7, -(HALF_W + 0.175), HEIGHT / 2, 0, 0xe9e1d1),
    box(0.35, HEIGHT, HALF_D * 2 + 0.7, HALF_W + 0.175, HEIGHT / 2, 0, 0xe9e1d1),
    // Back wall
    box(HALF_W * 2 + 0.7, HEIGHT, 0.35, 0, HEIGHT / 2, -(HALF_D + 0.175), 0xe9e1d1),
    // Front wall split around the glazed entrance
    box(11.2, HEIGHT, 0.35, -7.4, HEIGHT / 2, HALF_D + 0.175, 0xe9e1d1),
    box(11.2, HEIGHT, 0.35, 7.4, HEIGHT / 2, HALF_D + 0.175, 0xe9e1d1),
    box(3.6, 2.15, 0.35, 0, HEIGHT - 1.075, HALF_D + 0.175, 0xe9e1d1),
    // Floor border inlay
    box(HALF_W * 2 - 2, 0.015, 0.18, 0, 0.008, 5.2, 0x9d9483),
    box(HALF_W * 2 - 2, 0.015, 0.18, 0, 0.008, -5.2, 0x9d9483),
    // Warm wood skirting on the side and back walls
    box(0.06, 0.9, HALF_D * 2, -(HALF_W - 0.03), 0.45, 0, 0x7a5c40),
    box(0.06, 0.9, HALF_D * 2, HALF_W - 0.03, 0.45, 0, 0x7a5c40),
    box(HALF_W * 2, 0.9, 0.06, 0, 0.45, -(HALF_D - 0.03), 0x7a5c40),
  );
  // Floor tile joints, cornice and timber ceiling beams.
  for (let x = -HALF_W + 2.0; x < HALF_W - 0.5; x += 2.2) {
    solid.push(box(0.022, 0.012, HALF_D * 2 - 0.8, x, 0.008, 0, 0xb6a991));
  }
  for (let z = -HALF_D + 2.0; z < HALF_D - 0.5; z += 2.2) {
    solid.push(box(HALF_W * 2 - 0.8, 0.012, 0.022, 0, 0.008, z, 0xb6a991));
  }
  solid.push(
    box(HALF_W * 2, 0.2, 0.14, 0, HEIGHT - 0.1, -HALF_D + 0.08, 0xd8cfbd),
    box(HALF_W * 2, 0.2, 0.14, 0, HEIGHT - 0.1, HALF_D - 0.08, 0xd8cfbd),
    box(0.14, 0.2, HALF_D * 2, -HALF_W + 0.08, HEIGHT - 0.1, 0, 0xd8cfbd),
    box(0.14, 0.2, HALF_D * 2, HALF_W - 0.08, HEIGHT - 0.1, 0, 0xd8cfbd),
  );
  for (const bx of [-10.8, -4.6, 4.6, 10.8]) {
    solid.push(
      box(0.24, 0.34, HALF_D * 2 - 0.2, bx, HEIGHT - 0.17, 0, 0x9a7b58),
      box(0.34, 0.09, HALF_D * 2 - 0.2, bx, HEIGHT - 0.38, 0, 0x7d6145),
    );
  }
  // Stone pilasters with timber caps mark the structural bays.
  for (const side of [-1, 1]) {
    for (const pz of [-6.0, -2.0, 2.0, 6.0]) {
      const px = side * (HALF_W - 0.11);
      solid.push(
        box(0.22, HEIGHT, 0.56, px, HEIGHT / 2, pz, 0xdfd3bd),
        box(0.26, 0.92, 0.62, px, 0.46, pz, 0x7a5c40),
        box(0.28, 0.18, 0.66, px, HEIGHT - 0.09, pz, 0xcbbfa9),
      );
    }
  }
  for (const px of [-9.0, -3.0, 3.0, 9.0]) {
    const pz = -HALF_D + 0.1;
    solid.push(
      box(0.52, HEIGHT, 0.2, px, HEIGHT / 2, pz, 0xdfd3bd),
      box(0.58, 0.92, 0.24, px, 0.46, pz, 0x7a5c40),
    );
  }
  // Wool rug under the reading tables with a woven border.
  solid.push(
    box(8.7, 0.018, 5.9, 0.5, 0.01, 0.15, 0x6c564c),
    box(8.2, 0.02, 5.4, 0.5, 0.014, 0.15, 0x7f6758),
    box(7.6, 0.022, 4.8, 0.5, 0.018, 0.15, 0x75604f),
  );
  glass.push(
    box(3.2, 3.1, 0.09, 0, 1.6, HALF_D + 0.12, 0x9cc6c2),
    box(0.09, 3.1, 0.09, 0, 1.6, HALF_D + 0.12, 0x3a3f42),
    box(3.24, 0.07, 0.11, 0, 1.6, HALF_D + 0.12, 0x3a3f42),
    box(0.07, 3.12, 0.11, -0.8, 1.6, HALF_D + 0.12, 0x3a3f42),
    box(0.07, 3.12, 0.11, 0.8, 1.6, HALF_D + 0.12, 0x3a3f42),
  );

  // ---- Structural columns ----
  for (const cx of [-6.6, 6.6]) {
    for (const cz of [-2.6, 3.2]) {
      solid.push(
        box(0.52, HEIGHT, 0.52, cx, HEIGHT / 2, cz, 0xd9cdb8),
        box(0.68, 0.75, 0.68, cx, 0.375, cz, 0x7a5c40),
        box(0.64, 0.18, 0.64, cx, HEIGHT - 0.09, cz, 0xcbbfa9),
      );
      rects.push(world({ x0: cx - 0.34, z0: cz - 0.34, x1: cx + 0.34, z1: cz + 0.34 }));
    }
  }

  // ---- Bookshelves: back wall and east wall ----
  const bookPalette = [0x9d3b32, 0x2f6570, 0xcf9a3f, 0x3f6b50, 0x2d3e5c, 0xd9d2c2, 0x7a4c34];
  let seed = 12345;
  const rnd = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  function shelfBay(x: number, z: number, alongX: boolean) {
    const length = 4.0;
    const height = 2.7;
    const depth = 0.5;
    if (alongX) {
      solid.push(box(length, height, depth, x, height / 2, z, 0x5c4030));
      for (let row = 0; row < 5; row += 1) {
        const y = 0.48 + row * 0.47;
        solid.push(box(length - 0.14, 0.05, depth + 0.06, x, y, z + 0.03, 0x8a6a4a));
        let cursor = x - length / 2 + 0.2;
        while (cursor < x + length / 2 - 0.45) {
          const w = 0.16 + rnd() * 0.22;
          const h = 0.28 + rnd() * 0.1;
          solid.push(box(w, h, 0.3, cursor + w / 2, y + 0.025 + h / 2, z + 0.2, bookPalette[Math.floor(rnd() * bookPalette.length)]));
          cursor += w + 0.03;
        }
      }
    } else {
      solid.push(box(depth, height, length, x, height / 2, z, 0x5c4030));
      for (let row = 0; row < 5; row += 1) {
        const y = 0.48 + row * 0.47;
        solid.push(box(depth + 0.06, 0.05, length - 0.14, x - 0.03, y, z, 0x8a6a4a));
        let cursor = z - length / 2 + 0.2;
        while (cursor < z + length / 2 - 0.45) {
          const w = 0.16 + rnd() * 0.22;
          const h = 0.28 + rnd() * 0.1;
          solid.push(box(0.3, h, w, x - 0.2, y + 0.025 + h / 2, cursor + w / 2, bookPalette[Math.floor(rnd() * bookPalette.length)]));
          cursor += w + 0.03;
        }
      }
    }
  }
  for (const sx of [-10.5, -6.3, -2.1, 2.1, 6.3, 10.5]) shelfBay(sx, -HALF_D + 0.48, true);
  rects.push(world({ x0: -HALF_W, z0: -HALF_D, x1: HALF_W - 2.2, z1: -HALF_D + 0.85 }));
  shelfBay(HALF_W - 0.42, -1.8, false);
  shelfBay(HALF_W - 0.42, 2.6, false);
  rects.push(world({ x0: HALF_W - 0.85, z0: -4.1, x1: HALF_W, z1: 4.8 }));

  // ---- Help desk ----
  solid.push(
    box(4.2, 1.02, 1.0, -7, 0.51, 5.3, 0x6d4e36),
    box(4.5, 0.09, 1.2, -7, 1.07, 5.3, 0xe4d6bc),
    box(3.9, 0.5, 0.06, -7, 0.42, 4.79, 0x7d5c40),
  );
  rects.push(world({ x0: -9.3, z0: 4.6, x1: -4.7, z1: 5.95 }));

  // ---- Reading tables and chairs ----
  function table(x: number, z: number) {
    solid.push(
      box(2.6, 0.09, 1.1, x, 0.96, z, 0x8a6442),
      box(2.72, 0.03, 1.2, x, 1.015, z, 0x6f4d31),
    );
    for (const dx of [-1.1, 1.1]) for (const dz of [-0.42, 0.42]) {
      solid.push(box(0.08, 0.92, 0.08, x + dx, 0.46, z + dz, 0x3a3f42));
    }
    for (const side of [-1, 1]) {
      const chairX = x + side * 1.56;
      seats.push({ x: ox + chairX, z: oz + z, yaw: -side * Math.PI / 2, height: 0.51 });
      solid.push(
        box(0.44, 0.06, 0.44, chairX, 0.48, z, 0x3d6470),
        box(0.06, 0.52, 0.44, chairX + side * 0.22, 0.75, z, 0x3d6470),
        box(0.07, 0.48, 0.07, chairX - side * 0.18, 0.24, z - 0.18, 0x2c2f31),
        box(0.07, 0.48, 0.07, chairX - side * 0.18, 0.24, z + 0.18, 0x2c2f31),
      );
    }
    // A small desk lamp and a couple of books on each table.
    solid.push(box(0.16, 0.03, 0.16, x - 0.6, 1.07, z - 0.2, 0x2c2f31));
    solid.push(box(0.05, 0.38, 0.05, x - 0.6, 1.26, z - 0.2, 0x2c2f31));
    solid.push(box(0.34, 0.05, 0.24, x - 0.6, 1.48, z - 0.2, 0xf2e8c8));
    solid.push(box(0.42, 0.05, 0.3, x + 0.35, 1.04, z + 0.1, 0x9d3b32));
    solid.push(box(0.38, 0.05, 0.28, x + 0.37, 1.09, z + 0.08, 0x2d3e5c));
    rects.push(world({ x0: x - 1.81, z0: z - 0.7, x1: x + 1.81, z1: z + 0.7 }));
  }
  for (const [tx, tz] of [[-1.6, -1.4], [2.6, -1.4], [-1.6, 1.7], [2.6, 1.7]] as const) table(tx, tz);

  // ---- Library café (Nescafé) on the west side ----
  solid.push(
    box(1.35, 1.05, 4.6, -11.85, 0.525, -3.6, 0x5c4030),
    box(1.55, 0.09, 4.85, -11.85, 1.09, -3.6, 0xe4d6bc),
    box(0.28, 2.4, 4.8, -12.65, 1.25, -3.6, 0x1f3a31),
    box(0.1, 0.36, 4.7, -12.48, 2.25, -3.6, 0xe6b56a),
    box(0.42, 0.62, 0.42, -11.8, 1.42, -5.1, 0x8d9598),
  );
  solid.push(
    box(1.15, 0.08, 1.15, -9.1, 0.75, -3.6, 0x8a6442),
    box(0.09, 0.72, 0.09, -9.1, 0.36, -3.6, 0x3a3f42),
  );
  for (const side of [-1, 1]) {
    seats.push({ x: ox - 9.1 + side, z: oz - 3.6, yaw: -side * Math.PI / 2, height: 0.51 });
    solid.push(
      box(0.42, 0.06, 0.42, -9.1 + side * 1.0, 0.48, -3.6, 0xb9834a),
      box(0.06, 0.48, 0.42, -9.1 + side * 1.18, 0.72, -3.6, 0xb9834a),
    );
  }
  rects.push(world({ x0: -HALF_W, z0: -6.1, x1: -10.95, z1: -1.1 }));
  rects.push(world({ x0: -10.2, z0: -4.3, x1: -8.0, z1: -2.9 }));

  // ---- Stairs to the upper floors, back-right corner ----
  for (let s = 0; s < 11; s += 1) {
    solid.push(box(4.3, 0.24 * (s + 1), 0.36, 10.3, 0.12 * (s + 1), -2.9 - s * 0.36, 0xc3b8a5));
  }
  solid.push(
    box(0.09, 1.05, 4.5, 8.2, 1.5, -4.85, 0x3a3f42),
    box(4.3, 0.12, 0.22, 10.3, 2.85, -6.7, 0x7a5c40),
  );
  rects.push(world({ x0: 8.05, z0: -HALF_D, x1: HALF_W, z1: -2.65 }));

  // ---- Potted plants by the doors ----
  for (const px of [-2.6, 2.6]) {
    solid.push(
      cyl(0.34, 0.27, 0.52, px, 0.26, 6.9, 0x6e5544),
      sphere(0.56, px, 1.08, 6.9, 0x4f7a3a, 1.3),
    );
    obstacles.push({ x: px + ox, z: 6.9 + oz, r: 0.42 });
  }

  // ---- Ceiling lights ----
  for (const lz of [-5, -1.7, 1.7, 5]) {
    for (const lx of [-7.5, 0, 7.5]) {
      solid.push(box(4.78, 0.05, 0.58, lx, HEIGHT - 0.03, lz, 0x8f887a));
      light.push(box(4.56, 0.05, 0.4, lx, HEIGHT - 0.07, lz, 0xfff3d6));
    }
  }
  // Framed study prints on the front wall either side of the entrance.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i += 1) {
      const px = side * (7.4 + i * 2.2);
      solid.push(box(1.5, 1.05, 0.05, px, 2.15, HALF_D - 0.14, 0x5c4030));
      solid.push(box(1.32, 0.87, 0.03, px, 2.15, HALF_D - 0.165, [0x475f63, 0x806b4e, 0x5b6b4c, 0x735a55][i + (side > 0 ? 2 : 0)]));
    }
  }

  // ---- Meshes ----
  const shellMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });
  shellMaterial.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 vLibPos;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vLibPos = position;',
    );
    shader.fragmentShader = 'varying vec3 vLibPos;\n' + shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float libGrain = sin(vLibPos.x*41.0+sin(vLibPos.z*17.0)*1.6)*sin(vLibPos.y*47.0+cos(vLibPos.x*13.0)*1.4);
        float libBroad = sin(vLibPos.x*.23+vLibPos.z*.17)*sin(vLibPos.y*.37+.5);
        diffuseColor.rgb *= .965+.04*libGrain+.03*libBroad;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.06*libGrain-.04*smoothstep(.08,.2,diffuseColor.r-diffuseColor.b),.35,1.);`,
      );
  };
  const shell = new THREE.Mesh(mergeColored(solid), shellMaterial);
  shell.name = 'library-interior-shell';
  const glassMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff, vertexColors: true, roughness: 0.15, transparent: true, opacity: 0.42, depthWrite: false,
  });
  const panes = new THREE.Mesh(mergeColored(glass), glassMaterial);
  panes.name = 'library-interior-glass';
  const lightMesh = new THREE.Mesh(mergeColored(light), new THREE.MeshBasicMaterial({ vertexColors: true }));
  lightMesh.name = 'library-interior-lights';
  group.add(shell, panes, lightMesh);

  // Warm interior lights; they only exist while the interior is visible.
  for (const [lx, lz] of [[-7, -3.5], [7, -3.5], [-7, 3.2], [7, 3.2]] as const) {
    const point = new THREE.PointLight(0xffe6c2, 46, 24, 1.7);
    point.position.set(lx, HEIGHT - 0.6, lz);
    group.add(point);
  }

  const signs: [string[], string, string, number, number, number, number, number, number][] = [
    [['INFORMATION', 'HELP DESK'], '#1f3a31', '#e6b56a', 2.3, 0.72, -7, 3.95, 4.75, 0],
    [['NESCAFÉ', 'LIBRARY CAFÉ'], '#1f3a31', '#f0e4cc', 2.9, 0.9, -12.42, 3.55, -3.6, Math.PI / 2],
    [['READING HALL'], '#233d33', '#f0e4cc', 2.5, 0.72, 0, 4.05, -7.35, 0],
  ];
  for (const [lines, bg, fg, w, h, sx, sy, sz, ry] of signs) {
    const mat = new THREE.MeshBasicMaterial({ map: signTexture(lines, bg, fg) });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateY(ry).translate(sx, sy, sz), mat);
    group.add(plane);
  }

  const collision = new InteriorCollision(
    { minX: ox - HALF_W + 0.4, maxX: ox + HALF_W - 0.4, minZ: oz - HALF_D + 0.4, maxZ: oz + HALF_D - 0.4 },
    rects,
    obstacles,
    HEIGHT - 0.25,
  );

  return {
    group,
    collision,
    seats,
    entry: { x: ox, z: oz + 4.7, yaw: 0 },
    exit: { x: ox, z: oz + 6.9 },
  };
}

import * as THREE from 'three';
import type { FloorWriter, RoomKind } from './builder';
import { section } from './builder';
import type { RectLike } from './types';

export const PAL = {
  wallWhite: 0xe9e5da,
  wallCream: 0xece4d4,
  wallWarm: 0xe4d6bf,
  wallGrey: 0xd9d6cf,
  wallBlueGrey: 0xb9c2c6,
  wallWood: 0x906045,
  wallWoodDark: 0x6f4a30,
  skirting: 0x5c4a3a,
  floorTile: 0xd6d0c2,
  floorTileLight: 0xcac6b9,
  floorWarm: 0xcfc4ad,
  floorLab: 0xe4e6e4,
  floorWood: 0xc99a66,
  floorWoodLight: 0xd8b384,
  floorCarpet: 0x8d928d,
  floorCorridor: 0xbfc4bd,
  floorLine: 0xb3ad9f,
  floorDark: 0x545b5e,
  ceiling: 0xf1efe9,
  ceilingPanel: 0xe7e4dc,
  ceilingLine: 0xc4c0b6,
  ceilingDark: 0x51565a,
  ceilingRed: 0xb0474f,
  wood: 0xa9764a,
  woodLight: 0xc79a67,
  woodDark: 0x654430,
  deskWhite: 0xdddcd3,
  deskGrey: 0x9da3a3,
  deskTop: 0xd9d6cd,
  chairGrey: 0x737b7f,
  chairBlack: 0x24282b,
  chairBlue: 0x345d78,
  chairYellow: 0xc09040,
  chairGreen: 0x596f50,
  metal: 0x687074,
  metalLight: 0xb9bfc1,
  dark: 0x2b2f33,
  black: 0x1b1d1f,
  white: 0xf4f3ee,
  greenBoard: 0x2f6049,
  boardFrame: 0x7a5a3a,
  cork: 0xb08a5c,
  paper: 0xf6f1df,
  blue: 0x2f6db3,
  blueLight: 0x4d98d6,
  labBlue: 0x385c7d,
  labCabinet: 0xe9edf0,
  counterTop: 0x2c2f33,
  steel: 0xaab1b4,
  red: 0xc0392b,
  glassPane: 0xcfe6f1,
  glassFrame: 0x3d454a,
  screen: 0x9fd0e8,
  curtain: 0x16181b,
  stageWood: 0xb98b5b,
  auditoriumSeat: 0x2a3a52,
  tatami: 0xb6a27e,
  mattress: 0xe7e2d3,
  blanket: 0x5d7f9a,
  blanketAlt: 0x8a6a8f,
  wardrobe: 0xa88a62,
  pale: 0xdedad0,
  teal: 0x2e6f6b,
  green: 0x4d8b55,
  plantPot: 0x6e5544,
  plant: 0x4f7a3a,
  rubber: 0x33373a,
  brick: 0x9c5139,
};

export interface RoomArgs {
  w: number;
  d: number;
  H: number;
  doorX: number;
  doorW?: number;
  code: string;
  name: string;
  kind: RoomKind;
  variant?: string;
  large?: boolean;
  seed: number;
  /** Interior surface: floor finish and wall accent. */
  floor?: number;
  wall?: number;
  accent?: number;
  ceiling?: number;
  /** Optional windows along the back wall (count is fitted to width). */
  backWindows?: 'none' | 'wide' | 'pair' | 'tall';
  /** Optional windows along the side walls. */
  sideWindows?: boolean;
  /** Extra low wall cladding (wood panel / dado). */
  dado?: number;
  /** Interactive door state. */
  doorOpen?: boolean;
  doorLocked?: boolean;
  /** Suppress the room-number sign (corridors and halls). */
  noSign?: boolean;
  /** Enable walkable floor and room registration. */
  register?: boolean;
}

export interface RoomShell {
  inner: { x0: number; z0: number; x1: number; z1: number };
  wallT: number;
}

const WALL_T = 0.14;

/** Darken or lighten a packed colour for shallow mouldings and seams. */
function tone(hex: number, factor: number): number {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return c.getHex();
}

/** Builds the room shell: floor, ceiling, walls, corridor-side door and sign. */
export function roomShell(sec: FloorWriter, a: RoomArgs): RoomShell {
  const { w, d, H, doorX } = a;
  const wt = WALL_T;
  const wall = a.wall ?? PAL.wallWhite;
  const floor = a.floor ?? PAL.floorTileLight;
  const ceil = a.ceiling ?? PAL.ceiling;
  const doorW = a.doorW ?? 1.05;
  const doorH = 2.12;

  // Floor and ceiling slabs.
  sec.box(w, 0.14, d, 0, -0.07, 0, floor);
  sec.box(w, 0.14, d, 0, H + 0.07, 0, ceil);

  // Side and back walls.
  sec.box(wt, H, d, -w / 2 + wt / 2, H / 2, 0, wall);
  sec.box(wt, H, d, w / 2 - wt / 2, H / 2, 0, wall);
  sec.box(w, H, wt, 0, H / 2, -d / 2 + wt / 2, wall);

  // Front (corridor) wall with a door opening.
  const leftEnd = doorX - doorW / 2;
  const rightStart = doorX + doorW / 2;
  const frontZ = d / 2 - wt / 2;
  if (leftEnd > -w / 2 + 0.01) sec.box(leftEnd + w / 2, H, wt, (-w / 2 + leftEnd) / 2, H / 2, frontZ, wall);
  if (w / 2 - rightStart > 0.01)
    sec.box(w / 2 - rightStart, H, wt, (rightStart + w / 2) / 2, H / 2, frontZ, wall);
  sec.box(doorW, H - doorH, wt, doorX, (H + doorH) / 2, frontZ, wall);

  // Skirting boards.
  sec.box(0.04, 0.12, d - 0.2, -w / 2 + wt + 0.02, 0.06, 0, PAL.skirting);
  sec.box(0.04, 0.12, d - 0.2, w / 2 - wt - 0.02, 0.06, 0, PAL.skirting);
  sec.box(w - 0.2, 0.12, 0.04, 0, 0.06, -d / 2 + wt + 0.02, PAL.skirting);

  // Optional dado panelling with a projecting cap rail and panel battens.
  if (a.dado !== undefined) {
    const dadoTone = tone(a.dado, 0.86);
    sec.box(0.05, 1.0, d - 0.3, -w / 2 + wt + 0.025, 0.62, 0, a.dado);
    sec.box(0.05, 1.0, d - 0.3, w / 2 - wt - 0.025, 0.62, 0, a.dado);
    sec.box(w - 0.3, 1.0, 0.05, 0, 0.62, -d / 2 + wt + 0.025, a.dado);
    for (const side of [-1, 1]) {
      const sx = side * (w / 2 - wt - 0.065);
      sec.box(0.07, 0.075, d - 0.3, sx, 1.14, 0, PAL.woodDark);
      for (let z = -d / 2 + 0.8; z < d / 2 - 0.4; z += 0.92) {
        sec.box(0.028, 0.96, 0.045, sx, 0.62, z, dadoTone);
      }
    }
    const bz = -d / 2 + wt + 0.065;
    sec.box(w - 0.3, 0.075, 0.07, 0, 1.14, bz, PAL.woodDark);
    for (let x = -w / 2 + 0.8; x < w / 2 - 0.4; x += 0.92) {
      sec.box(0.045, 0.96, 0.028, x, 0.62, bz, dadoTone);
    }
  }

  // Perimeter cornice and shallow wall seams above the dado.
  const upper = a.dado !== undefined ? 1.16 : 0.12;
  const corniceTone = tone(ceil, 0.94);
  sec.box(w - 0.24, 0.14, 0.1, 0, H - 0.07, -d / 2 + wt + 0.05, corniceTone);
  for (const side of [-1, 1]) sec.box(0.1, 0.14, d - 0.24, side * (w / 2 - wt - 0.05), H - 0.07, 0, corniceTone);
  const seamTone = tone(wall, Math.max(wall) > 0x606060 ? 0.94 : 1.1);
  for (let z = -d / 2 + 1.3; z < d / 2 - 0.9; z += 1.55) {
    for (const side of [-1, 1]) {
      sec.box(0.014, H - upper - 0.2, 0.05, side * (w / 2 - wt - 0.007), (H + upper) / 2 - 0.06, z, seamTone);
    }
  }
  for (let x = -w / 2 + 1.5; x < w / 2 - 1.0; x += 1.7) {
    sec.box(0.05, H - upper - 0.2, 0.014, x, (H + upper) / 2 - 0.06, -d / 2 + wt + 0.007, seamTone);
  }

  // Door frame and interactive leaf.
  const frameHex = a.accent ?? PAL.wallWoodDark;
  sec.box(0.08, doorH + 0.06, wt + 0.06, leftEnd - 0.04, (doorH + 0.06) / 2, frontZ, frameHex);
  sec.box(0.08, doorH + 0.06, wt + 0.06, rightStart + 0.04, (doorH + 0.06) / 2, frontZ, frameHex);
  sec.box(doorW + 0.16, 0.08, wt + 0.06, doorX, doorH + 0.04, frontZ, frameHex);
  sec.door({
    x: leftEnd,
    z: frontZ + wt / 2 - 0.02,
    width: doorW,
    height: doorH,
    swing: 1,
    open: Boolean(a.doorOpen),
    locked: Boolean(a.doorLocked),
    label: a.code,
  });

  // Wall collision. Keep every rect inside the room footprint so adjacent
  // rooms, the corridor and the stair hall are not narrowed at the joints.
  sec.wall(-w / 2, -d / 2, -w / 2 + wt, d / 2);
  sec.wall(w / 2 - wt, -d / 2, w / 2, d / 2);
  sec.wall(-w / 2, -d / 2, w / 2, -d / 2 + wt);
  sec.wall(-w / 2, frontZ - wt / 2, leftEnd, frontZ + wt / 2);
  sec.wall(rightStart, frontZ - wt / 2, w / 2, frontZ + wt / 2);

  // Room number plate on the corridor side.
  if (!a.noSign) {
    sec.sign(
      [a.code, a.name],
      { cellW: 288, cellH: 112, bg: '#263e40', fg: '#ffefd0', font: 42 },
      1.26,
      0.49,
      doorX,
      2.48,
      d / 2 + 0.035,
    );
    sec.box(1.31, 0.535, 0.035, doorX, 2.48, d / 2 + 0.017, 0xad8659);
  }

  // Windows with pelmets, part-lowered blinds and reveals.
  const win = a.backWindows ?? 'pair';
  if (win !== 'none') {
    const count = win === 'wide' ? Math.max(1, Math.floor((w - 1.6) / 2.7)) : 2;
    const spacing = (w - 1.8) / count;
    const ww = Math.min(win === 'tall' ? 1.5 : 1.9, spacing - 0.7);
    const wh = win === 'tall' ? 2.0 : 1.55;
    const pelmet = tone(a.accent ?? PAL.wallWoodDark, 0.94);
    for (let i = 0; i < count; i += 1) {
      const wx = -w / 2 + 0.9 + spacing * (i + 0.5);
      windowPanel(sec, wx, 1.68, -d / 2 + wt + 0.03, ww, wh);
      sec.box(ww + 0.34, 0.14, 0.16, wx, 1.68 + wh / 2 + 0.16, -d / 2 + wt + 0.12, pelmet);
      if (win === 'tall') {
        for (const side of [-1, 1]) {
          sec.box(0.28, wh + 0.28, 0.1, wx + side * (ww / 2 + 0.2), 1.68, -d / 2 + wt + 0.15, 0xa99c86);
        }
      } else if (i % 2 === 0) {
        sec.box(ww - 0.04, wh * 0.24, 0.03, wx, 1.68 + wh / 2 - wh * 0.12 + 0.02, -d / 2 + wt + 0.15, 0xd6cfbe);
        sec.box(ww - 0.04, 0.035, 0.05, wx, 1.68 + wh / 2 - wh * 0.24 + 0.02, -d / 2 + wt + 0.16, 0x8f8a7d);
      }
    }
  }
  if (a.sideWindows) {
    const count = Math.max(1, Math.floor((d - 1.8) / 3.2));
    const sx = -w / 2 + wt + 0.03;
    for (let i = 0; i < count; i += 1) {
      const wz = -d / 2 + 1.0 + ((d - 2.0) / count) * (i + 0.5);
      sec.box(0.05, 1.5, 1.6, sx + 0.01, 1.68, wz, PAL.glassFrame);
      sec.emissive(0.035, 1.34, 1.44, sx + 0.04, 1.68, wz, PAL.glassPane);
      // Sill, header and jambs on the side wall.
      sec.box(0.18, 0.07, 1.86, sx + 0.06, 0.9, wz, PAL.pale);
      sec.box(0.14, 0.12, 1.84, sx + 0.05, 2.5, wz, tone(a.wall ?? PAL.wallWhite, 0.92));
      for (const side of [-1, 1]) sec.box(0.13, 1.62, 0.08, sx + 0.05, 1.68, wz + side * 0.84, PAL.pale);
      sec.box(0.03, 1.4, 0.04, sx + 0.06, 1.68, wz, PAL.glassFrame);
    }
  }

  // Entry mat inside the door.
  sec.box(Math.max(0.8, doorW - 0.08), 0.022, 0.62, doorX, 0.012, d / 2 - 0.52, 0x6c675c);
  sec.box(Math.max(0.86, doorW), 0.016, 0.68, doorX, 0.008, d / 2 - 0.52, 0x4f4b43);

  if (a.register !== false) {
    sec.walkRect(-w / 2 + wt, -d / 2 + wt, w / 2 - wt, d / 2 - wt);
    // Doorway threshold bridges the room floor to the corridor walkway so the
    // support probes pass cleanly through the wall opening.
    sec.walkRect(doorX - doorW / 2 + 0.03, d / 2 - wt - 0.02, doorX + doorW / 2 - 0.03, d / 2 + wt + 0.14);
    sec.room({
      code: a.code,
      name: a.name,
      kind: a.kind,
      x: 0,
      z: 0,
      doorX,
      doorZ: d / 2 - 0.7,
      rect: { x0: -w / 2, z0: -d / 2, x1: w / 2, z1: d / 2 },
    });
  }

  return { inner: { x0: -w / 2 + wt, z0: -d / 2 + wt, x1: w / 2 - wt, z1: d / 2 - wt }, wallT: wt };
}

/** Bright window panel with a dark frame on a wall; `facing` is the outward normal side. */
export function windowPanel(sec: FloorWriter, x: number, y: number, z: number, w: number, h: number): void {
  sec.box(w + 0.12, h + 0.12, 0.05, x, y, z, PAL.glassFrame);
  sec.emissive(w, h, 0.02, x, y, z + 0.036, PAL.glassPane);
  // Recessed jambs, a transom and a deep sill.
  for (const dir of [-1, 1]) sec.box(0.06, h + 0.13, 0.17, x + (dir * w) / 2, y, z + 0.085, PAL.pale);
  sec.box(w, 0.038, 0.06, x, y + h * 0.26, z + 0.088, PAL.glassFrame);
  sec.box(0.06, h, 0.04, x, y, z + 0.05, PAL.glassFrame);
  sec.box(w + 0.24, 0.06, 0.16, x, y - h / 2 - 0.08, z + 0.06, PAL.pale);
  sec.glass(w, h, 0.015, x, y, z + 0.07, 0xbfe0f2);
}

/** Grid lines and recessed rectangular LED panels for a suspended ceiling. */
export function ceilingLights(
  sec: FloorWriter,
  w: number,
  d: number,
  H: number,
  opts: { cols?: number; rows?: number; color?: number; y?: number; longAxis?: 'x' | 'z' } = {},
): void {
  const cols = opts.cols ?? Math.max(1, Math.round(w / 3.2));
  const rows = opts.rows ?? Math.max(1, Math.round(d / 3.4));
  const color = opts.color ?? 0xfff4de;
  const y = opts.y ?? H - 0.035;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const x = -w / 2 + ((c + 0.5) / cols) * w;
      const z = -d / 2 + ((r + 0.5) / rows) * d;
      const lw = opts.longAxis === 'z' ? 0.34 : Math.min(1.25, (w / cols) * 0.52);
      const ld = opts.longAxis === 'z' ? Math.min(1.25, (d / rows) * 0.52) : 0.34;
      sec.box(lw + 0.1, 0.04, ld + 0.1, x, y, z, PAL.metalLight);
      sec.emissive(lw, 0.035, ld, x, y - 0.025, z, color);
    }
  }
}

/** Square-grid acoustic ceiling lines. */
export function ceilingGrid(sec: FloorWriter, w: number, d: number, H: number, step = 1.2): void {
  for (let x = -w / 2 + step; x < w / 2 - 0.1; x += step) {
    sec.box(0.025, 0.02, d - 0.2, x, H - 0.012, 0, PAL.ceilingLine);
  }
  for (let z = -d / 2 + step; z < d / 2 - 0.1; z += step) {
    sec.box(w - 0.2, 0.02, 0.025, 0, H - 0.012, z, PAL.ceilingLine);
  }
}

/** Square floor tile joints. */
export function floorGrid(
  sec: FloorWriter,
  w: number,
  d: number,
  step = 1.2,
  color: number = PAL.floorLine,
): void {
  const y = 0.008;
  for (let x = -w / 2 + step; x < w / 2 - 0.15; x += step) {
    sec.box(0.022, 0.012, d - 0.3, x, y, 0, color);
  }
  for (let z = -d / 2 + step; z < d / 2 - 0.15; z += step) {
    sec.box(w - 0.3, 0.012, 0.022, 0, y, z, color);
  }
}

export type Facing = 'n' | 's' | 'e' | 'w';

const FACING_YAW: Record<Facing, number> = { n: Math.PI, s: 0, e: Math.PI / 2, w: -Math.PI / 2 };

/** Chair facing a direction; facing 'n' looks toward -z. */
export function chair(
  sec: FloorWriter,
  x: number,
  z: number,
  facing: Facing,
  hex: number,
  opts: { seat?: boolean; height?: number } = {},
): void {
  const H = opts.height ?? 0.46;
  const backOffset = facing === 'n' ? 0.2 : facing === 's' ? -0.2 : 0;
  const backOffsetX = facing === 'e' ? -0.2 : facing === 'w' ? 0.2 : 0;
  sec.contact(x, z, 1.02, 1.02);
  sec.cushion(0.44, 0.075, 0.44, x, H, z, hex);
  const across = facing === 'n' || facing === 's';
  sec.cushion(
    across ? 0.45 : 0.057,
    0.295,
    across ? 0.057 : 0.45,
    x + backOffsetX,
    H + 0.345,
    z + backOffset,
    hex,
  );
  for (const side of [-1, 1]) {
    const dx = across ? 0.166 * side : 0,
      dz = across ? 0 : 0.166 * side;
    sec.box(0.022, 0.35, 0.022, x + backOffsetX + dx, H + 0.15, z + backOffset + dz, PAL.metal);
    for (const end of [-1, 1]) {
      sec.box(0.029, H, 0.029, x + side * 0.174, H / 2, z + end * 0.174, PAL.metal);
    }
  }
  if (opts.seat !== false) sec.seat(x, z, FACING_YAW[facing], H + 0.02);
}

/** Simple rectangular table with legs and a collision rect. */
export function table(
  sec: FloorWriter,
  x: number,
  z: number,
  w: number,
  d: number,
  hex: number,
  opts: { h?: number; legHex?: number; collide?: boolean } = {},
): void {
  const h = opts.h ?? 0.74;
  const leg = opts.legHex ?? PAL.metal;
  sec.contact(x, z, w * 1.65, d * 1.95);
  sec.box(w - 0.11, 0.047, d - 0.11, x, h - 0.05, z, leg);
  sec.box(w, 0.038, d, x, h + .011, z, hex);
  sec.box(w - .012, .022, d - .012, x, h - .019, z, leg);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      sec.box(0.06, h, 0.06, x + sx * (w / 2 - 0.09), h / 2, z + sz * (d / 2 - 0.09), leg);
    }
  if (opts.collide !== false) sec.wall(x - w / 2, z - d / 2, x + w / 2, z + d / 2);
}

/** Desktop computer: monitor, stand, keyboard and tower on a desk surface. */
export function computer(
  sec: FloorWriter,
  x: number,
  y: number,
  z: number,
  facing: Facing,
  opts: { tower?: boolean; screen?: number } = {},
): void {
  const yaw = FACING_YAW[facing];
  // Monitor faces the seated user, who looks in `facing` direction, so the
  // screen normal points opposite to `facing`.
  const dx = facing === 'e' ? 0.14 : facing === 'w' ? -0.14 : 0;
  const dz = facing === 's' ? 0.14 : facing === 'n' ? -0.14 : 0;
  sec.box(0.56, 0.34, 0.045, x + dx * 0.4, y + 0.34, z + dz * 0.4, PAL.dark, yaw);
  sec.emissive(0.5, 0.28, 0.02, x + dx * 0.2, y + 0.34, z + dz * 0.2, opts.screen ?? PAL.screen, yaw);
  sec.box(0.06, 0.16, 0.06, x + dx * 0.4, y + 0.1, z + dz * 0.4, PAL.dark);
  sec.box(0.3, 0.02, 0.22, x + dx * 0.4, y + 0.015, z + dz * 0.4, PAL.dark, yaw);
  // Keyboard.
  sec.box(0.42, 0.018, 0.15, x - dx * .92, y + .009, z - dz * .92, PAL.dark, yaw);
  for (let row = 0; row < 4; row++) {
    const offset = .64 + row * .19;
    sec.box(.39, .009, .019, x - dx * offset, y + .022, z - dz * offset, PAL.metal, yaw);
  }
  if (opts.tower !== false) {
    const tx = x + (facing === 'e' ? 0 : facing === 'w' ? 0 : 0.34);
    const tz = z + (facing === 'n' || facing === 's' ? 0 : 0);
    sec.box(0.18, 0.42, 0.42, tx, 0.21, tz, PAL.dark);
    sec.emissive(0.02, 0.03, 0.05, tx + (facing === 'e' ? 0.1 : -0.1), 0.32, tz + 0.1, 0x58c7a0);
  }
}

/** Bookshelf running along x or z with rows of coloured book spines. */
export function bookshelf(
  sec: FloorWriter,
  x: number,
  z: number,
  length: number,
  height: number,
  along: 'x' | 'z',
  seed: number,
  opts: { collide?: boolean; depth?: number } = {},
): void {
  const depth = opts.depth ?? 0.42;
  const pal = [0x9d3b32, 0x2f6570, 0xcf9a3f, 0x3f6b50, 0x2d3e5c, 0xd9d2c2, 0x7a4c34, 0x8c4b62];
  let s = seed >>> 0 || 7;
  const rnd = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const w = along === 'x' ? length : depth;
  const d = along === 'x' ? depth : length;
  const frame = 0x5c4030;
  // Back panel and sides.
  if (along === 'x') {
    sec.box(length, height, 0.05, x, height / 2, z - depth / 2 + 0.03, frame);
    sec.box(0.06, height, depth, x - length / 2 + 0.03, height / 2, z, frame);
    sec.box(0.06, height, depth, x + length / 2 - 0.03, height / 2, z, frame);
  } else {
    sec.box(0.05, height, length, x - depth / 2 + 0.03, height / 2, z, frame);
    sec.box(depth, height, 0.06, x, height / 2, z - length / 2 + 0.03, frame);
    sec.box(depth, height, 0.06, x, height / 2, z + length / 2 - 0.03, frame);
  }
  const shelves = Math.max(2, Math.floor(height / 0.46));
  for (let row = 0; row < shelves; row += 1) {
    const y = 0.36 + row * ((height - 0.45) / shelves);
    if (along === 'x') {
      sec.box(length - 0.1, 0.04, depth + 0.04, x, y, z + 0.01, 0x8a6a4a);
      let cursor = x - length / 2 + 0.16;
      while (cursor < x + length / 2 - 0.4) {
        const bw = 0.13 + rnd() * 0.2;
        const bh = 0.24 + rnd() * 0.1;
        if (rnd() > 0.12)
          sec.box(
            bw,
            bh,
            0.26,
            cursor + bw / 2,
            y + 0.025 + bh / 2,
            z + 0.04,
            pal[Math.floor(rnd() * pal.length)],
          );
        cursor += bw + 0.025;
      }
    } else {
      sec.box(depth + 0.04, 0.04, length - 0.1, x + 0.01, y, z, 0x8a6a4a);
      let cursor = z - length / 2 + 0.16;
      while (cursor < z + length / 2 - 0.4) {
        const bw = 0.13 + rnd() * 0.2;
        const bh = 0.24 + rnd() * 0.1;
        if (rnd() > 0.12)
          sec.box(
            0.26,
            bh,
            bw,
            x + 0.04,
            y + 0.025 + bh / 2,
            cursor + bw / 2,
            pal[Math.floor(rnd() * pal.length)],
          );
        cursor += bw + 0.025;
      }
    }
  }
  if (opts.collide !== false) sec.wall(x - w / 2, z - d / 2, x + w / 2, z + d / 2);
}

/** Cork notice board with pinned papers; yaw 0 faces +z. */
export function noticeBoard(
  sec: FloorWriter,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  yaw = 0,
  seed = 11,
): void {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  sec.box(w + 0.1, h + 0.1, 0.07, x, y, z, PAL.boardFrame, yaw);
  sec.box(w, h, 0.02, x, y, z + 0.045, PAL.cork, yaw);
  let r = seed >>> 0 || 3;
  const rnd = () => {
    r = (Math.imul(r, 1664525) + 1013904223) >>> 0;
    return r / 4294967296;
  };
  const cols = Math.max(2, Math.round(w / 0.36));
  const rows = Math.max(2, Math.round(h / 0.34));
  const colors = [0xf6f1df, 0xf3e2b8, 0xdce9f0, 0xf2d7d2, 0xe8f0d9];
  for (let i = 0; i < cols; i += 1) {
    for (let j = 0; j < rows; j += 1) {
      if (rnd() > 0.78) continue;
      const pw = (w / cols) * (0.62 + rnd() * 0.2);
      const ph = (h / rows) * (0.6 + rnd() * 0.2);
      const lx = -w / 2 + (i + 0.5) * (w / cols);
      const ly = -h / 2 + (j + 0.5) * (h / rows);
      const px = x + lx * c + 0.06 * s;
      const pz = z - lx * s + 0.06 * c;
      sec.box(pw, ph, 0.012, px, y + ly, pz, colors[Math.floor(rnd() * colors.length)], yaw);
    }
  }
}

/** Red fire extinguisher beside a wall. */
export function extinguisher(sec: FloorWriter, x: number, z: number): void {
  sec.cyl(0.075, 0.09, 0.5, x, 0.3, z, PAL.red, 8);
  sec.cyl(0.03, 0.03, 0.1, x, 0.6, z, PAL.dark, 6);
  sec.box(0.06, 0.16, 0.04, x, 0.64, z, PAL.dark);
}

/** Potted plant. */
export function potPlant(sec: FloorWriter, x: number, z: number, scale = 1): void {
  sec.cyl(0.28 * scale, 0.22 * scale, 0.46 * scale, x, 0.23 * scale, z, PAL.plantPot, 10);
  sec.contact(x, z, scale, scale);
  sec.cyl(0.25 * scale, 0.25 * scale, 0.02 * scale, x, 0.47 * scale, z, 0x463528, 12);
  sec.cyl(0.022 * scale, 0.034 * scale, 0.64 * scale, x, 0.77 * scale, z, 0x5b6041, 6);
  sec.foliage(x, z, scale);
  sec.obstacle(x, z, 0.34 * scale);
}

/** Wooden lecturer podium/lectern. */
export function podium(
  sec: FloorWriter,
  x: number,
  z: number,
  hex: number = PAL.wood,
  facingYaw = 0,
  base = 0,
): void {
  sec.box(0.72, 1.02, 0.5, x, base + 0.51, z, hex, facingYaw);
  sec.box(0.82, 0.05, 0.6, x, base + 1.045, z, PAL.woodDark, facingYaw);
  sec.box(0.56, 0.06, 0.36, x, base + 1.09, z, PAL.dark, facingYaw);
}

/** Student desk row: table with optional chairs and collision. */
export function deskRow(
  sec: FloorWriter,
  x: number,
  z: number,
  w: number,
  d: number,
  hex: number,
  opts: { chairs?: number; chairSide?: 'n' | 's'; chairHex?: number; seat?: boolean; collide?: boolean } = {},
): void {
  table(sec, x, z, w, d, hex, { collide: opts.collide });
  const count = opts.chairs ?? 0;
  if (count > 0) {
    const side = opts.chairSide ?? 's';
    const gap = w / (count + 1);
    for (let i = 0; i < count; i += 1) {
      const cx = x - w / 2 + gap * (i + 1);
      const cz = side === 's' ? z - d / 2 - 0.28 : z + d / 2 + 0.28;
      const facing: Facing = side === 's' ? 'n' : 's';
      chair(sec, cx, cz, facing, opts.chairHex ?? PAL.chairGrey, { seat: opts.seat });
    }
  }
}

/** Wall-mounted flat whiteboard with marker tray. */
export function whiteboard(
  sec: FloorWriter,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  yaw = 0,
): void {
  sec.box(w + 0.08, h + 0.08, 0.05, x, y, z, PAL.metal, yaw);
  sec.box(w, h, 0.02, x, y, z + 0.035, 0xf7f7f3, yaw);
  sec.box(w * 0.6, 0.06, 0.05, x, y - h * 0.12, z + 0.04, 0x3f7b5a, yaw);
  sec.box(w + 0.12, 0.04, 0.12, x, y - h / 2 - 0.07, z + 0.06, PAL.metalLight, yaw);
}

/** Projector screen (white with black border). */
export function projectorScreen(
  sec: FloorWriter,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  yaw = 0,
): void {
  sec.box(w + 0.16, h + 0.16, 0.06, x, y, z, PAL.black, yaw);
  sec.emissive(w, h, 0.02, x, y, z + 0.04, 0xe8eef0, yaw);
  sec.box(w + 0.2, 0.1, 0.12, x, y + h / 2 + 0.12, z, PAL.dark, yaw);
}

/** Ceiling fan with three blades. */
export function ceilingFan(sec: FloorWriter, x: number, y: number, z: number): void {
  sec.cyl(0.03, 0.03, 0.42, x, y - 0.21, z, PAL.metalLight, 6);
  sec.cyl(0.12, 0.15, 0.1, x, y - 0.45, z, PAL.white, 10);
  for (let i = 0; i < 3; i += 1) {
    const ang = (i * Math.PI * 2) / 3;
    sec.box(0.86, 0.02, 0.15, x + Math.cos(ang) * 0.5, y - 0.46, z + Math.sin(ang) * 0.5, PAL.pale, -ang);
  }
}

/** Small wall clock. */
export function wallClock(sec: FloorWriter, x: number, y: number, z: number): void {
  sec.cyl(0.2, 0.2, 0.05, x, y, z, PAL.dark, 12, 0, Math.PI / 2);
  sec.cyl(0.17, 0.17, 0.02, x, y, z + 0.03, PAL.white, 12, 0, Math.PI / 2);
}

export function placeRoom(
  floor: FloorWriter,
  rect: RectLike,
  rot: 0 | number,
  build: (sec: FloorWriter, w: number, d: number) => void,
): void {
  const cx = (rect.x0 + rect.x1) / 2;
  const cz = (rect.z0 + rect.z1) / 2;
  const w = rect.x1 - rect.x0;
  const d = rect.z1 - rect.z0;
  const sec = section(floor, cx, cz, rot);
  build(sec, w, d);
}

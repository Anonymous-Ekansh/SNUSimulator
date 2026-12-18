import type { DoorRequest, FloorWriter, InteriorAssembly, RoomKind } from './builder';
import { section } from './builder';
import {
  PAL,
  chair,
  ceilingLights,
  extinguisher,
  noticeBoard,
  potPlant,
  table,
  type RoomArgs,
} from './shell';

export type RoomTemplate = (sec: FloorWriter, args: RoomArgs) => void;

export interface LinearRoomSpec {
  def: { code: string; name: string; kind: RoomKind; variant?: string; large?: boolean };
  template: RoomTemplate;
  /** Relative width weight when set (otherwise rooms share the span equally). */
  width?: number;
  doorW?: number;
  templateArgs?: Partial<RoomArgs>;
}

export type CorridorStyle = 'academic' | 'hostel' | 'plain';

export interface LinearFloorSpec {
  level: number;
  left: LinearRoomSpec[];
  right: LinearRoomSpec[];
  corridorStyle?: CorridorStyle;
  corridorLabel?: string;
  /** Optional rooms that replace the default corridor-end stairwell region. */
  noStairs?: boolean;
}

export interface LinearBuildingSpec {
  assembly: InteriorAssembly;
  openPlan?: boolean;
  W: number;
  D: number;
  floorHeight: number;
  lobbyDepth?: number;
  stairDepth?: number;
  corridorW?: number;
  floors: LinearFloorSpec[];
  entranceSign: string;
  corridorLabel?: string;
  seed: number;
  lobbyStyle?: 'academic' | 'hostel' | 'dining' | 'sports' | 'commercial';
  /** Width of the main entrance opening. */
  entranceW?: number;
}

export interface LinearBuildResult {
  stairsAtX: number;
  stairsEndX: number;
}

function distribute(specs: LinearRoomSpec[], span: number): number[] {
  const weights = specs.map((s) => s.width ?? 1);
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  return weights.map((w) => (w / total) * span);
}

/** Hanging corridor light with a warm diffuser. */
function stripLight(
  sec: FloorWriter,
  x: number,
  y: number,
  z: number,
  length: number,
  along: 'x' | 'z',
): void {
  if (along === 'x') {
    sec.box(length + 0.12, 0.06, 0.2, x, y, z, PAL.metalLight);
    sec.emissive(length, 0.035, 0.13, x, y - 0.045, z, 0xfff3dc);
  } else {
    sec.box(0.2, 0.06, length + 0.12, x, y, z, PAL.metalLight);
    sec.emissive(0.13, 0.035, length, x, y - 0.045, z, 0xfff3dc);
  }
}

function buildLobby(
  f: FloorWriter,
  spec: LinearBuildingSpec,
  floorSpec: LinearFloorSpec,
  cw: number,
  lobbyDepth: number,
  H: number,
): void {
  const { W, D } = spec;
  const wt = 0.2;
  const x0 = -W / 2,
    x1 = x0 + lobbyDepth;
  const cx = (x0 + x1) / 2;
  const style = spec.lobbyStyle ?? 'academic';
  const floorHex = style === 'hostel' ? 0x8fa3a0 : style === 'dining' ? PAL.floorTileLight : PAL.floorTile;
  const wallHex = style === 'hostel' ? PAL.wallCream : PAL.wallWhite;
  const entranceW = spec.entranceW ?? 2.0;
  const doorH = 2.45;

  // The first gallery overlooks a two-storey light well in the academic foyer.
  const well = !spec.openPlan && style === 'academic' && spec.floors.length > 1;
  const gallery = well && f.level === 1;
  const voidBelow = gallery ? D * 0.28 : 0;
  const voidAbove = well && !f.level ? D * 0.28 : 0;
  const edge = -D / 2 + voidBelow;
  f.box(lobbyDepth, 0.14, D - voidBelow, cx, -0.07, voidBelow / 2, floorHex);
  f.box(lobbyDepth, 0.14, D - voidAbove, cx, H + 0.07, voidAbove / 2, PAL.ceiling);
  for (let gx = x0 + 1.2; gx < x1 - 0.2; gx += 1.2)
    f.box(0.014, 0.01, D - voidBelow - 0.4, gx, 0.006, voidBelow / 2, PAL.floorLine);
  for (let gz = edge + 1.2; gz < D / 2 - 0.2; gz += 1.2)
    f.box(lobbyDepth - 0.4, 0.01, 0.014, cx, 0.006, gz, PAL.floorLine);
  if (gallery) {
    f.wall(x0, edge, x1, edge + 0.12);
    f.box(lobbyDepth, 0.3, 0.22, cx, -0.13, edge, PAL.wallWhite);
    for (let x = x0 + 0.24; x < x1; x += 0.85) f.box(0.04, 1.06, 0.04, x, 0.53, edge, PAL.metal);
    for (let i = 1; i <= 5; i++) f.box(lobbyDepth, 0.036, 0.04, cx, i * 0.2, edge, PAL.metalLight);
    f.box(lobbyDepth, 0.065, 0.085, cx, 1.08, edge, PAL.wood);
    for (let i = 0; i < 5; i++) {
      const x = cx + (i - 2) * 0.84,
        drop = 1.25 + Math.cos(i * 1.4) * 0.88;
      f.cyl(0.014, 0.014, drop, x, H - drop / 2, edge - 2, PAL.dark, 5);
      f.cyl(0.09, 0.22, 0.31, x, H - drop, edge - 2, 0xa57547);
      f.emissive(0.27, 0.04, 0.27, x, H - drop - 0.16, edge - 2, 0xffefce);
    }
  }
  if (gallery || voidAbove) {
    // Abstract relief in earth, sandstone and oxidised copper tones.
    for (let i = 0; i < 23; i++) {
      const h = H * (0.46 + 0.36 * Math.sin(i * 0.27 + spec.seed));
      f.box(
        (lobbyDepth - 0.85) / 23,
        h,
        0.09,
        cx + ((i - 11) * (lobbyDepth - 0.55)) / 23,
        gallery ? h / 2 : H - h / 2,
        -D / 2 + wt + 0.09,
        [0x335756, 0xba7953, 0xceaa74, 0x537876][Math.floor(i / 6)],
      );
    }
  }
  if (!f.level) {
    // Outer wall at x = -W/2 with the entrance opening centred on z = 0.
    f.box(
      wt,
      H,
      D / 2 - entranceW / 2,
      x0 + wt / 2,
      H / 2,
      -(entranceW / 2 + (D / 2 - entranceW / 2) / 2),
      wallHex,
    );
    f.box(
      wt,
      H,
      D / 2 - entranceW / 2,
      x0 + wt / 2,
      H / 2,
      entranceW / 2 + (D / 2 - entranceW / 2) / 2,
      wallHex,
    );
    f.box(wt, H - doorH, entranceW, x0 + wt / 2, (H + doorH) / 2, 0, wallHex);
    // Entrance frame and threshold.
    f.box(0.34, doorH + 0.12, 0.14, x0 + wt / 2, (doorH + 0.12) / 2, -entranceW / 2 - 0.07, PAL.wallWoodDark);
    f.box(0.34, doorH + 0.12, 0.14, x0 + wt / 2, (doorH + 0.12) / 2, entranceW / 2 + 0.07, PAL.wallWoodDark);
    f.box(0.34, 0.14, entranceW + 0.28, x0 + wt / 2, doorH + 0.07, 0, PAL.wallWoodDark);
    f.box(0.5, 0.05, entranceW + 0.3, x0 + wt / 2 + 0.1, 0.025, 0, PAL.metalLight);
    // Keep the hostel entrance leaf outside the reception sightline.
    if (style !== 'hostel')
      f.box(
        entranceW - 0.12,
        doorH - 0.05,
        0.07,
        x0 + wt + (entranceW - 0.12) / 2,
        (doorH - 0.05) / 2,
        -entranceW / 2 + 0.07,
        PAL.wallWood,
      );
    // Wall collisions around the opening.
    f.wall(x0 - 0.4, -D / 2, x0 + wt, -entranceW / 2);
    f.wall(x0 - 0.4, entranceW / 2, x0 + wt, D / 2);
  } else {
    f.box(wt, H, D, x0 + wt / 2, H / 2, 0, wallHex);
    f.wall(x0, -D / 2, x0 + wt, D / 2);
    f.sign(
      [String(f.level).padStart(2, '0')],
      { bg: '#304948', fg: '#f7e3bd', cellW: 176, cellH: 156, font: 110 },
      1.5,
      1.34,
      x0 + wt + 0.02,
      1.65,
      0,
      Math.PI / 2,
    );
  }
  // Front and back lobby walls.
  f.box(lobbyDepth, H, wt, cx, H / 2, -D / 2 + wt / 2, wallHex);
  f.box(lobbyDepth, H, wt, cx, H / 2, D / 2 - wt / 2, wallHex);
  f.wall(x0, -D / 2 - 0.4, x1, -D / 2 + wt);
  f.wall(x0, D / 2 - wt, x1, D / 2 + 0.4);

  // Building name sign above the entrance, facing into the lobby.
  f.sign(
    [spec.entranceSign.toUpperCase()],
    { bg: '#1f2d3a', fg: '#f2ead8', cellW: 420, cellH: 84, font: 44 },
    3.4,
    0.68,
    x0 + wt + 0.05,
    Math.min(H - 0.6, doorH + 0.65),
    0,
    Math.PI / 2,
  );

  // Interior wall at x = x1 outside the corridor opening.
  const wallSeg = (zA: number, zB: number) => {
    const len = Math.abs(zB - zA);
    if (len < 0.05) return;
    f.box(0.16, H, len, x1 - 0.08, H / 2, (zA + zB) / 2, wallHex);
    f.wall(x1 - 0.16, Math.min(zA, zB), x1, Math.max(zA, zB));
  };
  if (!spec.openPlan) {
    wallSeg(-D / 2, -cw / 2);
    wallSeg(cw / 2, D / 2);
  }

  // Lobby is fully walkable.
  f.walkRect(x0 + wt, edge + wt, x1 - 0.16, D / 2 - wt);

  // Reception / security desk to one side.
  const deskX = x1 - 1.6;
  const deskZ = -D / 4;
  if (D > 10 && !f.level) {
    table(f, deskX, deskZ, 1.0, 3.0, style === 'hostel' ? PAL.wood : PAL.woodLight, { h: 1.02 });
    f.box(1.06, 0.12, 3.2, deskX, 1.12, deskZ, PAL.deskTop);
    for (let i = -12; i <= 12; i++)
      f.box(0.93, 0.94, 0.097, deskX, 0.51, deskZ + i * 0.117, i % 2 ? 0x916445 : 0xa77853);
    f.sign(
      ['RECEPTION'],
      { bg: '#2c4a3c', fg: '#f4ecd8', cellW: 200, cellH: 48, font: 26 },
      1.2,
      0.3,
      deskX + 0.48,
      0.72,
      deskZ,
      Math.PI / 2,
    );
  }
  if (style === 'hostel' && f.level === 0) {
    // Face the entry lane, keeping the route to the corridor clear.
    f.box(2.24, 0.54, 0.07, deskX, 2.38, deskZ - 1.45, PAL.wallWoodDark);
    f.sign(
      ['HOSTEL RECEPTION'],
      { bg: '#204b48', fg: '#fff3d8', cellW: 360, cellH: 76, font: 32 },
      2.16,
      0.46,
      deskX,
      2.38,
      deskZ - 1.4,
    );
    f.box(0.09, 1.0, 0.09, deskX, 1.67, deskZ - 1.45, PAL.metal);
    f.box(0.37, 0.025, 0.25, deskX, 1.19, deskZ + 0.72, PAL.white);
    f.box(0.08, 0.19, 0.08, deskX, 1.25, deskZ, PAL.dark);
    f.box(0.58, 0.35, 0.065, deskX, 1.5, deskZ, PAL.dark);
    f.box(0.52, 0.29, 0.02, deskX, 1.5, deskZ + 0.04, 0x48636c);
  }
  // Notice boards, seating bench, plants, extinguisher.
  noticeBoard(f, x0 + wt + 0.06, 1.7, D / 2 - 3.2, 2.2, 1.2, Math.PI / 2, spec.seed + 5);
  f.sign(
    [spec.corridorLabel ?? 'DIRECTORY'],
    { bg: '#f4f0e4', fg: '#22303c', cellW: 280, cellH: 56, font: 32 },
    2.2,
    0.44,
    x0 + wt + 0.06,
    2.5,
    D / 2 - 3.2,
    Math.PI / 2,
  );
  // Bench along the front wall.
  f.box(2.2, 0.08, 0.48, deskX - 0.6, 0.46, D / 2 - 0.6, PAL.wood);
  f.box(2.2, 0.5, 0.06, deskX - 0.6, 0.75, D / 2 - 0.36, PAL.wood);
  for (const dx of [-0.95, 0.95]) f.box(0.08, 0.44, 0.44, deskX - 0.6 + dx, 0.22, D / 2 - 0.6, PAL.dark);
  f.wall(deskX - 1.75, D / 2 - 0.9, deskX + 0.55, D / 2 - 0.3);
  f.seat(deskX - 0.6, D / 2 - 0.82, Math.PI, 0.5);
  if (D > 16) {
    potPlant(f, x1 - 0.9, D / 2 - 1.0, 1.0);
    if (!gallery) potPlant(f, x1 - 0.9, -D / 2 + 1.0, 0.9);
  }
  if (!spec.openPlan) extinguisher(f, x1 - 0.35, 1.2);

  // Ceiling lights.
  ceilingLights(section(f, cx, voidAbove / 2, 0), lobbyDepth - 0.6, D - voidAbove - 0.6, H, {
    cols: 2,
    rows: Math.max(2, Math.round(D / 4.5)),
    color: 0xfff6e4,
  });
  f.light(cx, 0, H - 0.5, 0xfff0d8, 30, Math.max(lobbyDepth, D) + 4);
  if (D > 18) f.light(cx, D / 3, H - 0.5, 0xfff0d8, 20, 18);
  if (floorSpec.corridorLabel && style !== 'hostel') {
    f.sign(
      [floorSpec.corridorLabel],
      { bg: '#f4f0e4', fg: '#22303c', cellW: 340, cellH: 56, font: 30 },
      2.6,
      0.42,
      x0 + wt + 0.06,
      1.9,
      -D / 2 + 3.4,
      Math.PI / 2,
    );
  }
}

function buildCorridor(
  f: FloorWriter,
  spec: LinearBuildingSpec,
  floorSpec: LinearFloorSpec,
  x0: number,
  x1: number,
  cw: number,
  H: number,
): void {
  const len = x1 - x0;
  const cx = (x0 + x1) / 2;
  const style = floorSpec.corridorStyle ?? 'academic';
  const floorHex = style === 'hostel' ? 0x7d938f : style === 'plain' ? PAL.floorTile : PAL.floorTileLight;
  f.box(len, 0.14, cw, cx, -0.07, 0, floorHex);
  f.box(len, 0.14, cw + 0.3, cx, H + 0.07, 0, PAL.ceiling);
  if (style === 'academic' || style === 'plain') {
    for (let gx = x0 + 1.2; gx < x1 - 0.2; gx += 1.2)
      f.box(0.022, 0.012, cw - 0.2, gx, 0.008, 0, PAL.floorLine);
  } else {
    // Hostel corridor: polished teal-green border strips along the edges.
    f.box(len - 0.2, 0.014, 0.32, cx, 0.009, -cw / 2 + 0.18, 0x2f5c55);
    f.box(len - 0.2, 0.014, 0.32, cx, 0.009, cw / 2 - 0.18, 0x2f5c55);
    for (let gx = x0 + 1.5; gx < x1 - 0.2; gx += 1.5) f.box(0.025, 0.012, cw - 0.9, gx, 0.008, 0, 0xb9b3a4);
  }
  // Overlap the lobby walkway at the mouth so the support probes bridge the wall line.
  f.walkRect(x0 - 0.5, -cw / 2 + 0.06, x1, cw / 2 - 0.06);

  // Ceiling beam strips for hostel corridors, recessed light lines for academic corridors.
  if (style === 'hostel') {
    for (let gx = x0 + 2.0; gx < x1 - 0.5; gx += 5.0) {
      f.box(0.26, 0.2, cw, gx, H - 0.1, 0, PAL.wallCream);
      stripLight(f, gx + 1.4, H - 0.1, 0, 2.4, 'x');
    }
  } else {
    const count = Math.max(2, Math.round(len / 5.5));
    for (let i = 0; i < count; i += 1) {
      stripLight(f, x0 + ((i + 0.5) / count) * len, H - 0.09, 0, 1.7, 'x');
    }
  }
  // Suspended directional sign at the lobby mouth.
  if (floorSpec.corridorLabel) {
    const sy = Math.min(H - 0.35, 2.7);
    f.box(0.035, H - sy - 0.2, 0.035, x0 + 1.1, (H + sy + 0.2) / 2, -0.8, PAL.metal);
    f.box(0.035, H - sy - 0.2, 0.035, x0 + 1.1, (H + sy + 0.2) / 2, 0.8, PAL.metal);
    f.sign(
      [floorSpec.corridorLabel],
      { bg: '#1f2d3a', fg: '#f2ead8', cellW: 340, cellH: 60, font: 30 },
      2.3,
      0.4,
      x0 + 1.08,
      sy,
      0,
      -Math.PI / 2,
    );
    f.sign(
      [floorSpec.corridorLabel],
      { bg: '#1f2d3a', fg: '#f2ead8', cellW: 340, cellH: 60, font: 30 },
      2.3,
      0.4,
      x0 + 1.12,
      sy,
      0,
      Math.PI / 2,
    );
  }
  if (spec.openPlan) return;
  // Notice boards and extinguishers along the corridor walls, away from door openings.
  const nbCount = Math.max(1, Math.floor(len / 24));
  for (let i = 0; i < nbCount; i += 1) {
    const nx = x0 + ((i + 0.5) / nbCount) * len;
    const side = i % 2 === 0 ? 1 : -1;
    noticeBoard(
      f,
      nx,
      1.62,
      side * (cw / 2 - 0.06),
      1.2,
      0.8,
      side > 0 ? Math.PI : 0,
      spec.seed + i * 13 + floorSpec.level,
    );
  }
  extinguisher(f, x0 + 0.35, -(cw / 2 - 0.2));
  if (len > 30) extinguisher(f, x1 - 0.35, cw / 2 - 0.2);

  const lightCount = Math.max(2, Math.min(4, Math.round(len / 18)));
  for (let i = 0; i < lightCount; i += 1) {
    f.light(x0 + ((i + 0.5) / lightCount) * len, 0, H - 0.45, 0xfff0d6, 20, 18);
  }
}

interface StairParams {
  x0: number;
  x1: number;
  sH: number;
  cw: number;
  floorHeight: number;
  H: number;
}

/** Stair hall with two flights and a mid landing, connecting this level to the next. */
function buildStairs(f: FloorWriter, p: StairParams, isTop: boolean): void {
  const { x0, x1, sH, cw, floorHeight, H } = p;
  const wallHex = PAL.wallWhite;
  const wt = 0.16;
  // Enclosure side walls, end wall and corner returns at the corridor mouth.
  f.box(x1 - x0, H, wt, (x0 + x1) / 2, H / 2, -sH + wt / 2, wallHex);
  f.box(x1 - x0, H, wt, (x0 + x1) / 2, H / 2, sH - wt / 2, wallHex);
  f.box(wt, H, sH * 2, x1 - wt / 2, H / 2, 0, wallHex);
  f.wall(x0, -sH, x1, -sH + wt);
  f.wall(x0, sH - wt, x1, sH);
  f.wall(x1 - wt, -sH, x1, sH);
  // Corner returns between corridor width and stair hall width.
  if (sH > cw / 2 + 0.05) {
    for (const side of [-1, 1]) {
      const zA = side * (cw / 2);
      const zB = side * sH;
      f.box(wt, H, Math.abs(zB - zA), x0 + wt / 2, H / 2, (zA + zB) / 2, wallHex);
      f.wall(x0, Math.min(zA, zB), x0 + wt, Math.max(zA, zB));
    }
  }
  if (isTop) {
    f.box(x1 - x0, 0.14, sH * 2, (x0 + x1) / 2, H + 0.07, 0, PAL.ceiling);
    ceilingLights(section(f, (x1 + x0) / 2, 0, 0), x1 - x0 - 0.4, sH * 2 - 0.4, H, {
      cols: 1,
      rows: 2,
      color: 0xfff4de,
    });
    f.light((x0 + x1) / 2, 0, H - 0.4, 0xfff0d6, 18, 12);
    return;
  }
  const half = floorHeight / 2;
  const flightLen = Math.max(2.4, x1 - x0 - 2.2);
  const flightW = sH - 0.72;
  const zA = -(sH - 0.28) + flightW / 2; // upper half flight (level L → mid)
  const zB = sH - 0.28 - flightW / 2; // return flight (mid → level L+1)
  const steps = 10;
  const stepLen = flightLen / steps;
  const stepRise = half / steps;
  const stepHex = 0xd2cabb;
  const nosing = 0x8c867a;

  // Flight A: rises from x0 to x0 + flightLen on the -z half.
  for (let i = 0; i < steps; i += 1) {
    const top = (i + 1) * stepRise;
    const sx = x0 + (i + 0.5) * stepLen;
    f.box(stepLen + 0.02, top, flightW, sx, top / 2, zA, stepHex);
    f.box(stepLen + 0.04, 0.035, flightW, sx, top + 0.017, zA, nosing);
  }
  f.ramp(x0, zA - flightW / 2, x0 + flightLen, zA + flightW / 2, 'x', x0, x0 + flightLen, 0, half);

  // Mid landing.
  const landX0 = x0 + flightLen;
  const landX1 = x1 - wt;
  f.box(landX1 - landX0, 0.16, sH * 2 - 0.3, (landX0 + landX1) / 2, half - 0.08, 0, stepHex);
  f.platform(landX0, -sH + 0.2, landX1, sH - 0.2, half);

  // Flight B: rises from mid landing back to x0 on the +z half.
  for (let i = 0; i < steps; i += 1) {
    const top = half + (i + 1) * stepRise;
    const sx = x0 + flightLen - (i + 0.5) * stepLen;
    f.box(stepLen + 0.02, top - (half - 0.3), flightW, sx, (top + half - 0.3) / 2, zB, stepHex);
    f.box(stepLen + 0.04, 0.035, flightW, sx, top + 0.017, zB, nosing);
  }
  f.ramp(x0, zB - flightW / 2, x0 + flightLen, zB + flightW / 2, 'x', x0 + flightLen, x0, half, floorHeight);

  // Railings: posts and stepped handrail segments along open edges of flights and landing.
  const rail = 0x4a5155;
  const post = (x: number, y: number, z: number, h = 0.96) => {
    f.box(0.05, h, 0.05, x, y + h / 2, z, rail);
  };
  const handrail = (x: number, y: number, z: number, len: number) => {
    f.box(len, 0.055, 0.07, x, y + 0.96, z, rail);
    f.box(len, 0.035, 0.04, x, y + 0.55, z, rail);
  };
  const innerEdgeA = zA + flightW / 2 + 0.03;
  const innerEdgeB = zB - flightW / 2 - 0.03;
  for (let i = 0; i < steps; i += 1) {
    const topA = (i + 1) * stepRise;
    const sxA = x0 + (i + 0.5) * stepLen;
    post(sxA, topA, innerEdgeA);
    handrail(sxA, topA, innerEdgeA, stepLen + 0.02);
    const topB = half + (i + 1) * stepRise;
    const sxB = x0 + flightLen - (i + 0.5) * stepLen;
    post(sxB, topB, innerEdgeB);
    handrail(sxB, topB, innerEdgeB, stepLen + 0.02);
  }
  // The landing stays open from flight to flight so the walker can turn
  // between the two flights; only the flight inner edges carry handrails.
  // Wall handrail on the far side.
  f.box(flightLen, 0.06, 0.06, x0 + flightLen / 2, 1.0 + half / 2, -sH + 0.24, rail);
  // Stairwell signage.
  f.sign(
    ['STAIRS', 'UP'],
    { bg: '#2c4a3c', fg: '#f4ecd8', cellW: 120, cellH: 56, font: 24 },
    0.8,
    0.36,
    x0 - 0.03,
    2.4,
    0,
    -Math.PI / 2,
  );
  f.light(x0 + flightLen / 2, 0, Math.min(H, floorHeight - 0.4), 0xfff0d6, 16, 13);
}

export function buildLinearBuilding(spec: LinearBuildingSpec): LinearBuildResult {
  const { assembly, W, D, floorHeight } = spec;
  const H = floorHeight - 0.25;
  const lobbyDepth = spec.lobbyDepth ?? 6;
  const stairDepth = spec.stairDepth ?? 6.4;
  const cw = spec.corridorW ?? 3.6;
  const x0 = -W / 2 + lobbyDepth;
  const x1 = W / 2 - stairDepth;
  const sH = cw / 2 + 1.1;
  const maxLevel = Math.max(...spec.floors.map((f) => f.level));
  const ordered = [...spec.floors].sort((a, b) => a.level - b.level);

  for (const fs of ordered) {
    const f = assembly.floor(fs.level);
    buildLobby(f, spec, fs, cw, lobbyDepth, H);
    buildCorridor(f, spec, fs, x0, x1, cw, H);
    if (spec.openPlan) {
      // Continuous support across the lobby and both sides of the aisle.
      f.walkRect(x0 - 0.5, -D / 2, x1, D / 2);
      for (const side of [-1, 1]) {
        const z = (side * (D / 2 + sH)) / 2;
        f.box(0.16, H, D / 2 - sH, x1 - 0.08, H / 2, z, PAL.wallCream);
        f.wall(x1 - 0.16, Math.min(side * sH, (side * D) / 2), x1, Math.max(side * sH, (side * D) / 2));
      }
    }
    // Rooms or open furniture zones on both sides of the aisle.
    for (const side of [-1, 1] as const) {
      const list = side < 0 ? fs.left : fs.right;
      if (!list.length) continue;
      const widths = distribute(list, x1 - x0);
      const depth = D / 2 - cw / 2;
      const cz = side < 0 ? -(cw / 2 + depth / 2) : cw / 2 + depth / 2;
      let cursor = x0;
      list.forEach((room, index) => {
        const w = widths[index];
        const cx = cursor + w / 2;
        const rot = side < 0 ? 0 : Math.PI;
        const sec = section(f, cx, cz, rot);
        const doorW =
          room.doorW ?? (room.def.kind === 'auditorium' ? 2.0 : room.def.kind === 'lectureHall' ? 1.3 : 1.05);
        const doorX = room.def.variant === 'shared' ? 0 : -w / 2 + Math.min(w * 0.28, doorW / 2 + 0.85);
        const args: RoomArgs = {
          w,
          d: depth,
          H,
          doorX,
          doorW,
          code: room.def.code,
          name: room.def.name,
          kind: room.def.kind,
          variant: room.def.variant,
          seed: spec.seed + fs.level * 1009 + index * 97 + (side > 0 ? 500 : 0) + Math.round(cursor * 13),
          large: room.def.large,
          ...room.templateArgs,
        };
        room.template(sec, args);
        cursor += w;
      });
    }
    // Stairs at the corridor end (not on the top floor).
    const hasNext = ordered.some((o) => o.level === fs.level + 1);
    if (fs.level < maxLevel && hasNext && !fs.noStairs) {
      buildStairs(f, { x0: x1, x1: W / 2, sH, cw, floorHeight, H }, false);
    } else {
      buildStairs(f, { x0: x1, x1: W / 2, sH, cw, floorHeight, H }, true);
    }
    // Close the corridor ends around the stair opening.
    for (const side of [-1, 1]) {
      if (sH > cw / 2 + 0.02) {
        const zA = side * (cw / 2);
        const zB = side * sH;
        f.box(0.16, H, Math.abs(zB - zA), x1 - 0.08, H / 2, (zA + zB) / 2, PAL.wallWhite);
        f.wall(x1 - 0.16, Math.min(zA, zB), x1, Math.max(zA, zB));
      }
    }
  }
  return { stairsAtX: x1, stairsEndX: W / 2 };
}

/** Lobby helper shared with hand-built buildings: a simple chair grouping. */
export function lobbyChat(f: FloorWriter, x: number, z: number, count: number): void {
  table(f, x, z, 1.2, 1.2, PAL.woodLight, { h: 0.72 });
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2;
    const cx = x + Math.cos(a) * 0.95;
    const cz = z + Math.sin(a) * 0.95;
    const facing = a > Math.PI / 2 || a < -Math.PI / 2 ? 'e' : 'w';
    chair(f, cx, cz, facing, PAL.chairGrey, { seat: true });
  }
}

/** Unused door helper kept for extension: builds a doorway request. */
export function doorLeaf(x: number, z: number, width: number, label: string, open = false): DoorRequest {
  return { x, z, width, height: 2.12, swing: 1, open, label };
}

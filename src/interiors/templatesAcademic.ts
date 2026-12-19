import type { FloorWriter } from './builder';
import {
  PAL,
  ceilingFan,
  ceilingGrid,
  ceilingLights,
  chair,
  computer,
  deskRow,
  extinguisher,
  floorGrid,
  noticeBoard,
  podium,
  potPlant,
  projectorScreen,
  roomShell,
  table,
  wallClock,
  whiteboard,
  type RoomArgs,
} from './shell';
import { Rng } from './kit';

function gridDesks(
  sec: FloorWriter,
  a: RoomArgs,
  opts: {
    cols: number;
    rows: number;
    deskW: number;
    deskD: number;
    deskHex: number;
    chairHex: number;
    frontSpace: number;
    backSpace: number;
    chairSide?: 'n' | 's';
    seats?: boolean;
  },
): void {
  const usableW = a.w - 2.2;
  const cols = Math.max(1, opts.cols);
  const colGap = cols > 1 ? (usableW - cols * opts.deskW) / (cols - 1) : 0;
  const startX = -((cols - 1) * (opts.deskW + colGap)) / 2;
  const zFront = -a.d / 2 + opts.frontSpace;
  const zBack = a.d / 2 - opts.backSpace;
  const rowGap = opts.rows > 1 ? (zBack - zFront - opts.deskD) / (opts.rows - 1) : 0;
  for (let r = 0; r < opts.rows; r += 1) {
    const z = zFront + opts.deskD / 2 + r * rowGap;
    for (let c = 0; c < cols; c += 1) {
      const x = startX + c * (opts.deskW + colGap);
      deskRow(sec, x, z, opts.deskW, opts.deskD, opts.deskHex, {
        chairs: 2,
        chairSide: opts.chairSide ?? 's',
        chairHex: opts.chairHex,
        seat: opts.seats !== false,
      });
      // Notebooks, pencil cases and a water bottle on a few desks.
      if ((r + c) % 2 === 0) {
        sec.box(0.24, 0.022, 0.17, x + opts.deskW * 0.8, 0.79, z - 0.05, [0x2f6570, 0x9d3b32, 0xcf9a3f][(r + c) % 3], 0.08);
        sec.box(0.2, 0.016, 0.03, x + opts.deskW * 0.28, 0.786, z + 0.02, 0x30454d);
      } else {
        sec.box(0.22, 0.03, 0.16, x - opts.deskW * 0.32, 0.794, z + 0.04, [0x3f6b50, 0x2d3e5c][(r + c) % 2], -0.06);
        sec.cyl(0.033, 0.036, 0.2, x + opts.deskW * 0.32, 0.84, z - 0.12, 0x7fa5b5, 8);
      }
    }
  }
}

/** Standard classroom: white desks, grey chairs, wood panelling, whiteboard and projector (Image 3). */
export function standardClassroom(sec: FloorWriter, a: RoomArgs): void {
  roomShell(sec, {
    ...a,
    backWindows: 'none',
    sideWindows: true,
    dado: PAL.wallWood,
    wall: PAL.wallWhite,
    floor: PAL.floorTileLight,
    ceiling: PAL.ceiling,
  });
  ceilingGrid(sec, a.w, a.d, a.H, 1.15);
  ceilingLights(sec, a.w, a.d, a.H, {
    cols: Math.max(1, Math.round(a.w / 3.4)),
    rows: Math.max(1, Math.round(a.d / 3.6)),
    color: 0xfff8ea,
  });
  // Register grilles.
  for (const gx of [-a.w / 4, a.w / 4]) {
    sec.box(0.85, 0.05, 0.85, gx, a.H - 0.06, 0, PAL.metalLight);
    sec.box(0.65, 0.02, 0.65, gx, a.H - 0.09, 0, 0x6f767a);
  }
  // Front wall: wood panel backing, whiteboard and projector screen.
  const frontZ = -a.d / 2 + 0.22;
  const boardW = Math.min(4.4, a.w * 0.46);
  sec.box(boardW + 0.5, 2.3, 0.05, -a.w * 0.16, 1.72, frontZ, PAL.wallWood);
  whiteboard(sec, -a.w * 0.16, 1.78, frontZ + 0.05, boardW, 1.15);
  projectorScreen(sec, a.w * 0.25, 1.85, frontZ + 0.08, Math.min(2.6, a.w * 0.27), 1.45);
  // Suspended projector and a slatted wall above the teaching surface.
  sec.box(0.045, 0.32, 0.045, 0, a.H - 0.16, -0.65, PAL.metal);
  sec.box(0.43, 0.125, 0.315, 0, a.H - 0.37, -0.65, PAL.pale);
  sec.cyl(0.052, 0.052, 0.09, 0.12, a.H - 0.37, -0.82, PAL.dark, 10, 0, Math.PI / 2);
  for (let x = -a.w / 2 + 0.25; x < a.w / 2 - 0.18; x += 0.135)
    sec.box(0.088, 0.51, 0.09, x, a.H - 0.29, frontZ, PAL.wood);
  sec.emissive(a.w - 0.48, 0.025, 0.055, 0, a.H - 0.56, frontZ, 0xffe7bf);
  // Podium and teacher desk.
  podium(sec, -a.w * 0.16 - boardW * 0.28, -a.d / 2 + 1.35, PAL.wood);
  sec.wall(
    -a.w * 0.16 - boardW * 0.28 - 0.42,
    -a.d / 2 + 1.0,
    -a.w * 0.16 - boardW * 0.28 + 0.42,
    -a.d / 2 + 1.7,
  );
  table(sec, a.w * 0.2, -a.d / 2 + 1.15, 1.4, 0.62, PAL.woodLight, { h: 0.78 });
  wallClock(sec, 0, 2.75, frontZ + 0.02);
  // Teacher's chair.
  chair(sec, a.w * 0.2, -a.d / 2 + 1.72, 'n', PAL.chairBlack, { seat: false });
  // Student desks and chairs.
  const deskW = 1.78;
  const cols = Math.max(2, Math.min(5, Math.floor((a.w - 2.0) / (deskW + 0.35))));
  const rows = Math.max(2, Math.min(6, Math.floor((a.d - 4.6) / 1.26)));
  gridDesks(sec, a, {
    cols,
    rows,
    deskW,
    deskD: 0.56,
    deskHex: PAL.deskWhite,
    chairHex: PAL.chairGrey,
    frontSpace: 2.35 + (a.large ? 0.4 : 0),
    backSpace: 1.5,
  });
  noticeBoard(sec, a.w * 0.3, 1.65, a.d / 2 - 0.18, 1.5, 0.85, Math.PI, a.seed);
  // Cork boards and a timber display shelf on the window-free side wall.
  noticeBoard(sec, a.w / 2 - 0.24, 1.78, -a.d * 0.14, 1.9, 0.95, -Math.PI / 2, a.seed + 3);
  noticeBoard(sec, a.w / 2 - 0.24, 1.78, a.d * 0.12, 1.7, 0.9, -Math.PI / 2, a.seed + 7);
  sec.box(0.24, 0.045, 2.2, a.w / 2 - 0.27, 1.12, -a.d * 0.32, PAL.wood);
  for (let i = 0; i < 5; i += 1) {
    sec.box(0.16, 0.026, 0.2, a.w / 2 - 0.27, 1.16, -a.d * 0.32 - 0.8 + i * 0.34, [0x9d3b32, 0x2f6570, 0xcf9a3f, 0x3f6b50, 0x2d3e5c][i]);
  }
  extinguisher(sec, -a.w / 2 + 0.35, a.d / 2 - 0.35);
  sec.light(0, 0, a.H - 0.4, 0xfff1da, 26, Math.max(a.w, a.d) + 8);
}

/** Large tiered lecture hall: curved wooden desks, black chairs, green chalkboard (Image 1). */
export function lectureHall(sec: FloorWriter, a: RoomArgs): void {
  const w = a.w,
    d = a.d,
    H = a.H;
  roomShell(sec, {
    ...a,
    backWindows: 'none',
    sideWindows: false,
    wall: PAL.wallWhite,
    floor: PAL.floorCarpet,
    ceiling: PAL.ceiling,
    accent: PAL.wallWoodDark,
  });
  ceilingGrid(sec, w, d, H, 1.4);
  // Ceiling light troughs.
  const rowsLight = Math.max(2, Math.round(d / 3.6));
  for (let r = 0; r < rowsLight; r += 1) {
    const z = -d / 2 + 2 + (r / Math.max(1, rowsLight - 1)) * (d - 4);
    sec.box(0.32, 0.06, Math.min(3.4, d / 4), -w * 0.28, H - 0.07, z, PAL.metalLight);
    sec.emissive(0.26, 0.04, Math.min(3.2, d / 4 - 0.2), -w * 0.28, H - 0.1, z, 0xfff5e4);
    sec.box(0.32, 0.06, Math.min(3.4, d / 4), w * 0.28, H - 0.07, z, PAL.metalLight);
    sec.emissive(0.26, 0.04, Math.min(3.2, d / 4 - 0.2), w * 0.28, H - 0.1, z, 0xfff5e4);
  }
  for (const fx of [-w * 0.3, 0, w * 0.3]) {
    for (const fz of [-d * 0.15, d * 0.28]) ceilingFan(sec, fx, H, fz);
  }
  // Front wall: wood band, large green chalkboard and projector.
  const frontZ = -d / 2 + 0.24;
  sec.box(w - 0.4, 0.55, 0.08, 0, 0.28, frontZ, PAL.wallWood);
  sec.box(w - 0.4, 0.5, 0.08, 0, H - 0.27, frontZ, PAL.wallWood);
  const boardW = Math.min(w - 2.2, 12.5);
  sec.box(boardW + 0.24, 2.55, 0.07, 0, 1.68, frontZ + 0.04, PAL.boardFrame);
  sec.box(boardW, 2.3, 0.03, 0, 1.68, frontZ + 0.085, PAL.greenBoard);
  sec.box(boardW, 0.06, 0.16, 0, 0.49, frontZ + 0.12, PAL.woodDark);
  // Chalk streaks.
  for (let i = 0; i < 5; i += 1) {
    sec.box(
      boardW * 0.12,
      0.03,
      0.01,
      -boardW * 0.36 + i * boardW * 0.16,
      1.75 + (i % 2) * 0.32,
      frontZ + 0.11,
      0xd8e2d6,
    );
  }
  projectorScreen(sec, 0, 2.05, frontZ + 0.12, 3.4, 1.9);
  // Ceiling projector.
  sec.box(0.42, 0.18, 0.5, 0, H - 0.35, -d / 2 + 2.6, PAL.dark);
  sec.cyl(0.1, 0.1, 0.12, 0.12, H - 0.36, -d / 2 + 2.32, 0x7db7d6, 8, 0, Math.PI / 2);
  sec.box(0.06, 0.26, 0.06, 0, H - 0.16, -d / 2 + 2.6, PAL.metal);
  // Lecturer's podium and demo bench.
  podium(sec, -w * 0.28, -d / 2 + 1.55, PAL.woodLight);
  sec.wall(-w * 0.28 - 0.42, -d / 2 + 1.24, -w * 0.28 + 0.42, -d / 2 + 1.86);
  table(sec, w * 0.26, -d / 2 + 1.35, 1.7, 0.65, PAL.woodLight, { h: 0.78 });
  // Tiered rows rising toward the back (+z).
  const rows = Math.max(4, Math.min(9, Math.floor((d - 5.0) / 1.18)));
  const tierRise = 0.17;
  const tierDepth = Math.min(1.25, (d - 5.2) / rows);
  const startZ = -d / 2 + 3.1;
  for (let r = 0; r < rows; r += 1) {
    const h = (r + 1) * tierRise;
    const z0 = startZ + r * tierDepth;
    const z1 = Math.min(d / 2 - 1.1, z0 + tierDepth);
    const zc = (z0 + z1) / 2;
    // Raised tier slab across the full width; centre aisle stays open but is stepped too.
    sec.box(w - 0.5, h, z1 - z0, 0, h / 2, zc, PAL.floorCarpet);
    sec.platform(-w / 2 + 0.2, z0, w / 2 - 0.2, z1, h);
    if (r > 0) sec.box(w - 0.5, 0.05, 0.16, 0, h + 0.01, z0, PAL.woodDark);
    // Curved desk segments on both sides of the centre aisle.
    const aisle = 1.35;
    const sideW = (w - 1.0 - aisle) / 2;
    for (const side of [-1, 1]) {
      const cx = side * (aisle / 2 + sideW / 2);
      const segs = Math.max(2, Math.round(sideW / 2.3));
      const segW = sideW / segs;
      for (let s = 0; s < segs; s += 1) {
        const t = (s + 0.5) / segs - 0.5;
        const x = cx - sideW / 2 + (s + 0.5) * segW;
        const yaw = side * (t * 0.34) + (side < 0 ? -0.02 : 0.02);
        // Wooden desk top on grey supports.
        sec.box(segW - 0.06, 0.055, 0.5, x, h + 0.78, zc + 0.1, PAL.woodLight, yaw);
        sec.box(segW - 0.2, 0.72, 0.42, x, h + 0.38, zc + 0.12, PAL.deskGrey, yaw);
        // Chairs (black) behind each segment.
        const chairCount = Math.max(1, Math.round(segW / 0.78));
        for (let c = 0; c < chairCount; c += 1) {
          const fx = x - segW / 2 + (segW / chairCount) * (c + 0.5);
          const cz = zc - 0.36;
          sec.box(0.46, 0.07, 0.46, fx, h + 0.47, cz, PAL.chairBlack);
          sec.box(0.46, 0.5, 0.07, fx, h + 0.74, cz + 0.22, PAL.chairBlack);
          sec.box(0.06, 0.44, 0.06, fx, h + 0.22, cz, PAL.dark);
          sec.box(0.44, 0.06, 0.06, fx, h + 0.03, cz, PAL.dark);
          sec.seat(fx, cz, Math.PI, h + 0.5);
        }
        // Small desk microphones.
        sec.box(0.05, 0.16, 0.05, x, h + 0.88, zc + 0.02, PAL.dark);
      }
    }
  }
  // Notice board and extinguisher.
  noticeBoard(sec, w / 2 - 1.6, 1.75, d / 2 - 0.2, 1.5, 0.85, Math.PI, a.seed);
  extinguisher(sec, -w / 2 + 0.35, d / 2 - 0.4);
  sec.light(0, 0, H - 0.5, 0xfff0d8, 48, Math.max(w, d) * 1.3);
  sec.light(0, d * 0.28, H - 0.5, 0xfff0d8, 30, Math.max(w, d) * 1.1);
}

/** Seminar hall: flat floor, tablet desks, projector and whiteboard. */
export function seminarHall(sec: FloorWriter, a: RoomArgs): void {
  const w = a.w,
    d = a.d,
    H = a.H;
  roomShell(sec, {
    ...a,
    backWindows: 'none',
    sideWindows: true,
    wall: PAL.wallCream,
    floor: PAL.floorTile,
    ceiling: PAL.ceiling,
  });
  ceilingGrid(sec, w, d, H, 1.2);
  ceilingLights(sec, w, d, H, {
    cols: Math.max(2, Math.round(w / 3.6)),
    rows: Math.max(2, Math.round(d / 3.6)),
  });
  const frontZ = -d / 2 + 0.24;
  whiteboard(sec, -w * 0.14, 1.8, frontZ + 0.05, Math.min(4.0, w * 0.42), 1.15);
  projectorScreen(sec, w * 0.24, 1.9, frontZ + 0.08, Math.min(2.6, w * 0.28), 1.45);
  podium(sec, -w * 0.14 - 1.4, -d / 2 + 1.4, PAL.wood);
  table(sec, w * 0.22, -d / 2 + 1.25, 1.5, 0.62, PAL.woodLight, { h: 0.78 });
  const cols = Math.max(2, Math.min(5, Math.floor((w - 2.0) / 2.05)));
  const rows = Math.max(2, Math.min(6, Math.floor((d - 4.4) / 1.32)));
  gridDesks(sec, a, {
    cols,
    rows,
    deskW: 1.7,
    deskD: 0.5,
    deskHex: PAL.woodLight,
    chairHex: PAL.chairBlack,
    frontSpace: 2.4,
    backSpace: 1.4,
  });
  sec.light(0, 0, H - 0.4, 0xfff1da, 28, Math.max(w, d) + 8);
}

/** Computer laboratory: rows of PCs, chairs, teaching screen. */
export function computerLab(sec: FloorWriter, a: RoomArgs): void {
  const w = a.w,
    d = a.d,
    H = a.H;
  roomShell(sec, {
    ...a,
    backWindows: 'wide',
    sideWindows: true,
    wall: PAL.wallWhite,
    floor: PAL.floorTileLight,
    ceiling: PAL.ceiling,
  });
  ceilingGrid(sec, w, d, H, 1.2);
  ceilingLights(sec, w, d, H, {
    cols: Math.max(2, Math.round(w / 3.2)),
    rows: Math.max(2, Math.round(d / 3.4)),
  });
  const frontZ = -d / 2 + 0.24;
  whiteboard(sec, -w * 0.2, 1.8, frontZ + 0.05, Math.min(3.6, w * 0.36), 1.05);
  projectorScreen(sec, w * 0.18, 1.9, frontZ + 0.08, Math.min(2.6, w * 0.28), 1.4);
  table(sec, -w * 0.28, -d / 2 + 1.25, 1.5, 0.65, PAL.woodLight, { h: 0.78 });
  chair(sec, -w * 0.28, -d / 2 + 1.8, 'n', PAL.chairBlack, { seat: false });
  const deskW = 2.5,
    deskD = 0.72;
  const cols = Math.max(1, Math.floor((w - 2.0) / (deskW + 0.8)));
  const rows = Math.max(2, Math.min(6, Math.floor((d - 4.2) / 1.75)));
  const startX = -((cols - 1) * (deskW + 0.8)) / 2;
  const frontSpace = 2.5;
  for (let r = 0; r < rows; r += 1) {
    const z = -d / 2 + frontSpace + r * ((d - frontSpace - 1.3) / Math.max(1, rows));
    for (let c = 0; c < cols; c += 1) {
      const x = startX + c * (deskW + 0.8);
      table(sec, x, z, deskW, deskD, PAL.deskWhite, { h: 0.74, legHex: PAL.deskGrey });
      const stations = Math.max(2, Math.floor(deskW / 0.95));
      for (let s = 0; s < stations; s += 1) {
        const px = x - deskW / 2 + (deskW / stations) * (s + 0.5);
        computer(sec, px, 0.77, z + 0.1, 'n', { tower: false });
        sec.box(0.16, 0.36, 0.42, px + 0.28, 0.18, z - 0.05, PAL.dark);
        chair(sec, px, z + 0.86, 'n', PAL.chairGrey, { seat: true });
      }
    }
  }
  // Server rack and storage.
  sec.box(0.9, 2.0, 0.8, w / 2 - 0.8, 1.0, -d / 2 + 0.8, PAL.dark);
  for (let i = 0; i < 5; i += 1)
    sec.emissive(0.5, 0.03, 0.01, w / 2 - 0.8, 0.5 + i * 0.28, -d / 2 + 0.41, i % 2 ? 0x54d38a : 0x4aa3e0);
  sec.wall(w / 2 - 1.3, -d / 2 + 0.35, w / 2 - 0.3, -d / 2 + 1.25);
  extinguisher(sec, -w / 2 + 0.35, d / 2 - 0.35);
  sec.light(0, 0, H - 0.4, 0xf2f6ff, 32, Math.max(w, d) + 8);
}

/** Teaching electronics / physics laboratory (Image 2): workbenches, instruments, stools, exposed services. */
export function electronicsLab(
  sec: FloorWriter,
  a: RoomArgs,
  variant: 'electronics' | 'physics' = 'electronics',
): void {
  const w = a.w,
    d = a.d,
    H = a.H;
  roomShell(sec, {
    ...a,
    backWindows: 'none',
    sideWindows: true,
    wall: variant === 'physics' ? PAL.wallCream : PAL.wallWhite,
    floor: PAL.floorLab,
    ceiling: 0xb9b5aa,
  });
  floorGrid(sec, w, d, 1.0, 0xc6c2b6);
  // Exposed ceiling services: concrete soffit with ducts, conduits and suspended strip lights.
  for (let i = 0; i < 4; i += 1) {
    const z = -d / 2 + (d / 5) * (i + 1);
    sec.cyl(0.11, 0.11, w - 0.6, 0, H - 0.34, z, PAL.metalLight, 8, 0, Math.PI / 2);
    sec.box(w - 0.8, 0.05, 0.08, 0, H - 0.22, z + 0.22, PAL.red);
  }
  for (let i = 0; i < 3; i += 1) {
    const x = -w / 3 + i * (w / 3);
    sec.box(0.42, 0.3, d - 0.8, x, H - 0.45, 0, 0xa9adaf);
    for (let k = 0; k < Math.floor(d / 3.4); k += 1) {
      const z = -d / 2 + 1.7 + k * 3.4;
      sec.box(0.09, 0.1, 1.3, x + 0.5, H - 0.42, z, PAL.metal);
      sec.emissive(0.07, 0.06, 1.2, x + 0.5, H - 0.5, z, 0xf4fbff);
    }
  }
  // Front teaching wall: projector screen and whiteboard.
  const frontZ = -d / 2 + 0.24;
  projectorScreen(sec, 0, 1.95, frontZ + 0.08, Math.min(3.0, w * 0.28), 1.5);
  whiteboard(sec, -w * 0.3, 1.75, frontZ + 0.05, Math.min(2.4, w * 0.2), 1.05);
  sec.sign(
    ['ELECTRONICS LAB'],
    { cellW: 300, cellH: 64, bg: '#1e3d5c', fg: '#f2f5f8', font: 34 },
    1.8,
    0.38,
    w * 0.3,
    2.5,
    frontZ + 0.06,
  );
  table(sec, 0, -d / 2 + 1.25, 2.0, 0.7, PAL.deskWhite, { h: 0.8 });
  // Blue equipment cabinets along the side walls.
  const cabX = -w / 2 + 0.55;
  for (let i = 0; i < Math.min(5, Math.floor((d - 3) / 1.4)); i += 1) {
    const z = -d / 2 + 2.4 + i * 1.35;
    sec.box(0.7, 2.0, 1.15, cabX, 1.0, z, PAL.labBlue);
    sec.box(0.02, 1.7, 1.0, cabX + 0.37, 1.02, z, 0x86aee6);
    sec.box(0.05, 0.22, 0.04, cabX + 0.39, 1.05, z - 0.35, PAL.metalLight);
    sec.box(0.05, 0.22, 0.04, cabX + 0.39, 1.05, z + 0.35, PAL.metalLight);
  }
  sec.wall(
    cabX - 0.4,
    -d / 2 + 1.8,
    cabX + 0.4,
    -d / 2 + 2.4 + Math.min(5, Math.floor((d - 3) / 1.4)) * 1.35 - 0.6,
  );
  // Central workbench islands.
  const benchW = 2.5,
    benchD = 1.0;
  const cols = Math.max(1, Math.floor((w - 2.4) / (benchW + 1.3)));
  const rows = Math.max(2, Math.min(4, Math.floor((d - 4.6) / 2.9)));
  const startX = -((cols - 1) * (benchW + 1.3)) / 2 + 0.3;
  for (let r = 0; r < rows; r += 1) {
    const z = -d / 2 + 3.4 + r * ((d - 5.4) / Math.max(1, rows - 0.25));
    for (let c = 0; c < cols; c += 1) {
      const x = startX + c * (benchW + 1.3);
      // White worktop with dark cabinet base.
      sec.box(benchW, 0.06, benchD, x, 0.86, z, PAL.deskWhite);
      sec.box(benchW - 0.12, 0.8, benchD - 0.16, x, 0.42, z, 0x4c5054);
      sec.box(benchW - 0.4, 0.045, 0.02, x, 0.42, z + benchD / 2 - 0.07, 0x6a6f73);
      sec.wall(x - benchW / 2, z - benchD / 2, x + benchW / 2, z + benchD / 2);
      // Two stations per bench.
      for (const side of [-1, 1]) {
        const sx = x + side * benchW * 0.24;
        computer(sec, sx, 0.9, z + 0.06, 'n', { tower: false, screen: 0x9fd0e8 });
        // Oscilloscope with knobs.
        sec.box(0.44, 0.28, 0.3, sx + side * 0.06, 1.04, z + 0.28, 0x3d4246);
        sec.emissive(0.2, 0.14, 0.02, sx + side * 0.06 - 0.06, 1.06, z + 0.43, 0x86d7b4);
        for (let k = 0; k < 3; k += 1)
          sec.cyl(
            0.025,
            0.025,
            0.03,
            sx + side * 0.06 + 0.12,
            1.01 + k * 0.05,
            z + 0.44,
            PAL.metalLight,
            6,
            0,
            Math.PI / 2,
          );
        // Lab stool with blue seat.
        const stoolZ = z - 0.86;
        const stoolX = sx + side * 0.12;
        sec.cyl(0.19, 0.19, 0.06, stoolX, 0.62, stoolZ, PAL.chairBlue, 10);
        for (const lx of [-0.13, 0.13])
          for (const lz of [-0.13, 0.13]) {
            sec.box(0.035, 0.62, 0.035, stoolX + lx, 0.31, stoolZ + lz, PAL.metalLight);
          }
        sec.box(0.36, 0.03, 0.03, stoolX, 0.2, stoolZ, PAL.metalLight);
        sec.seat(stoolX, stoolZ, 0, 0.64);
        // Wiring on the bench.
        sec.box(0.5, 0.02, 0.02, sx - 0.1, 0.9, z + 0.44, PAL.dark);
      }
    }
  }
  potPlant(sec, w / 2 - 1.0, d / 2 - 1.0, 0.9);
  extinguisher(sec, -w / 2 + 0.35, d / 2 - 0.35);
  sec.light(0, 0, H - 0.8, 0xeef5ff, 42, Math.max(w, d) + 10);
  sec.light(-w * 0.25, d * 0.25, H - 0.8, 0xeef5ff, 24, Math.max(w, d) * 0.8);
}

/** Physics laboratory: dark-top benches, apparatus and apparatus shelves. */
export function physicsLab(sec: FloorWriter, a: RoomArgs): void {
  const w = a.w,
    d = a.d,
    H = a.H;
  roomShell(sec, {
    ...a,
    backWindows: 'none',
    sideWindows: true,
    wall: PAL.wallCream,
    floor: PAL.floorLab,
    ceiling: 0xcfcbc0,
  });
  floorGrid(sec, w, d, 1.0, 0xc4c0b4);
  ceilingLights(sec, w, d, H, {
    cols: Math.max(2, Math.round(w / 3.4)),
    rows: Math.max(2, Math.round(d / 3.6)),
    color: 0xf2f7ff,
  });
  const frontZ = -d / 2 + 0.24;
  whiteboard(sec, -w * 0.2, 1.8, frontZ + 0.05, Math.min(3.6, w * 0.36), 1.1);
  projectorScreen(sec, w * 0.17, 1.9, frontZ + 0.08, Math.min(2.6, w * 0.28), 1.4);
  sec.sign(
    ['PHYSICS LAB'],
    { cellW: 260, cellH: 64, bg: '#234a44', fg: '#f2f5f8', font: 34 },
    1.7,
    0.38,
    w * 0.34,
    2.55,
    frontZ + 0.06,
  );
  table(sec, 0, -d / 2 + 1.3, 2.2, 0.72, PAL.woodLight, { h: 0.82 });
  // Dark-top lab islands with optics rails and pendulum demonstrators.
  const benchW = 2.3,
    benchD = 0.95;
  const cols = Math.max(1, Math.floor((w - 2.4) / (benchW + 1.2)));
  const rows = Math.max(2, Math.min(4, Math.floor((d - 4.4) / 2.8)));
  const startX = -((cols - 1) * (benchW + 1.2)) / 2;
  for (let r = 0; r < rows; r += 1) {
    const z = -d / 2 + 3.3 + r * ((d - 5.2) / Math.max(1, rows - 0.25));
    for (let c = 0; c < cols; c += 1) {
      const x = startX + c * (benchW + 1.2);
      sec.box(benchW, 0.065, benchD, x, 0.84, z, PAL.counterTop);
      sec.box(benchW - 0.14, 0.8, benchD - 0.16, x, 0.42, z, PAL.deskGrey);
      sec.wall(x - benchW / 2, z - benchD / 2, x + benchW / 2, z + benchD / 2);
      // Optics rail with lenses.
      sec.box(1.3, 0.05, 0.08, x - 0.45, 0.9, z, PAL.metalLight);
      for (let k = 0; k < 4; k += 1) {
        sec.box(0.05, 0.22, 0.05, x - 0.95 + k * 0.34, 1.02, z, PAL.dark);
        sec.cyl(0.07, 0.07, 0.03, x - 0.95 + k * 0.34, 1.15, z, 0xa9d5e8, 8, 0, Math.PI / 2);
      }
      // Pendulum stand.
      sec.box(0.06, 0.7, 0.06, x + 0.75, 1.22, z - 0.15, PAL.dark);
      sec.box(0.3, 0.05, 0.3, x + 0.75, 0.89, z - 0.15, PAL.dark);
      sec.box(0.26, 0.04, 0.04, x + 0.75, 1.55, z - 0.15 + 0.09, PAL.metal);
      sec.sphere(0.075, x + 0.75, 1.42, z - 0.15 + 0.18, 0x8a9498);
      // Power supply box.
      sec.box(0.3, 0.18, 0.24, x + 0.15, 0.97, z + 0.22, 0x50575b);
      sec.emissive(0.08, 0.05, 0.01, x + 0.08, 1.0, z + 0.345, 0x7fe0b6);
      // Stools.
      for (const side of [-1, 1]) {
        const sx = x + side * 0.55;
        const sz = z - 0.85;
        sec.cyl(0.18, 0.18, 0.05, sx, 0.64, sz, PAL.chairGrey, 10);
        sec.cyl(0.04, 0.05, 0.62, sx, 0.31, sz, PAL.metalLight, 6);
        sec.cyl(0.2, 0.22, 0.03, sx, 0.02, sz, PAL.dark, 10);
        sec.seat(sx, sz, 0, 0.64);
      }
    }
  }
  // Apparatus shelves on the side wall.
  for (let i = 0; i < 3; i += 1) {
    const z = -d / 2 + 2.6 + i * 2.6;
    sec.box(0.5, 2.1, 2.3, w / 2 - 0.45, 1.05, z, PAL.woodDark);
    for (let k = 0; k < 4; k += 1) {
      const y = 0.5 + k * 0.46;
      sec.box(0.52, 0.04, 2.2, w / 2 - 0.45, y, z, PAL.woodLight);
      for (let j = 0; j < 4; j += 1) {
        sec.box(
          0.18,
          0.2 + (j % 2) * 0.08,
          0.24,
          w / 2 - 0.62,
          y + 0.13,
          z - 0.8 + j * 0.5,
          [0x8fb6cf, 0xb9c7cf, 0xd0a75a, 0x6f8f8b][(j + k) % 4],
        );
      }
    }
  }
  sec.wall(w / 2 - 0.75, -d / 2 + 1.4, w / 2, -d / 2 + 2.6 + 2 * 2.6 + 1.2);
  extinguisher(sec, -w / 2 + 0.35, d / 2 - 0.35);
  sec.light(0, 0, H - 0.5, 0xf2f7ff, 38, Math.max(w, d) + 10);
}

/** Research laboratory (Image 5): blue and white cabinets, black counters, shelves, sinks and lab stools. */
export function researchLab(sec: FloorWriter, a: RoomArgs): void {
  const w = a.w,
    d = a.d,
    H = a.H;
  roomShell(sec, {
    ...a,
    backWindows: 'none',
    sideWindows: true,
    wall: PAL.wallWhite,
    floor: PAL.floorLab,
    ceiling: PAL.ceiling,
  });
  floorGrid(sec, w, d, 0.9, 0xc9cdcb);
  // Suspended grid ceiling with long recessed fluorescent strips.
  ceilingGrid(sec, w, d, H, 1.0);
  for (let r = 0; r < Math.max(2, Math.round(d / 3.2)); r += 1) {
    for (let c = 0; c < Math.max(2, Math.round(w / 4.2)); c += 1) {
      const x = -w / 2 + ((c + 0.5) / Math.max(2, Math.round(w / 4.2))) * w;
      const z = -d / 2 + ((r + 0.5) / Math.max(2, Math.round(d / 3.2))) * d;
      sec.box(1.5, 0.05, 0.36, x, H - 0.06, z, PAL.metalLight);
      sec.emissive(1.4, 0.03, 0.26, x, H - 0.09, z, 0xf6fbff);
    }
  }
  const frontZ = -d / 2 + 0.24;
  sec.sign(
    a.name.toUpperCase(),
    { cellW: 340, cellH: 64, bg: '#24457a', fg: '#f4f7fb', font: 32 },
    2.2,
    0.42,
    0,
    2.65,
    frontZ + 0.06,
  );
  whiteboard(sec, 0, 1.8, frontZ + 0.05, Math.min(3.2, w * 0.3), 1.0);
  // Perimeter blue/white cabinet runs along the back and side walls.
  const runX = w / 2 - 1.4;
  for (let i = 0; i < Math.floor((w - 2.6) / 1.15); i += 1) {
    const x = -runX + i * 1.15;
    if (Math.abs(x) < 0.6) continue;
    const color = i % 2 === 0 ? PAL.labBlue : PAL.labCabinet;
    sec.box(1.05, 0.82, 0.62, x, 0.45, d / 2 - 0.42, color);
    sec.box(1.09, 0.05, 0.68, x, 0.88, d / 2 - 0.42, PAL.counterTop);
    sec.box(0.03, 0.18, 0.03, x - 0.36, 0.56, d / 2 - 0.74, PAL.metalLight);
    sec.box(0.03, 0.18, 0.03, x + 0.36, 0.56, d / 2 - 0.74, PAL.metalLight);
  }
  sec.wall(-runX - 0.6, d / 2 - 0.78, runX + 0.6, d / 2);
  // Wall shelves with glassware and boxes along the back wall.
  for (let s = 0; s < 2; s += 1) {
    const z = -d / 2 + 0.5 + s * 0.34;
    sec.box(w - 1.8, 0.05, 0.3, 0, 1.55 + s * 0.5, z, PAL.metalLight);
    for (let i = 0; i < Math.floor((w - 2.4) / 0.42); i += 1) {
      const x = -w / 2 + 1.3 + i * 0.42;
      const kind = (i + s) % 4;
      if (kind === 0) sec.cyl(0.06, 0.08, 0.28, x, 1.72 + s * 0.5, z, 0xa8cfe0, 8);
      else if (kind === 1) sec.cyl(0.09, 0.09, 0.2, x, 1.68 + s * 0.5, z, 0xd9b25f, 8);
      else if (kind === 2) sec.box(0.26, 0.24, 0.22, x, 1.7 + s * 0.5, z, 0xc7a67a);
      else sec.box(0.2, 0.18, 0.2, x, 1.67 + s * 0.5, z, 0x7e9b72);
    }
  }
  // Island benches: blue/white base, black countertop, central reagent shelf.
  const benchW = 3.2,
    benchD = 1.25;
  const cols = Math.max(1, Math.floor((w - 2.6) / (benchW + 1.5)));
  const rows = Math.max(1, Math.min(3, Math.floor((d - 4.6) / 3.2)));
  const startX = -((cols - 1) * (benchW + 1.5)) / 2;
  for (let r = 0; r < rows; r += 1) {
    const z = -d / 2 + 3.4 + r * ((d - 5.0) / Math.max(1, rows - 0.1));
    for (let c = 0; c < cols; c += 1) {
      const x = startX + c * (benchW + 1.5);
      // Base cabinets alternating blue and white doors.
      const doors = 6;
      for (let i = 0; i < doors; i += 1) {
        const dx = x - benchW / 2 + (benchW / doors) * (i + 0.5);
        const color = i % 2 === 0 ? PAL.labBlue : PAL.labCabinet;
        sec.box(benchW / doors - 0.05, 0.82, benchD - 0.1, dx, 0.46, z, color);
        sec.box(0.035, 0.2, 0.03, dx + (benchW / doors) * 0.28, 0.62, z + benchD / 2 - 0.02, PAL.metalLight);
        sec.box(0.035, 0.2, 0.03, dx - (benchW / doors) * 0.28, 0.62, z + benchD / 2 - 0.02, PAL.metalLight);
      }
      sec.box(benchW + 0.08, 0.07, benchD + 0.08, x, 0.91, z, PAL.counterTop);
      sec.box(benchW, 0.06, benchD - 0.2, x, 0.07, z, PAL.metal);
      sec.wall(x - benchW / 2, z - benchD / 2, x + benchW / 2, z + benchD / 2);
      // Central shelf spine.
      sec.box(benchW - 0.5, 0.05, 0.28, x, 2.12, z, PAL.labCabinet);
      sec.box(benchW - 0.5, 0.05, 0.28, x, 1.62, z, PAL.labCabinet);
      for (const px of [-benchW / 2 + 0.35, 0, benchW / 2 - 0.35])
        sec.box(0.06, 1.2, 0.06, x + px, 1.52, z, PAL.metalLight);
      // Glassware and reagent bottles on the shelf.
      for (let i = 0; i < 10; i += 1) {
        const gx = x - benchW / 2 + 0.5 + i * ((benchW - 1.0) / 9);
        const kind = i % 3;
        if (kind === 0) {
          sec.cyl(0.055, 0.075, 0.26, gx, 2.28, z, 0xa8cfe0, 8);
          sec.cyl(0.03, 0.03, 0.07, gx, 2.44, z, 0x86b6cc, 6);
        } else if (kind === 1) sec.cyl(0.08, 0.085, 0.2, gx, 2.25, z, 0xd9b25f, 8);
        else sec.box(0.24, 0.2, 0.2, gx, 2.25, z, 0xc7a67a);
      }
      // Sink at one end of the island.
      sec.box(0.5, 0.04, 0.42, x + benchW * 0.3, 0.94, z + 0.1, PAL.counterTop);
      sec.box(0.46, 0.2, 0.38, x + benchW * 0.3, 0.99, z + 0.1, PAL.steel);
      sec.box(0.4, 0.04, 0.32, x + benchW * 0.3, 1.0, z + 0.1, 0x757c80);
      sec.cyl(0.025, 0.025, 0.3, x + benchW * 0.3, 1.16, z - 0.14, PAL.metalLight, 6);
      // Instruments, reagent boxes and laptop on the counter.
      computer(sec, x - benchW * 0.26, 0.98, z - 0.1, 'n', { tower: false });
      sec.box(0.42, 0.3, 0.34, x - benchW * 0.02, 1.12, z - 0.2, 0x3e4449);
      sec.emissive(0.2, 0.12, 0.01, x - benchW * 0.02 - 0.05, 1.14, z - 0.02, 0x8dd9b8);
      sec.box(0.36, 0.22, 0.3, x + benchW * 0.14, 1.08, z + 0.2, 0xd8cfb8);
      // Lab stools with wooden round seats, steel pedestal and disc base.
      const stools = Math.max(3, Math.round(benchW / 0.95));
      for (let s = 0; s < stools; s += 1) {
        const sx = x - benchW / 2 + 0.45 + s * ((benchW - 0.9) / (stools - 1));
        const sz = z + benchD / 2 + 0.46;
        sec.cyl(0.19, 0.17, 0.07, sx, 0.68, sz, PAL.woodDark, 10);
        sec.cyl(0.035, 0.035, 0.64, sx, 0.34, sz, PAL.steel, 6);
        sec.cyl(0.22, 0.24, 0.04, sx, 0.02, sz, PAL.steel, 12);
        sec.box(0.36, 0.03, 0.05, sx, 0.24, sz, PAL.metalLight);
        sec.seat(sx, sz, Math.PI, 0.7);
      }
    }
  }
  extinguisher(sec, -w / 2 + 0.35, d / 2 - 0.4);
  sec.light(0, 0, H - 0.5, 0xf4f9ff, 46, Math.max(w, d) + 12);
  sec.light(-w * 0.22, d * 0.2, H - 0.5, 0xf4f9ff, 26, Math.max(w, d) * 0.8);
}

/** Utility: a plain store room. Its door opens like any other room door. */
export function restrictedRoom(sec: FloorWriter, a: RoomArgs): void {
  roomShell(sec, {
    ...a,
    backWindows: 'none',
    sideWindows: false,
    wall: PAL.wallGrey,
    floor: PAL.floorTile,
    doorOpen: false,
    ceiling: PAL.ceiling,
  });
}

/** Random helper export used by templates that need deterministic variation. */
export function ringColor(seed: number, palette: number[]): number {
  return palette[Math.floor(new Rng(seed).next() * palette.length) % palette.length];
}

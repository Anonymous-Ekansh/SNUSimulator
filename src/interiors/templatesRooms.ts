import type { FloorWriter } from './builder';
import {
  PAL,
  ceilingFan,
  ceilingGrid,
  ceilingLights,
  chair,
  computer,
  extinguisher,
  floorGrid,
  noticeBoard,
  potPlant,
  roomShell,
  table,
  wallClock,
  whiteboard,
  type RoomArgs,
} from './shell';

function wallSign(
  sec: FloorWriter,
  text: string,
  x: number,
  y: number,
  z: number,
  yaw: number,
  w: number,
  bg = '#1f2d3a',
  fg = '#f2ead8',
): void {
  sec.sign([text.toUpperCase()], { bg, fg, cellW: 380, cellH: 72, font: 38 }, w, w * 0.19, x, y, z, yaw);
}

/** Faculty / staff office: desk, computer, bookshelf, filing cabinet and visitor chairs. */
export function facultyOffice(sec: FloorWriter, a: RoomArgs): void {
  const w = a.w,
    d = a.d,
    H = a.H;
  roomShell(sec, {
    ...a,
    backWindows: 'pair',
    wall: PAL.wallCream,
    floor: PAL.floorTileLight,
    ceiling: PAL.ceiling,
    dado: PAL.wallWood,
  });
  ceilingGrid(sec, w, d, H, 1.2);
  ceilingLights(sec, w, d, H, {
    cols: Math.max(1, Math.round(w / 3.2)),
    rows: Math.max(1, Math.round(d / 3.4)),
    color: 0xfff6e6,
  });
  const frontZ = -d / 2 + 0.24;
  // Desk facing the room, placed toward the window side.
  const deskX = 0;
  const deskZ = -d / 2 + Math.min(2.4, d * 0.28);
  table(sec, deskX, deskZ, Math.min(1.9, w - 2.2), 0.78, PAL.woodLight, { h: 0.76 });
  computer(sec, deskX - 0.35, 0.79, deskZ - 0.05, 's', { tower: true });
  sec.box(0.3, 0.08, 0.22, deskX + 0.55, 0.82, deskZ - 0.08, PAL.paper);
  sec.box(0.34, 0.03, 0.24, deskX + 0.55, 0.87, deskZ - 0.08, 0x8a5a3c);
  chair(sec, deskX, deskZ - 0.95, 's', PAL.chairBlack, { seat: true });
  // Visitor chairs in front of the desk.
  chair(sec, deskX - 0.55, deskZ + 1.0, 'n', PAL.chairGrey, { seat: true });
  chair(sec, deskX + 0.55, deskZ + 1.0, 'n', PAL.chairGrey, { seat: true });
  // Bookshelf along the left wall, filing cabinet along the right wall.
  const shelfLen = Math.min(2.6, d - 4.2);
  if (shelfLen > 0.8) {
    bookshelfZ(sec, -w / 2 + 0.42, -d / 2 + 0.5 + shelfLen / 2, shelfLen, 2.05, a.seed);
    sec.box(0.62, 0.95, 0.62, w / 2 - 0.5, 0.475, d / 2 - Math.min(1.4, d * 0.2), 0x8b9296);
    sec.box(0.64, 0.04, 0.64, w / 2 - 0.5, 0.97, d / 2 - Math.min(1.4, d * 0.2), PAL.metal);
    sec.wall(
      w / 2 - 0.84,
      d / 2 - Math.min(1.4, d * 0.2) - 0.34,
      w / 2 - 0.16,
      d / 2 - Math.min(1.4, d * 0.2) + 0.34,
    );
  }
  noticeBoard(sec, -w / 2 + 1.35, 1.72, frontZ + 0.28, 1.1, 0.75, 0, a.seed);
  wallClock(sec, 0, 2.72, frontZ + 0.02);
  whiteboard(sec, w / 2 - 0.3, 1.7, d / 2 - Math.min(1.5, d * 0.22), 1.2, 0.85, Math.PI / 2);
  potPlant(sec, w / 2 - 0.75, -d / 2 + 0.8, 0.8);
  extinguisher(sec, -w / 2 + 0.3, d / 2 - 0.3);
  sec.light(0, 0, H - 0.4, 0xfff3e0, 22, Math.max(w, d) + 6);
}

function bookshelfZ(
  sec: FloorWriter,
  x: number,
  z: number,
  length: number,
  height: number,
  seed: number,
): void {
  const pal = [0x9d3b32, 0x2f6570, 0xcf9a3f, 0x3f6b50, 0x2d3e5c, 0xd9d2c2, 0x7a4c34, 0x8c4b62];
  let s = seed >>> 0 || 7;
  const rnd = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const depth = 0.42;
  const frame = 0x5c4030;
  sec.box(0.05, height, length, x - depth / 2 + 0.03, height / 2, z, frame);
  sec.box(depth, height, 0.06, x, height / 2, z - length / 2 + 0.03, frame);
  sec.box(depth, height, 0.06, x, height / 2, z + length / 2 - 0.03, frame);
  const shelves = Math.max(2, Math.floor(height / 0.44));
  for (let row = 0; row < shelves; row += 1) {
    const y = 0.36 + row * ((height - 0.42) / shelves);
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
  sec.wall(x - depth / 2, z - length / 2, x + depth / 2, z + length / 2);
}

/** PhD / research scholar shared workspace: desks, PCs, bookshelves and whiteboard. */
export function phdOffice(sec: FloorWriter, a: RoomArgs): void {
  const w = a.w,
    d = a.d,
    H = a.H;
  roomShell(sec, {
    ...a,
    backWindows: 'wide',
    wall: PAL.wallWhite,
    floor: PAL.floorTile,
    ceiling: PAL.ceiling,
  });
  ceilingGrid(sec, w, d, H, 1.2);
  ceilingLights(sec, w, d, H, {
    cols: Math.max(2, Math.round(w / 3.4)),
    rows: Math.max(1, Math.round(d / 3.4)),
  });
  const frontZ = -d / 2 + 0.24;
  whiteboard(sec, 0, 1.78, frontZ + 0.05, Math.min(3.4, w * 0.42), 1.05);
  wallSign(sec, 'Research Scholars', 0, 2.55, frontZ + 0.06, 0, Math.min(2.6, w * 0.36), '#2c4a3c');
  const deskW = 1.5,
    deskD = 0.7;
  const cols = Math.max(2, Math.floor((w - 2.0) / (deskW + 0.65)));
  const rows = 2;
  const startX = -((cols - 1) * (deskW + 0.65)) / 2;
  for (let r = 0; r < rows; r += 1) {
    const z = -d / 2 + 2.7 + r * Math.min(3.4, (d - 4.6) / 1.6);
    for (let c = 0; c < cols; c += 1) {
      const x = startX + c * (deskW + 0.65);
      table(sec, x, z, deskW, deskD, PAL.deskWhite, { h: 0.74, legHex: PAL.deskGrey });
      const facing = r === 0 ? 'n' : 'n';
      computer(sec, x, 0.77, z + 0.08, facing, { tower: false });
      chair(sec, x, z + 0.78, facing, PAL.chairGreen, { seat: true });
      // A few books and a desk lamp.
      sec.box(0.22, 0.05, 0.3, x - deskW * 0.32, 0.79, z - 0.1, [0x9d3b32, 0x2f6570, 0xcf9a3f][(c + r) % 3]);
      sec.cyl(0.07, 0.09, 0.24, x + deskW * 0.34, 0.9, z - 0.18, PAL.dark, 8);
    }
  }
  // Wall bookshelves on both sides.
  const shelfLen = Math.min(3.2, d - 4.6);
  if (shelfLen > 1) {
    bookshelfZ(sec, -w / 2 + 0.44, -d / 2 + 0.6 + shelfLen / 2 + 0.14, shelfLen, 2.05, a.seed);
    bookshelfZ(sec, w / 2 - 0.44, d / 2 - 1.0 - shelfLen / 2, shelfLen, 2.05, a.seed + 31);
  }
  // Lockers / filing cabinets beside the door.
  const lockX = w / 2 - 0.6;
  for (let i = 0; i < 2; i += 1) {
    sec.box(0.8, 1.9, 0.5, lockX, 0.95, d / 2 - 0.55 - i * 0.56, PAL.metalLight);
    sec.box(0.02, 0.12, 0.14, lockX - 0.41, 1.0, d / 2 - 0.55 - i * 0.56, PAL.dark);
  }
  sec.wall(lockX - 0.42, d / 2 - 1.7, lockX + 0.42, d / 2 - 0.24);
  potPlant(sec, -w / 2 + 0.85, d / 2 - 0.85, 0.9);
  extinguisher(sec, -w / 2 + 0.32, d / 2 - 0.3);
  sec.light(0, 0, H - 0.4, 0xfff4e4, 30, Math.max(w, d) + 8);
}

/** Academic / administrative office: reception counter, staff desks, filing and notice boards. */
export function adminOffice(sec: FloorWriter, a: RoomArgs): void {
  const w = a.w,
    d = a.d,
    H = a.H;
  roomShell(sec, {
    ...a,
    backWindows: 'wide',
    wall: PAL.wallWhite,
    floor: PAL.floorTileLight,
    ceiling: PAL.ceiling,
    dado: PAL.wallWood,
  });
  ceilingGrid(sec, w, d, H, 1.2);
  ceilingLights(sec, w, d, H, {
    cols: Math.max(2, Math.round(w / 3.2)),
    rows: Math.max(1, Math.round(d / 3.4)),
  });
  const frontZ = -d / 2 + 0.24;
  wallSign(sec, a.name, 0, 2.75, frontZ + 0.06, 0, Math.min(4.2, w * 0.5), '#234a44');
  // Glass-partitioned service counter just inside the door area.
  const counterW = Math.min(4.0, w - 2.4);
  const counterZ = d / 2 - 2.6;
  table(sec, 0, counterZ, counterW, 0.85, PAL.woodLight, { h: 1.04 });
  sec.box(counterW + 0.08, 0.08, 0.95, 0, 1.11, counterZ, PAL.deskTop);
  sec.box(counterW, 0.62, 0.6, 0, 0.72, counterZ, 0x7d5c40);
  sec.glass(counterW, 0.06, 0.02, 0, 1.32, counterZ - 0.3, 0xbfe0f0);
  sec.box(counterW, 0.05, 0.05, 0, 1.3, counterZ + 0.34, PAL.metalLight);
  // Staff desks with computers and chairs behind the counter.
  const deskW = Math.min(1.7, (w - 2.6) / 2);
  const rows = Math.max(1, Math.min(2, Math.floor((d - 5.6) / 2.7)));
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < 2; c += 1) {
      const x = (c === 0 ? -1 : 1) * (deskW / 2 + 0.35);
      const z = counterZ - 1.25 - r * 2.5;
      if (z < -d / 2 + 2.6) continue;
      table(sec, x, z, deskW, 0.72, PAL.deskWhite, { h: 0.74, legHex: PAL.deskGrey });
      if (a.variant === 'it') {
        computer(sec, x - 0.3, 0.77, z + 0.05, 's', { tower: true });
        computer(sec, x + 0.35, 0.77, z + 0.05, 's', { tower: false });
      } else {
        computer(sec, x, 0.77, z + 0.05, 's', { tower: true });
        sec.box(0.34, 0.06, 0.26, x + deskW * 0.28, 0.8, z - 0.1, PAL.paper);
      }
      chair(sec, x, z - 0.85, 's', PAL.chairBlack, { seat: true });
    }
  }
  // Visitor chairs along the left side.
  const visit = Math.max(2, Math.min(4, Math.floor((d - 5.4) / 0.9)));
  for (let i = 0; i < visit; i += 1) {
    chair(sec, -w / 2 + 1.1 + (i % 2) * 0.9, counterZ + 0.9 - Math.floor(i / 2) * 0.95, 'e', PAL.chairBlue, {
      seat: true,
    });
  }
  // Filing cabinets, printer and notice board.
  const cabCount = Math.max(1, Math.min(4, Math.floor((w - 3) / 0.95)));
  for (let i = 0; i < cabCount; i += 1) {
    const x = -w / 2 + 1.0 + i * 0.92;
    sec.box(0.82, 1.35, 0.58, x, 0.675, -d / 2 + 0.55, 0x9ba1a4);
    for (let k = 0; k < 3; k += 1) {
      sec.box(0.3, 0.03, 0.04, x, 0.35 + k * 0.38, -d / 2 + 0.86, PAL.dark);
    }
  }
  sec.wall(-w / 2 + 0.55, -d / 2 + 0.2, -w / 2 + 1.0 + cabCount * 0.92, -d / 2 + 0.9);
  noticeBoard(sec, w / 2 - 1.9, 1.7, frontZ + 0.3, 1.6, 0.9, 0, a.seed + 9);
  // Printer/copier.
  sec.box(0.8, 1.0, 0.62, w / 2 - 0.75, 0.5, d / 2 - 1.15, 0xd9d8d2);
  sec.box(0.6, 0.12, 0.42, w / 2 - 0.75, 1.05, d / 2 - 1.15, PAL.dark);
  sec.wall(w / 2 - 1.2, d / 2 - 1.5, w / 2 - 0.3, d / 2 - 0.8);
  potPlant(sec, w / 2 - 0.75, -d / 2 + 0.8, 0.85);
  extinguisher(sec, -w / 2 + 0.3, d / 2 - 0.3);
  sec.light(0, 0, H - 0.4, 0xfff4e4, 30, Math.max(w, d) + 8);
}

/** Large departmental office: Finance or IT department open office with cubicles. */
export function departmentOffice(sec: FloorWriter, a: RoomArgs): void {
  const w = a.w,
    d = a.d,
    H = a.H;
  const isIt = a.variant === 'it';
  roomShell(sec, {
    ...a,
    backWindows: 'wide',
    wall: PAL.wallWhite,
    floor: PAL.floorTile,
    ceiling: PAL.ceiling,
    sideWindows: true,
  });
  ceilingGrid(sec, w, d, H, 1.2);
  ceilingLights(sec, w, d, H, {
    cols: Math.max(2, Math.round(w / 3.4)),
    rows: Math.max(2, Math.round(d / 3.4)),
  });
  const frontZ = -d / 2 + 0.24;
  wallSign(
    sec,
    a.name,
    0,
    Math.min(H - 0.75, 3.1),
    frontZ + 0.06,
    0,
    Math.min(5.2, w * 0.42),
    isIt ? '#22385c' : '#234a44',
  );
  // Service counter near the door.
  const counterW = Math.min(4.4, w * 0.3);
  const counterZ = d / 2 - 2.8;
  table(sec, -w / 2 + counterW / 2 + 1.2, counterZ, counterW, 0.9, PAL.woodLight, { h: 1.04 });
  sec.box(counterW + 0.08, 0.08, 1.0, -w / 2 + counterW / 2 + 1.2, 1.11, counterZ, PAL.deskTop);
  sec.glass(counterW, 0.75, 0.03, -w / 2 + counterW / 2 + 1.2, 1.47, counterZ + 0.36, 0xbfe0f0);
  sec.box(counterW, 0.06, 0.06, -w / 2 + counterW / 2 + 1.2, 1.86, counterZ + 0.36, PAL.metalLight);
  // Cubicle workstations: two facing rows with low partitions.
  const deskW = 1.7,
    deskD = 0.72;
  const cols = Math.max(2, Math.floor((w - 3.2) / (deskW + 0.55)));
  const rows = Math.max(1, Math.min(3, Math.floor((d - 6.4) / 2.6)));
  const startX = -((cols - 1) * (deskW + 0.55)) / 2 + 0.4;
  for (let r = 0; r < rows; r += 1) {
    const z = -d / 2 + 2.9 + r * 2.55;
    for (let c = 0; c < cols; c += 1) {
      const x = startX + c * (deskW + 0.55);
      table(sec, x, z, deskW, deskD, PAL.deskWhite, { h: 0.74, legHex: PAL.deskGrey });
      computer(sec, x - 0.15, 0.77, z + 0.06, 'n', { tower: true });
      chair(sec, x, z + 0.8, 'n', isIt ? PAL.chairBlack : PAL.chairGrey, { seat: true });
      // Low cubicle divider.
      sec.box(deskW + 0.3, 0.42, 0.05, x, 1.18, z - 0.42, isIt ? 0x8aa3bd : 0xb9c9b6);
      sec.box(0.05, 0.42, deskD + 0.2, x - deskW / 2 - 0.14, 1.18, z, isIt ? 0x8aa3bd : 0xb9c9b6);
    }
  }
  // Finance: filing wall of cabinets. IT: server racks with indicator lights.
  if (isIt) {
    const racks = Math.max(2, Math.min(5, Math.floor((w - 4) / 1.25)));
    for (let i = 0; i < racks; i += 1) {
      const x = -w / 2 + 1.6 + i * 1.25;
      sec.box(1.05, 2.2, 0.85, x, 1.1, -d / 2 + 0.75, PAL.dark);
      for (let k = 0; k < 8; k += 1) {
        sec.emissive(
          0.05,
          0.03,
          0.01,
          x - 0.28,
          0.5 + k * 0.2,
          -d / 2 + 1.19,
          k % 3 === 0 ? 0xf0b24a : 0x54d38a,
        );
        sec.emissive(0.05, 0.03, 0.01, x - 0.15, 0.5 + k * 0.2, -d / 2 + 1.19, 0x4aa3e0);
      }
    }
    sec.wall(-w / 2 + 0.9, -d / 2 + 0.25, -w / 2 + 1.6 + racks * 1.25, -d / 2 + 1.25);
  } else {
    const cabs = Math.max(3, Math.min(8, Math.floor((w - 3) / 0.95)));
    for (let i = 0; i < cabs; i += 1) {
      const x = -w / 2 + 1.2 + i * 0.92;
      sec.box(0.84, 1.45, 0.6, x, 0.725, -d / 2 + 0.56, 0x9ba1a4);
      for (let k = 0; k < 3; k += 1) sec.box(0.3, 0.03, 0.04, x, 0.38 + k * 0.4, -d / 2 + 0.89, PAL.dark);
    }
    sec.wall(-w / 2 + 0.7, -d / 2 + 0.2, -w / 2 + 1.2 + cabs * 0.92, -d / 2 + 0.92);
  }
  noticeBoard(sec, w / 2 - 2.0, 1.72, d / 2 - 0.22, 1.8, 0.95, Math.PI, a.seed);
  potPlant(sec, w / 2 - 0.8, d / 2 - 0.85, 0.9);
  extinguisher(sec, -w / 2 + 0.32, d / 2 - 0.32);
  sec.light(0, 0, H - 0.4, 0xfff4e4, 40, Math.max(w, d) + 10);
  sec.light(w * 0.2, d * 0.2, H - 0.4, 0xfff4e4, 24, Math.max(w, d) * 0.8);
}

/** Hostel room: beds, study table, wardrobe, shelves, curtains, fan and light. */
export function hostelRoom(sec: FloorWriter, a: RoomArgs): void {
  const w = a.w,
    d = a.d,
    H = a.H;
  const shared = a.variant === 'shared';
  const accent = [PAL.wallCream, 0xefe6d4, 0xf0e9dd, 0xe8e2d2][a.seed % 4];
  roomShell(sec, {
    ...a,
    backWindows: 'pair',
    wall: accent,
    floor: PAL.floorTile,
    ceiling: PAL.ceiling,
    accent: PAL.wallWood,
    doorW: 1.0,
  });
  floorGrid(sec, w, d, 1.0, 0xc6c0b2);
  ceilingLights(sec, w, d, H, { cols: 1, rows: 1, color: 0xfff7e8 });
  ceilingFan(sec, 0, H, -0.4);

  // Pleated curtains on the back-wall windows under a timber pelmet.
  sec.box(w - 0.8, 0.14, 0.12, 0, 2.68, -d / 2 + 0.21, PAL.wallWoodDark);
  for (const side of [-1, 1]) {
    const cx = side * w * 0.32;
    sec.box(0.44, 0.025, 0.025, cx, 2.6, -d / 2 + 0.27, 0x5e5345);
    for (let f = 0; f < 5; f += 1) {
      sec.box(0.1, 2.1, 0.045 + (f % 2) * 0.03, cx - 0.2 + f * 0.1, 1.55, -d / 2 + 0.3, f % 2 ? 0x8a7c66 : 0x6f6352);
    }
  }
  // Framed print and a bedside shelf on the wall by the bed.
  sec.box(0.05, 0.64, 0.86, -w / 2 + 0.18, 1.86, -d / 2 + 1.7, PAL.woodDark);
  sec.box(0.03, 0.52, 0.72, -w / 2 + 0.205, 1.86, -d / 2 + 1.7, 0x7f9587);
  sec.box(0.22, 0.045, 0.56, -w / 2 + 0.26, 1.34, -d / 2 + 1.7, PAL.wood);

  const bedW = 0.98,
    bedL = 2.0;
  const makeBed = (x: number, blanket: number) => {
    // Frame and mattress.
    sec.box(bedW, 0.28, bedL, x, 0.18, -d / 2 + 0.26 + bedL / 2, PAL.woodDark);
    sec.cushion(bedW - 0.06, 0.18, bedL - 0.06, x, 0.41, -d / 2 + 0.26 + bedL / 2, PAL.mattress);
    sec.cushion(bedW - 0.1, 0.06, bedL * 0.62, x, 0.53, -d / 2 + 0.3 + bedL * 0.67, blanket);
    sec.cushion(0.62, 0.1, 0.36, x, 0.55, -d / 2 + 0.55, PAL.white);
    for (let i = 0; i < 3; i++) sec.box(0.84, 0.009, 0.024, x, 0.565, -d / 2 + 1.96 + i * 0.07, 0xe4d9be);
    sec.cushion(0.86, 0.078, 0.18, x, 0.58, -d / 2 + 1.08, 0xf3e7d2);
    // Headboard.
    sec.box(bedW, 0.72, 0.07, x, 0.56, -d / 2 + 0.28, PAL.wood);
    sec.wall(x - bedW / 2, -d / 2 + 0.22, x + bedW / 2, -d / 2 + 0.26 + bedL);
    const bedSeatZ = -d / 2 + 0.26 + bedL * 0.55;
    sec.seat(x, bedSeatZ, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0.52);
  };
  const makeDesk = (x: number, z: number, facing: 'n' | 's' | 'e' | 'w') => {
    table(sec, x, z, 1.1, 0.56, PAL.woodLight, { h: 0.74 });
    sec.box(0.3, 0.05, 0.24, x - 0.12, 0.79, z - 0.02, 0x2f6570);
    sec.box(0.26, 0.035, 0.2, x - 0.12, 0.835, z - 0.04, PAL.paper);
    // Desk lamp.
    sec.cyl(0.06, 0.08, 0.02, x + 0.35, 0.78, z - 0.14, PAL.dark, 8);
    sec.cyl(0.02, 0.02, 0.3, x + 0.35, 0.93, z - 0.14, PAL.dark, 6);
    sec.box(0.16, 0.05, 0.12, x + 0.32, 1.08, z - 0.1, PAL.dark);
    // Shelf above the desk.
    sec.box(1.0, 0.05, 0.26, x, 1.55, z - 0.18, PAL.wood);
    for (let i = 0; i < 4; i += 1) {
      sec.box(
        0.06 + (i % 2) * 0.04,
        0.24,
        0.18,
        x - 0.36 + i * 0.22,
        1.7,
        z - 0.18,
        [0x9d3b32, 0x2f6570, 0xcf9a3f, 0x3f6b50][i],
      );
    }
    const offset = { n: [0, 0.62], s: [0, -0.62], e: [-0.62, 0], w: [0.62, 0] }[facing];
    chair(sec, x + offset[0], z + offset[1], facing, PAL.chairGrey, { seat: true });
  };
  const makeWardrobe = (x: number, z: number) => {
    sec.box(1.05, 2.0, 0.56, x, 1.0, z, PAL.wardrobe);
    const front = z < 0 ? 1 : -1;
    for (const side of [-1, 1])
      sec.box(0.497, 1.87, 0.027, x + side * 0.257, 1.03, z + front * 0.284, 0xa47955);
    sec.box(0.018, 1.86, 0.03, x, 1.04, z + front * 0.28, 0x594333);
    sec.box(0.025, 0.3, 0.04, x - 0.07, 1.1, z + front * 0.315, PAL.metalLight);
    sec.box(0.025, 0.3, 0.04, x + 0.07, 1.1, z + front * 0.315, PAL.metalLight);
    sec.box(0.24, 0.9, 0.02, x + 0.28, 1.45, z + front * 0.31, 0xb9cacc);
    sec.wall(x - 0.55, z - 0.3, x + 0.55, z + 0.3);
  };
  if (!shared) {
    makeBed(-w / 2 + 0.75, a.seed % 2 ? PAL.blanket : PAL.blanketAlt);
    makeDesk(w / 2 - 0.85, -d / 2 + 0.72, 'w');
    makeWardrobe(w / 2 - 0.72, d / 2 - 0.62);
    // Rug and notice board.
    sec.box(Math.min(1.6, w - 1.8), 0.012, 1.1, 0.15, 0.01, d / 2 - 1.65, 0x9c6a58);
    noticeBoard(sec, -w / 2 + 0.12, 1.72, -0.2, 0.9, 0.65, Math.PI / 2, a.seed);
  } else {
    makeBed(-w / 2 + 0.72, PAL.blanket);
    makeBed(w / 2 - 0.72, PAL.blanketAlt);
    makeDesk(w / 2 - 0.82, d / 2 - 1.3, 'w');
    makeDesk(-w / 2 + 0.82, d / 2 - 1.3, 'e');
    makeWardrobe(0, -d / 2 + 0.6);
  }
  // Electrical outlet plate near the desk, dustbin and a wall clock.
  sec.box(0.18, 0.1, 0.02, w / 2 - 0.16, 1.1, d / 2 - 1.1, PAL.white);
  sec.cyl(0.14, 0.11, 0.32, w / 2 - 0.36, 0.16, d / 2 - 1.92, 0x6f7478, 8);
  wallClock(sec, 0, 2.55, d / 2 - 0.2);
  sec.light(0, 0, H - 0.35, 0xfff5e2, 16, 10);
}

/** Hostel washroom: tiled walls, sinks, mirrors and closed cubicles. */
export function washroom(sec: FloorWriter, a: RoomArgs): void {
  const w = a.w,
    d = a.d,
    H = a.H;
  roomShell(sec, {
    ...a,
    backWindows: 'none',
    wall: 0xe2e8e8,
    floor: 0xcfd8da,
    ceiling: PAL.ceiling,
    noSign: false,
  });
  floorGrid(sec, w, d, 0.6, 0xbac6c8);
  // Wall tile lines.
  for (let y = 0.6; y < H; y += 0.6) {
    sec.box(w - 0.3, 0.02, 0.02, 0, y, -d / 2 + 0.15, 0xb7c4c6);
    sec.box(0.02, 0.02, d - 0.3, -w / 2 + 0.15, y, 0, 0xb7c4c6);
    sec.box(0.02, 0.02, d - 0.3, w / 2 - 0.15, y, 0, 0xb7c4c6);
  }
  // Sinks and mirrors along the back wall.
  const sinks = Math.max(2, Math.min(4, Math.floor((w - 1.6) / 1.15)));
  for (let i = 0; i < sinks; i += 1) {
    const x = -w / 2 + 1.0 + i * ((w - 2.0) / Math.max(1, sinks - 1));
    sec.box(0.56, 0.18, 0.44, x, 0.84, -d / 2 + 0.36, PAL.white);
    sec.box(0.42, 0.03, 0.3, x, 0.93, -d / 2 + 0.36, 0x8c969a);
    sec.cyl(0.02, 0.02, 0.22, x, 1.02, -d / 2 + 0.2, PAL.metalLight, 6);
    sec.box(0.6, 0.8, 0.03, x, 1.65, -d / 2 + 0.18, PAL.metal);
    sec.emissive(0.52, 0.72, 0.015, x, 1.65, -d / 2 + 0.2, 0xc7dce4);
  }
  sec.wall(-w / 2 + 0.4, -d / 2 + 0.15, w / 2 - 0.4, -d / 2 + 0.62);
  // Cubicle row along one side wall with closed dark-green doors.
  const stalls = Math.max(2, Math.min(4, Math.floor((d - 2.4) / 1.25)));
  for (let i = 0; i < stalls; i += 1) {
    const z = -d / 2 + 1.9 + i * 1.2;
    sec.box(1.3, 2.0, 0.06, w / 2 - 0.75, 1.0, z - 0.58, 0xc4cccd);
    sec.box(0.06, 2.0, 1.18, w / 2 - 1.4, 1.0, z, 0xc4cccd);
    sec.box(0.05, 1.95, 0.86, w / 2 - 1.9 + 0.92, 1.0, z, 0x4d6a58);
    sec.box(0.03, 0.18, 0.05, w / 2 - 1.0, 1.0, z - 0.28, PAL.metalLight);
    sec.wall(w / 2 - 1.45, z - 0.62, w / 2 - 0.1, z + 0.62);
  }
  // Hand dryer, bin and bench.
  sec.box(0.3, 0.34, 0.2, -w / 2 + 0.28, 1.25, d / 2 - 1.6, PAL.metalLight);
  sec.cyl(0.16, 0.13, 0.36, -w / 2 + 0.55, 0.18, d / 2 - 0.6, 0x6f7478, 8);
  sec.box(1.6, 0.06, 0.4, -w / 2 + 2.0, 0.45, d / 2 - 0.6, PAL.wood);
  sec.light(0, 0, H - 0.35, 0xeef8ff, 22, Math.max(w, d) + 4);
}

/** Hostel common room: sofas, TV, coffee table, notice board and vending machine. */
export function commonRoom(sec: FloorWriter, a: RoomArgs): void {
  const w = a.w,
    d = a.d,
    H = a.H;
  roomShell(sec, {
    ...a,
    backWindows: 'wide',
    wall: PAL.wallCream,
    floor: PAL.floorWoodLight as number,
    ceiling: PAL.ceiling,
  });
  ceilingLights(sec, w, d, H, {
    cols: Math.max(2, Math.round(w / 3.4)),
    rows: Math.max(1, Math.round(d / 3.6)),
    color: 0xfff4e0,
  });
  // TV wall unit on the back wall.
  const tvZ = -d / 2 + 0.3;
  sec.box(2.2, 1.3, 0.5, 0, 0.65, tvZ + 0.25, PAL.woodDark);
  sec.box(1.8, 1.05, 0.08, 0, 1.85, tvZ + 0.1, PAL.black);
  sec.emissive(1.66, 0.92, 0.02, 0, 1.85, tvZ + 0.15, 0x5fa3c4);
  sec.wall(-1.15, tvZ, 1.15, tvZ + 0.55);
  // Sofas facing the TV.
  const sofaZ = Math.min(d / 2 - 2.6, 1.5);
  for (const sx of [-Math.min(2.1, w / 4), Math.min(2.1, w / 4)]) {
    sec.box(2.0, 0.42, 0.85, sx, 0.25, sofaZ + 1.1, 0x546a7a);
    sec.box(2.0, 0.55, 0.24, sx, 0.68, sofaZ + 1.44, 0x546a7a);
    sec.box(0.22, 0.5, 0.85, sx - 1.0, 0.56, sofaZ + 1.1, 0x4a5f6e);
    sec.box(0.22, 0.5, 0.85, sx + 1.0, 0.56, sofaZ + 1.1, 0x4a5f6e);
    for (const cx of [-0.5, 0.5]) sec.box(0.86, 0.14, 0.7, sx + cx, 0.48, sofaZ + 1.05, 0x8fa3b2);
    sec.wall(sx - 1.12, sofaZ + 0.65, sx + 1.12, sofaZ + 1.56);
    sec.seat(sx, sofaZ + 0.92, Math.PI, 0.52);
  }
  table(sec, 0, sofaZ + 0.25, Math.min(2.2, w - 2.1), 0.7, PAL.woodLight, { h: 0.42 });
  // Bean bags / chairs around the coffee table.
  chair(sec, -Math.min(3.4, w / 2 - 1.0), sofaZ + 0.3, 'e', PAL.chairGreen, { seat: true });
  chair(sec, Math.min(3.4, w / 2 - 1.0), sofaZ + 0.3, 'w', PAL.chairGreen, { seat: true });
  // Vending machine and notice board near the door.
  sec.box(0.9, 1.9, 0.7, w / 2 - 0.8, 0.95, -d / 2 + 0.85, 0x2f3b45);
  sec.emissive(0.4, 1.3, 0.02, w / 2 - 0.95, 1.05, -d / 2 + 1.22, 0xd7ecf5);
  sec.wall(w / 2 - 1.3, -d / 2 + 0.4, w / 2 - 0.3, -d / 2 + 1.25);
  noticeBoard(sec, -w / 2 + 0.18, 1.65, 0.0, 1.4, 0.9, Math.PI / 2, a.seed);
  potPlant(sec, -w / 2 + 0.8, d / 2 - 0.9, 0.9);
  sec.light(0, 0, H - 0.4, 0xfff2dc, 26, Math.max(w, d) + 6);
}

/** Small lobby-side reading or departmental meeting room. */
export function meetingRoom(sec: FloorWriter, a: RoomArgs): void {
  const w = a.w,
    d = a.d,
    H = a.H;
  roomShell(sec, {
    ...a,
    backWindows: 'wide',
    wall: PAL.wallWhite,
    floor: PAL.floorTileLight,
    ceiling: PAL.ceiling,
  });
  ceilingLights(sec, w, d, H, {
    cols: Math.max(2, Math.round(w / 3.4)),
    rows: Math.max(1, Math.round(d / 3.6)),
  });
  const tw = Math.min(4.2, w - 3.0);
  const td = Math.min(1.5, d - 4.0);
  table(sec, 0, -d / 2 + 1.0 + Math.min(d * 0.42, 3.2), tw, td, PAL.woodLight, { h: 0.76 });
  const tz = -d / 2 + 1.0 + Math.min(d * 0.42, 3.2);
  const perSide = Math.max(2, Math.floor(tw / 0.9));
  for (let i = 0; i < perSide; i += 1) {
    const x = -tw / 2 + (tw / perSide) * (i + 0.5);
    chair(sec, x, tz + td / 2 + 0.35, 'n', PAL.chairBlack, { seat: true });
    chair(sec, x, tz - td / 2 - 0.35, 's', PAL.chairBlack, { seat: true });
  }
  whiteboard(sec, 0, 1.75, -d / 2 + 0.28, Math.min(3.2, w * 0.5), 1.0);
  potPlant(sec, w / 2 - 0.8, d / 2 - 0.9, 0.85);
  sec.light(0, 0, H - 0.4, 0xfff4e4, 24, Math.max(w, d) + 6);
}

/** Shared meeting-room name sign helper (used by hand-built plans). */
export function nameSign(
  sec: FloorWriter,
  text: string,
  x: number,
  y: number,
  z: number,
  yaw: number,
  w: number,
  bg = '#1f2d3a',
  fg = '#f2ead8',
): void {
  wallSign(sec, text, x, y, z, yaw, w, bg, fg);
}

export function placeDesk(
  sec: FloorWriter,
  x: number,
  z: number,
  w: number,
  d: number,
  facing: 'n' | 's' | 'e' | 'w',
): void {
  table(sec, x, z, w, d, PAL.deskWhite, { h: 0.74, legHex: PAL.deskGrey });
  computer(sec, x, 0.77, z, facing, { tower: true });
}

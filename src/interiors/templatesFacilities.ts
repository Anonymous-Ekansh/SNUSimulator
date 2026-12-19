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
  podium,
  potPlant,
  projectorScreen,
  roomShell,
  table,
  whiteboard,
  windowPanel,
  type RoomArgs,
} from './shell';

/** G Block auditorium (Image 4): stage, black curtains, screen, truss lighting and tiered navy seating. */
export function auditorium(sec: FloorWriter, a: RoomArgs): void {
  const w = a.w,
    d = a.d,
    H = a.H;
  roomShell(sec, {
    ...a,
    doorX: 0,
    doorW: 2.0,
    doorOpen: true,
    backWindows: 'none',
    sideWindows: false,
    wall: 0x3d2f25,
    floor: 0x3a3330,
    ceiling: 0x2c2a28,
    dado: undefined,
  });
  // Wood wall panelling and sconces on the side walls.
  for (const side of [-1, 1]) {
    for (let z = -d / 2 + 1.2; z < d / 2 - 1.0; z += 2.4) {
      sec.box(0.06, 2.6, 1.9, side * (w / 2 - 0.18), 1.55, z, 0x5a4231);
      sec.box(0.1, 0.26, 0.4, side * (w / 2 - 0.24), 2.15, z, 0x2a2724);
      sec.emissive(0.05, 0.14, 0.26, side * (w / 2 - 0.3), 2.15, z, 0xffe0a6);
    }
  }
  // Acoustic fabric panels and timber battens above the wood dado.
  for (const side of [-1, 1]) {
    const wallX = side * (w / 2 - 0.2);
    for (let z = -d / 2 + 2.2; z < d / 2 - 2.2; z += 2.4) {
      sec.box(0.07, 1.5, 1.5, wallX, 3.65, z, z % 4.8 > 2 ? 0x2f3c40 : 0x3a2f29);
      sec.box(0.1, 0.09, 1.62, wallX - side * 0.01, 4.45, z, 0x1f2426);
      sec.box(0.1, 0.09, 1.62, wallX - side * 0.01, 2.85, z, 0x1f2426);
    }
    // Vertical timber battens between the acoustic panels.
    for (let z = -d / 2 + 1.0; z < d / 2 - 1.0; z += 0.66) {
      sec.box(0.055, 1.5, 0.16, side * (w / 2 - 0.17), 3.65, z, 0x4b372a);
    }
  }
  // Stage platform, apron and access steps.
  const stageZ0 = -d / 2 + 0.24;
  const stageDepth = Math.max(3.4, Math.min(4.4, d * 0.3));
  const stageW = w - 2.4;
  const stageH = 0.66;
  const stageFront = stageZ0 + stageDepth;
  const stageCz = stageZ0 + stageDepth / 2;
  sec.box(stageW, stageH, stageDepth, 0, stageH / 2, stageCz, 0x5a3d28);
  sec.box(stageW - 0.2, 0.05, stageDepth - 0.16, 0, stageH + 0.025, stageCz, PAL.stageWood);
  sec.box(stageW + 0.16, 0.16, 0.16, 0, stageH - 0.08, stageFront, 0x2b211a);
  sec.platform(-stageW / 2, stageZ0, stageW / 2, stageFront, stageH);
  // Centre steps (two shallow risers).
  for (let s = 0; s < 2; s += 1) {
    const h = (stageH / 3) * (2 - s);
    const depth = 0.36;
    const z = stageFront + 0.18 + s * depth;
    sec.box(2.2, h, depth, 0, h / 2, z, 0x5a3d28);
    sec.platform(-1.1, z - depth / 2, 1.1, z + depth / 2, h);
  }
  // Back and side curtains.
  const curtainBack = stageZ0 + 0.26;
  for (let i = 0; i < Math.floor(stageW / 0.46); i += 1) {
    const x = -stageW / 2 + 0.25 + i * 0.46;
    for (const dir of [-1, 1])
      sec.box(
        0.285,
        H - stageH - 0.35,
        0.055,
        x + dir * 0.115,
        stageH + (H - stageH - 0.35) / 2,
        curtainBack,
        dir < 0 ? 0x16181c : 0x28272c,
        dir * 0.58,
      );
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k += 1) {
      sec.box(
        0.42,
        H - stageH - 0.3,
        0.38,
        side * (stageW / 2 - 0.3 - k * 0.38),
        stageH + (H - stageH - 0.3) / 2,
        stageZ0 + 1.1 + k * 0.2,
        k % 2 ? 0x191b1f : 0x22252a,
      );
    }
  }
  sec.box(stageW, 0.62, 0.3, 0, H - 0.52, stageZ0 + 0.62, 0x17191c);
  // Central projection screen.
  const screenW = Math.min(6.4, stageW * 0.44);
  const screenH = Math.min(2.45, H - stageH - 1.15);
  const screenY = stageH + 0.45 + screenH / 2;
  sec.box(screenW + 0.2, screenH + 0.2, 0.08, 0, screenY, stageZ0 + 0.52, PAL.black);
  sec.sign(
    ['SHIV NADAR UNIVERSITY', 'G  1 0 0'],
    { bg: '#193337', fg: '#f6ead1', cellW: 640, cellH: 264, font: 45 },
    screenW,
    screenH,
    0,
    screenY,
    stageZ0 + 0.58,
  );
  for (let i = 0; i < 7; i++) {
    const z = stageFront + 0.6 + i * 1.04;
    sec.box(w - 1.6, 0.09, 0.87, 0, H - 0.15, z, i % 2 ? 0x514442 : 0x463b37);
    if (i % 2 === 0) sec.emissive(w - 2, 0.028, 0.035, 0, H - 0.205, z + 0.39, 0xffdbab);
  }
  sec.box(screenW + 0.4, 0.12, 0.16, 0, screenY + screenH / 2 + 0.16, stageZ0 + 0.55, 0x1c1e21);
  // Lighting truss with spotlights, and speakers flanking the stage.
  const trussZ = stageZ0 + 1.4;
  const trussY = H - 0.78;
  sec.box(stageW - 0.8, 0.12, 0.12, 0, trussY, trussZ, 0x3d4246);
  sec.box(stageW - 0.8, 0.1, 0.1, 0, trussY - 0.34, trussZ, 0x3d4246);
  for (let i = 0; i < Math.floor((stageW - 1.2) / 1.8); i += 1) {
    const x = -(stageW - 1.2) / 2 + 0.6 + i * 1.8;
    sec.box(0.05, 0.36, 0.05, x, trussY - 0.17, trussZ, 0x3d4246);
    sec.cyl(0.1, 0.13, 0.26, x + 0.3, trussY - 0.44, trussZ, 0x24272a, 8);
    sec.emissive(0.14, 0.02, 0.14, x + 0.3, trussY - 0.58, trussZ, 0xfff0c0);
    sec.box(0.04, H - trussY - 0.2, 0.04, x - 0.5, (H + trussY) / 2 + 0.05, trussZ, 0x3d4246);
  }
  for (const side of [-1, 1]) {
    sec.box(0.62, 0.92, 0.5, side * (stageW / 2 - 0.55), stageH + 1.55, stageFront - 0.55, 0x1e2124);
    sec.cyl(
      0.17,
      0.17,
      0.05,
      side * (stageW / 2 - 0.55),
      stageH + 1.55,
      stageFront - 0.29,
      0x33383c,
      10,
      0,
      Math.PI / 2,
    );
    sec.box(0.08, 0.4, 0.08, side * (stageW / 2 - 0.55), stageH + 0.75, stageFront - 0.55, 0x2a2d30);
  }
  podium(sec, -stageW * 0.24, stageZ0 + 2.1, 0xa87c50, 0, stageH + 0.05);
  sec.box(1.9, 0.06, 2.4, 0, stageH + 0.06, stageFront - 1.3, 0x6f5338, 0);
  // Seating tiers rising toward the back (+z).
  const seatLeft = -w / 2 + 2.3;
  const seatRight = w / 2 - 2.3;
  const seatW = seatRight - seatLeft;
  const rowStart = stageFront + 1.55;
  const rowEnd = d / 2 - 1.35;
  const rows = Math.max(3, Math.min(8, Math.floor((rowEnd - rowStart) / 0.98)));
  const tierDepth = Math.min(1.0, (rowEnd - rowStart) / rows);
  const rise = 0.15;
  for (let r = 0; r < rows; r += 1) {
    const h = (r + 1) * rise;
    const z0 = rowStart + r * tierDepth;
    const zc = z0 + tierDepth / 2;

    for (const dir of [-1, 1]) {
      const x = (dir * (seatRight + 0.84)) / 2;
      const width = seatRight - 0.64;
      sec.box(width, h, tierDepth, x, h / 2, zc, 0x403a36);
      sec.box(width, 0.032, tierDepth, x, h + 0.016, zc, 0x353030);
      sec.emissive(0.025, 0.036, 0.28, dir * 0.727, h * 0.5, zc, 0xffce87);
      sec.platform(x - width / 2, z0, x + width / 2, z0 + tierDepth, h);
    }
    // Row of navy auditorium seats.
    const count = Math.max(4, Math.floor(seatW / 0.64));
    const pitch = seatW / count;
    for (let c = 0; c < count; c += 1) {
      const x = seatLeft + (c + 0.5) * pitch;
      if (Math.abs(x) < 0.94) continue;
      sec.contact(x, zc, 0.84, 0.88, h + 0.05);
      sec.box(0.07, 0.08, 0.48, x + 0.265, h + 0.625, zc, 0x694835);
      sec.box(0.055, 0.5, 0.08, x + 0.265, h + 0.33, zc, 0x25262b);
      sec.cushion(0.46, 0.1, 0.46, x, h + 0.41, zc - 0.02, PAL.auditoriumSeat);
      sec.cushion(0.46, 0.6, 0.09, x, h + 0.72, zc + 0.2, PAL.auditoriumSeat);
      sec.box(0.46, 0.08, 0.1, x, h + 1.0, zc + 0.2, 0x1d2a3d);
      sec.box(0.06, 0.38, 0.06, x - 0.21, h + 0.19, zc - 0.02, 0x1a1c1f);
      sec.box(0.06, 0.38, 0.06, x + 0.21, h + 0.19, zc - 0.02, 0x1a1c1f);
      sec.seat(x, zc - 0.12, Math.PI, h + 0.46);
      // Aisle step light every few seats.
      if (c === 0 || c === count - 1)
        sec.emissive(0.16, 0.04, 0.05, x, h + 0.06, zc + tierDepth / 2 - 0.08, 0xffd9a0);
    }
  }
  // Side aisle step lights.
  for (const x of [seatLeft - 0.9, seatRight + 0.9]) {
    for (let r = 0; r < rows; r += 1)
      sec.emissive(0.18, 0.03, 0.06, x, 0.025, rowStart + r * tierDepth, 0xe8c48a);
  }
  // Exit signs on the back wall.
  for (const x of [-w / 2 + 1.3, w / 2 - 1.3]) {
    sec.box(0.54, 0.22, 0.06, x, 2.75, d / 2 - 0.22, 0x1e6b44);
    sec.sign(
      'EXIT',
      { bg: '#1f7a4d', fg: '#f2fff4', cellW: 90, cellH: 40, font: 24 },
      0.5,
      0.2,
      x,
      2.75,
      d / 2 - 0.19,
      Math.PI,
    );
  }
  // Ceiling downlights.
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < Math.max(2, Math.round(w / 4.5)); c += 1) {
      const x = -w / 2 + ((c + 0.5) / Math.max(2, Math.round(w / 4.5))) * w;
      const z = -d / 2 + ((r + 0.5) / 4) * d;
      sec.emissive(0.16, 0.03, 0.16, x, H - 0.03, z, 0xffe9c4);
    }
  }
  sec.light(0, -d * 0.2, H - 0.8, 0xffe4bc, 46, Math.max(w, d) * 1.1);
  sec.light(0, d * 0.25, H - 0.8, 0xffe4bc, 26, Math.max(w, d) * 0.9);
  extinguisher(sec, -w / 2 + 0.4, d / 2 - 0.5);
}

/** Dining hall (DH1–DH3): steel roof trusses, pendant lamps, long tables, blue chairs and serving counters. */
export function diningHall(sec: FloorWriter, a: RoomArgs): void {
  const w = a.w,
    d = a.d,
    H = a.H;
  const numeral = a.variant ?? 'I';
  roomShell(sec, {
    ...a,
    doorW: 2.0,
    doorOpen: true,
    backWindows: 'none',
    sideWindows: false,
    wall: PAL.wallCream,
    floor: PAL.floorTileLight,
    ceiling: 0xd8d5cc,
    dado: 0xb39468,
  });
  floorGrid(sec, w, d, 1.8, 0xc1bcb0);
  // Timber slat feature wall above the serving counter.
  for (let x = -w / 2 + 0.5; x < w / 2 - 0.4; x += 0.24) {
    sec.box(0.11, 2.5, 0.07, x, H - 1.95, -d / 2 + 0.25, Math.round(x / 0.24) % 2 ? 0x9d7c54 : 0x8a6b47);
  }
  sec.box(w - 0.8, 0.12, 0.12, 0, H - 0.72, -d / 2 + 0.3, 0x6f5338);
  // High clerestory windows on both side walls.
  for (const side of [-1, 1]) {
    for (let z = -d / 2 + 3.0; z < d / 2 - 2.5; z += 4.2) {
      sec.box(0.06, 1.9, 2.6, side * (w / 2 - 0.18), H - 2.2, z, PAL.glassFrame);
      sec.emissive(0.03, 1.7, 2.4, side * (w / 2 - 0.22), H - 2.2, z, PAL.glassPane);
    }
  }
  // Steel roof trusses across the hall.
  const trussY = H - 0.5;
  for (let z = -d / 2 + 2.4; z < d / 2 - 1.5; z += 4.4) {
    sec.box(w - 0.6, 0.16, 0.16, 0, trussY, z, 0xbcbdb8);
    sec.box(w - 0.6, 0.12, 0.12, 0, H - 0.16, z, 0xbcbdb8);
    for (let x = -w / 2 + 1.4; x < w / 2 - 1.0; x += 2.3) {
      sec.box(0.09, 0.42, 0.09, x, trussY + 0.16, z, 0xc6c7c2);
      sec.box(0.06, 0.76, 0.06, x + 1.15, (trussY + H) / 2, z, 0xcbccc7, 0);
    }
  }
  // Skylight strips.
  for (const x of [-w * 0.18, w * 0.18]) {
    sec.emissive(w * 0.12, 0.04, d * 0.7, x, H - 0.05, 0, 0xe6f1f4);
  }
  // Rows of pendant dome lamps.
  const lampCols = Math.max(3, Math.floor((w - 4) / 3.4));
  const lampRows = Math.max(2, Math.floor((d - 6) / 3.4));
  for (let r = 0; r < lampRows; r += 1) {
    for (let c = 0; c < lampCols; c += 1) {
      const x = -((lampCols - 1) * 3.4) / 2 + c * 3.4;
      const z = -d / 2 + 3.4 + r * 3.4;
      sec.cyl(0.02, 0.02, 1.2, x, H - 1.1, z, 0x55595c, 5);
      sec.cyl(0.1, 0.42, 0.42, x, H - 1.85, z, 0xbfc2c3, 12);
      sec.emissive(0.26, 0.03, 0.26, x, H - 2.07, z, 0xfff2d2);
      const pl: { x: number; z: number; y: number; c: number; i: number; di: number } = {
        x,
        z,
        y: H - 2.05,
        c: 0xffedcc,
        i: 12,
        di: 12,
      };
      if (r === 0) sec.light(pl.x, pl.z, pl.y, pl.c, 14, 16);
    }
  }
  // Serving counter along the back wall.
  const counterW = Math.min(w * 0.64, 26);
  const counterZ = -d / 2 + 2.2;
  sec.box(counterW, 1.02, 1.1, 0, 0.51, counterZ, 0xb4b9ba);
  sec.box(counterW + 0.2, 0.1, 1.3, 0, 1.06, counterZ, 0xd9dad6);
  sec.box(counterW, 0.7, 0.06, 0, 0.72, counterZ + 0.58, PAL.steel);
  sec.glass(counterW, 0.72, 0.03, 0, 1.52, counterZ + 0.1, 0xcfe6f1);
  sec.box(counterW, 0.08, 0.1, 0, 1.9, counterZ + 0.1, PAL.metalLight);
  for (let i = 0; i < 10; i += 1) {
    const x = -counterW / 2 + 1.2 + i * ((counterW - 2.4) / 9);
    sec.box(1.0, 0.12, 0.62, x, 1.15, counterZ + 0.1, 0xd9d9d4);
    sec.box(
      0.9,
      0.06,
      0.52,
      x,
      1.22,
      counterZ + 0.1,
      [0xc47a35, 0x7d9b4d, 0xb84b3e, 0xd9b25f, 0x8a6a4a][i % 5],
    );
    sec.box(0.16, 0.5, 0.16, x + 0.52, 1.42, counterZ + 0.58, 0x9ba1a4);
  }
  sec.wall(-counterW / 2 - 0.1, counterZ - 0.7, counterW / 2 + 0.1, counterZ + 0.72);
  sec.sign(
    ['DINING HALL ' + numeral],
    { bg: '#234a44', fg: '#f4eedc', cellW: 420, cellH: 80, font: 40 },
    3.4,
    0.62,
    0,
    H - 1.15,
    -d / 2 + 0.3,
    0,
  );
  for (let i = 0; i < 4; i += 1) {
    const x = -counterW / 2 + 2.4 + i * ((counterW - 4.8) / 3);
    sec.emissive(1.5, 0.5, 0.06, x, 2.7, -d / 2 + 0.32, [0x4a6b52, 0x5a4a3a, 0x3f5c6b, 0x6b5a2f][i]);
  }
  // Long dining tables with blue chairs.
  const tableW = 2.5,
    tableD = 0.86;
  const cols = 2 * Math.max(1, Math.floor((w - 3.6) / 7));
  const rows = Math.max(2, Math.min(6, Math.floor((d - 8.2) / 2.3)));
  const startX = -((cols - 1) * 3.5) / 2;
  for (let r = 0; r < rows; r += 1) {
    const z = -d / 2 + 5.6 + r * ((d - 7.6) / Math.max(1, rows - 0.15));
    for (let c = 0; c < cols; c += 1) {
      const x = startX + c * 3.5 + (c < cols / 2 ? -0.7 : 0.7);
      table(sec, x, z, tableW, tableD, PAL.deskTop, { h: 0.75, legHex: PAL.steel });
      // Trays, glasses and a steel water jug on the tabletops.
      if ((r + c) % 2 === 0) {
        for (const off of [-0.72, 0.1, 0.78]) {
          sec.box(0.36, 0.022, 0.27, x + off, 0.795, z, [0x8fa5aa, 0x9aa3a5, 0x7d989b][Math.round(off * 3 + 2) % 3]);
          sec.cyl(0.032, 0.028, 0.11, x + off + 0.09, 0.86, z + 0.02, 0xbfd3d8, 7);
        }
      }
      for (const side of [-1, 1]) {
        const count = 4;
        for (let k = 0; k < count; k += 1) {
          const cx = x - tableW / 2 + (tableW / count) * (k + 0.5) + (side === 1 ? 0.12 : -0.12);
          const cz = z + side * (tableD / 2 + 0.34);
          chair(sec, cx, cz, side < 0 ? 's' : 'n', PAL.chairBlue, { seat: true });
        }
      }
    }
  }
  // Hand-wash counter and bins near the door side.
  sec.box(2.0, 0.86, 0.6, w / 2 - 2.2, 0.43, d / 2 - 1.5, PAL.steel);
  sec.box(2.1, 0.08, 0.68, w / 2 - 2.2, 0.9, d / 2 - 1.5, 0xd3d7d8);
  for (const dx of [-0.7, 0, 0.7]) {
    sec.box(0.42, 0.08, 0.34, w / 2 - 2.2 + dx, 0.95, d / 2 - 1.5, 0x8b9599);
    sec.cyl(0.02, 0.02, 0.22, w / 2 - 2.2 + dx, 1.04, d / 2 - 1.76, PAL.metalLight, 6);
  }
  sec.wall(w / 2 - 3.3, d / 2 - 1.86, w / 2 - 1.1, d / 2 - 1.14);
  for (let i = 0; i < 3; i += 1) {
    sec.cyl(0.18, 0.15, 0.55, -w / 2 + 1.0 + i * 5.6, 0.28, d / 2 - 0.55, i % 2 ? 0x4d7a4e : 0x3d6484, 8);
  }
  extinguisher(sec, -w / 2 + 0.35, d / 2 - 0.35);
  sec.light(0, 0, H - 2.2, 0xffefd4, 32, Math.max(w, d) * 0.9);
  sec.light(0, d * 0.25, H - 2.2, 0xffefd4, 26, Math.max(w, d) * 0.8);
}

/** Food court / canteen (UAC / SARC, CnD, AnB): outlets, yellow chairs, grey tables and pendant lamps. */
export function canteen(sec: FloorWriter, a: RoomArgs): void {
  const w = a.w,
    d = a.d,
    H = a.H;
  const outlets = a.variant === 'uac'
    ? ['QUENCH', "ANNA’S CAFE"]
    : a.variant === 'small'
      ? ['MONGINIS', 'NAVEEN TEA', 'SURYA BEVERAGES', 'ONE RAMA CAFE', 'KATHI ROLL']
      : ['COFFEE', 'BOWLS', 'TANDOOR', 'TEA', 'SHAKES', 'SNACKS'];
  const colors = [0x2f7a5a, 0x2d6f8f, 0xa8572f, 0x7a4b8a, 0xb08a2f, 0x3f716b];
  roomShell(sec, {
    ...a,
    doorW: 2.0,
    doorOpen: true,
    backWindows: 'none',
    sideWindows: a.variant === 'uac',
    wall: PAL.white,
    floor: 0xe3dfd6,
    ceiling: 0xe9e7e1,
    dado: undefined,
  });
  floorGrid(sec, w, d, 1.5, 0xcdc8bc);
  if (a.variant === 'uac') {
    sec.box(w - 0.4, 0.16, 0.08, 0, 3.05, d / 2 - 0.12, 0x263d4b);
    sec.box(w - 0.4, 0.08, 0.09, 0, 3.18, d / 2 - 0.11, 0xc7a45f);
    for (const side of [-1, 1]) {
      sec.box(0.12, 2.7, d - 1.4, side * (w / 2 - 0.18), 2.65, 0, 0x33434a);
      sec.box(0.035, 2.7, d - 1.4, side * (w / 2 - 0.1), 2.65, 0, 0xc6a45f);
    }
  }
  // Recessed ceiling panels in grey-blue, with round pendant lamps.
  const panelCols = Math.max(2, Math.round(w / 11));
  const panelRows = Math.max(2, Math.round(d / 10));
  for (let r = 0; r < panelRows; r += 1) {
    for (let c = 0; c < panelCols; c += 1) {
      const x = -w / 2 + ((c + 0.5) / panelCols) * w;
      const z = -d / 2 + ((r + 0.3) / panelRows) * d;
      if (r === 0) continue;
      const panelColor = a.variant === 'uac'
        ? (c % 5 === 0 ? 0x25394b : c % 4 === 0 ? 0xb6974d : 0x66747a)
        : 0x5c7d88;
      sec.box((w / panelCols) * 0.42, 0.1, (d / panelRows) * 0.34, x, H - 0.08, z, panelColor);
      sec.box((w / panelCols) * 0.36, 0.02, (d / panelRows) * 0.28, x, H - 0.135, z, a.variant === 'uac' ? 0xe4dfd4 : 0x7c9aa3);
    }
  }
  const lampCols = Math.max(3, Math.floor(w / 6));
  const lampRows = Math.max(2, Math.floor(d / 6));
  for (let r = 0; r < lampRows; r += 1) {
    for (let c = 0; c < lampCols; c += 1) {
      const x = -w / 2 + ((c + 0.5) / lampCols) * w;
      const z = -d / 2 + ((r + 0.5) / lampRows) * d;
      sec.cyl(0.02, 0.02, 0.5, x, H - 0.45, z, PAL.dark, 5);
      if (a.variant === 'uac') {
        sec.cyl(0.035, 0.035, 0.46, x, H - 0.52, z, 0x373633, 8);
        sec.cyl(0.48, 0.62, 0.28, x, H - 0.82, z, 0x373633, 16);
        sec.emissive(0.68, 0.025, 0.68, x, H - 0.98, z, 0xffedcf);
      } else {
        sec.cyl(0.32, 0.42, 0.2, x, H - 0.78, z, 0xd9dad6, 12);
        sec.emissive(0.56, 0.03, 0.56, x, H - 0.89, z, 0xfff3d8);
      }
    }
  }
  // Brick-clad structural columns.
  const colGap = a.variant === 'uac' ? 8 : 10;
  for (let x = -w / 2 + colGap; x < w / 2 - 2; x += colGap) {
    for (const z of [-d / 2 + d * 0.36, d / 2 - d * 0.3]) {
      sec.box(0.7, H, 0.7, x, H / 2, z, a.variant === 'uac' ? 0x39434a : PAL.brick);
      sec.wall(x - 0.38, z - 0.38, x + 0.38, z + 0.38);
    }
  }
  // Food outlets along the back wall.
  const outletW = Math.min(5.2, (w - 4) / outlets.length);
  const startX = -((outlets.length - 1) * outletW) / 2;
  if (a.variant !== 'uac') for (let i = 0; i < outlets.length; i += 1) {
    const x = startX + i * outletW;
    const color = colors[i % colors.length];
    // Counter, kitchen recess and menu board.
    sec.box(outletW - 0.3, 1.02, 1.0, x, 0.51, -d / 2 + 0.9, 0x6b5a4a);
    sec.box(outletW - 0.2, 0.1, 1.1, x, 1.06, -d / 2 + 0.9, PAL.deskTop);
    sec.box(outletW - 0.3, 2.0, 0.12, x, 1.9, -d / 2 + 0.36, 0x2c3033);
    sec.box(outletW - 0.5, 0.9, 0.1, x, 2.55, -d / 2 + 0.42, 0x353b3f);
    sec.emissive(outletW - 0.7, 0.68, 0.04, x, 2.55, -d / 2 + 0.48, 0x4f8f96);
    sec.sign(
      outlets[i],
      { bg: '#' + color.toString(16).padStart(6, '0'), fg: '#f7f4ea', cellW: 260, cellH: 56, font: 25 },
      Math.min(2.6, outletW - 0.7),
      0.44,
      x,
      3.32,
      -d / 2 + 0.5,
      0,
    );
    // Display case with trays.
    sec.glass(outletW - 0.6, 0.48, 0.5, x, 1.4, -d / 2 + 1.0, 0xcfe6f1);
    sec.box(outletW - 0.6, 0.05, 0.55, x, 1.16, -d / 2 + 1.0, PAL.metalLight);
    for (let k = 0; k < 4; k += 1) {
      sec.box(
        0.34,
        0.08,
        0.3,
        x - outletW * 0.3 + k * (outletW * 0.2),
        1.24,
        -d / 2 + 1.0,
        [0xd9a441, 0xc4533c, 0x7a9b58, 0xe0c27a][k],
      );
    }
    sec.wall(x - outletW / 2 + 0.1, -d / 2 + 0.34, x + outletW / 2 - 0.1, -d / 2 + 1.44);
  }
  if (a.variant !== 'uac') sec.sign(
    ['FOOD COURT'],
    { bg: '#20303c', fg: '#f4eedc', cellW: 360, cellH: 76, font: 40 },
    2.8,
    0.56,
    0,
    3.85,
    -d / 2 + 0.5,
    0,
  );
  // Tables with yellow chairs.
  const cols = Math.max(2, Math.floor((w - 3.2) / 3.9));
  const rows = Math.max(2, Math.floor((d - 6.4) / 2.6));
  const tx0 = -((cols - 1) * 3.9) / 2;
  for (let r = 0; r < rows; r += 1) {
    const z = -d / 2 + 4.8 + r * ((d - 6.8) / Math.max(1, rows - 0.25));
    for (let c = 0; c < cols; c += 1) {
      const x = tx0 + c * 3.9;
      if (Math.abs(x) < 1.5) continue;
      table(sec, x, z, 1.7, 0.82, PAL.deskTop, { h: 0.74, legHex: PAL.metalLight });
      for (const side of [-1, 1]) {
        for (let k = 0; k < 2; k += 1) {
          const chairColor = a.variant === 'uac'
            ? [0x193c85, 0x214b9a, 0x23636a, 0xb9a84f][(r + c + k) % 4]
            : PAL.chairYellow;
          chair(sec, x - 0.42 + k * 0.84, z + side * (0.41 + 0.34), side < 0 ? 's' : 'n', chairColor, {
            seat: true,
          });
        }
      }
    }
  }
  // Bins, planters and ceiling service lights.
  for (let i = 0; i < 3; i += 1)
    sec.cyl(0.2, 0.17, 0.62, -w / 2 + 1.2 + i * 7.5, 0.31, d / 2 - 0.65, i % 2 ? 0x4d7a4e : 0x3d6484, 8);
  potPlant(sec, w / 2 - 1.0, d / 2 - 1.0, 1.0);
  extinguisher(sec, -w / 2 + 0.35, d / 2 - 0.35);
  sec.light(0, 0, H - 1.1, 0xfff0d8, 40, Math.max(w, d) * 0.8);
  sec.light(0, d * 0.25, H - 1.1, 0xfff0d8, 28, Math.max(w, d) * 0.7);
  sec.light(-w * 0.25, 0, H - 1.1, 0xfff0d8, 22, Math.max(w, d) * 0.6);
}

/** Indoor Sports Complex and gym (Image 7): gym floor, red ceiling panels, equipment and indoor courts. */
export function sportsHall(sec: FloorWriter, a: RoomArgs): void {
  const w = a.w,
    d = a.d,
    H = a.H;
  roomShell(sec, {
    ...a,
    doorW: 2.0,
    doorOpen: true,
    backWindows: 'none',
    sideWindows: false,
    wall: PAL.white,
    floor: PAL.floorWoodLight,
    ceiling: 0x34383b,
    dado: undefined,
  });
  // Timber floor plank lines and court zone.
  for (let gx = -w / 2 + 2; gx < w / 2 - 1; gx += 2.4) sec.box(0.025, 0.012, d - 0.5, gx, 0.008, 0, 0xb98d5f);
  for (let gz = -d / 2 + 2; gz < d / 2 - 1; gz += 2.4) sec.box(w - 0.5, 0.012, 0.025, 0, 0.008, gz, 0xb98d5f);
  // Sports court on the +x half with painted lines.
  const courtX = w * 0.2;
  const courtW = Math.min(w * 0.42, 34);
  const courtD = Math.min(d - 10, 40);
  sec.box(courtW, 0.02, courtD, courtX, 0.014, 0, 0x4f8a6a);
  sec.box(courtW - 2, 0.022, courtD - 2, courtX, 0.016, 0, 0x5d9a78);
  const lineHex = 0xf1efe6;
  sec.box(courtW - 2, 0.012, 0.12, courtX, 0.028, -courtD / 2 + 1, lineHex);
  sec.box(courtW - 2, 0.012, 0.12, courtX, 0.028, courtD / 2 - 1, lineHex);
  sec.box(0.12, 0.012, courtD - 2, courtX - courtW / 2 + 1, 0.028, 0, lineHex);
  sec.box(0.12, 0.012, courtD - 2, courtX + courtW / 2 - 1, 0.028, 0, lineHex);
  sec.box(0.1, 0.012, courtD - 2, courtX, 0.028, 0, lineHex);
  // Badminton nets across the court.
  for (const nz of [-courtD * 0.24, courtD * 0.24]) {
    sec.box(courtW - 2, 0.02, 0.05, courtX, 1.52, nz, 0xe9e9e3);
    for (const px of [courtX - courtW / 2 + 1, courtX + courtW / 2 - 1]) {
      sec.box(0.08, 1.6, 0.08, px, 0.8, nz, PAL.dark);
    }
    sec.glass(courtW - 2, 1.0, 0.02, courtX, 1.0, nz, 0xdde4e6);
  }
  // White columns and red ceiling panels with round lights.
  const colXs: number[] = [];
  for (let x = -w / 2 + 9; x < w / 2 - 4; x += 14) colXs.push(x);
  for (const x of colXs) {
    for (const z of [-d * 0.24, d * 0.24]) {
      sec.box(0.72, H, 0.72, x, H / 2, z, 0xf0efe8);
      sec.wall(x - 0.4, z - 0.4, x + 0.4, z + 0.4);
      sec.emissive(0.1, 0.14, 0.1, x - 0.31, 1.65, z - 0.31, 0x9fe3a8);
    }
  }
  const panelCols = Math.max(4, Math.round(w / 5.4));
  const panelRows = Math.max(3, Math.round(d / 6.2));
  for (let r = 0; r < panelRows; r += 1) {
    for (let c = 0; c < panelCols; c += 1) {
      const x = -w / 2 + ((c + 0.5) / panelCols) * w;
      const z = -d / 2 + ((r + 0.5) / panelRows) * d;
      sec.box(2.4, 0.16, 1.8, x, H - 0.22, z, PAL.ceilingRed);
      for (const lx of [-0.7, 0.7]) {
        sec.cyl(0.17, 0.17, 0.04, x + lx, H - 0.32, z, 0xfff4dc, 10);
        sec.emissive(0.26, 0.03, 0.26, x + lx, H - 0.35, z, 0xfff4dc);
      }
      sec.cyl(0.18, 0.18, 0.06, x, H - 0.33, z + 0.45, 0xf2f1eb, 10);
    }
  }
  // Exposed ducts.
  for (const z of [-d * 0.32, d * 0.32]) {
    sec.box(w - 3, 0.5, 0.7, 0, H - 0.55, z, 0xbfc3c5);
    for (let x = -w / 2 + 6; x < w / 2 - 4; x += 9) sec.box(0.7, 0.5, 0.74, x, H - 0.55, z, 0x8f9699);
  }
  // Gym zone on the -x half: rubber mats and equipment.
  const gymX = -w * 0.24;
  sec.box(Math.min(w * 0.36, 32), 0.014, Math.min(d - 8, 34), gymX, 0.01, 2, 0x3c4144);
  // Mirrors along the back wall of the gym.
  for (let i = 0; i < 4; i += 1) {
    const x = gymX - 8 + i * 5.2;
    sec.box(4.6, 2.3, 0.06, x, 1.6, -d / 2 + 0.3, PAL.metal);
    sec.emissive(4.4, 2.1, 0.02, x, 1.6, -d / 2 + 0.34, 0xcfe0e6);
  }
  sec.sign(
    ['GYM & FITNESS'],
    { bg: '#8f2f36', fg: '#f7f1e4', cellW: 300, cellH: 64, font: 34 },
    2.4,
    0.46,
    gymX,
    3.3,
    -d / 2 + 0.32,
    0,
  );
  const equip = (x: number, z: number, type: number) => {
    if (type === 0) {
      // Treadmill.
      sec.box(0.9, 0.16, 1.9, x, 0.13, z, 0x3a3f42);
      sec.box(0.8, 0.03, 1.6, x, 0.235, z - 0.05, 0x23272a);
      for (const sx of [-0.42, 0.42]) sec.box(0.06, 1.15, 0.06, x + sx, 0.72, z - 0.82, PAL.metalLight);
      sec.box(0.94, 0.3, 0.12, x, 1.3, z - 0.86, 0x30353a);
      sec.emissive(0.34, 0.16, 0.02, x, 1.32, z - 0.79, 0x7ac7c0);
      sec.wall(x - 0.5, z - 1.0, x + 0.5, z + 1.0);
    } else if (type === 1) {
      // Weight bench with rack.
      sec.box(0.42, 0.1, 1.5, x, 0.44, z, 0x2c3033);
      sec.box(0.4, 0.08, 1.4, x, 0.52, z, 0x3f6468);
      for (const cz of [-0.55, 0.55]) sec.box(0.12, 0.38, 0.1, x, 0.19, z + cz, PAL.dark);
      for (const sx of [-0.55, 0.55]) {
        sec.box(0.08, 1.3, 0.08, x + sx, 0.65, z - 0.5, 0x41474b);
        sec.box(0.08, 0.08, 0.4, x + sx, 0.02, z - 0.5, 0x41474b);
      }
      sec.cyl(0.035, 0.035, 1.6, x, 1.05, z - 0.5, PAL.metalLight, 8, 0, Math.PI / 2);
      for (const sx of [-0.62, 0.62])
        sec.cyl(0.22, 0.22, 0.08, x + sx, 1.05, z - 0.5, 0xcfc23a, 12, 0, Math.PI / 2);
      sec.wall(x - 0.6, z - 0.75, x + 0.6, z + 0.75);
    } else if (type === 2) {
      // Dumbbell rack.
      sec.box(1.8, 0.1, 0.5, x, 0.42, z, 0x33383b);
      sec.box(1.8, 0.1, 0.5, x, 0.84, z - 0.14, 0x33383b);
      for (const sx of [-0.85, 0.85]) sec.box(0.1, 0.9, 0.5, x + sx, 0.45, z, 0x3e4447);
      for (let k = 0; k < 5; k += 1) {
        for (const row of [0.5, 0.92]) {
          sec.cyl(
            0.08,
            0.08,
            0.12,
            x - 0.68 + k * 0.34,
            row + 0.05,
            z - (row > 0.6 ? 0.14 : 0),
            PAL.dark,
            8,
            Math.PI / 2,
          );
        }
      }
      sec.wall(x - 0.95, z - 0.32, x + 0.95, z + 0.32);
    } else {
      // Cable machine tower.
      sec.box(0.9, 2.2, 0.8, x, 1.1, z, 0x363c40);
      sec.box(0.12, 1.6, 0.12, x + 0.55, 1.0, z, PAL.metalLight);
      sec.cyl(0.035, 0.035, 1.0, x + 0.55, 1.75, z, PAL.metalLight, 6, 0, Math.PI / 2);
      sec.box(0.5, 0.08, 0.45, x + 0.2, 0.5, z, 0x23272a);
      sec.wall(x - 0.5, z - 0.45, x + 0.5, z + 0.45);
    }
  };
  for (let i = 0; i < 4; i += 1) {
    equip(gymX - 10 + i * 3.0, -d / 2 + 6.5, 1);
    equip(gymX - 10 + i * 3.0, -d / 2 + 10.2, 0);
  }
  for (let i = 0; i < 3; i += 1) {
    equip(gymX - 10 + i * 3.6, 3.5, 2);
    equip(gymX - 8.5 + i * 4.0, 9.0, 3);
  }
  // Bench for resting and stretching mats.
  for (let i = 0; i < 3; i += 1) {
    const bx = gymX - 9 + i * 4.4;
    const bz = d / 2 - 4.2;
    sec.box(1.9, 0.1, 0.45, bx, 0.46, bz, PAL.woodLight);
    for (const dx of [-0.8, 0.8]) sec.box(0.08, 0.42, 0.4, bx + dx, 0.21, bz, PAL.metal);
    sec.wall(bx - 0.95, bz - 0.24, bx + 0.95, bz + 0.24);
    sec.seat(bx, bz, 0, 0.52);
  }
  for (let i = 0; i < 4; i += 1)
    sec.box(1.2, 0.02, 1.8, gymX + 8 + (i % 2) * 1.6, 0.02, +d * 0.34 + Math.floor(i / 2) * 2.2, 0x2f3437);
  extinguisher(sec, -w / 2 + 0.35, d / 2 - 0.35);
  sec.light(gymX, 2, H - 1.2, 0xfff0d8, 44, Math.max(w, d) * 1.1);
  sec.light(courtX, 0, H - 1.2, 0xfff4e4, 40, Math.max(w, d) * 1.1);
}

/** Campus shop, pharmacy or convenience store. */
export function shop(sec: FloorWriter, a: RoomArgs): void {
  const w = a.w,
    d = a.d,
    H = a.H;
  const pharmacy = a.variant === 'pharmacy';
  roomShell(sec, {
    ...a,
    backWindows: 'pair',
    wall: pharmacy ? 0xeef1ee : PAL.wallWhite,
    floor: PAL.floorTileLight,
    ceiling: PAL.ceiling,
    dado: undefined,
  });
  ceilingGrid(sec, w, d, H, 1.2);
  ceilingLights(sec, w, d, H, {
    cols: Math.max(2, Math.round(w / 3.2)),
    rows: Math.max(1, Math.round(d / 3.4)),
    color: 0xf8fbff,
  });
  // Sign board on the back wall.
  sec.sign(
    [a.name.toUpperCase()],
    { bg: pharmacy ? '#1f6b4a' : '#22456b', fg: '#f6f2e6', cellW: 360, cellH: 72, font: 36 },
    Math.min(3.4, w - 2),
    0.62,
    0,
    2.6,
    -d / 2 + 0.28,
    0,
  );
  // Checkout counter near the entrance.
  const counterW = Math.min(2.6, w - 3.2);
  const counterZ = d / 2 - 2.4;
  table(sec, 0, counterZ, counterW, 0.7, PAL.deskWhite, { h: 1.0 });
  sec.box(counterW + 0.08, 0.08, 0.8, 0, 1.06, counterZ, PAL.deskTop);
  sec.box(0.38, 0.3, 0.34, counterW * 0.28, 1.25, counterZ, PAL.dark);
  sec.emissive(0.24, 0.14, 0.02, counterW * 0.28, 1.28, counterZ + 0.18, 0x86d7b4);
  sec.box(counterW, 0.72, 0.56, 0, 0.6, counterZ, pharmacy ? PAL.white : PAL.woodLight);
  // Gondola shelves with products.
  const shelfLen = Math.min(3.2, d - 5.6);
  if (shelfLen > 1) {
    const rows = Math.max(1, Math.min(3, Math.floor((w - 3.2) / 2.1)));
    for (let i = 0; i < rows; i += 1) {
      const x = -((rows - 1) * 2.1) / 2 + i * 2.1;
      const z = -d / 2 + 1.0 + shelfLen / 2 + 0.4;
      sec.box(1.3, 1.65, shelfLen, x, 0.825, z, 0xe6e3dc);
      for (let level = 0; level < 4; level += 1) {
        const y = 0.35 + level * 0.36;
        sec.box(1.32, 0.035, shelfLen, x, y, z, PAL.metalLight);
        for (let k = 0; k < Math.floor(shelfLen / 0.34); k += 1) {
          for (const side of [-1, 1]) {
            const pz = z - shelfLen / 2 + 0.2 + k * 0.34;
            const hex = [0xcf9a3f, 0x3f7c9e, 0xc4533c, 0x6a9b5a, 0xd9d2c2, 0x7a4c8a, 0x3f6b50][
              (k + level * 2 + i) % 7
            ];
            sec.box(0.1, 0.24, 0.24, x + side * 0.64, y + 0.14, pz, hex);
          }
        }
      }
      sec.wall(x - 0.74, z - shelfLen / 2, x + 0.74, z + shelfLen / 2);
    }
  }
  // Glass-door fridge along the side wall with drinks.
  const fridgeZ = Math.min(d / 2 - 1.6, 0.5);
  sec.box(0.8, 2.0, 2.6, w / 2 - 0.65, 1.0, fridgeZ, 0xdfe3e4);
  sec.emissive(0.04, 1.7, 2.3, w / 2 - 1.07, 1.05, fridgeZ, 0xd9edf5);
  for (let k = 0; k < 4; k += 1) {
    for (let j = 0; j < 5; j += 1) {
      sec.box(
        0.12,
        0.26,
        0.1,
        w / 2 - 1.08,
        0.5 + k * 0.38,
        fridgeZ - 0.95 + j * 0.46,
        [0xc4533c, 0x3f7c9e, 0x6a9b5a, 0xd9a441][(j + k) % 4],
      );
    }
  }
  sec.wall(w / 2 - 1.1, fridgeZ - 1.35, w / 2 - 0.2, fridgeZ + 1.35);
  potPlant(sec, -w / 2 + 0.8, -d / 2 + 0.8, 0.8);
  extinguisher(sec, -w / 2 + 0.32, d / 2 - 0.32);
  sec.light(0, 0, H - 0.4, 0xf6fbff, 24, Math.max(w, d) + 6);
}

/** Library reading hall / stacks (estimated furnishings): pale-green study dividers, green and black chairs and book stacks. */
export function libraryFloor(sec: FloorWriter, a: RoomArgs): void {
  const w = a.w,
    d = a.d,
    H = a.H;
  const variant = a.variant ?? 'reading';
  const ground = variant === 'main';
  // Only the perimeter has a wall. The opposite edge faces the common aisle.
  const wt = 0.16;
  sec.box(w, 0.14, d, 0, -0.07, 0, 0x8a8f8d);
  sec.box(w, 0.14, d, 0, H + 0.07, 0, PAL.ceiling);
  sec.box(w, H, wt, 0, H / 2, -d / 2 + wt / 2, PAL.wallCream);
  sec.wall(-w / 2, -d / 2, w / 2, -d / 2 + wt);
  const count = Math.max(1, Math.floor((w - 1.6) / 2.7));
  const spacing = (w - 1.8) / count;
  for (let i = 0; i < count; i++) {
    windowPanel(sec, (i - (count - 1) / 2) * spacing, 1.68, -d / 2 + wt + 0.03,
      Math.min(1.9, spacing - 0.7), 1.55);
  }
  // Floor: dark carpet with a light walkway band through the centre.
  sec.box(w - 0.4, 0.012, 2.6, 0, 0.012, 0, 0xd8d2c2);
  sec.box(w - 0.4, 0.012, 0.8, 0, 0.014, 0, 0x9a8b6e);
  ceilingGrid(sec, w, d, H, 1.25);
  ceilingLights(sec, w, d, H, {
    cols: Math.max(3, Math.round(w / 4.0)),
    rows: Math.max(2, Math.round(d / 4.4)),
    color: 0xfff8ec,
    longAxis: 'x',
  });
  // Timber ceiling beams between the light rows and a perimeter cornice.
  const lightRows = Math.max(2, Math.round(d / 4.4));
  for (let r = 1; r < lightRows; r += 1) {
    const bz = -d / 2 + (r / lightRows) * d;
    sec.box(w - 1.0, 0.28, 0.22, 0, H - 0.14, bz, 0x94754f);
    sec.box(w - 1.0, 0.08, 0.32, 0, H - 0.31, bz, 0x7b5f40);
  }
  sec.box(w - 0.5, 0.18, 0.16, 0, H - 0.09, -d / 2 + 0.24, 0xd2c5ad);
  // Pilasters between the windows, timber rail and skirting on the end wall.
  const bayCount = count;
  for (let i = 0; i <= bayCount; i += 1) {
    const px = (i - bayCount / 2) * spacing;
    if (Math.abs(px) > w / 2 - 0.7) continue;
    sec.box(0.34, H, 0.13, px, H / 2, -d / 2 + wt + 0.065, 0xdccbb0);
    sec.box(0.42, 0.9, 0.15, px, 0.45, -d / 2 + wt + 0.075, 0xb08f66);
    sec.box(0.42, 0.16, 0.17, px, H - 0.1, -d / 2 + wt + 0.085, 0xc6b596);
  }
  sec.box(w - 0.5, 0.07, 0.08, 0, 0.88, -d / 2 + wt + 0.09, 0x8a6a4a);
  sec.box(w - 0.4, 0.16, 0.08, 0, 0.08, -d / 2 + wt + 0.09, 0x6f5a45);
  // Beige structural columns with plinths, shafts and capitals.
  for (let x = -w / 2 + 10; x < w / 2 - 4; x += 14) {
    for (const z of [-d / 4, d / 4]) {
      sec.box(0.78, H, 0.78, x, H / 2, z, 0xe3c9a8);
      sec.box(0.96, 0.52, 0.96, x, 0.26, z, 0x9a8163);
      sec.box(0.9, 0.22, 0.9, x, H - 0.11, z, 0xcfb996);
      sec.box(0.72, 1.15, 0.82, x, 0.7, z, 0xb6976f);
      sec.box(0.84, 0.06, 0.86, x, 1.3, z, 0x8d704f);
      sec.wall(x - 0.42, z - 0.42, x + 0.42, z + 0.42);
    }
  }
  sec.sign(
    ['KEEP SILENCE'],
    { bg: '#8f2f36', fg: '#f7f1e4', cellW: 180, cellH: 48, font: 24 },
    1.1,
    0.3,
    0,
    2.85,
    -d / 2 + 0.21,
    0,
  );
  if (variant === 'stacks') {
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 2.55;
      bookshelfBlocks(sec, x, -0.65, 6, 2.35, a.seed + i, true);
      sec.sign(
        [String.fromCharCode(65 + i * 5) + ' – ' + String.fromCharCode(69 + i * 5)],
        { bg: '#345550', fg: '#fff2cd' },
        0.43,
        0.22,
        x,
        1.75,
        2.37,
      );
      sec.emissive(0.04, 0.032, 5.85, x + 0.18, 2.37, -0.65, 0xffefd2);
    }
    sec.light(0, 0, H - 0.45, 0xffedd1, 32, 18);
    return;
  }
  // Reading tables with pale green divider screens and green/black chairs.
  const tablesCols = ground ? 0 : Math.max(2, Math.floor((w - 4) / 4.6));
  const tablesRows = Math.max(1, Math.min(2, Math.floor((d - 11) / 4.6)));
  const tx0 = -((tablesCols - 1) * 4.6) / 2;
  if (tablesCols > 0) {
    // Woven reading-area rugs anchor the table groups.
    for (let r = 0; r < tablesRows; r += 1) {
      const rz = -d / 2 + 4.4 + r * 4.7;
      sec.box((tablesCols - 1) * 4.6 + 4.2, 0.016, 3.6, 0, 0.014, rz, 0x6f6053);
      sec.box((tablesCols - 1) * 4.6 + 3.8, 0.018, 3.2, 0, 0.018, rz, 0x81705f);
    }
  }
  for (let r = 0; r < tablesRows; r += 1) {
    const z = -d / 2 + 4.4 + r * 4.7;
    for (let c = 0; c < tablesCols; c += 1) {
      const x = tx0 + c * 4.6;
      const tw = 2.5,
        td = 1.35;
      table(sec, x, z, tw, td, PAL.deskWhite, { h: 0.75, legHex: PAL.deskWhite });
      // Central divider screen and power sockets.
      sec.box(tw, 0.06, 0.07, x, 1.28, z, 0xb7d2a8);
      sec.box(tw, 0.56, 0.045, x, 1.0, z, 0xc5dfb6);
      sec.box(tw, 0.05, 0.06, x, 0.75, z, 0xa9c79b);
      sec.box(0.5, 0.02, 0.16, x, 0.76, z + 0.1, PAL.dark);
      for (let k = 0; k < 3; k += 1) sec.box(0.06, 0.02, 0.05, x - 0.16 + k * 0.16, 0.775, z + 0.1, 0xd9d9d4);
      // Open books, a laptop and a reading lamp on each table.
      for (const side of [-1, 1]) {
        sec.box(0.3, 0.025, 0.22, x - 0.7 + (side + 1) * 0.7, 0.792, z + side * 0.36, side < 0 ? 0x9d3b32 : 0x2f6570, side * 0.12);
        sec.box(0.22, 0.014, 0.16, x - 0.68 + (side + 1) * 0.7, 0.808, z + side * 0.36, 0xe8dfc9, side * 0.12);
      }
      sec.box(0.36, 0.02, 0.25, x + 0.72, 0.795, z - 0.46, 0x39424a, -0.1);
      sec.box(0.36, 0.24, 0.018, x + 0.72, 0.9, z - 0.545, 0x303a42, -0.1);
      sec.cyl(0.1, 0.13, 0.025, x + 0.1, 0.79, z - 0.44, 0x2c2f31, 10);
      sec.cyl(0.018, 0.018, 0.3, x + 0.1, 0.95, z - 0.44, 0x2c2f31, 6);
      sec.cyl(0.11, 0.15, 0.16, x + 0.1, 1.16, z - 0.44, 0xd6c38f, 10);
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k += 1) {
          const cx = x - 0.82 + k * 0.82;
          chair(
            sec,
            cx,
            z + side * (td / 2 + 0.32),
            side < 0 ? 's' : 'n',
            k % 2 ? PAL.chairGreen : PAL.chairBlack,
            { seat: true },
          );
        }
      }
    }
  }
  // Book stack rows along the back and sides.
  const stacksZ = d / 2 - 1.73;
  const stackCount = Math.max(2, Math.floor((w - 6) / 4.2));
  for (let i = 0; i < stackCount; i += 1) {
    const x = (i - (stackCount - 1) / 2) * 6.6;
    bookshelfBlocks(sec, x, stacksZ, 3.4, 2.25, a.seed + i * 53);
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 2; k += 1) {
      const z = -d / 2 + 2.0 + k * 3.6;
      bookshelfBlocks(sec, side * (w / 2 - 0.62), z, 3.0, 2.25, a.seed + 100 + k + (side > 0 ? 7 : 0), true);
    }
  }
  if (ground) {
    // Issue desk and the library café counter (public reading hall features).
    const deskX = -w / 2 + 4.6;
    const deskZ = d / 2 - 3.6;
    table(sec, deskX, deskZ, 3.4, 0.95, PAL.wood, { h: 1.02 });
    sec.box(3.6, 0.1, 1.1, deskX, 1.12, deskZ, PAL.deskTop);
    sec.sign(
      ['INFORMATION', 'HELP DESK'],
      { bg: '#1f3a31', fg: '#e6b56a', cellW: 260, cellH: 70, font: 28 },
      1.8,
      0.5,
      deskX,
      1.17 + 0.25,
      deskZ - 0.35,
      0,
    );
    const cafeX = w / 2 - 5.2;
    sec.box(3.8, 1.05, 1.3, cafeX, 0.525, -d / 2 + 1.8, 0x5c4030);
    sec.box(4.0, 0.09, 1.45, cafeX, 1.09, -d / 2 + 1.8, 0xe4d6bc);
    sec.box(3.8, 2.3, 0.18, cafeX, 1.2, -d / 2 + 1.05, 0x1f3a31);
    sec.sign(
      ['LIBRARY CAFÉ'],
      { bg: '#1f3a31', fg: '#f0e4cc', cellW: 280, cellH: 64, font: 32 },
      2.2,
      0.5,
      cafeX,
      2.6,
      -d / 2 + 1.16,
      0,
    );
    sec.box(0.5, 0.66, 0.5, cafeX - 1.1, 1.45, -d / 2 + 1.8, 0x8d9598);
    sec.wall(cafeX - 2.05, -d / 2 + 1.1, cafeX + 2.05, -d / 2 + 2.5);
    // Café stools.
    for (let k = 0; k < 3; k += 1) {
      const sx = cafeX - 1.2 + k * 1.2;
      const sz = -d / 2 + 2.9;
      sec.cyl(0.19, 0.19, 0.06, sx, 0.74, sz, PAL.woodLight, 10);
      sec.cyl(0.04, 0.04, 0.7, sx, 0.37, sz, PAL.dark, 6);
      sec.seat(sx, sz, 0, 0.76);
    }
  }
  potPlant(sec, -w / 2 + 1.2, -d / 2 + 1.2, 1.0);
  potPlant(sec, w / 2 - 1.2, d / 2 - 1.2, 1.0);
  extinguisher(sec, -w / 2 + 0.4, -d / 2 + 0.4);
  sec.light(0, 0, H - 0.5, 0xfff4e2, 44, Math.max(w, d) + 10);
  sec.light(-w * 0.25, 0, H - 0.5, 0xfff4e2, 26, Math.max(w, d) * 0.8);
}

function bookshelfBlocks(
  sec: FloorWriter,
  x: number,
  z: number,
  length: number,
  height: number,
  seed: number,
  alongZ = false,
): void {
  const pal = [0x9d3b32, 0x2f6570, 0xcf9a3f, 0x3f6b50, 0x2d3e5c, 0xd9d2c2, 0x7a4c34, 0x8c4b62];
  let s = seed >>> 0 || 7;
  const rnd = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const depth = 0.5;
  const frame = 0x5c4030;
  const w = alongZ ? depth : length;
  const d = alongZ ? length : depth;
  sec.box(w, height, d, x, height / 2, z, frame);
  // Plinth, projecting crown and timber end posts frame each shelf run.
  if (alongZ) {
    sec.box(depth + 0.08, 0.14, length + 0.06, x, 0.07, z, 0x4a3426);
    sec.box(depth + 0.14, 0.1, length + 0.14, x, height + 0.05, z, 0x6f4d33);
    for (const side of [-1, 1]) sec.box(depth + 0.1, height, 0.075, x, height / 2, z + side * (length / 2 - 0.035), 0x6a4931);
  } else {
    sec.box(length + 0.06, 0.14, depth + 0.08, x, 0.07, z, 0x4a3426);
    sec.box(length + 0.14, 0.1, depth + 0.14, x, height + 0.05, z, 0x6f4d33);
    for (const side of [-1, 1]) sec.box(0.075, height, depth + 0.1, x + side * (length / 2 - 0.035), height / 2, z, 0x6a4931);
  }
  const shelves = Math.floor(height / 0.46);
  for (let row = 0; row < shelves; row += 1) {
    const y = 0.34 + row * ((height - 0.45) / shelves);
    if (!alongZ) {
      sec.box(length - 0.1, 0.04, depth + 0.06, x, y, z, 0x8a6a4a);
      let cursor = x - length / 2 + 0.16;
      while (cursor < x + length / 2 - 0.35) {
        const bw = 0.055 + rnd() * 0.09;
        const bh = 0.26 + rnd() * 0.1;
        if (rnd() > 0.1)
          sec.box(
            bw,
            bh,
            0.34,
            cursor + bw / 2,
            y + 0.025 + bh / 2,
            z + 0.12,
            pal[Math.floor(rnd() * pal.length)],
          );
        cursor += bw + 0.02;
      }
    } else {
      sec.box(depth + 0.06, 0.04, length - 0.1, x, y, z, 0x8a6a4a);
      let cursor = z - length / 2 + 0.16;
      while (cursor < z + length / 2 - 0.35) {
        const bw = 0.055 + rnd() * 0.09;
        const bh = 0.26 + rnd() * 0.1;
        if (rnd() > 0.1)
          sec.box(
            0.34,
            bh,
            bw,
            x + (x > 0 ? -0.12 : 0.12),
            y + 0.025 + bh / 2,
            cursor + bw / 2,
            pal[Math.floor(rnd() * pal.length)],
          );
        cursor += bw + 0.02;
      }
    }
  }
  sec.wall(x - w / 2, z - d / 2, x + w / 2, z + d / 2);
}

/** Utility references kept for minimal-bundle type checks. */
export function facilityRefs(): [
  typeof computer,
  typeof projectorScreen,
  typeof whiteboard,
  typeof ceilingFan,
] {
  return [computer, projectorScreen, whiteboard, ceilingFan];
}

/** Illustrative waiting room only. No private treatment areas. */
export function healthReception(sec: FloorWriter, a: RoomArgs): void {
  const { w, d, H } = a;
  roomShell(sec, {
    ...a,
    backWindows: 'none',
    sideWindows: true,
    doorOpen: true,
    wall: 0xe3e5da,
    floor: 0xd5d1c7,
  });
  ceilingLights(sec, w - 0.6, d - 0.6, H);
  const z = -d / 2 + 1.96;
  sec.box(4.4, H - 0.2, 0.09, 0, H / 2, -d / 2 + 0.22, 0x3e6768);
  sec.sign(
    ['HEALTH & WELLNESS', 'Reception'],
    { bg: '#345d5c', fg: '#fff8e6', cellW: 448, cellH: 112 },
    3.4,
    0.85,
    0,
    2.18,
    -d / 2 + 0.28,
  );
  sec.box(3.55, 1, 0.78, 0, 0.5, z, 0xb98d60);
  sec.box(3.68, 0.085, 0.89, 0, 1.04, z, PAL.deskWhite);
  sec.wall(-1.84, z - 0.44, 1.84, z + 0.44);
  computer(sec, -0.7, 1.09, z, 'n');
  for (const side of [-1, 1]) {
    const x = side * (w / 2 - 1);
    for (let i = 0; i < Math.min(7, Math.floor((d - 4) / 0.83)); i++)
      chair(sec, x, -d / 2 + 2.9 + i * 0.83, side < 0 ? 'e' : 'w', 0x486c69);
    potPlant(sec, x, -d / 2 + 1.3, 1);
  }
  sec.light(0, 0, H - 0.4, 0xfff7ea, 26, 14);
}

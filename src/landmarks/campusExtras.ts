import type { LandscapeRequests } from '../environment/requests';
import * as THREE from 'three';
import { mergeColored, paintGeometry } from '../environment/materials';
import { BOX_CRICKET, INNER_GATE, PARKING3, type EstimatedPad } from '../data/estimatedPlaces';

/**
 * Estimated 3D extras without an OSM footprint, placed from the user report of
 * 17 December 2026: Parking 3, the Box Cricket turf and the green Inner Gate.
 * Their positions and sizes are schematic estimates, not surveyed dimensions.
 * Every extra is merged into one vertex-coloured mesh to keep draw calls low.
 */

type Parts = THREE.BufferGeometry[];

/** Place an axis-aligned local box into the world with a Y rotation. */
function orientedBox(
  parts: Parts,
  cx: number, cz: number, yaw: number,
  lx: number, lz: number, y: number,
  w: number, h: number, d: number,
  colour: number,
): void {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const geo = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Matrix4().makeRotationY(yaw);
  m.setPosition(cx + lx * cos + lz * sin, y, cz - lx * sin + lz * cos);
  geo.applyMatrix4(m);
  geo.deleteAttribute('uv');
  parts.push(paintGeometry(geo, colour));
}

/** Yaw so local +x follows the pad's long side direction. */
function padYaw(pad: EstimatedPad): number {
  return Math.atan2(-pad.dir[1], pad.dir[0]);
}

function buildParking3(parts: Parts): void {
  const { center, halfWidth: hw, halfDepth: hd } = PARKING3;
  const yaw = padYaw(PARKING3);
  const L = hw * 2;
  const D = hd * 2;
  // Kerb, asphalt pad and two rows of bays either side of a central drive.
  orientedBox(parts, center[0], center[1], yaw, 0, 0, 0.025, L + 0.8, 0.05, D + 0.8, 0xb9ac94);
  orientedBox(parts, center[0], center[1], yaw, 0, 0, 0.055, L, 0.07, D, 0x5b5852);
  const line = 0xe9e5da;
  const lineH = 0.02;
  // Central drive edge lines.
  for (const side of [-1, 1]) {
    orientedBox(parts, center[0], center[1], yaw, 0, side * 2.6, 0.10, L - 0.6, lineH, 0.09, line);
  }
  // Bay separators along both long sides.
  const bays = 9;
  for (let i = 0; i <= bays; i += 1) {
    const lx = -hw + 0.4 + (i / bays) * (L - 0.8);
    if (Math.abs(lx) < 0.01) continue;
    for (const side of [-1, 1]) {
      orientedBox(parts, center[0], center[1], yaw, lx, side * 5.1, 0.10, 0.09, lineH, 5.0, line);
    }
  }
  // End edges.
  for (const side of [-1, 1]) {
    orientedBox(parts, center[0], center[1], yaw, side * (hw - 0.35), 0, 0.10, 0.09, lineH, D - 0.6, line);
  }
  // Simple parking sign at the road-side corner.
  const sx = hw - 0.6;
  const sz = -hd + 0.4;
  orientedBox(parts, center[0], center[1], yaw, sx, sz, 1.15, 0.09, 2.3, 0.09, 0x6f6c66);
  orientedBox(parts, center[0], center[1], yaw, sx, sz, 2.45, 0.92, 0.92, 0.07, 0x365a86);
  orientedBox(parts, center[0], center[1], yaw, sx, sz - 0.04, 2.45, 0.34, 0.52, 0.03, 0xf4f1e8);
  orientedBox(parts, center[0], center[1], yaw, sx, sz - 0.04, 2.45, 0.56, 0.16, 0.03, 0x365a86);
}

function buildBoxCricket(parts: Parts): void {
  const { center, halfWidth: hw, halfDepth: hd } = BOX_CRICKET;
  const yaw = padYaw(BOX_CRICKET);
  const L = hw * 2;
  const D = hd * 2;
  // Kerb and artificial turf.
  orientedBox(parts, center[0], center[1], yaw, 0, 0, 0.025, L + 0.7, 0.05, D + 0.7, 0x6f6a5d);
  orientedBox(parts, center[0], center[1], yaw, 0, 0, 0.06, L, 0.08, D, 0x4f8f4b);
  // White boundary rectangle inset from the edge.
  const white = 0xf2efe6;
  const insetX = hw - 0.75;
  const insetZ = hd - 0.75;
  for (const side of [-1, 1]) {
    orientedBox(parts, center[0], center[1], yaw, 0, side * insetZ, 0.11, insetX * 2, 0.02, 0.12, white);
    orientedBox(parts, center[0], center[1], yaw, side * insetX, 0, 0.11, 0.12, 0.02, insetZ * 2, white);
  }
  // Central matting strip with crease lines.
  orientedBox(parts, center[0], center[1], yaw, 0, 0, 0.112, 15, 0.018, 2.4, 0x9a8f6c);
  for (const side of [-1, 1]) {
    orientedBox(parts, center[0], center[1], yaw, side * 5.8, 0, 0.124, 0.1, 0.012, 2.4, white);
    orientedBox(parts, center[0], center[1], yaw, side * 4.9, 0, 0.124, 0.1, 0.012, 2.4, white);
  }
  // Net cage: corner and side posts, top rails and three thin net cables per side.
  const post = 0x2d3b2f;
  const cable = 0x56605a;
  const cageH = 3.1;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      orientedBox(parts, center[0], center[1], yaw, sx * hw, sz * hd, cageH / 2, 0.11, cageH, 0.11, post);
    }
    for (const sz of [-1, 1]) {
      orientedBox(parts, center[0], center[1], yaw, sx * (hw / 2), sz * hd, cageH / 2, 0.09, cageH, 0.09, post);
    }
    // Mid post on each short end.
    orientedBox(parts, center[0], center[1], yaw, sx * hw, 0, cageH / 2, 0.09, cageH, 0.09, post);
  }
  // Top rails and net cables along long and short sides.
  for (const sz of [-1, 1]) {
    orientedBox(parts, center[0], center[1], yaw, 0, sz * hd, cageH, L + 0.1, 0.09, 0.09, post);
    for (const y of [1.15, 2.1]) {
      orientedBox(parts, center[0], center[1], yaw, 0, sz * hd, y, L, 0.025, 0.025, cable);
    }
  }
  for (const sx of [-1, 1]) {
    orientedBox(parts, center[0], center[1], yaw, sx * hw, 0, cageH, 0.09, 0.09, D + 0.1, post);
    for (const y of [1.15, 2.1]) {
      orientedBox(parts, center[0], center[1], yaw, sx * hw, 0, y, 0.025, 0.025, D, cable);
    }
  }
}

function buildInnerGate(parts: Parts): void {
  const { center, across, halfWidth: hw } = INNER_GATE;
  // Local +x spans across the road, matching the `across` vector.
  const yaw = Math.atan2(-across[1], across[0]);
  const green = 0x2f6b3a;
  const darkGreen = 0x24532e;
  const lightGreen = 0x3b7a46;
  const H = 2.05;
  // Two posts with small caps just outside the road edges.
  for (const side of [-1, 1]) {
    orientedBox(parts, center[0], center[1], yaw, side * hw, 0, H / 2, 0.24, H, 0.24, darkGreen);
    orientedBox(parts, center[0], center[1], yaw, side * hw, 0, H + 0.05, 0.34, 0.1, 0.34, lightGreen);
  }
  // Three horizontal rails.
  for (const y of [0.42, 1.02, 1.72]) {
    orientedBox(parts, center[0], center[1], yaw, 0, 0, y, hw * 2 - 0.24, 0.1, 0.08, green);
  }
  // Vertical pickets between the bottom and top rails.
  const span = hw - 0.42;
  const pickets = 18;
  for (let i = 0; i <= pickets; i += 1) {
    const lx = -span + (i / pickets) * span * 2;
    orientedBox(parts, center[0], center[1], yaw, lx, 0, 1.07, 0.055, 1.3, 0.055, lightGreen);
  }
}


// User-described route estimate: Tower 9 at the fork, then Towers 8–6 along
// the eastern branch. These masses communicate the requested wayfinding and
// hostel palette, but are deliberately not registered as surveyed footprints.
function buildTowerWalk(parts: Parts, requests: LandscapeRequests): void {
  const towers: [number, number, string][] = [
    [474, -314, '9'], [510, -319, '8'], [548, -326, '7'], [586, -338, '6'],
  ];
  for (const [x, z] of towers) {
    const yaw = -0.36, w = 16, d = 19, floors = 7;
    orientedBox(parts,x,z,yaw,0,0,1.4,w,2.8,d,0xc85f47);
    for(let f=0;f<floors;f++){
      const y=3.1+f*3.1;
      orientedBox(parts,x,z,yaw,0,0,y+1.35,w,2.7,d,0xf1e4cb);
      orientedBox(parts,x,z,yaw,0,d/2+0.28,y+0.32,w-0.8,0.11,0.56,0xddd3c3);
      orientedBox(parts,x,z,yaw,0,d/2+0.56,y+0.82,w-1.2,0.08,0.08,0x57534d);
      for(let b=-3;b<=3;b++){
        orientedBox(parts,x,z,yaw,b*2.1,d/2+0.1,y+1.35,1.32,1.35,0.13,0x48616a);
      }
    }
    orientedBox(parts,x,z,yaw,0,0,24.9,w+0.7,0.36,d+0.7,0xf5ecdc);
    requests.solids.push({x,z,r:8.5});
  }
}

export function buildCampusExtras(vertexProps: THREE.MeshStandardMaterial, requests: LandscapeRequests): THREE.Group {
  // Sample the drawn rails into the same collision grid as other props.
  const { center, dir, halfDepth, halfWidth } = BOX_CRICKET;
  const post = (u: number, v: number) => requests.solids.push({
    x: center[0] + u * dir[0] - v * dir[1],
    z: center[1] + u * dir[1] + v * dir[0], r: 0.1,
  });
  for (const side of [-1, 1]) {
    for (let u = -halfWidth; u <= halfWidth; u += 0.5) post(u, side * halfDepth);
    for (let v = -halfDepth; v <= halfDepth; v += 0.5) post(side * halfWidth, v);
  }
  for (let u = -INNER_GATE.halfWidth; u <= INNER_GATE.halfWidth; u += 0.4) {
    requests.solids.push({ x: INNER_GATE.center[0] + u * INNER_GATE.across[0],
      z: INNER_GATE.center[1] + u * INNER_GATE.across[1], r: 0.13 });
  }
  const parts: Parts = [];
  buildParking3(parts);
  buildBoxCricket(parts);
  buildInnerGate(parts);
  buildTowerWalk(parts, requests);
  const mesh = new THREE.Mesh(mergeColored(parts), vertexProps);
  mesh.name = 'campus-extras';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const group = new THREE.Group();
  group.name = 'landmark-campus-extras';
  group.add(mesh);
  return group;
}

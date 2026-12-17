import { chessSet } from '../landmarks/chess';
import * as THREE from 'three';
import type { CampusDataset, Position2 } from '../data/types';
import { flatPolygonGeometry } from '../world/geometry';
import { mergeColored, mergeWithUv, paintGeometry, type MaterialLibrary } from './materials';
import type { LandscapeRequests } from './requests';
import {
  LandscapeIndex,
  framePoint,
  footprintFrame,
  hash2,
  mulberry32,
  polygonsOf,
  type FootprintFrame,
  type PolyShape,
} from './spatial';

export interface GroundStats {
  farmlandFields: number;
  sportFeatures: number;
  waterBodies: number;
}

export interface GroundSystem {
  group: THREE.Group;
  stats: GroundStats;
  update(dt: number): void;
}

// ---------------------------------------------------------------------------
// Oriented geometry helpers for courts, pitches and markings.
// ---------------------------------------------------------------------------

function frameQuad(
  frame: FootprintFrame, cu: number, cv: number, lenU: number, lenV: number, y: number, hex: number,
): THREE.BufferGeometry {
  const [ax, az] = framePoint(frame, cu - lenU / 2, cv - lenV / 2);
  const [bx, bz] = framePoint(frame, cu + lenU / 2, cv - lenV / 2);
  const [cx, cz] = framePoint(frame, cu + lenU / 2, cv + lenV / 2);
  const [dx, dz] = framePoint(frame, cu - lenU / 2, cv + lenV / 2);
  // Winding chosen so the face normal points up (+y).
  const positions = [
    ax, y, az, cx, y, cz, bx, y, bz,
    ax, y, az, dx, y, dz, cx, y, cz,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  return paintGeometry(g, hex);
}

function quadPainted(rings: Position2[][], y: number, hex: number): THREE.BufferGeometry {
  return paintGeometry(flatPolygonGeometry(rings, y), hex);
}

function lineRect(
  parts: THREE.BufferGeometry[], frame: FootprintFrame, cu: number, cv: number,
  lenU: number, lenV: number, y: number, thickness: number, hex: number,
): void {
  // Two strips along U, two along V.
  parts.push(frameQuad(frame, cu, cv - lenV / 2, lenU, thickness, y, hex));
  parts.push(frameQuad(frame, cu, cv + lenV / 2, lenU, thickness, y, hex));
  parts.push(frameQuad(frame, cu - lenU / 2, cv, thickness, lenV, y, hex));
  parts.push(frameQuad(frame, cu + lenU / 2, cv, thickness, lenV, y, hex));
}

function lineCircle(
  parts: THREE.BufferGeometry[], frame: FootprintFrame, cu: number, cv: number,
  radius: number, y: number, thickness: number, hex: number, segments = 26,
): void {
  const [cx, cz] = framePoint(frame, cu, cv);
  const colour = new THREE.Color(hex);
  const positions: number[] = [];
  const normals: number[] = [];
  const colours: number[] = [];
  const inner = radius - thickness / 2;
  const outer = radius + thickness / 2;
  for (let i = 0; i < segments; i += 1) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const i0x = cx + Math.cos(a0) * inner; const i0z = cz + Math.sin(a0) * inner;
    const o0x = cx + Math.cos(a0) * outer; const o0z = cz + Math.sin(a0) * outer;
    const i1x = cx + Math.cos(a1) * inner; const i1z = cz + Math.sin(a1) * inner;
    const o1x = cx + Math.cos(a1) * outer; const o1z = cz + Math.sin(a1) * outer;
    positions.push(
      i0x, y, i0z, o1x, y, o1z, o0x, y, o0z,
      i0x, y, i0z, i1x, y, i1z, o1x, y, o1z,
    );
    for (let k = 0; k < 6; k += 1) {
      normals.push(0, 1, 0);
      colours.push(colour.r, colour.g, colour.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  parts.push(g);
}

function ellipsePatch(
  parts: THREE.BufferGeometry[], frame: FootprintFrame, cu: number, cv: number,
  ru: number, rv: number, y: number, hex: number, segments = 14,
): void {
  const positions: number[] = [];
  const colour = new THREE.Color(hex);
  const colours: number[] = [];
  const [cx, cz] = framePoint(frame, cu, cv);
  const ring: [number, number][] = [];
  for (let i = 0; i < segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    ring.push(framePoint(frame, cu + Math.cos(a) * ru, cv + Math.sin(a) * rv));
  }
  for (let i = 0; i < segments; i += 1) {
    const [px, pz] = ring[i];
    const [qx, qz] = ring[(i + 1) % segments];
    positions.push(cx, y, cz, qx, y, qz, px, y, pz);
    for (let k = 0; k < 3; k += 1) colours.push(colour.r, colour.g, colour.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(positions.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  parts.push(g);
}

function frameBoxGeometry(
  frame: FootprintFrame, cu: number, cv: number, yBase: number, sizeU: number, height: number, sizeV: number, hex: number,
): THREE.BufferGeometry {
  const [x, z] = framePoint(frame, cu, cv);
  const g = new THREE.BoxGeometry(sizeU, height, sizeV);
  g.rotateY(frame.yaw);
  g.translate(x, yBase + height / 2, z);
  return paintGeometry(g, hex);
}

const WHITE = 0xf1f0e8;
const SPORT_Y = 0.135;

function buildSportSurface(
  parts: THREE.BufferGeometry[],
  turfParts: THREE.BufferGeometry[],
  sport: PolyShape,
  requests: LandscapeRequests,
  y: number,
): void {
  const tags = sport.tags;
  const kind = tags.sport ?? '';
  const ring = sport.rings[0];
  const frame = footprintFrame(ring);
  const halfU = frame.halfU;
  const halfV = frame.halfV;
  const surfaceY = y + 0.004;
  const lineY = y + 0.012;

  const barrier = (u: number, v: number, span: number) => {
    const n = Math.ceil(span / 0.5);
    for (let i = 0; i <= n; i++) {
      const [x, z] = framePoint(frame, u, v + (i / Math.max(1, n) - 0.5) * span);
      requests.solids.push({ x, z, r: 0.08 });
    }
  };
  const addPitchMarkings = (cu: number, cv: number, hu: number, hv: number): void => {
    const inset = 0.05;
    const lu = hu * (1 - inset * 2);
    const lv = hv * (1 - inset * 2);
    lineRect(parts, frame, cu, cv, lu * 2, lv * 2, lineY, 0.14, WHITE);
    parts.push(frameQuad(frame, cu, cv, 0.14, lv * 2, lineY, WHITE));
    lineCircle(parts, frame, cu, cv, lv * 0.16, lineY, 0.13, WHITE, 28);
    // Penalty and goal areas at both ends.
    for (const side of [-1, 1]) {
      parts.push(frameQuad(frame, cu + side * (hu - hu * 0.17), cv, 0.14, lv * 0.78, lineY, WHITE));
      parts.push(frameQuad(frame, cu + side * (hu - hu * 0.08), cv, 0.14, lv * 0.42, lineY, WHITE));
      // Goal frame: two posts and a crossbar.
      const goalU = cu + side * (hu - hu * 0.03);
      for (const gs of [-1, 1]) {
        barrier(goalU, cv + gs * lv * 0.125, 0);
        parts.push(frameBoxGeometry(frame, goalU, cv + gs * lv * 0.125, surfaceY, 0.12, 2.44, 0.12, 0xf4f4f0));
      }
      parts.push(frameBoxGeometry(frame, goalU, cv, surfaceY + 2.38, 0.12, 0.12, lv * 0.25, 0xf4f4f0));
    }
  };

  if (kind === 'soccer') {
    // Grass pitches share the textured lawn material so all turf blends together.
    turfParts.push(flatPolygonGeometry(sport.rings, surfaceY));
    // Subtle mowing stripes across the long axis.
    const stripes = 8;
    for (let i = 0; i < stripes; i += 2) {
      const cu = -halfU + (i + 1) * (halfU * 2 / stripes);
      parts.push(frameQuad(frame, cu, 0, (halfU * 2 / stripes) * 0.94, halfV * 1.9, surfaceY + 0.003, 0x7a9a60));
    }
    addPitchMarkings(0, 0, halfU * 0.94, halfV * 0.9);
  } else if (kind === 'cricket') {
    turfParts.push(flatPolygonGeometry(sport.rings, surfaceY));
    // Central pitch strip and crease lines.
    const pitchLen = Math.min(22, halfU * 0.7);
    parts.push(frameQuad(frame, 0, 0, pitchLen, 3.0, surfaceY + 0.003, 0xc9b282));
    for (const side of [-1, 1]) {
      const cu = side * (pitchLen / 2 - 1.2);
      parts.push(frameQuad(frame, cu, 0, 0.12, 3.0, lineY, WHITE));
      parts.push(frameQuad(frame, cu, 0, 1.4, 0.12, lineY, WHITE));
    }
    // Boundary rope approximated by a thin pale ring just inside the edge.
    lineRect(parts, frame, 0, 0, halfU * 1.86, halfV * 1.86, lineY, 0.16, 0xe2e8d8);
  } else if (kind === 'golf') {
    turfParts.push(flatPolygonGeometry(sport.rings, surfaceY));
    const greens: [number, number, number][] = [[-0.45, -0.2, 0.18], [0.2, 0.35, 0.14], [0.5, -0.3, 0.12], [-0.1, 0.1, 0.1]];
    for (const [u, v, r] of greens) ellipsePatch(parts, frame, u * halfU, v * halfV, r * halfV * 1.4, r * halfV, surfaceY + 0.004, 0x8bb064, 16);
    const bunkers: [number, number][] = [[-0.3, 0.3], [0.34, -0.05], [0.02, 0.42]];
    for (const [u, v] of bunkers) ellipsePatch(parts, frame, u * halfU, v * halfV, halfV * 0.07, halfV * 0.045, surfaceY + 0.005, 0xdccb9e, 12);
  } else if (kind === 'equestrian') {
    parts.push(quadPainted(sport.rings, surfaceY, 0xb39c78));
  } else if (kind === 'volleyball') {
    parts.push(quadPainted(sport.rings, surfaceY, 0xd5c295));
    const hu = halfU * 0.88; const hv = halfV * 0.88;
    lineRect(parts, frame, 0, 0, hu * 2, hv * 2, lineY, 0.1, WHITE);
    parts.push(frameQuad(frame, 0, 0, 0.1, hv * 2, lineY, WHITE));
    barrier(0, 0, hv * 2);
    // Net line as a low white bar.
    parts.push(frameBoxGeometry(frame, 0, 0, surfaceY, 0.08, 1.0, hv * 2, 0xf1f1ec));
  } else if (kind === 'chess') {
    parts.push(quadPainted(sport.rings, surfaceY, 0xcfc6b4));
    const side = Math.min(halfU, halfV) * 1.58;
    const tile = side / 8;
    parts.push(...chessSet(frame, tile, surfaceY + 0.016));
    for (let i = 0; i < 8; i += 1) {
      for (let j = 0; j < 8; j += 1) {
        const cu = -side / 2 + (i + 0.5) * tile;
        const cv = -side / 2 + (j + 0.5) * tile;
        parts.push(frameQuad(frame, cu, cv, tile, tile, surfaceY + 0.012, (i + j) % 2 === 0 ? 0x333642 : 0xf1efe9));
      }
    }
  } else if (kind === 'basketball' || kind === 'tennis' || kind === 'badminton' || kind === 'squash') {
    const hex = kind === 'basketball' ? 0x4c7586 : 0x537d6d;
    parts.push(quadPainted(sport.rings, surfaceY, hex));
    const isTennis = kind === 'tennis';
    const courts = Math.max(1, Math.round(halfU / Math.max(halfV * (isTennis ? 0.62 : 1.12), 6)));
    const eachHalfU = halfU / courts;
    for (let c = 0; c < courts; c += 1) {
      const cu = -halfU + eachHalfU * (c + 0.5);
      const hu = eachHalfU * 0.88;
      const hv = halfV * 0.86;
      lineRect(parts, frame, cu, 0, hu * 2, hv * 2, lineY, 0.1, WHITE);
      parts.push(frameQuad(frame, cu, 0, 0.1, hv * 2, lineY, WHITE));
      if (kind === 'basketball') {
        parts.push(frameQuad(frame, cu - hu * 0.86, 0, hu * 0.28, hv * 0.5, surfaceY + 0.002, 0xb4694f));
        parts.push(frameQuad(frame, cu + hu * 0.86, 0, hu * 0.28, hv * 0.5, surfaceY + 0.002, 0xb4694f));
        lineCircle(parts, frame, cu, 0, hv * 0.26, lineY, 0.1, WHITE, 22);
        for (const side of [-1, 1]) {
          const keyU = cu + side * (hu - hu * 0.12);
          parts.push(frameQuad(frame, keyU, 0, 0.1, hv * 0.5, lineY, WHITE));
          parts.push(frameQuad(frame, cu + side * hu * 0.42, 0, 0.1, hv * 1.5, lineY, WHITE));
        }
      } else if (isTennis) {
        lineRect(parts, frame, cu, 0, hu * 1.72, hv * 1.54, lineY, 0.09, WHITE);
        parts.push(frameQuad(frame, cu, 0, hu * 1.72, 0.09, lineY, WHITE));
        parts.push(frameQuad(frame, cu, 0, 0.09, hv * 1.54, lineY, WHITE));
        barrier(cu, 0, hv * 1.7);
        parts.push(frameBoxGeometry(frame, cu, 0, surfaceY, 0.06, 0.95, hv * 1.7, 0x2f3835));
      } else {
        // Badminton / squash: long service line and centre line.
        for (const side of [-1, 1]) {
          parts.push(frameQuad(frame, cu + side * hu * 0.62, 0, 0.09, hv * 2, lineY, WHITE));
        }
        parts.push(frameQuad(frame, cu, 0, hu * 2, 0.09, lineY, WHITE));
      }
    }
  } else if (tags.leisure === 'track' || kind === 'athletics') {
    parts.push(quadPainted(sport.rings, surfaceY, 0xb26e48));
  } else {
    parts.push(quadPainted(sport.rings, surfaceY, 0x748e61));
  }
}

// ---------------------------------------------------------------------------
// Ground build
// ---------------------------------------------------------------------------

export function buildGround(
  dataset: CampusDataset,
  index: LandscapeIndex,
  materials: MaterialLibrary,
  requests: LandscapeRequests,
): GroundSystem {
  const group = new THREE.Group();
  group.name = 'environment-ground';
  const rand = mulberry32(99173);

  // ---------------- Surrounding farmland (schematic patchwork, outside OSM boundary) ----------------
  const [bMinX, bMinZ, bMaxX, bMaxZ] = index.bounds;
  const centreX = (bMinX + bMaxX) / 2;
  const centreZ = (bMinZ + bMaxZ) / 2;
  const farmlandSpan = Math.max(bMaxX - bMinX, bMaxZ - bMinZ) + 3200;
  const fieldColours = [0x9aa866, 0x8d9d5b, 0xb0a163, 0xc2ae72, 0x90905f, 0xa6b06c, 0x7f9358, 0xcbb87c, 0x9d8c62];
  const fieldPositions: number[] = [];
  const fieldColoursArray: number[] = [];
  let fieldCount = 0;
  const addFieldQuad = (x0: number, z0: number, x1: number, z1: number, y: number, hex: number): void => {
    const c = new THREE.Color(hex);
    const verts: [number, number][] = [[x0, z0], [x1, z1], [x1, z0], [x0, z0], [x0, z1], [x1, z1]];
    for (const [x, z] of verts) {
      fieldPositions.push(x, y, z);
      fieldColoursArray.push(c.r, c.g, c.b);
    }
    fieldCount += 1;
  };
  const farmCell = 212;
  const startX = Math.floor((centreX - farmlandSpan / 2) / farmCell) * farmCell;
  const endX = centreX + farmlandSpan / 2;
  const startZ = Math.floor((centreZ - farmlandSpan / 2) / farmCell) * farmCell;
  const endZ = centreZ + farmlandSpan / 2;
  for (let gx = startX; gx < endX; gx += farmCell) {
    for (let gz = startZ; gz < endZ; gz += farmCell) {
      const ix = Math.round(gx / farmCell);
      const iz = Math.round(gz / farmCell);
      const gapX = 4 + hash2(ix, iz, 211) * 5;
      const gapZ = 4 + hash2(ix, iz, 213) * 5;
      const x0 = gx + gapX; const x1 = gx + farmCell - gapX;
      const z0 = gz + gapZ; const z1 = gz + farmCell - gapZ;
      const insideAll = index.insideCampus(x0, z0) && index.insideCampus(x1, z0)
        && index.insideCampus(x0, z1) && index.insideCampus(x1, z1)
        && index.insideCampus((x0 + x1) / 2, (z0 + z1) / 2);
      if (insideAll) continue;
      const colour = fieldColours[Math.floor(hash2(ix, iz, 217) * fieldColours.length) % fieldColours.length];
      const fieldY = -0.62 + hash2(ix, iz, 219) * 0.06;
      if (hash2(ix, iz, 221) < 0.38) {
        // Split some holdings into two strips so the farmland reads less like a grid.
        const cut = 0.36 + hash2(ix, iz, 222) * 0.28;
        const bund = 3 + hash2(ix, iz, 224) * 3;
        const colourB = fieldColours[Math.floor(hash2(ix, iz, 225) * fieldColours.length) % fieldColours.length];
        if (hash2(ix, iz, 226) < 0.5) {
          const xm = x0 + (x1 - x0) * cut;
          addFieldQuad(x0, z0, xm - bund, z1, fieldY, colour);
          addFieldQuad(xm + bund, z0, x1, z1, fieldY + 0.02, colourB);
        } else {
          const zm = z0 + (z1 - z0) * cut;
          addFieldQuad(x0, z0, x1, zm - bund, fieldY, colour);
          addFieldQuad(x0, zm + bund, x1, z1, fieldY + 0.02, colourB);
        }
      } else {
        addFieldQuad(x0, z0, x1, z1, fieldY, colour);
      }
      // Sparse hedgerow / tree line on some field boundaries (visual context only).
      if (hash2(ix, iz, 223) < 0.3) {
        const edge = Math.floor(hash2(ix, iz, 227) * 4) % 4;
        const count = 4 + Math.floor(hash2(ix, iz, 229) * 5);
        for (let k = 0; k < count; k += 1) {
          const t = (k + 0.5) / count;
          let tx = 0; let tz = 0;
          if (edge === 0) { tx = x0 + (x1 - x0) * t; tz = z0; }
          else if (edge === 1) { tx = x1; tz = z0 + (z1 - z0) * t; }
          else if (edge === 2) { tx = x0 + (x1 - x0) * t; tz = z1; }
          else { tx = x0; tz = z0 + (z1 - z0) * t; }
          if (index.insideCampus(tx, tz)) continue;
          const species = hash2(k, ix, 233) < 0.4 ? 'tall' : 'broadleaf';
          requests.trees.push({
            x: tx + (hash2(k, iz, 239) - 0.5) * 5,
            z: tz + (hash2(k, ix, 241) - 0.5) * 5,
            height: species === 'tall' ? 9 + rand() * 4 : 7.5 + rand() * 3.5,
            species,
            importance: 1,
            crownScale: species === 'tall' ? 4.2 : 5.4,
          });
        }
      }
    }
  }
  const farmlandGeo = new THREE.BufferGeometry();
  farmlandGeo.setAttribute('position', new THREE.Float32BufferAttribute(fieldPositions, 3));
  farmlandGeo.setAttribute('normal', new THREE.Float32BufferAttribute(
    new Float32Array(fieldPositions.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3,
  ));
  farmlandGeo.setAttribute('color', new THREE.Float32BufferAttribute(fieldColoursArray, 3));
  const farmlandMesh = new THREE.Mesh(farmlandGeo, materials.vertexProps);
  farmlandMesh.name = 'farmland-fields';
  group.add(farmlandMesh);

  const soilGeo = new THREE.PlaneGeometry(farmlandSpan + 600, farmlandSpan + 600);
  soilGeo.rotateX(-Math.PI / 2);
  soilGeo.translate(centreX, -1.15, centreZ);
  soilGeo.deleteAttribute('uv');
  const soilMaterial = new THREE.MeshStandardMaterial({ color: 0x9a9071, roughness: 1 });
  const soilMesh = new THREE.Mesh(soilGeo, soilMaterial);
  soilMesh.name = 'farmland-soil';
  group.add(soilMesh);

  // ---------------- OSM land cover layers ----------------
  const boundaryFeature = dataset.features.find((f) => f.properties.class === 'campus_boundary');
  if (boundaryFeature) {
    const baseParts = polygonsOf(boundaryFeature).map((rings) => flatPolygonGeometry(rings, 0));
    const baseMesh = new THREE.Mesh(mergeWithUv(baseParts), materials.groundGrass);
    baseMesh.name = 'ground-campus-base';
    baseMesh.receiveShadow = true;
    group.add(baseMesh);
  }

  const lawnParts = index.lawns.map((p, i) => flatPolygonGeometry(p.rings, 0.055 + i * 0.0003));
  if (lawnParts.length > 0) {
    const lawnMesh = new THREE.Mesh(mergeWithUv(lawnParts), materials.lawn);
    lawnMesh.name = 'ground-lawns';
    lawnMesh.receiveShadow = true;
    group.add(lawnMesh);
  }

  const parkParts = index.parks.map((p, i) => flatPolygonGeometry(p.rings, 0.062 + i * 0.0003));
  if (parkParts.length > 0) {
    const parkMesh = new THREE.Mesh(mergeWithUv(parkParts), materials.lawn);
    parkMesh.name = 'ground-parks';
    parkMesh.receiveShadow = true;
    group.add(parkMesh);
  }

  const woodlandParts = index.woody
    .filter((p) => p.kind === 'forest' || p.kind === 'scrub')
    .map((p, i) => flatPolygonGeometry(p.rings, 0.07 + i * 0.0003));
  if (woodlandParts.length > 0) {
    const woodlandMesh = new THREE.Mesh(mergeWithUv(woodlandParts), materials.denseGreen);
    woodlandMesh.name = 'ground-woodland';
    woodlandMesh.receiveShadow = true;
    group.add(woodlandMesh);
  }

  const parkingParts = index.parking.map((p) => flatPolygonGeometry(p.rings, 0.1));
  if (parkingParts.length > 0) {
    const parkingMesh = new THREE.Mesh(mergeWithUv(parkingParts), materials.parking);
    parkingMesh.name = 'ground-parking';
    parkingMesh.receiveShadow = true;
    group.add(parkingMesh);
  }

  const amphitheatreParts = index.amphitheatres.map((p) => flatPolygonGeometry(p.rings, 0.105));
  if (amphitheatreParts.length > 0) {
    const amphitheatreMesh = new THREE.Mesh(mergeWithUv(amphitheatreParts), materials.brickPaving);
    amphitheatreMesh.name = 'ground-amphitheatre';
    amphitheatreMesh.receiveShadow = true;
    group.add(amphitheatreMesh);
  }

  // Water bodies with a darker wetland fringe underlay.
  const wetlandParts: THREE.BufferGeometry[] = [];
  const waterParts: THREE.BufferGeometry[] = [];
  index.water.forEach((poly, i) => {
    const ring = poly.rings[0];
    let cx = 0; let cz = 0;
    for (let k = 0; k < ring.length - 1; k += 1) { cx += ring[k][0]; cz += ring[k][1]; }
    cx /= Math.max(1, ring.length - 1);
    cz /= Math.max(1, ring.length - 1);
    const scale = poly.area > 6000 ? 1.16 : 1.28;
    const fringe: Position2[] = ring.map(([x, z]) => [cx + (x - cx) * scale, cz + (z - cz) * scale]);
    wetlandParts.push(flatPolygonGeometry([fringe], 0.072 + i * 0.0003));
    waterParts.push(flatPolygonGeometry(poly.rings, 0.125 + i * 0.0003));
  });
  if (wetlandParts.length > 0) {
    const wetlandMesh = new THREE.Mesh(mergeWithUv(wetlandParts), materials.wetland);
    wetlandMesh.name = 'ground-wetlands';
    wetlandMesh.receiveShadow = true;
    group.add(wetlandMesh);
  }
  let waterMesh: THREE.Mesh | null = null;
  if (waterParts.length > 0) {
    waterMesh = new THREE.Mesh(mergeWithUv(waterParts), materials.water);
    waterMesh.name = 'ground-water';
    waterMesh.receiveShadow = true;
    waterMesh.renderOrder = 1;
    group.add(waterMesh);
  }

  // ---------------- Sports surfaces and markings (one vertex-coloured mesh) ----------------
  const sportParts: THREE.BufferGeometry[] = [];
  const turfParts: THREE.BufferGeometry[] = [];
  index.sports.forEach((sport, i) => {
    if (sport.tags.sport === 'chess') {
      const frame = footprintFrame(sport.rings[0]);
      const tile = Math.min(frame.halfU, frame.halfV) * 1.58 / 8;
      for (const side of [-1, 1]) {
        for (const rank of [2.5, 3.5]) {
          for (let file = 0; file < 8; file++) {
            const [x, z] = framePoint(frame, side * rank * tile, (file - 3.5) * tile);
            requests.solids.push({ x, z, r: 0.27 });
          }
        }
        const [bx, bz] = framePoint(frame, side * 2.28, -4.82 * tile);
        requests.seats.push({ x: bx, z: bz, yaw: frame.yaw, height: SPORT_Y + 0.48 });
        for (let u = 1.27; u < 8; u += 0.5) {
          const [x, z] = framePoint(frame, side * u, -4.82 * tile);
          requests.solids.push({ x, z, r: 0.34 });
        }
        const [x,z] = framePoint(frame, side * frame.halfU * .68, -frame.halfV - 1.6);
        requests.lamps.push({x,z});
      }
    }
    buildSportSurface(sportParts, turfParts, sport, requests, SPORT_Y + i * 0.0005);
  });
  if (turfParts.length > 0) {
    const turfMesh = new THREE.Mesh(mergeWithUv(turfParts), materials.lawn);
    turfMesh.name = 'ground-sports-turf';
    turfMesh.receiveShadow = true;
    group.add(turfMesh);
  }
  if (sportParts.length > 0) {
    const sportsMesh = new THREE.Mesh(mergeColored(sportParts), materials.vertexProps);
    sportsMesh.name = 'ground-sports-markings';
    sportsMesh.receiveShadow = true;
    group.add(sportsMesh);
  }

  let waterTime = 0;
  const stats: GroundStats = {
    farmlandFields: fieldCount,
    sportFeatures: index.sports.length,
    waterBodies: index.water.length,
  };

  return {
    group,
    stats,
    update(dt: number): void {
      waterTime += dt;
      if (waterMesh) {
        materials.waterTexture.offset.set(waterTime * 0.0032, waterTime * 0.0019);
      }
    },
  };
}

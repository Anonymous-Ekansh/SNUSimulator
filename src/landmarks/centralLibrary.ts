import * as THREE from 'three';
import type { Position2 } from '../data/types';
import type { LandscapeRequests } from '../environment/requests';
import {
  DetailInstancer,
  centroidOf,
  extrudeRings,
  mergeParts,
  scaledRing,
  scaledRingOffset,
  unitColumnGeometry,
  wallSegments,
  windowMatrix,
  type LandmarkMaterials,
  type WallSegment,
} from './facadeKit';

const WALL_HEIGHT = 11.4; // OSM height 12 m; 11.4 m wall + 1.0 m roof slab = 12.4 m overall
const ROOF_THICKNESS = 1.25;
const CANOPY_OVERHANG = 5.6;
const COLUMN_OFFSET = 4.3;
const BASE_HEIGHT = 1.7;

function signTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 256);
  ctx.fillStyle = '#2a231d';
  ctx.font = '500 66px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CENTRAL', 256, 92);
  ctx.fillText('LIBRARY', 256, 172);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function buildCentralLibrary(ring: Position2[], materials: LandmarkMaterials, requests: LandscapeRequests) {
  const group = new THREE.Group();
  group.name = 'landmark-central-library';
  const centre = centroidOf(ring);
  const closed = ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
    ? ring
    : [...ring, ring[0]];
  const fullRing = [[...closed]] as Position2[][];
  const walls = wallSegments(fullRing[0], centre);

  // --- Main curved sandstone body ---
  const bodyParts = [extrudeRings(fullRing, WALL_HEIGHT)];
  const body = new THREE.Mesh(mergeParts(bodyParts), materials.libraryWall);
  body.castShadow = true;
  body.receiveShadow = true;
  body.name = 'library-sandstone-body';
  group.add(body);

  // --- Red exterior base band ---
  const baseRing = scaledRingOffset(fullRing[0], centre, 0.14);
  const base = new THREE.Mesh(extrudeRings(baseRing, BASE_HEIGHT), materials.libraryBase);
  base.castShadow = true;
  base.receiveShadow = true;
  base.name = 'library-red-base';
  group.add(base);

  // --- Extended concrete roof canopy with curved plan ---
  const roofRing = scaledRingOffset(fullRing[0], centre, CANOPY_OVERHANG);
  const roofParts = [
    extrudeRings(roofRing, ROOF_THICKNESS, WALL_HEIGHT),
    extrudeRings(scaledRingOffset(fullRing[0], centre, 0.25), 0.55, WALL_HEIGHT - 0.75),
    // Raised central roof volume seen in the reference photograph.
    extrudeRings(scaledRing(fullRing[0], centre, 0.56), 2.3, WALL_HEIGHT + ROOF_THICKNESS),
    extrudeRings(scaledRingOffset(scaledRing(fullRing[0], centre, 0.56)[0], centre, 0.35), 0.28, WALL_HEIGHT + ROOF_THICKNESS + 2.3),
  ];
  const roof = new THREE.Mesh(mergeParts(roofParts), materials.concrete);
  roof.castShadow = true;
  roof.receiveShadow = true;
  roof.name = 'library-roof-canopy';
  group.add(roof);

  // --- Tall off-white cylindrical columns around the colonnade ---
  const columnRing = scaledRingOffset(fullRing[0], centre, COLUMN_OFFSET)[0];
  const perimeter: Position2[] = columnRing.slice(0, -1);
  const columnInstancer = new DetailInstancer(unitColumnGeometry(0.64, WALL_HEIGHT, 14), materials.concrete);
  const plinthInstancer = new DetailInstancer(new THREE.BoxGeometry(1, 1, 1), materials.concrete);
  const COLUMN_SPACING = 10.5;
  for (let i = 0; i < perimeter.length; i += 1) {
    const a = perimeter[i];
    const b = perimeter[(i + 1) % perimeter.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const count = Math.max(1, Math.round(len / COLUMN_SPACING));
    for (let k = 0; k < count; k += 1) {
      const t = k / count;
      const x = a[0] + (b[0] - a[0]) * t;
      const z = a[1] + (b[1] - a[1]) * t;
      columnInstancer.add(new THREE.Matrix4().makeTranslation(x, 0, z));
      plinthInstancer.add(new THREE.Matrix4().compose(
        new THREE.Vector3(x, 0.15, z),
        new THREE.Quaternion(),
        new THREE.Vector3(1.75, 0.3, 1.75),
      ));
    }
  }
  const columnInstances = columnInstancer.build('library-columns');
  if (columnInstances) group.add(columnInstances);
  const plinthMesh = plinthInstancer.build('library-column-plinths');
  if (plinthMesh) group.add(plinthMesh);

  // --- Entrance on the north façade, facing the Central Vista axis ---
  const entranceCandidate = [...walls]
    .filter((w) => w.nz < -0.35 && w.length > 9)
    .sort((a, b) => Math.hypot(a.midpoint[0] + 30, a.midpoint[1] + 18) - Math.hypot(b.midpoint[0] + 30, b.midpoint[1] + 18))[0];
  const entrance: WallSegment = entranceCandidate ?? walls.reduce((best, w) => (w.length > best.length ? w : best), walls[0]);

  // Tall teal glazing strips on the curved curtain wall.
  const glass = new DetailInstancer(archedWindowGeometryForLibrary(), materials.glassTeal);
  const BAY = 4.6;
  for (const wall of walls) {
    if (wall.length < 7) continue;
    const count = Math.floor((wall.length - 1.2) / BAY);
    if (count < 1) continue;
    const start = (wall.length - (count - 1) * BAY) / 2;
    for (let i = 0; i < count; i += 1) {
      const along = start + i * BAY;
      const px = wall.ax + wall.dx * along;
      const pz = wall.az + wall.dz * along;
      const isEntrance = wall === entrance && Math.hypot(px - (entrance.ax + entrance.dx * (entrance.length * 0.42)), pz - (entrance.az + entrance.dz * (entrance.length * 0.42))) < 7.5;
      if (isEntrance) continue;
      const stripW = wall.length > 30 ? 3.0 : 1.9;
      glass.add(windowMatrix(wall, along, 1.9, stripW, 8.7, 0.05));
    }
  }
  // Small square openings along the raised roof block, matching the reference roofline.
  const clerestoryRing = scaledRing(fullRing[0], centre, 0.56)[0];
  for (const wall of wallSegments(clerestoryRing, centre)) {
    const count = Math.floor((wall.length - 1.0) / 3.0);
    if (count < 1) continue;
    const start = (wall.length - (count - 1) * 3.0) / 2;
    for (let i = 0; i < count; i += 1) {
      glass.add(windowMatrix(wall, start + i * 3.0, WALL_HEIGHT + ROOF_THICKNESS + 1.15, 1.25, 0.8, 0.06));
    }
  }
  const glassMesh = glass.build('library-teal-glazing');
  if (glassMesh) group.add(glassMesh);

  // --- Main entrance glazing, frame, signage, platform, staircase and ramp ---
  const eAlong = entrance.length * 0.42;
  const eYaw = entrance.yaw;
  const eBaseX = entrance.ax + entrance.dx * eAlong;
  const eBaseZ = entrance.az + entrance.dz * eAlong;
  const platformHeight = 1.85;
  const portalParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];
  const glassParts: THREE.BufferGeometry[] = [];

  const portalWidth = 12.5;
  const portalHeight = 5.9;
  // Glazed entry wall, proud of the sandstone face.
  const glassGeo = new THREE.BoxGeometry(portalWidth, portalHeight, 0.22);
  glassGeo.translate(0, platformHeight + portalHeight / 2, 0.14);
  const portalTransform = new THREE.Matrix4().makeRotationY(eYaw);
  portalTransform.setPosition(eBaseX, 0, eBaseZ);
  glassGeo.applyMatrix4(portalTransform);
  glassGeo.deleteAttribute('uv');
  glassParts.push(glassGeo);

  // Dark mullions and transom over the glazing.
  for (let m = -3; m <= 3; m += 1) {
    const bar = new THREE.BoxGeometry(0.16, portalHeight, 0.28);
    bar.translate(m * (portalWidth / 6.5), platformHeight + portalHeight / 2, 0.2);
    bar.applyMatrix4(portalTransform);
    bar.deleteAttribute('uv');
    darkParts.push(bar);
  }
  const transom = new THREE.BoxGeometry(portalWidth + 0.4, 0.28, 0.3);
  transom.translate(0, platformHeight + 3.1, 0.2);
  transom.applyMatrix4(portalTransform);
  transom.deleteAttribute('uv');
  darkParts.push(transom);
  // Stone surround.
  const surroundTop = new THREE.BoxGeometry(portalWidth + 1.8, 0.7, 0.55);
  surroundTop.translate(0, platformHeight + portalHeight + 0.25, 0.28);
  surroundTop.applyMatrix4(portalTransform);
  surroundTop.deleteAttribute('uv');
  portalParts.push(surroundTop);
  for (const side of [-1, 1]) {
    const jamb = new THREE.BoxGeometry(0.9, portalHeight + 0.6, 0.55);
    jamb.translate(side * (portalWidth / 2 + 0.45), platformHeight + portalHeight / 2, 0.28);
    jamb.applyMatrix4(portalTransform);
    jamb.deleteAttribute('uv');
    portalParts.push(jamb);
  }

  // Elevated platform, broad staircase and accessible ramp projecting toward the vista.
  const platformDepth = 2.6;
  const platform = new THREE.BoxGeometry(portalWidth + 5.5, platformHeight, platformDepth);
  platform.translate(0, platformHeight / 2, platformDepth / 2);
  platform.applyMatrix4(portalTransform);
  platform.deleteAttribute('uv');
  portalParts.push(platform);

  const stepCount = 6;
  const stepRise = platformHeight / stepCount;
  const stepRun = 0.55;
  const stairWidth = portalWidth + 5;
  for (let s = 0; s < stepCount; s += 1) {
    const h = platformHeight - s * stepRise;
    const step = new THREE.BoxGeometry(stairWidth, h, stepRun);
    step.translate(0, h / 2, platformDepth + s * stepRun + stepRun / 2);
    step.applyMatrix4(portalTransform);
    step.deleteAttribute('uv');
    portalParts.push(step);
  }
  // Accessible ramp beside the stair.
  const rampLength = platformDepth + stepCount * stepRun + 3.5;
  const rampGroup = new THREE.Matrix4().makeRotationY(eYaw);
  rampGroup.setPosition(eBaseX, 0, eBaseZ);
  // Build the ramp as a wedge along the outward direction.
  const rampGeo = new THREE.BufferGeometry();
  const rw = 1.3;
  const rx = portalWidth / 2 + 3.4;
  const z0 = 0;
  const z1 = rampLength;
  const y0 = platformHeight;
  const y1 = 0.15;
  const vertices = new Float32Array([
    rx - rw, y1, z1, rx + rw, y1, z1, rx + rw, y0, z0, rx - rw, y0, z0, // top slope
    rx - rw, 0, z0, rx + rw, 0, z0, rx + rw, 0, z1, rx - rw, 0, z1, // bottom
    rx - rw, y0, z0, rx - rw, 0, z0, rx - rw, 0, z1, rx - rw, y1, z1, // left
    rx + rw, y0, z0, rx + rw, y1, z1, rx + rw, 0, z1, rx + rw, 0, z0, // right
    rx - rw, y1, z1, rx - rw, 0, z1, rx + rw, 0, z1, rx + rw, y1, z1, // front lip
  ]);
  rampGeo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  rampGeo.setIndex([
    0, 1, 2, 0, 2, 3,
    4, 5, 6, 4, 6, 7,
    8, 9, 10, 8, 10, 11,
    12, 13, 14, 12, 14, 15,
    16, 17, 18, 16, 18, 19,
  ]);
  rampGeo.computeVertexNormals();
  rampGeo.applyMatrix4(rampGroup);
  rampGeo.deleteAttribute('uv');
  portalParts.push(rampGeo);

  // Library signage: dark serif lettering on the sandstone wall west of the entrance.
  const signMat = materials.sign.clone();
  signMat.map = signTexture();
  const signGeo = new THREE.PlaneGeometry(6.2, 3.1);
  const signOffsetAlong = portalWidth / 2 + 7.4;
  const signPos = new THREE.Vector3(
    eBaseX + entrance.dx * signOffsetAlong + entrance.nx * 0.07,
    6.9,
    eBaseZ + entrance.dz * signOffsetAlong + entrance.nz * 0.07,
  );
  const signMesh = new THREE.Mesh(signGeo, signMat);
  signMesh.position.copy(signPos);
  signMesh.rotation.y = entrance.yaw;
  signMesh.name = 'library-signage';
  group.add(signMesh);

  const stoneMesh = new THREE.Mesh(mergeParts(portalParts), materials.concrete);
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  stoneMesh.name = 'library-entrance-stone';
  group.add(stoneMesh);
  if (darkParts.length > 0) {
    const frameMesh = new THREE.Mesh(mergeParts(darkParts), materials.roofDark);
    frameMesh.name = 'library-entrance-frames';
    group.add(frameMesh);
  }
  if (glassParts.length > 0) {
    const entryGlass = new THREE.Mesh(mergeParts(glassParts), materials.glassTeal);
    entryGlass.name = 'library-entrance-glazing';
    group.add(entryGlass);
  }

  // --- Surroundings: forecourt paving, lawns, hedges and walkways (estimated from photo) ---
  const surroundings = new THREE.Group();
  surroundings.name = 'library-surroundings';
  // Forecourt plaza rectangle in front of the entrance, aligned to the façade.
  const plazaLocal = new THREE.PlaneGeometry(34, 18);
  plazaLocal.rotateX(-Math.PI / 2);
  plazaLocal.translate(2.5, 0.24, 14.5);
  plazaLocal.applyMatrix4(portalTransform);
  plazaLocal.deleteAttribute('uv');
  // Cross walkway continuing away from the entrance toward the north pedestrian path.
  const walkLocal = new THREE.PlaneGeometry(7, 26);
  walkLocal.rotateX(-Math.PI / 2);
  walkLocal.translate(2.5, 0.242, 36.5);
  walkLocal.applyMatrix4(portalTransform);
  walkLocal.deleteAttribute('uv');
  const paving = new THREE.Mesh(mergeParts([plazaLocal, walkLocal]), materials.paving);
  paving.receiveShadow = true;
  surroundings.add(paving);

  // Front lawn either side of the walkway (slightly below the paving).
  const lawnParts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const lawn = new THREE.PlaneGeometry(15, 26);
    lawn.rotateX(-Math.PI / 2);
    lawn.translate(2.5 + side * 12.5, 0.2, 36.5);
    lawn.applyMatrix4(portalTransform);
    lawn.deleteAttribute('uv');
    lawnParts.push(lawn);
  }
  const lawnMesh = new THREE.Mesh(mergeParts(lawnParts), materials.lawn);
  lawnMesh.receiveShadow = true;
  surroundings.add(lawnMesh);

  // Clipped hedges bordering the plaza and lawn walkway.
  const hedges = new DetailInstancer(new THREE.BoxGeometry(1, 1, 1), materials.hedge);
  const hedgePlacements: [number, number, number, number, number][] = [
    // [local x, local z, yaw, width, length]
    [-9, 8.5, 0, 10, 1.6],
    [14, 8.5, 0, 10, 1.6],
    [-11, 24, Math.PI / 2, 1.5, 14],
    [16, 24, Math.PI / 2, 1.5, 14],
    [-14, 49, 0, 12, 1.6],
    [19, 49, 0, 12, 1.6],
  ];
  for (const [lx, lz, yaw, w, l] of hedgePlacements) {
    const local = new THREE.Matrix4().makeRotationY(yaw);
    local.setPosition(lx, 0.65, lz);
    const world = portalTransform.clone().multiply(local);
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    world.decompose(pos, quat, scale);
    hedges.add(new THREE.Matrix4().compose(pos, quat, new THREE.Vector3(w, 0.9, l)));
  }
  const hedgeMesh = hedges.build('library-hedges');
  if (hedgeMesh) surroundings.add(hedgeMesh);

  // Ornamental trees in the forecourt lawns: positions estimated from the reference photograph.
  // They are passed to the shared tree system so every tree on campus shares geometry and LOD.
  const treeSpots: [number, number, number][] = [
    [-6, 30, 3.1], [11, 29, 2.8], [-7, 43, 3.4], [12, 42, 3.0],
    [-17, 33, 2.6], [21, 34, 2.9], [-19, 20, 2.7], [24, 20, 3.0],
  ];
  for (const [lx, lz, h] of treeSpots) {
    const base = new THREE.Vector3(lx, 0, lz).applyMatrix4(portalTransform);
    requests.trees.push({
      x: base.x, z: base.z, height: h * 1.36, crownScale: h * 0.96,
      species: 'broadleaf', importance: 10,
    });
  }
  // Tall lantern lamp posts flanking the forecourt walkway (seen in the reference photograph).
  for (const [lx, lz] of [[-2.4, 28.5], [7.4, 28.5], [-2.4, 45.5], [7.4, 45.5]] as [number, number][]) {
    const p = new THREE.Vector3(lx, 0, lz).applyMatrix4(portalTransform);
    requests.lamps.push({ x: p.x, z: p.z });
  }
  // Two benches on the plaza edge facing the forecourt.
  for (const [lx, lz, side] of [[-12.6, 14.5, 1], [17.6, 14.5, -1]] as [number, number, number][]) {
    const p = new THREE.Vector3(lx, 0, lz).applyMatrix4(portalTransform);
    requests.benches.push({ x: p.x, z: p.z, yaw: eYaw + side * Math.PI / 2 });
  }
  // Information board beside the main steps and a direction sign at the walkway edge.
  for (const [lx, lz, yawOffset] of [[-9.6, 9.2, 0], [8.9, 29.5, 0.4]] as [number, number, number][]) {
    const p = new THREE.Vector3(lx, 0, lz).applyMatrix4(portalTransform);
    requests.signs.push({ x: p.x, z: p.z, yaw: eYaw + yawOffset });
  }

  group.add(surroundings);
  return { group, replacedIds: [] as string[] };
}

/** Library glazing uses a plain rectangular tall pane (flat head, unlike the hostel arched windows). */
function archedWindowGeometryForLibrary(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0);
  shape.lineTo(0.5, 0);
  shape.lineTo(0.5, 1);
  shape.lineTo(-0.5, 1);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false });
  geometry.computeVertexNormals();
  return geometry;
}

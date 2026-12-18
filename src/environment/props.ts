import type { MobileView } from './mobileView';
import { clippedPlant } from './planting';
import * as THREE from 'three';
import type { Position2 } from '../data/types';
import { mergeColored, paintGeometry, type MaterialLibrary } from './materials';
import type { QualityPreset } from './quality';
import type { LandscapeRequests } from './requests';
import { LandscapeIndex, hash2, pointInPoly, type PolyShape } from './spatial';

export interface CourtyardAnchor { centre: Position2; radius: number; }

/** Simple circular obstacle used for player and camera collision. */
export interface ObstacleCircle { x: number; z: number; r: number; }

export interface PropsStats {
  hedges: number;
  shrubs: number;
  reeds: number;
  benches: number;
  lamps: number;
  signs: number;
  grassTufts: number;
  grassCapacity: number;
}

export interface PropsSystem {
  group: THREE.Group;
  stats: PropsStats;
  obstacles: ObstacleCircle[];
  update(camera: THREE.PerspectiveCamera,view?:MobileView): void;
  setQuality(preset: QualityPreset): void;
}

interface InstanceItem { matrix: THREE.Matrix4; color?: THREE.Color; }

function buildInstanced(
  name: string,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  items: InstanceItem[],
  castShadow = true,
  receiveShadow = true,
): THREE.InstancedMesh | null {
  if (items.length === 0) return null;
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  mesh.name = name;
  const white = new THREE.Color(1, 1, 1);
  let hasColour = false;
  items.forEach((item, i) => {
    mesh.setMatrixAt(i, item.matrix);
    if (item.color) hasColour = true;
  });
  if (hasColour) {
    items.forEach((item, i) => mesh.setColorAt(i, item.color ?? white));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  mesh.frustumCulled = false;
  return mesh;
}

function compose(x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz: number): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  m.compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw),
    new THREE.Vector3(sx, sy, sz),
  );
  return m;
}

function box(w: number, h: number, d: number, x: number, y: number, z: number, hex: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return paintGeometry(g, hex);
}

function cylinder(rTop: number, rBottom: number, h: number, y: number, radial: number, hex: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rTop, rBottom, h, radial, 1);
  g.translate(0, y + h / 2, 0);
  return paintGeometry(g, hex);
}

// Rooted ribbons with individual bends and tapered tips, in a single instance.
function bladeGeometry(blades:number, width:number, height:number, bottomHex:number, topHex:number) {
  const positions:number[] = [], colors:number[] = [];
  const base = new THREE.Color(bottomHex), tip = new THREE.Color(topHex);
  for(let i=0; i<blades; i++){
    const a=i*2.4, s=Math.sin(a), c=Math.cos(a);
    const h=height*(.52+hash2(i,blades,8)*.56);
    const spread=width*(.35+hash2(i,blades,19)*2);
    const lean=h*(.2+hash2(i,blades,9)*.62);
    const bladeWidth=width*(.16+hash2(i,blades,3)*.2);
    for(const [t,side] of [[0,-1],[0,1],[.56,-1],[.56,-1],[0,1],[.56,1],[.56,-1],[.56,1],[1,0]]){
      const r=spread+lean*t*t, w=side*bladeWidth*(1-.7*t);
      positions.push(c*r-s*w,h*t,s*r+c*w);
      const color=base.clone().lerp(tip,t);
      colors.push(color.r,color.g,color.b);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  return g;
}

function shrubCrown() {
  const g = new THREE.SphereGeometry(1, 12, 8);
  const pos = g.attributes.position;
  const colors = new THREE.BufferAttribute(new Float32Array(pos.count*3), 3);
  const dark = new THREE.Color(0x38472c), light = new THREE.Color(0xa6ad6d);
  for (let i=0; i<pos.count; i++) {
    const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i);
    const cluster=Math.sin(9*x+6*y)*Math.cos(9*z-5*y);
    const r=.9+.1*cluster;
    pos.setXYZ(i,x*r,y*r,z*r);
    const color=dark.clone().lerp(light,.5+.38*y+.12*cluster);
    colors.setXYZ(i,color.r,color.g,color.b);
    g.attributes.uv.setXY(i,g.attributes.uv.getX(i)*4,g.attributes.uv.getY(i)*2);
  }
  g.setAttribute('color',colors);
  g.computeVertexNormals();
  return g;
}

function benchGeometry(): THREE.BufferGeometry {
  const wood = 0x9b6c47;
  const concrete = 0x9c9a92;
  const metal = 0x39413e;
  return mergeColored([
    box(0.12, 0.42, 0.46, -0.72, 0.21, 0.02, concrete),
    box(0.12, 0.42, 0.46, 0.72, 0.21, 0.02, concrete),
    box(1.78, 0.055, 0.13, 0, 0.45, -0.1, wood),
    box(1.78, 0.055, 0.13, 0, 0.45, 0.06, wood),
    box(1.78, 0.055, 0.13, 0, 0.45, 0.22, wood),
    box(1.78, 0.11, 0.05, 0, 0.66, -0.2, wood),
    box(1.78, 0.11, 0.05, 0, 0.8, -0.23, wood),
    box(0.06, 0.5, 0.05, -0.72, 0.62, -0.2, metal),
    box(0.06, 0.5, 0.05, 0.72, 0.62, -0.2, metal),
  ]);
}

function lampGeometry(): THREE.BufferGeometry {
  const pole = 0x2c3532;
  return mergeColored([
    cylinder(0.13, 0.19, 0.46, 0, 6, pole),
    cylinder(0.04, 0.06, 4.65, 0.42, 6, pole),
    cylinder(0.1, 0.07, 0.16, 5.02, 6, pole),
    box(0.3, 0.06, 0.3, 0, 5.2, 0, pole),
    cylinder(0.06, 0.34, 0.26, 5.67, 4, pole),
    box(0.09, 0.09, 0.09, 0, 6.07, 0, pole),
  ]);
}

function lampGlassGeometry(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(0.31, 0.42, 0.31);
  g.translate(0, 5.46, 0);
  return g;
}

function signGeometry(): THREE.BufferGeometry {
  const post = 0x3a4240;
  const board = 0x2e4b5a;
  return mergeColored([
    box(0.09, 2.2, 0.09, 0, 1.1, 0, post),
    box(1.56, 0.52, 0.06, 0, 2.02, 0.07, board),
    box(1.3, 0.045, 0.012, 0, 1.84, 0.106, 0xe8ece8),
  ]);
}

function signTextTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);
  ctx.fillStyle = '#f1f3ee';
  ctx.font = '700 46px Inter, Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SNU', 10, 34);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function signTextGeometry(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(0.62, 0.165);
  g.translate(-0.38, 2.1, 0.108);
  return g;
}

export function buildProps(
  index: LandscapeIndex,
  materials: MaterialLibrary,
  requests: LandscapeRequests,
  courtyards: CourtyardAnchor[],
): PropsSystem {
  const group = new THREE.Group();
  group.name = 'environment-props';

  const occupied: [number, number][] = [];
  const obstacles: ObstacleCircle[] = [];
  const tooClose = (x: number, z: number, dist: number): boolean => {
    for (const [px, pz] of occupied) if (Math.hypot(px - x, pz - z) < dist) return true;
    return false;
  };
  const commit = (x: number, z: number): void => { occupied.push([x, z]); };

  const spotFree = (
    x: number, z: number,
    o: { building?: number; path?: number; road?: number; water?: number; sport?: number; parking?: number } = {},
  ): boolean => {
    if (index.pointInAny(index.amphitheatres, x, z)) return false;
    if (index.pathClearance(x, z, false) < (o.path ?? 0.2)) return false;
    if (index.pathClearance(x, z, true) < (o.road ?? 1.0)) return false;
    if (index.nearestPolyDistance(index.water, x, z, o.water ?? 1.2) <= (o.water ?? 1.2)) return false;
    if (index.nearestPolyDistance(index.buildings, x, z, o.building ?? 1.0) <= (o.building ?? 1.0)) return false;
    if (index.nearestPolyDistance(index.sports, x, z, o.sport ?? 1.0) <= (o.sport ?? 1.0)) return false;
    if (index.nearestPolyDistance(index.parking, x, z, o.parking ?? 0.8) <= (o.parking ?? 0.8)) return false;
    return true;
  };

  // ---------------- Clipped hedges along the formal central corridor ----------------
  const nearPergola = (x: number, z: number, extra = 0) =>
    requests.pergolaClearances.some(p => Math.hypot(x - p.x, z - p.z) < p.r + extra);
  const hedgeItems: InstanceItem[] = [];
  // Formal corridor north of the library forecourt (along verified OSM footways only).
  const inCorridor = (x: number, z: number): boolean =>
    x > -48 && x < 82 && z > -242 && z < -68 && Math.hypot(x, z) > 72;
  const corridorPaths: { ax: number; az: number; bx: number; bz: number; hw: number }[] = [];
  for (const seg of index.pathSegments) {
    if (!inCorridor(seg.ax, seg.az) && !inCorridor(seg.bx, seg.bz)) continue;
    corridorPaths.push(seg);
    const dx = seg.bx - seg.ax;
    const dz = seg.bz - seg.az;
    const len = Math.hypot(dx, dz);
    if (len < 6) continue;
    const ex = dx / len;
    const ez = dz / len;
    const nx = ez;
    const nz = -ex;
    const step = 11;
    const count = Math.floor(len / step);
    const sideBase = hash2(Math.round(seg.ax), Math.round(seg.az), 5) > 0.5 ? 1 : -1;
    for (let k = 0; k < count; k += 1) {
      if (k % 2 === 1) continue;
      const side = sideBase * (k % 4 === 0 ? 1 : -1);
      const t = (k + 0.5) / count;
      const off = seg.hw + 1.6;
      const hx = seg.ax + dx * t + nx * off * side;
      const hz = seg.az + dz * t + nz * off * side;
      if (!inCorridor(hx, hz) || nearPergola(hx, hz, 3.2)) continue;
      if (index.pathClearance(hx, hz, false) < 0.35) continue;
      if (index.pathClearance(hx, hz, true) < 1.2) continue;
      if (index.nearestPolyDistance(index.buildings, hx, hz, 1.4) <= 1.4) continue;
      if (index.nearestPolyDistance(index.water, hx, hz, 1.5) <= 1.5) continue;
      if (index.nearestPolyDistance(index.sports, hx, hz, 1.0) <= 1.0) continue;
      const yaw = Math.atan2(-ez, ex);
      for (let u = -2.8; u <= 2.81; u += 0.7) {
        obstacles.push({ x: hx + ex * u, z: hz + ez * u, r: 0.5 });
      }
      hedgeItems.push({ matrix: compose(hx, 0.55, hz, yaw, 6.4, 0.82, 0.95) });
    }
  }
  const hedgeGeometry = clippedPlant(6.4, 0.82, 0.95, 0x89975e).scale(1 / 6.4, 1 / 0.82, 1 / 0.95);
  const uv = hedgeGeometry.attributes.uv;
  for (let i = 0; i < uv.count; ++i) uv.setX(i, uv.getX(i) * 5);
  const hedgeMesh = buildInstanced('environment-hedges', hedgeGeometry, materials.hedge, hedgeItems);
  if (hedgeMesh) group.add(hedgeMesh);

  // ---------------- Shrubs around building corners ----------------
  const shrubItems: InstanceItem[] = [];
  const shrubGeometry = shrubCrown();
  for (const building of index.buildings) {
    const ring = building.rings[0];
    const count = ring.length - 1;
    let cx = 0; let cz = 0;
    for (let i = 0; i < count; i += 1) { cx += ring[i][0]; cz += ring[i][1]; }
    cx /= Math.max(1, count); cz /= Math.max(1, count);
    for (let i = 0; i < count; i += 1) {
      const [vx, vz] = ring[i];
      const r = hash2(i, Math.round(vx), 17);
      if (r > 0.34) continue;
      let ox = vx - cx; let oz = vz - cz;
      const olen = Math.hypot(ox, oz) || 1;
      ox /= olen; oz /= olen;
      const off = 1.5 + hash2(i, Math.round(vz), 23) * 0.9;
      const sx = vx + ox * off + (hash2(i, 3, 5) - 0.5) * 1.2;
      const sz = vz + oz * off + (hash2(i, 5, 7) - 0.5) * 1.2;
      if (index.pointInAny(index.amphitheatres, sx, sz)) continue;
      if (index.pathClearance(sx, sz, false) < 0.3) continue;
      if (index.pathClearance(sx, sz, true) < 0.8) continue;
      if (index.nearestPolyDistance(index.water, sx, sz, 0.6) <= 0.6) continue;
      if (index.nearestPolyDistance(index.buildings, sx, sz, 0.12) <= 0.12) continue;
      if (index.nearestPolyDistance(index.sports, sx, sz, 0.5) <= 0.5) continue;
      if (shrubItems.length >= 170) break;
      const scale = 0.55 + hash2(i, 7, 11) * 0.55;
      const tone = 0.82 + hash2(i, 9, 13) * 0.32;
      obstacles.push({ x: sx, z: sz, r: scale * 0.65 });
      shrubItems.push({
        matrix: compose(sx, scale * 0.68, sz, hash2(i, 11, 15) * Math.PI * 2, scale * 1.05, scale * 1.15, scale * 1.05),
        color: new THREE.Color(tone * 0.96, tone, tone * 0.92),
      });
    }
  }
  const shrubMesh = buildInstanced('environment-shrubs', shrubGeometry, materials.shrub, shrubItems);
  if (shrubMesh) group.add(shrubMesh);

  // ---------------- Lake and pond reeds ----------------
  const reedItems: InstanceItem[] = [];
  const reedGeometry = bladeGeometry(11, 0.085, 0.95, 0x494831, 0xa09761);
  for (const water of index.water) {
    const ring = water.rings[0];
    let cx = 0; let cz = 0;
    for (let i = 0; i < ring.length - 1; i += 1) { cx += ring[i][0]; cz += ring[i][1]; }
    cx /= Math.max(1, ring.length - 1); cz /= Math.max(1, ring.length - 1);
    let placed = 0;
    for (let i = 0; i < ring.length - 1 && placed < 520; i += 1) {
      const [ax, az] = ring[i];
      const [bx, bz] = ring[i + 1];
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len < 2) continue;
      const count = Math.max(1, Math.floor(len / 1.2));
      for (let k = 0; k < count && placed < 520; k += 1) {
        const t = (k + 0.5) / count;
        const px = ax + dx * t;
        const pz = az + dz * t;
        let ox = px - cx; let oz = pz - cz;
        const olen = Math.hypot(ox, oz) || 1;
        ox /= olen; oz /= olen;
        const noise = hash2(Math.round(px / 3), Math.round(pz / 3), 31);
        if (noise < 0.28) continue;
        const off = 0.2 + hash2(Math.round(px), Math.round(pz), 37) * 4.0;
        const x = px + ox * off + (hash2(i, k, 41) - 0.5) * 1.4;
        const z = pz + oz * off + (hash2(i, k, 43) - 0.5) * 1.4;
        if (index.pointInAny(index.water, x, z)) continue;
        if (index.pathClearance(x, z, false) < 0.3) continue;
        if (index.pathClearance(x, z, true) < 0.8) continue;
        if (index.nearestPolyDistance(index.buildings, x, z, 1.5) <= 1.5) continue;
        if (index.nearestPolyDistance(index.parking, x, z, 1.0) <= 1.0) continue;
        const height = 1.05 + hash2(i, k, 47) * 1.05;
        const width = 1.0 + hash2(i, k, 53) * 0.7;
        const tone = 0.85 + hash2(i, k, 59) * 0.3;
        reedItems.push({
          matrix: compose(x, 0.06, z, hash2(i, k, 61) * Math.PI * 2, width, height, width),
          color: new THREE.Color(tone, tone, tone * 0.92),
        });
        placed += 1;
      }
    }
  }
  const reedMesh = buildInstanced('environment-reeds', reedGeometry, materials.grassBlades, reedItems, false, true);
  if (reedMesh) group.add(reedMesh);

  // ---------------- Benches ----------------
  const benchItems: InstanceItem[] = [];
  const benchMatrices: { x: number; z: number; yaw: number }[] = [];
  const addBench = (x: number, z: number, yaw: number, minBuilding = 0.8, minPath = 0.15): boolean => {
    if (index.pointInAny(index.amphitheatres, x, z)) return false;
    if (tooClose(x, z, 4)) return false;
    if (index.pathClearance(x, z, false) < minPath) return false;
    if (index.pathClearance(x, z, true) < 1.0) return false;
    if (index.nearestPolyDistance(index.buildings, x, z, minBuilding) <= minBuilding) return false;
    if (index.nearestPolyDistance(index.water, x, z, 1.0) <= 1.0) return false;
    if (index.nearestPolyDistance(index.sports, x, z, 1.0) <= 1.0) return false;
    if (index.nearestPolyDistance(index.parking, x, z, 1.0) <= 1.0) return false;
    commit(x, z);
    benchMatrices.push({ x, z, yaw });
    requests.seats.push({ x, z, yaw, height: 0.538 });
    for (const u of [-0.63, 0, 0.63]) {
      obstacles.push({ x: x + Math.cos(yaw) * u, z: z - Math.sin(yaw) * u, r: 0.32 });
    }
    benchItems.push({ matrix: compose(x, 0.06, z, yaw, 1, 1, 1) });
    return true;
  };
  for (const req of requests.benches) addBench(req.x, req.z, req.yaw, 0.5, 0.0);
  // Courtyard benches face the lawn from just outside the perimeter walkway.
  for (const courtyard of courtyards) {
    const { centre, radius } = courtyard;
    for (let k = 0; k < 8; k += 1) {
      const angle = (k + 0.5) * (Math.PI / 4);
      const r = radius + 5.15;
      const x = centre[0] + Math.cos(angle) * r;
      const z = centre[1] + Math.sin(angle) * r;
      const yaw = Math.atan2(centre[0] - x, centre[1] - z);
      addBench(x, z, yaw, 0.9, 0.0);
    }
  }
  // Benches beside the formal corridor paths.
  for (const seg of corridorPaths) {
    const dx = seg.bx - seg.ax;
    const dz = seg.bz - seg.az;
    const len = Math.hypot(dx, dz);
    if (len < 22) continue;
    const ex = dx / len;
    const ez = dz / len;
    const nx = ez;
    const nz = -ex;
    const count = Math.max(1, Math.round(len / 38));
    for (let k = 0; k < count; k += 1) {
      const side = k % 2 === 0 ? 1 : -1;
      const t = (k + 0.5) / count;
      const x = seg.ax + dx * t + nx * (seg.hw + 2.0) * side;
      const z = seg.az + dz * t + nz * (seg.hw + 2.0) * side;
      const yaw = Math.atan2(-nx * side, -nz * side);
      addBench(x, z, yaw, 0.8, 0.1);
    }
  }
  // A few benches on the lake shore facing the water.
  for (const water of index.water) {
    const ring = water.rings[0];
    let cx = 0; let cz = 0;
    for (let i = 0; i < ring.length - 1; i += 1) { cx += ring[i][0]; cz += ring[i][1]; }
    cx /= Math.max(1, ring.length - 1); cz /= Math.max(1, ring.length - 1);
    const step = Math.max(1, Math.floor((ring.length - 1) / 3));
    for (let i = 0; i < ring.length - 1; i += step) {
      const [ax, az] = ring[i];
      const [bx, bz] = ring[(i + 1) % (ring.length - 1)];
      const mx = (ax + bx) / 2; const mz = (az + bz) / 2;
      let ox = mx - cx; let oz = mz - cz;
      const olen = Math.hypot(ox, oz) || 1;
      ox /= olen; oz /= olen;
      const x = mx + ox * 5.6;
      const z = mz + oz * 5.6;
      addBench(x, z, Math.atan2(-ox, -oz), 0.8, 0.1);
    }
  }
  const benchMesh = buildInstanced('environment-benches', benchGeometry(), materials.vertexProps, benchItems);
  if (benchMesh) group.add(benchMesh);

  // ---------------- Lamp posts with emissive lanterns ----------------
  const lampItems: InstanceItem[] = [];
  const lampGlassItems: InstanceItem[] = [];
  const lampGlowItems: InstanceItem[] = [];
  const addLamp = (x: number, z: number, minBuilding = 1.0): boolean => {
    if (nearPergola(x, z) || tooClose(x, z, 9.5)) return false;
    if (!spotFree(x, z, { building: minBuilding, path: 0.12, road: 0.35, water: 1.2, sport: 0.8, parking: 0.6 })) return false;
    commit(x, z);
    const m = compose(x, 0.05, z, 0, 1, 1, 1);
    obstacles.push({ x, z, r: 0.24 });
    lampItems.push({ matrix: m });
    lampGlassItems.push({ matrix: m });
    lampGlowItems.push({ matrix: compose(x, 0.28, z, 0, 8.5, 1, 8.5) });
    return true;
  };
  for (const req of requests.lamps) addLamp(req.x, req.z, 0.5);
  for (const courtyard of courtyards) {
    const { centre, radius } = courtyard;
    for (let k = 0; k < 4; k += 1) {
      const angle = k * (Math.PI / 2) + 0.35;
      const r = radius + 5.0;
      addLamp(centre[0] + Math.cos(angle) * r, centre[1] + Math.sin(angle) * r, 1.0);
    }
  }
  // Corridor lamp posts.
  for (const seg of corridorPaths) {
    const dx = seg.bx - seg.ax;
    const dz = seg.bz - seg.az;
    const len = Math.hypot(dx, dz);
    if (len < 14) continue;
    const ex = dx / len;
    const ez = dz / len;
    const nx = ez;
    const nz = -ex;
    const count = Math.max(1, Math.round(len / 27));
    for (let k = 0; k < count; k += 1) {
      const side = k % 2 === 0 ? 1 : -1;
      const t = (k + 0.5) / count;
      const off = seg.hw + 0.95;
      addLamp(seg.ax + dx * t + nx * off * side, seg.az + dz * t + nz * off * side, 1.0);
    }
  }
  // Roadside lamp posts along service roads.
  const lampRandHash = (ix: number, iz: number): number => hash2(ix, iz, 71);
  for (const seg of index.roadSegments) {
    const dx = seg.bx - seg.ax;
    const dz = seg.bz - seg.az;
    const len = Math.hypot(dx, dz);
    if (len < 16) continue;
    const ex = dx / len;
    const ez = dz / len;
    const nx = ez;
    const nz = -ex;
    const count = Math.max(1, Math.round(len / 34));
    const baseSide = lampRandHash(Math.round(seg.ax), Math.round(seg.az)) > 0.5 ? 1 : -1;
    for (let k = 0; k < count; k += 1) {
      const side = baseSide * (k % 2 === 0 ? 1 : -1);
      const t = (k + 0.5) / count;
      const off = seg.hw + 0.95;
      const x = seg.ax + dx * t + nx * off * side;
      const z = seg.az + dz * t + nz * off * side;
      if (lampRandHash(Math.round(x), Math.round(z)) < 0.25) continue;
      if (lampItems.length >= 230) break;
      addLamp(x, z, 1.6);
    }
  }
  const lampMesh = buildInstanced('environment-lamps', lampGeometry(), materials.vertexProps, lampItems);
  if (lampMesh) group.add(lampMesh);
  const lampGlassMesh = buildInstanced('environment-lamp-lanterns', lampGlassGeometry(), materials.lampGlass, lampGlassItems, false, false);
  if (lampGlassMesh) group.add(lampGlassMesh);
  const glowGeometry = new THREE.PlaneGeometry(1, 1);
  glowGeometry.rotateX(-Math.PI / 2);
  const lampGlowMesh = buildInstanced('environment-lamp-glow', glowGeometry, materials.lampGlow, lampGlowItems, false, false);
  if (lampGlowMesh) {
    lampGlowMesh.renderOrder = 4;
    group.add(lampGlowMesh);
  }

  // ---------------- Campus signs / information boards ----------------
  const signItems: InstanceItem[] = [];
  const addSign = (x: number, z: number, yaw: number, allowNearWall = false): boolean => {
    if (tooClose(x, z, 6)) return false;
    if (!spotFree(x, z, { building: allowNearWall ? 0.4 : 1.0, path: 0.3, road: 0.4, water: 1.2, sport: 0.8, parking: 1.0 })) return false;
    commit(x, z);
    obstacles.push({ x, z, r: 0.22 });
    signItems.push({ matrix: compose(x, 0.05, z, yaw, 1, 1, 1) });
    return true;
  };
  for (const req of requests.signs) addSign(req.x, req.z, req.yaw, true);
  for (const courtyard of courtyards) {
    const angle = Math.PI / 4;
    const r = courtyard.radius + 5.3;
    addSign(courtyard.centre[0] + Math.cos(angle) * r, courtyard.centre[1] + Math.sin(angle) * r, -angle + Math.PI, false);
  }
  const corridorSpots: [number, number, number][] = [
    [-18, -68, 0.4], [23, -158, -0.5], [4, -236, 0.2],
  ];
  for (const [x, z, yaw] of corridorSpots) {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const ax = x + (attempt - 2.5) * 1.5;
      const az = z + (attempt % 2 === 0 ? 2.2 : -2.2);
      if (addSign(ax, az, yaw, false)) break;
    }
  }
  const lake = index.water[0];
  if (lake) {
    const ring = lake.rings[0];
    const [ax, az] = ring[0];
    const [bx, bz] = ring[Math.floor(ring.length / 2)];
    const mx = (ax + bx) / 2; const mz = (az + bz) / 2;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const x = mx + (attempt - 3.5) * 6;
      if (addSign(x, mz - 10, 0.1, false)) break;
    }
  }
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const x = -332 + attempt * 5;
    if (addSign(x, 372 + (attempt % 2) * 6, 0.3, false)) break;
  }
  const signMesh = buildInstanced('environment-signs', signGeometry(), materials.vertexProps, signItems);
  if (signMesh) group.add(signMesh);
  if (signItems.length > 0) {
    const textMaterial = new THREE.MeshBasicMaterial({
      map: signTextTexture(), transparent: true, alphaTest: 0.25, depthWrite: false, side: THREE.DoubleSide,
    });
    const textMesh = buildInstanced('environment-sign-text', signTextGeometry(), textMaterial, signItems, false, false);
    if (textMesh) group.add(textMesh);
  }

  // ---------------- Distance-based instanced grass tufts ----------------
  // Keep lawn detail as a soft, sparse texture-like accent. Tall isolated
  // spikes read as weeds in the walking camera and overwhelm the architecture.
  const grassGeometry = bladeGeometry(9, 0.021, 0.079, 0x666e40, 0xb0b778);
  const grassCapacity = 2800;
  const grassMesh = new THREE.InstancedMesh(grassGeometry, materials.grassBlades, grassCapacity);
  grassMesh.name = 'environment-grass-tufts';
  grassMesh.count = 0;
  grassMesh.visible = false;
  grassMesh.castShadow = false;
  grassMesh.receiveShadow = true;
  grassMesh.frustumCulled = false;
  grassMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  grassMesh.setColorAt(0, new THREE.Color(1, 1, 1));
  group.add(grassMesh);

  const tuftPolys: PolyShape[] = [...index.lawns, ...index.parks].filter((p) => p.area > 180);
  const grassDummy = new THREE.Object3D();
  const grassColour = new THREE.Color();
  let grassPreset: QualityPreset | null = null;
  let grassLastX = Infinity; let grassLastZ = Infinity;
  let grassStats = 0;
  let grassInRange = false;
  let grassStatsCapacity = grassCapacity;

  function rebuildGrass(camera: THREE.PerspectiveCamera): void {
    const camX = camera.position.x;
    const camZ = camera.position.z;
    grassInRange = camera.position.y < 24;
    if (!grassPreset || grassPreset.grassRadius <= 0 || !grassInRange) {
      grassMesh.count = 0;
      grassMesh.visible = false;
      grassStats = 0;
      grassLastX = camX; grassLastZ = camZ;
      return;
    }
    const radius = grassPreset.grassRadius;
    const r2 = radius * radius;
    const step = .86;
    const density = grassPreset.grassDensity;
    let count = 0;
    for (const poly of tuftPolys) {
      const [minX, minZ, maxX, maxZ] = poly.bbox;
      const x0 = Math.max(minX, camX - radius);
      const x1 = Math.min(maxX, camX + radius);
      const z0 = Math.max(minZ, camZ - radius);
      const z1 = Math.min(maxZ, camZ + radius);
      if (x0 >= x1 || z0 >= z1) continue;
      const gx0 = Math.floor(x0 / step);
      const gx1 = Math.ceil(x1 / step);
      const gz0 = Math.floor(z0 / step);
      const gz1 = Math.ceil(z1 / step);
      for (let gx = gx0; gx <= gx1 && count < grassCapacity; gx += 1) {
        for (let gz = gz0; gz <= gz1 && count < grassCapacity; gz += 1) {
          const jx = (hash2(gx, gz, 101) - 0.5) * 0.9;
          const jz = (hash2(gx, gz, 103) - 0.5) * 0.9;
          const x = (gx + 0.5 + jx) * step;
          const z = (gz + 0.5 + jz) * step;
          const dx = x - camX; const dz = z - camZ;
          if (dx * dx + dz * dz > r2) continue;
          if (hash2(gx, gz, 107) > density) continue;
          if (!pointInPoly(poly, x, z)) continue;
          if (index.pathClearance(x, z, false) < 0.45) continue;
          if (index.pathClearance(x, z, true) < 1.0) continue;
          if (index.nearestPolyDistance(index.buildings, x, z, 0.5) <= 0.5) continue;
          if (index.nearestPolyDistance(index.water, x, z, 0.4) <= 0.4) continue;
          if (index.nearestPolyDistance(index.sports, x, z, 0.3) <= 0.3) continue;
          const scale = 0.8 + hash2(gx, gz, 109) * 0.55;
          grassDummy.position.set(x, 0.075, z);
          grassDummy.rotation.set(0, hash2(gx, gz, 113) * Math.PI * 2, 0);
          grassDummy.scale.set(scale, scale * (0.7 + hash2(gx, gz, 127) * 0.4), scale);
          grassDummy.updateMatrix();
          grassMesh.setMatrixAt(count, grassDummy.matrix);
          const tone = 0.88 + hash2(gx, gz, 131) * 0.22;
          grassColour.setRGB(tone * 0.97, tone, tone * 0.9);
          grassMesh.setColorAt(count, grassColour);
          count += 1;
        }
      }
    }
    grassMesh.count = count;
    grassMesh.visible = count > 0;
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    grassStats = count;
    grassLastX = camX; grassLastZ = camZ;
  }

  // Preserve the source transforms for collision, seats and the next view.
  // Only compact GPU instance buffers, without allocating new geometry.
  const batches: [THREE.InstancedMesh | null, InstanceItem[], number][] = [
    [hedgeMesh, hedgeItems, 350],
    [shrubMesh, shrubItems, 240],
    [reedMesh, reedItems, 180],
    [benchMesh, benchItems, 220],
    [lampMesh, lampItems, 350],
    [lampGlassMesh, lampGlassItems, 350],
    [lampGlowMesh, lampGlowItems, 350],
    [signMesh, signItems, 180],
    [group.getObjectByName('environment-sign-text') as THREE.InstancedMesh, signItems, 100],
  ];
  let revision = 0;
  function update(camera: THREE.PerspectiveCamera, view?: MobileView): void {
    if (view && revision !== view.revision) {
      revision = view.revision;
      const altitude = Math.max(0, camera.position.y);
      for (const [mesh, items, range] of batches) {
        if (!mesh) continue;
        let count = 0;
        for (const item of items) {
          const m = item.matrix.elements;
          if (!view.includes(m[12], m[13], m[14], range + altitude * 0.6)) continue;
          mesh.setMatrixAt(count, item.matrix);
          if (item.color) mesh.setColorAt(count, item.color);
          count++;
        }
        mesh.count = count;
        mesh.visible = count > 0;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
    const dx = camera.position.x - grassLastX;
    const dz = camera.position.z - grassLastZ;
    if (dx * dx + dz * dz > 25 || grassInRange !== camera.position.y < 24) rebuildGrass(camera);
  }

  function setQuality(preset: QualityPreset): void {
    grassPreset = preset;
    grassStatsCapacity = preset.grassRadius > 0 ? grassCapacity : 0;
    grassLastX = Infinity;
    grassLastZ = Infinity;
    if (preset.grassRadius <= 0) {
      grassMesh.count = 0;
      grassMesh.visible = false;
      grassStats = 0;
    }
  }

  const stats: PropsStats = {
    get hedges() { return hedgeItems.length; },
    get shrubs() { return shrubItems.length; },
    get reeds() { return reedItems.length; },
    get benches() { return benchMatrices.length; },
    get lamps() { return lampItems.length; },
    get signs() { return signItems.length; },
    get grassTufts() { return grassStats; },
    get grassCapacity() { return grassStatsCapacity; },
  };

  return { group, stats, obstacles, update, setQuality };
}

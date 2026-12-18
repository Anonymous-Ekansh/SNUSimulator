import { createLightField } from './lightField';
import * as THREE from 'three';
import type { Seat } from '../environment/requests';
import type { ObstacleCircle } from '../environment/props';
import {
  GeometryBucket,
  Rng,
  SignAtlas,
  countTriangles,
  createInteriorMaterials,
  unitDoorGeometry,
  type InteriorMaterials,
} from './kit';
import {
  OrientedMultiFloorCollision,
  type FloorData,
  type FloorObstacle,
  type FloorWall,
  type LocalRect,
  type Platform,
  type Ramp,
} from './collision';

export type RoomKind =
  | 'classroom'
  | 'lectureHall'
  | 'tieredClassroom'
  | 'seminarHall'
  | 'auditorium'
  | 'computerLab'
  | 'electronicsLab'
  | 'physicsLab'
  | 'researchLab'
  | 'facultyOffice'
  | 'phdOffice'
  | 'adminOffice'
  | 'hostelRoom'
  | 'commonRoom'
  | 'washroom'
  | 'library'
  | 'diningHall'
  | 'canteen'
  | 'gym'
  | 'sportsHall'
  | 'shop'
  | 'lobby'
  | 'corridor'
  | 'stairhall'
  | 'readingRoom'
  | 'restricted';

export interface DoorRequest {
  /** Hinge position in the writer's frame. */
  x: number;
  z: number;
  width: number;
  height: number;
  /** +1 swings toward local -z, -1 swings toward local +z (in the writer's frame). */
  swing: number;
  open: boolean;
  locked?: boolean;
  label: string;
}

export interface DoorRecord {
  id: number;
  level: number;
  label: string;
  hingeX: number;
  hingeZ: number;
  width: number;
  height: number;
  closedAngle: number;
  openAngle: number;
  open: boolean;
  locked: boolean;
  rectId: string;
  instanceIndex: number;
}

export interface RoomRecord {
  code: string;
  name: string;
  kind: RoomKind;
  level: number;
  /** World (pocket) coordinates. */
  x: number;
  z: number;
  doorX: number;
  doorZ: number;
  /** Door position in local interior coordinates, for the floor map. */
  localRect: LocalRect;
  doorLocal: { x: number; z: number };
}

export interface LightSpec {
  x: number;
  z: number;
  y: number;
  color: number;
  intensity: number;
  distance: number;
}

export interface RoomMeta {
  code: string;
  name: string;
  kind: RoomKind;
  /** Centre of the room in writer frame. */
  x: number;
  z: number;
  /** Door position (inside the room, next to the opening) in writer frame. */
  doorX: number;
  doorZ: number;
  rect: LocalRect;
}

interface Transform {
  tx: number;
  tz: number;
  rot: number;
}

function mapX(x: number, t: Transform): number {
  return t.tx + (t.rot ? -x : x);
}
function mapZ(z: number, t: Transform): number {
  return t.tz + (t.rot ? -z : z);
}
function mapRect(r: LocalRect, t: Transform): LocalRect {
  const ax = mapX(r.x0, t),
    bx = mapX(r.x1, t);
  const az = mapZ(r.z0, t),
    bz = mapZ(r.z1, t);
  return { x0: Math.min(ax, bx), z0: Math.min(az, bz), x1: Math.max(ax, bx), z1: Math.max(az, bz) };
}

/** Per-floor writer. Coordinates are floor-local: x/z metres, y above the floor. */
export class FloorWriter {
  readonly level: number;
  readonly baseY: number;
  readonly geometry: GeometryBucket;
  readonly walls: FloorWall[];
  readonly obstacles: FloorObstacle[];
  readonly walk: LocalRect[];
  readonly platforms: Platform[];
  readonly ramps: Ramp[];
  readonly doors: (DoorRequest & { level: number; rotation: number })[];
  readonly seats: { x: number; z: number; yaw: number; height: number }[];
  readonly rooms: RoomMeta[];
  readonly lights: LightSpec[];
  readonly transform: Transform;
  readonly assembly: InteriorAssembly;
  /** Root floor writer that owns the shared storage for this floor. */
  readonly root: FloorWriter;

  constructor(
    assembly: InteriorAssembly,
    level: number,
    baseY: number,
    transform: Transform,
    parent?: FloorWriter,
  ) {
    this.assembly = assembly;
    this.level = level;
    this.baseY = baseY;
    this.transform = transform;
    if (parent) {
      // Sections share their floor's buffers; only the coordinate transform differs.
      this.root = parent.root;
      this.geometry = parent.root.geometry;
      this.walls = parent.root.walls;
      this.obstacles = parent.root.obstacles;
      this.walk = parent.root.walk;
      this.platforms = parent.root.platforms;
      this.ramps = parent.root.ramps;
      this.doors = parent.root.doors;
      this.seats = parent.root.seats;
      this.rooms = parent.root.rooms;
      this.lights = parent.root.lights;
    } else {
      this.root = this;
      this.geometry = new GeometryBucket();
      this.walls = [];
      this.obstacles = [];
      this.walk = [];
      this.platforms = [];
      this.ramps = [];
      this.doors = [];
      this.seats = [];
      this.rooms = [];
      this.lights = [];
    }
  }

  private tx(x: number): number {
    return mapX(x, this.transform);
  }
  private tz(z: number): number {
    return mapZ(z, this.transform);
  }
  private rot(): number {
    return this.transform.rot;
  }

  cushion(w: number, h: number, d: number, x: number, y: number, z: number, hex: number): void {
    this.geometry.box(w, h, d, this.tx(x), this.baseY + y, this.tz(z), hex, this.rot(), true);
  }
  foliage(x: number, z: number, scale: number) {
    this.geometry.foliage(this.tx(x), this.baseY, this.tz(z), scale);
  }
  contact(x: number, z: number, w: number, d: number, y = 0.026): void {
    this.geometry.contact(this.tx(x), this.baseY + y, this.tz(z), w, d);
  }

  box(w: number, h: number, d: number, x: number, y: number, z: number, hex: number, rotY = 0): void {
    this.geometry.box(w, h, d, this.tx(x), this.baseY + y, this.tz(z), hex, rotY + this.rot());
  }

  glass(w: number, h: number, d: number, x: number, y: number, z: number, hex: number): void {
    this.geometry.boxGlass(w, h, d, this.tx(x), this.baseY + y, this.tz(z), hex);
  }

  emissive(w: number, h: number, d: number, x: number, y: number, z: number, hex: number, rotY = 0): void {
    this.geometry.emissiveBox(w, h, d, this.tx(x), this.baseY + y, this.tz(z), hex, rotY + this.rot());
  }

  cyl(
    rTop: number,
    rBottom: number,
    h: number,
    x: number,
    y: number,
    z: number,
    hex: number,
    seg = 10,
    rotZ = 0,
    rotX = 0,
  ): void {
    this.geometry.cyl(rTop, rBottom, h, this.tx(x), this.baseY + y, this.tz(z), hex, seg, rotZ, rotX);
  }

  sphere(r: number, x: number, y: number, z: number, hex: number, sx = 1, sy = 1, sz = 1): void {
    this.geometry.sphere(r, this.tx(x), this.baseY + y, this.tz(z), hex, sx, sy, sz);
  }

  cone(r: number, h: number, x: number, y: number, z: number, hex: number, seg = 8): void {
    this.geometry.cone(r, h, this.tx(x), this.baseY + y, this.tz(z), hex, seg);
  }

  sign(
    lines: string[] | string,
    opts: { bg?: string; fg?: string; cellW?: number; cellH?: number; font?: number },
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    yaw = 0,
  ): void {
    const arr = typeof lines === 'string' ? [lines] : lines;
    const atlas: SignAtlas = this.assembly.atlas;
    const cell = atlas.add(arr, { bg: opts.bg, fg: opts.fg, w: opts.cellW, h: opts.cellH, font: opts.font });
    this.geometry.sign(
      { cell, w, h, x: this.tx(x), y: this.baseY + y, z: this.tz(z), yaw: yaw + this.rot() },
      atlas,
    );
  }

  wall(x0: number, z0: number, x1: number, z1: number, id?: string): void {
    const r = mapRect(
      { x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1) },
      this.transform,
    );
    this.walls.push({ ...r, id });
  }

  obstacle(x: number, z: number, r: number): void {
    this.obstacles.push({ x: this.tx(x), z: this.tz(z), r });
  }

  walkRect(x0: number, z0: number, x1: number, z1: number): void {
    this.walk.push(
      mapRect(
        { x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1) },
        this.transform,
      ),
    );
  }

  platform(x0: number, z0: number, x1: number, z1: number, h: number): void {
    this.platforms.push({
      ...mapRect(
        { x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1) },
        this.transform,
      ),
      h,
    });
  }

  ramp(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    axis: 'x' | 'z',
    from: number,
    to: number,
    h0: number,
    h1: number,
  ): void {
    const rect = mapRect(
      { x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1) },
      this.transform,
    );
    let f = axis === 'x' ? this.tx(from) : this.tz(from);
    let t = axis === 'x' ? this.tx(to) : this.tz(to);
    let low = h0;
    let high = h1;
    if (this.rot()) {
      [f, t] = [t, f];
      [low, high] = [h1, h0];
    }
    this.ramps.push({ ...rect, axis, from: f, to: t, h0: low, h1: high });
  }

  door(req: DoorRequest): void {
    const hingeX = this.tx(req.x);
    const hingeZ = this.tz(req.z);
    this.doors.push({
      ...req,
      x: hingeX,
      z: hingeZ,
      swing: req.swing,
      level: this.level,
      rotation: this.rot() % (Math.PI * 2),
    });
    this.assembly.doorCount += 1;
  }

  seat(x: number, z: number, yaw: number, height: number): void {
    this.seats.push({ x: this.tx(x), z: this.tz(z), yaw: yaw + this.rot(), height: this.baseY + height });
  }

  light(x: number, z: number, y: number, color = 0xffe9cc, intensity = 34, distance = 20): void {
    this.lights.push({ x: this.tx(x), z: this.tz(z), y: this.baseY + y, color, intensity, distance });
  }

  room(meta: RoomMeta): void {
    this.rooms.push({
      ...meta,
      x: this.tx(meta.x),
      z: this.tz(meta.z),
      doorX: this.tx(meta.doorX),
      doorZ: this.tz(meta.doorZ),
      rect: mapRect(meta.rect, this.transform),
    });
  }
}

/** Creates a room-local writer oriented so its door wall is always local +z. */
export function section(floor: FloorWriter, cx: number, cz: number, rot = 0): FloorWriter {
  return new FloorWriter(
    floor.assembly,
    floor.level,
    floor.baseY,
    {
      tx: mapX(cx, floor.transform),
      tz: mapZ(cz, floor.transform),
      rot: (floor.transform.rot + rot) % (Math.PI * 2),
    },
    floor,
  );
}

export interface InteriorAssemblyOptions {
  id: string;
  name: string;
  /** Pocket position and rotation in world space. */
  origin: { x: number; z: number };
  angle: number;
  levelCount: number;
  floorHeight: number;
  seed: number;
  /** Entry and exit points in local interior coordinates. */
  entryLocal: { x: number; z: number; yaw: number };
  exitLocal: { x: number; z: number };
}

export interface BuiltInterior {
  id: string;
  name: string;
  group: THREE.Group;
  collision: OrientedMultiFloorCollision;
  materials: InteriorMaterials;
  seats: Seat[];
  rooms: RoomRecord[];
  doors: DoorRecord[];
  plans: FloorData[];
  floorLevels: number;
  floorHeight: number;
  /** Pocket-space local origin used for floor switching. */
  origin: { x: number; z: number };
  angle: number;
  entry: { x: number; z: number; yaw: number };
  exit: { x: number; z: number };
  setCurrentLevel(level: number): void;
  updateVisibility(x: number, z: number): void;
  currentLevel(): number;
  toggleDoor(id: number): void;
  nearestDoor(x: number, z: number, y: number, radius: number): DoorRecord | null;
  floorLanding(level: number): { x: number; z: number; yaw: number };
  localToWorld(lx: number, lz: number): { x: number; z: number };
  worldToLocal(wx: number, wz: number): { x: number; z: number };
  floorLabel(level: number): string;
  stats: { triangles: number; drawCalls: number; rooms: number; doors: number };
  dispose(): void;
}

/**
 * Assembles a multi-storey interior from floor writers: builds merged meshes
 * per floor, an instanced door system, signage and the collision model.
 */
export class InteriorAssembly {
  readonly atlas = new SignAtlas();
  readonly options: InteriorAssemblyOptions;
  readonly writers = new Map<number, FloorWriter>();
  readonly rng: Rng;
  doorCount = 0;
  walkCount = 0;

  constructor(options: InteriorAssemblyOptions) {
    this.options = options;
    this.rng = new Rng(options.seed);
  }

  floor(level: number): FloorWriter {
    let writer = this.writers.get(level);
    if (!writer) {
      writer = new FloorWriter(this, level, level * this.options.floorHeight, { tx: 0, tz: 0, rot: 0 });
      this.writers.set(level, writer);
    }
    return writer;
  }

  finish(renderer?: THREE.WebGLRenderer): BuiltInterior {
    const { id, name, origin, angle, levelCount, floorHeight, entryLocal, exitLocal } = this.options;

    const group = new THREE.Group();
    group.name = `interior-${id}`;
    group.position.set(origin.x, 0, origin.z);
    group.rotation.y = angle;
    group.visible = false;

    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const toWorldX = (lx: number, lz: number) => origin.x + cos * lx + sin * lz;
    const toWorldZ = (lx: number, lz: number) => origin.z - sin * lx + cos * lz;
    const toLocalX = (wx: number, wz: number) => cos * (wx - origin.x) - sin * (wz - origin.z);
    const toLocalZ = (wx: number, wz: number) => sin * (wx - origin.x) + cos * (wz - origin.z);

    // Collision bounds: union of every walkable rectangle plus a margin.
    let minX = Infinity,
      minZ = Infinity,
      maxX = -Infinity,
      maxZ = -Infinity;
    const floorData: FloorData[] = [];
    const writersRef = this.writers;
    const ordered = [...writersRef.values()].sort((a, b) => a.level - b.level);
    for (const w of ordered) {
      // Stair ramps and landing platforms live outside the walk rects, so the
      // collision bounds must include them as well.
      for (const r of [...w.walk, ...w.platforms, ...w.ramps]) {
        minX = Math.min(minX, r.x0);
        maxX = Math.max(maxX, r.x1);
        minZ = Math.min(minZ, r.z0);
        maxZ = Math.max(maxZ, r.z1);
      }
      floorData.push({
        level: w.level,
        y: w.baseY,
        walls: w.walls,
        obstacles: w.obstacles,
        walk: w.walk,
        platforms: w.platforms,
        ramps: w.ramps,
      });
    }
    // Include every level even if it has no writer (avoids gaps in the stair model).
    for (let l = 0; l < levelCount; l += 1) {
      if (!this.writers.has(l)) {
        floorData.push({
          level: l,
          y: l * floorHeight,
          walls: [],
          obstacles: [],
          walk: [],
          platforms: [],
          ramps: [],
        });
      }
    }
    floorData.sort((a, b) => a.level - b.level);
    const bounds: LocalRect = { x0: minX - 0.7, z0: minZ - 0.7, x1: maxX + 0.7, z1: maxZ + 0.7 };
    const field = createLightField(bounds, levelCount, floorHeight);
    const materials = createInteriorMaterials(this.atlas, field, renderer);
    const collision = new OrientedMultiFloorCollision(origin, angle, floorData, bounds, floorHeight);

    const floorGroups = new Map<number, THREE.Group>();
    const floorLights = new Map<number, THREE.PointLight[]>();
    const doorMeshes = new Map<number, THREE.InstancedMesh>();
    const doorGeometry = unitDoorGeometry();
    const doors: DoorRecord[] = [];
    const rooms: RoomRecord[] = [];
    const seats: Seat[] = [];
    const matrix = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const pos = new THREE.Vector3();
    const scale = new THREE.Vector3(1, 1, 1);

    const setDoorMatrix = (door: DoorRecord, mesh: THREE.InstancedMesh) => {
      const a = door.open ? door.openAngle : door.closedAngle;
      pos.set(door.hingeX, door.level * floorHeight + 0.02, door.hingeZ);
      euler.set(0, a, 0);
      quat.setFromEuler(euler);
      scale.set(door.width, door.height, 1);
      matrix.compose(pos, quat, scale);
      mesh.setMatrixAt(door.instanceIndex, matrix);
      mesh.instanceMatrix.needsUpdate = true;
    };
    const refreshDoor = (door: DoorRecord) => {
      const mesh = doorMeshes.get(door.level);
      if (mesh) setDoorMatrix(door, mesh);
    };

    let triangles = 0;
    let drawCalls = 0;
    for (const w of ordered) {
      w.geometry.bake(field, w.level, w.baseY, floorHeight);
      const fg = w.geometry.build(materials, `floor-${w.level}`);
      w.geometry.dispose();
      const lights: THREE.PointLight[] = [];
      // Group local fixtures into four broad pools. Keep a bounded shader
      // cost regardless of the number of desks, rooms or ceiling panels.
      const pools = new Map<number, LightSpec>();
      for (const lamp of w.lights) {
        const key = (lamp.x > 0 ? 2 : 0) + (lamp.z > 0 ? 1 : 0);
        const pool = pools.get(key);
        if (!pool) pools.set(key, { ...lamp });
        else {
          const t = lamp.intensity / (pool.intensity + lamp.intensity);
          pool.x += (lamp.x - pool.x) * t;
          pool.z += (lamp.z - pool.z) * t;
          pool.intensity += lamp.intensity;
          pool.distance = Math.max(pool.distance, lamp.distance);
        }
      }
      for (const l of pools.values()) {
        l.intensity = Math.min(42, l.intensity);
        const light = new THREE.PointLight(l.color, l.intensity, l.distance, 1.7);
        light.position.set(l.x, l.y, l.z);
        light.visible = false;
        fg.add(light);
        lights.push(light);
      }
      // Instanced door leaves for this floor.
      if (w.doors.length) {
        const inst = new THREE.InstancedMesh(doorGeometry, materials.doors, w.doors.length);
        inst.name = `floor-${w.level}-doors`;
        inst.frustumCulled = false;
        w.doors.forEach((req, index) => {
          const hingeX = req.x;
          const hingeZ = req.z;
          // The panel rect (closed) spans the doorway in the wall plane. The
          // hinge sits at one end, so the span direction depends on the
          // section rotation (0 for left-side rooms, π for right-side rooms).
          const dir = Math.cos(req.rotation) >= 0 ? 1 : -1;
          const xa = hingeX;
          const xb = hingeX + dir * req.width;
          const rect: LocalRect = {
            x0: Math.min(xa, xb) - 0.08,
            z0: hingeZ - 0.11,
            x1: Math.max(xa, xb) + 0.08,
            z1: hingeZ + 0.11,
          };
          // Panel extends along +x in its section's closed state; rotation places it in the wall.
          const closedAngle = req.rotation;
          const openAngle = closedAngle + req.swing * (Math.PI / 2) * 0.94;
          const rectId = collision.addDynamicRect(w.level, rect, !req.open);
          // Doorway is perpendicular to wall: rect must cover the opening across its span.
          const record: DoorRecord = {
            id: doors.length,
            level: w.level,
            label: req.label,
            hingeX,
            hingeZ,
            width: req.width,
            height: req.height,
            closedAngle,
            openAngle,
            open: req.open,
            locked: req.locked ?? false,
            rectId,
            instanceIndex: index,
          };
          doors.push(record);
          setDoorMatrix(record, inst);
        });
        fg.add(inst);
        doorMeshes.set(w.level, inst);
      }
      fg.visible = false;
      fg.traverse((node) => {
        if ((node as THREE.Mesh).isMesh) drawCalls += 1;
      });
      triangles += countTriangles(fg);
      group.add(fg);
      floorGroups.set(w.level, fg);
      floorLights.set(w.level, lights);

      for (const r of w.rooms) {
        rooms.push({
          code: r.code,
          name: r.name,
          kind: r.kind,
          level: w.level,
          x: toWorldX(r.x, r.z),
          z: toWorldZ(r.x, r.z),
          doorX: toWorldX(r.doorX, r.doorZ),
          doorZ: toWorldZ(r.doorX, r.doorZ),
          localRect: r.rect,
          doorLocal: { x: r.doorX, z: r.doorZ },
        });
      }
      for (const s of w.seats) {
        seats.push({ x: toWorldX(s.x, s.z), z: toWorldZ(s.x, s.z), yaw: s.yaw + angle, height: s.height });
      }
    }

    let currentLevel = 0;
    function setCurrentLevel(level: number): void {
      currentLevel = Math.max(0, Math.min(levelCount - 1, level));
      for (const [l, fg] of floorGroups) {
        const visible = Math.abs(l - currentLevel) <= 1;
        fg.visible = visible;
        for (const light of floorLights.get(l) ?? []) light.visible = visible && l === currentLevel;
      }
    }
    function toggleDoor(doorId: number): void {
      const door = doors[doorId];
      if (!door || door.locked) return;
      door.open = !door.open;
      collision.setRectActive(door.rectId, !door.open);
      refreshDoor(door);
    }

    const landings = new Map<number, { x: number; z: number; yaw: number }>();
    return {
      id,
      name,
      group,
      collision,
      materials,
      seats,
      rooms,
      doors,
      plans: floorData,
      floorLevels: levelCount,
      floorHeight,
      origin,
      angle,
      entry: {
        x: toWorldX(entryLocal.x, entryLocal.z),
        z: toWorldZ(entryLocal.x, entryLocal.z),
        yaw: entryLocal.yaw + angle,
      },
      exit: { x: toWorldX(exitLocal.x, exitLocal.z), z: toWorldZ(exitLocal.x, exitLocal.z) },
      setCurrentLevel,
      // Upper galleries and stairs are visible from circulation spaces only.
      updateVisibility(wx, wz) {
        if (levelCount === 1) return;
        const x = toLocalX(wx, wz),
          z = toLocalZ(wx, wz);
        const enclosed = rooms.some(
          (r) =>
            r.level === currentLevel &&
            x > r.localRect.x0 + 0.35 &&
            x < r.localRect.x1 - 0.35 &&
            z > r.localRect.z0 + 0.8 &&
            z < r.localRect.z1 - 0.8,
        );
        for (const [l, fg] of floorGroups)
          fg.visible = l === currentLevel || (!enclosed && Math.abs(l - currentLevel) === 1);
      },
      currentLevel: () => currentLevel,
      toggleDoor,
      nearestDoor(wx: number, wz: number, wy: number, radius: number): DoorRecord | null {
        let best: DoorRecord | null = null;
        let bestDist = radius;
        for (const d of doors) {
          if (d.locked) continue;
          const base = d.level * floorHeight;
          if (Math.abs(wy - base) > 1.6) continue;
          // Measure to the centre of the doorway.
          const dDir = Math.cos(d.closedAngle) >= 0 ? 1 : -1;
          const dwx = toWorldX(d.hingeX + dDir * d.width * 0.5, d.hingeZ);
          const dwz = toWorldZ(d.hingeX + dDir * d.width * 0.5, d.hingeZ);
          const dist = Math.hypot(wx - dwx, wz - dwz);
          if (dist < bestDist) {
            bestDist = dist;
            best = d;
          }
        }
        return best;
      },
      floorLanding(level: number): { x: number; z: number; yaw: number } {
        const cached = landings.get(level);
        if (cached) return cached;
        const w = writersRef.get(level);
        let lx = 0,
          lz = 0;
        if (w && w.walk.length) {
          const r = w.walk[0];
          lx = (r.x0 + r.x1) / 2;
          lz = 0;
        }
        const result = { x: toWorldX(lx, lz), z: toWorldZ(lx, lz), yaw: angle - Math.PI / 2 };
        landings.set(level, result);
        return result;
      },
      localToWorld(lx: number, lz: number) {
        return { x: toWorldX(lx, lz), z: toWorldZ(lx, lz) };
      },
      worldToLocal(wx: number, wz: number) {
        return { x: toLocalX(wx, wz), z: toLocalZ(wx, wz) };
      },
      floorLabel(level: number): string {
        if (level === 0) return 'Ground floor';
        if (level === 1) return 'First floor';
        if (level === 2) return 'Second floor';
        if (level === 3) return 'Third floor';
        return `Floor ${level}`;
      },
      stats: { triangles, drawCalls, rooms: rooms.length, doors: doors.length },
      dispose(): void {
        group.traverse((node) => {
          const mesh = node as THREE.Mesh;
          if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
          if (mesh.isMesh && mesh.geometry && mesh.geometry !== doorGeometry) mesh.geometry.dispose();
        });
        doorGeometry.dispose();
        materials.dispose();
        for (const w of ordered) w.geometry.dispose();
        writersRef.clear();
      },
    };
  }
}

/** Convenience: world-space obstacle list for an interior (unused by campus collision). */
export function noObstacles(): ObstacleCircle[] {
  return [];
}

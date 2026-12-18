import type * as THREE from 'three';
import type { BuiltInterior, DoorRecord, RoomRecord } from './builder';
import type { CollisionWorld } from '../player/collisionWorld';
import type { PlayerController } from '../player/controller';
import type { EnterableBuilding } from './buildings';

export interface IndoorInfo {
  buildingId: string;
  building: string;
  level: number;
  floorLabel: string;
  floors: { level: number; label: string }[];
  rooms: RoomRecord[];
  plan: BuiltInterior['plans'][number];
  origin: { x: number; z: number };
  angle: number;
}

export interface RoomSearchResult {
  code: string;
  name: string;
  building: string;
  floor: string;
  level: number;
}

export interface InteractionChoice {
  kind: 'exit' | 'door' | 'locked';
  label: string;
  door?: DoorRecord;
}

interface CacheEntry {
  interior: BuiltInterior;
  used: number;
}

/** Small deterministic hash for stable ordering. */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Owns every enterable building: lazy construction, the pocket scene switch,
 * collision hand-off, doors, floor travel and the room directory used by
 * indoor navigation and search.
 */
export class InteriorManager {
  currentBuilding: EnterableBuilding | null = null;
  current: BuiltInterior | null = null;
  savedOutside = { x: 0, z: 0, yaw: 0 };
  private exitGuardUntil = 0;
  private exitArmed = false;
  private readonly cache = new Map<string, CacheEntry>();

  private useClock = 0;
  private lastLevel = -1;
  onToast?: (message: string) => void;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly worldRoot: THREE.Object3D,
    private readonly worldCollision: CollisionWorld,
    private readonly player: PlayerController,
    private readonly lighting: { setInterior(active: boolean): void },
    private readonly renderer?: THREE.WebGLRenderer,
    private readonly maxCached = 2,
  ) {}

  get isInside(): boolean {
    return this.current !== null;
  }

  private ensureBuilt(building: EnterableBuilding): BuiltInterior {
    let entry = this.cache.get(building.id);
    if (!entry) {
      const interior = building.build(this.renderer);
      this.scene.add(interior.group);
      entry = { interior, used: ++this.useClock };
      this.cache.set(building.id, entry);

      // Evict least recently used interiors other than the active one.
      while (this.cache.size > this.maxCached) {
        let oldest: [string, CacheEntry] | null = null;
        for (const item of this.cache) {
          if (item[0] === building.id || item[0] === this.currentBuilding?.id) continue;
          if (!oldest || item[1].used < oldest[1].used) oldest = item;
        }
        if (!oldest) break;
        const [id, stale] = oldest;
        this.scene.remove(stale.interior.group);
        stale.interior.dispose();
        this.cache.delete(id);
      }
    }
    entry.used = ++this.useClock;
    return entry.interior;
  }

  nearestEntrance(x: number, z: number): EnterableBuilding | null {
    if (this.isInside) return null;
    let best: EnterableBuilding | null = null;
    let bestD = Infinity;
    for (const { building, gate } of this.gates) {
      const d = Math.hypot(x - gate.x, z - gate.z);
      if (d < bestD && d <= (building.kind === 'library' ? 7.5 : 6.2)) {
        best = building;
        bestD = d;
      }
    }
    if (bestD <= 2.4) return best;
    // Alternate approaches require an explicit E/tap. Never pull walkers
    // through the side of a building as they pass it.
    const near = this.worldCollision.nearbyBuilding(x, z, this.footprints, 3.5);
    return near ? (this.registry.find((b) => b.footprintId === near) ?? best) : best;
  }

  private footprints = new Set<string>();
  private gates: { building: EnterableBuilding; gate: EnterableBuilding['entrance'] }[] = [];
  registry: EnterableBuilding[] = [];

  setRegistry(registry: EnterableBuilding[]): void {
    this.registry = registry;
    this.footprints = new Set(registry.map((b) => b.footprintId));
    this.gates = registry.flatMap((building) =>
      (building.approaches ?? [building.entrance]).map((gate) => ({ building, gate })),
    );
  }

  autoEnter(): EnterableBuilding | null {
    if (this.isInside || performance.now() < this.exitGuardUntil || this.player.speed < 0.25) return null;
    let best: EnterableBuilding | null = null;
    let bestD = 1.4;
    for (const { building, gate } of this.gates) {
      const dx = this.player.x - gate.x,
        dz = this.player.z - gate.z;
      const d = Math.hypot(dx, dz);
      if (d > bestD) continue;
      const ox = Math.sin(gate.yaw),
        oz = Math.cos(gate.yaw);
      if (this.player.vx * ox + this.player.vz * oz >= 0) continue;
      if (d > 0.6 && dx * ox + dz * oz < d * 0.5) continue;
      bestD = d;
      best = building;
    }
    return best;
  }

  /** Walking into the ground-floor exit door leaves the building. */
  atExit(): boolean {
    if (!this.current || !this.exitArmed || this.current.collision.level !== 0) return false;
    const exit = this.current.exit;
    return Math.hypot(this.player.x - exit.x, this.player.z - exit.z) < 1.35;
  }

  enter(buildingId?: string): boolean {
    const building = buildingId
      ? this.registry.find((b) => b.id === buildingId)
      : (this.nearestEntrance(this.player.x, this.player.z) ??
        this.registry.find((b) => b.id === 'central-library'));
    if (!building) return false;
    if (this.current) this.exit(true);
    if (this.player.bike) this.player.setBike(false);
    this.savedOutside = { x: this.player.x, z: this.player.z, yaw: this.player.camYaw };
    const interior = this.ensureBuilt(building);
    this.currentBuilding = building;
    this.current = interior;
    this.lastLevel = 0;
    this.exitArmed = false;
    interior.collision.setReferenceY(0);
    interior.setCurrentLevel(0);
    this.worldRoot.visible = false;
    interior.group.visible = true;
    this.lighting.setInterior(true);
    this.player.setCollision(interior.collision);
    this.player.teleport(interior.entry.x, interior.entry.z, interior.entry.yaw);
    interior.collision.setReferenceY(0);
    this.onToast?.(`${building.name} · ${interior.floorLabel(0)}`);
    return true;
  }

  exit(silent = false): void {
    if (!this.current) return;
    const building = this.currentBuilding;
    this.current.group.visible = false;
    this.current = null;
    this.currentBuilding = null;
    this.worldRoot.visible = true;
    this.lighting.setInterior(false);
    this.player.setCollision(this.worldCollision);
    let x = this.savedOutside.x;
    let z = this.savedOutside.z;
    if (building) {
      // Step clear of the gate so the auto-entry zone does not fire again at once.
      const gate = (building.approaches ?? [building.entrance]).find(
        (p) => Math.hypot(x - p.x, z - p.z) < 2.4,
      );
      if (gate) {
        x = gate.x + Math.sin(gate.yaw) * 2.4;
        z = gate.z + Math.cos(gate.yaw) * 2.4;
      }
    }
    this.exitGuardUntil = performance.now() + 1000;
    this.player.teleport(x, z, this.savedOutside.yaw);
    if (!silent) this.onToast?.('Back outside');
  }

  /** Sync floor visibility and open room doors as the player walks up to them. */
  update(): void {
    if (!this.current) return;
    const interior = this.current;
    const level = interior.collision.level;
    if (level !== this.lastLevel) {
      this.lastLevel = level;
      interior.setCurrentLevel(level);
    }
    const p = this.player;
    interior.updateVisibility(p.x, p.z);
    // Leaving needs one step inside first, so a small lobby cannot bounce the player back out.
    if (!this.exitArmed && Math.hypot(p.x - interior.exit.x, p.z - interior.exit.z) > 1.8)
      this.exitArmed = true;
    for (const door of interior.doors) {
      if (door.open || door.locked) continue;
      if (Math.abs(p.y - door.level * interior.floorHeight) > 1.7) continue;
      const dir = Math.cos(door.closedAngle) >= 0 ? 1 : -1;
      const c = interior.localToWorld(door.hingeX + dir * door.width * 0.5, door.hingeZ);
      if (Math.hypot(p.x - c.x, p.z - c.z) < 2.5) interior.toggleDoor(door.id);
    }
  }

  indoorInfo(): IndoorInfo | null {
    if (!this.current || !this.currentBuilding) return null;
    const interior = this.current;
    const level = interior.collision.level;
    const rooms = interior.rooms.filter(
      (r) => r.level === level && r.kind !== 'corridor' && r.kind !== 'lobby',
    );
    return {
      plan: interior.plans[level],
      origin: interior.origin,
      angle: interior.angle,
      buildingId: this.currentBuilding.id,
      building: this.currentBuilding.name,
      level,
      floorLabel: interior.floorLabel(level),
      floors: Array.from({ length: interior.floorLevels }, (_, l) => ({
        level: l,
        label: interior.floorLabel(l),
      })),
      rooms,
    };
  }

  /** Room search for the map's search field. */
  searchRooms(query: string, insideBuilding?: string): RoomSearchResult[] {
    const q = query.trim().toLowerCase();
    // The schedule is intentionally independent of the WebGL cache.
    const matches: RoomSearchResult[] = [];
    for (const building of this.registry) {
      const here = building.id === insideBuilding;
      if (!here && (!q || building.kind === 'hostel')) continue;
      for (const { code, name, level } of building.directory) {
        if (!code.toLowerCase().includes(q) && !name.toLowerCase().includes(q)) continue;
        matches.push({ code, name, level, building: building.name, floor: this.floorLabel(building, level) });
      }
    }
    return matches
      .sort(
        (a, b) =>
          Number(b.code.toLowerCase() === q) - Number(a.code.toLowerCase() === q) ||
          Number(b.building === this.currentBuilding?.name) -
            Number(a.building === this.currentBuilding?.name),
      )
      .slice(0, 12);
  }

  private floorLabel(building: EnterableBuilding, level: number): string {
    void building;
    if (level === 0) return 'Ground floor';
    if (level === 1) return 'First floor';
    if (level === 2) return 'Second floor';
    if (level === 3) return 'Third floor';
    return `Floor ${level}`;
  }

  /** Prompt for doors or exiting while inside. */
  insideInteraction(): InteractionChoice | null {
    if (!this.current) return null;
    const p = this.player;
    const exit = this.current.exit;
    if (
      this.exitArmed &&
      this.current.collision.level === 0 &&
      Math.hypot(p.x - exit.x, p.z - exit.z) < 1.9
    ) {
      return { kind: 'exit', label: `Exit ${this.currentBuilding?.name ?? 'building'}` };
    }
    // Doors open on approach; interacting is only offered for a door that is closed.
    const door = this.current.nearestDoor(p.x, p.z, p.y, 2.2);
    if (door && !door.open) return { kind: 'door', label: `Open ${door.label}`, door };
    return null;
  }

  activateDoor(door: DoorRecord): void {
    if (!this.current) return;
    const wasOpen = door.open;
    this.current.toggleDoor(door.id);
    this.onToast?.(`${wasOpen ? 'Closed' : 'Opened'} ${door.label}`);
  }

  travelToFloor(level: number): boolean {
    if (!this.current) return false;
    const interior = this.current;
    if (level < 0 || level >= interior.floorLevels) return false;
    const spot = interior.floorLanding(level);
    const baseY = level * interior.floorHeight + 0.05;
    interior.collision.setReferenceY(baseY);
    this.player.teleport(spot.x, spot.z, spot.yaw);
    interior.collision.setReferenceY(baseY);
    interior.setCurrentLevel(level);
    this.lastLevel = level;
    this.onToast?.(`${this.currentBuilding?.name ?? ''} · ${interior.floorLabel(level)}`);
    return true;
  }

  /** Navigate to a room by code (for example D319 or B315). */
  travelToRoom(code: string): RoomSearchResult | null {
    const q = code.trim().toLowerCase();
    if (!q) return null;
    const exact = (b: EnterableBuilding) => b.directory.find((r) => r.code.toLowerCase() === q);
    const building =
      this.currentBuilding && exact(this.currentBuilding)
        ? this.currentBuilding
        : this.registry.find((b) => b.kind !== 'hostel' && exact(b));
    if (!building) return null;
    const room = exact(building);
    if (!room) return null;
    const result: RoomSearchResult = {
      code: room.code,
      name: room.name,
      building: building.name,
      floor: this.floorLabel(building, room.level),
      level: room.level,
    };
    if (this.currentBuilding?.id === building.id && this.current) {
      const record = this.current.rooms.find((r) => r.code === room.code);
      if (!record) return null;
      this.goToRoomDoor(record);
      this.onToast?.(`${room.code} · ${room.name} · ${result.floor}`);
    } else {
      if (this.current) this.exit(true);
      const spot = this.worldCollision.nearestFree(building.entrance.x, building.entrance.z, 0.5);
      this.player.teleport(spot.x, spot.z, building.entrance.yaw);
      this.onToast?.(
        `${building.name}: enter the main door, then take the stairs to ${result.floor} for ${room.code}`,
      );
    }
    return result;
  }

  goToRoomDoor(room: RoomRecord): void {
    if (!this.current) return;
    const interior = this.current;
    const level = room.level;
    const side = Math.sign(room.doorLocal.z);
    const target = interior.localToWorld(room.doorLocal.x, room.doorLocal.z - side * 1.7);
    const baseY = level * interior.floorHeight + 0.05;
    interior.collision.setReferenceY(baseY);
    const free = interior.collision.nearestFree(target.x, target.z, 0.36);
    this.player.teleport(free.x, free.z, interior.angle + (side > 0 ? Math.PI : 0));
    interior.collision.setReferenceY(baseY);
    interior.setCurrentLevel(level);
    this.lastLevel = level;
  }

  /** Record a room visit by code: used by the map room search. */
  roomSearchResultKey(r: RoomSearchResult): string {
    return `${r.building}|${r.code}`;
  }

  /** Stable ordering helper for room lists. */
  stableRoomOrder(rooms: RoomRecord[]): RoomRecord[] {
    return [...rooms].sort((a, b) => hash(a.code) - hash(b.code));
  }

  /** Remove every cached interior (used on context loss or page hide). */
  disposeAll(): void {
    if (this.current) this.exit(true);
    for (const entry of this.cache.values()) {
      this.scene.remove(entry.interior.group);
      entry.interior.dispose();
    }
    this.cache.clear();
  }
}

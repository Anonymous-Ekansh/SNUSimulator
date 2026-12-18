import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { WorldResult } from '../world/buildWorld';
import type { QualityLevel } from '../environment/quality';
import type { LightingState } from '../environment/lighting';
import { localToMinimap, localToWgs84, minimapToLocal, wgs84ToLocal } from '../geo/coordinates';
import type { PlayerController } from '../player/controller';
import type { CollisionWorld } from '../player/collisionWorld';
import type { SpawnPoint } from '../player/spawns';
import type { CampusMap } from '../ui/campusMap';
import type { GameUi, SheetName } from '../ui/gameUi';

export interface BenchResult { ms: number; calls: number; triangles: number; glError: number }

export interface DevEnvironmentControls {
  setTimeOfDay(hours: number): void;
  setQuality(quality: QualityLevel): void;
  getQuality(): QualityLevel;
  getLightingState(): LightingState;
  enterFreeCamera?(): void;
  startExplore?(spawnId?: string): void;
  pause?(): void;
  resume?(): void;
  returnToTitle?(): void;
  openMap?(): void;
  closeMap?(): void;
  openSheet?(name: SheetName): void;
  onInteract?(): void;
  libraryEntrance?: { x: number; z: number; yaw: number };
  interior?: {
    enter(id?: string): boolean | void;
    exit(): void;
    readonly inside: boolean;
    buildings?(): Pick<import('../interiors/buildings').EnterableBuilding, 'id'|'name'|'entrance'|'approaches'>[];
    current?(): import('../interiors/manager').IndoorInfo | null;
    debug?(): unknown;
    travelToFloor?(level: number): boolean;
    travelToRoom?(code: string): import('../interiors/manager').RoomSearchResult | null;
  };
  multiplayer?: {
    host(name: string): Promise<string>;
    join(code: string, name: string): Promise<string>;
    accept(code: string, name: string): Promise<void>;
    leave(): void;
    readonly connected: boolean;
    readonly status: string;
    remote(): { x: number; z: number; name: string; targetX: number; targetZ: number } | null;
  };
  player?: PlayerController;
  collisionWorld?: CollisionWorld;
  map?: CampusMap;
  ui?: GameUi;
  spawns?: SpawnPoint[];
}

declare global {
  interface Window {
    __SNU_DEV__?: ReturnType<typeof installDevTools>;
  }
}

export function installDevTools(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls,
  world: WorldResult,
  renderFrame: () => void,
  env?: DevEnvironmentControls,
) {
  const gl = renderer.getContext();
  const tools = {
    stats: world.stats,
    scene,
    camera,
    controls,
    collision: world.collision,
    environment: world.environment,
    player: env?.player ?? null,
    collisionWorld: env?.collisionWorld ?? null,
    map: env?.map ?? null,
    ui: env?.ui ?? null,
    spawns: env?.spawns ?? [],
    get mode(): string { return env?.ui?.getMode() ?? 'free'; },
    startExplore(spawnId?: string) {
      env?.startExplore?.(spawnId);
      renderFrame();
      return env?.ui?.getMode() ?? 'free';
    },
    pause() { env?.pause?.(); renderFrame(); },
    resume() { env?.resume?.(); renderFrame(); },
    returnToTitle() { env?.returnToTitle?.(); renderFrame(); },
    openMap() { env?.openMap?.(); renderFrame(); },
    closeMap() { env?.closeMap?.(); renderFrame(); },
    openSheet(name: SheetName) { env?.openSheet?.(name); renderFrame(); },
    interact() { env?.onInteract?.(); renderFrame(); },
    libraryEntrance: env?.libraryEntrance ?? null,
    interiorState() { return env?.interior ? { inside: env.interior.inside, current: env.interior.current?.() ?? null } : null; },
    interiorDebug() { return env?.interior?.debug?.() ?? null; },
    interiorBuildings() { return env?.interior?.buildings?.() ?? []; },
    enterInterior(id?: string) { env?.interior?.enter(id); renderFrame(); return env?.interior?.inside ?? false; },
    travelToRoom(code: string) { const r = env?.interior?.travelToRoom?.(code); renderFrame(); return r ?? null; },
    travelToFloor(level: number) { const r = env?.interior?.travelToFloor?.(level); renderFrame(); return r ?? false; },
    exitInterior() { env?.interior?.exit(); renderFrame(); return env?.interior?.inside ?? false; },
    multiplayer: env?.multiplayer ?? null,
    enterFreeCamera() {
      env?.enterFreeCamera?.();
      renderFrame();
    },
    playerState() {
      return env?.player?.getState() ?? null;
    },
    placeAt(x: number, z: number) {
      const place = env?.map?.placeAt(x, z);
      return place ? { id: place.id, name: place.name, category: place.category } : null;
    },
    geo: {
      wgs84ToLocal,
      localToWgs84,
      localToMinimap: (x: number, z: number) => localToMinimap(x, z, world.bounds),
      minimapToLocal: (u: number, v: number) => minimapToLocal(u, v, world.bounds),
    },
    showUncertain(show = true) {
      world.uncertainLayer.visible = show;
      renderFrame();
    },
    frame(count = 1) {
      for (let index = 0; index < count; index += 1) renderFrame();
      return renderer.info.render;
    },
    setView(position: [number, number, number], target: [number, number, number], fov = 42) {
      env?.enterFreeCamera?.();
      camera.fov = fov;
      camera.position.set(position[0], position[1], position[2]);
      camera.updateProjectionMatrix();
      controls.target.set(target[0], target[1], target[2]);
      controls.update();
      renderFrame();
      return renderer.info.render;
    },
    setAerial() {
      env?.enterFreeCamera?.();
      camera.position.set(700, 980, 960);
      controls.target.set(20, 0, -80);
      controls.update();
      renderFrame();
    },
    setTimeOfDay(hours: number) {
      env?.setTimeOfDay(hours);
      renderFrame();
    },
    setQuality(quality: QualityLevel) {
      env?.setQuality(quality);
      renderFrame();
    },
    getQuality(): QualityLevel {
      return env?.getQuality() ?? 'high';
    },
    lightingState(): LightingState | null {
      return env?.getLightingState() ?? null;
    },
    async bench(frameCount = 120): Promise<BenchResult> {
      const pixel = new Uint8Array(4);
      renderFrame();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      const start = performance.now();
      for (let index = 0; index < frameCount; index += 1) renderFrame();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      return {
        ms: Number(((performance.now() - start) / frameCount).toFixed(2)),
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        glError: gl.getError(),
      };
    },
  };
  window.__SNU_DEV__ = tools;
  return tools;
}

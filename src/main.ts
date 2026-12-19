import { createCameraPass } from './environment/cameraPass';
import { storefront } from './landmarks/storefronts';
import { walkers } from './environment/walkers';
import { bindAmbience } from './environment/ambience';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';
import { loadCampus } from './data/loadCampus';
import { buildWorld } from './world/buildWorld';
import { installDevTools } from './debug/devTools';
import { createLightingRig } from './environment/lighting';
import { mobileGPU, QUALITY_PRESETS, defaultQuality, type QualityLevel } from './environment/quality';
import { CollisionWorld } from './player/collisionWorld';
import {
  DEFAULT_CHARACTER_COLORS,
  DEFAULT_CHARACTER_STYLE,
  HAIR_STYLES,
  OUTFIT_STYLES,
  createCharacter,
  type CharacterColorKey,
  type CharacterColors,
  type CharacterStyle,
} from './player/character';
import { PlayerController } from './player/controller';
import { connectEntrances } from './interiors/approaches';
import { createBuildingRegistry } from './interiors/buildings';
import { InteriorManager } from './interiors/manager';
import type { DoorRecord } from './interiors/builder';
import { MultiplayerSession, type NetPlayerState } from './multiplayer/multiplayer';
import { InputManager } from './player/input';
import { SPAWN_POINTS, findSpawn } from './player/spawns';
import { CampusMap, type MapPlace } from './ui/campusMap';
import { BOX_CRICKET, INNER_GATE, PARKING3, HOSTEL_TOWERS, rectRing, type EstimatedPad } from './data/estimatedPlaces';
import { GameUi, type AppMode, type SheetName } from './ui/gameUi';

const app = document.querySelector<HTMLElement>('#app')!;
const loading = document.querySelector<HTMLElement>('#loading')!;
const loadingStatus = document.querySelector<HTMLElement>('#loading-status')!;
const progress = document.querySelector<HTMLElement>('#progress > i')!;
const errorBox = document.querySelector<HTMLElement>('#error')!;
const errorMessage = document.querySelector<HTMLElement>('#error-message')!;
const retryButton = document.querySelector<HTMLButtonElement>('#retry-button')!;

const SETTINGS_KEY = 'snu-simulator-settings-v1';
const COLORS_KEY = 'snu-simulator-character-v1';
const STYLE_KEY = 'snu-simulator-style-v1';
const LEGACY_SETTINGS_KEY = 'nadar-trails-settings-v1';
const LEGACY_COLORS_KEY = 'nadar-trails-character-v1';
const DEFAULT_SPAWN = 'library-forecourt';

interface SavedSettings {
  quality?: QualityLevel;
  hour?: number;
  spawnId?: string;
}

function setProgress(message: string, value: number): void {
  loadingStatus.textContent = message;
  progress.style.width = `${Math.round(value * 100)}%`;
}

function fail(error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  loading.classList.remove('hidden');
  loadingStatus.textContent = 'SNU Simulator could not start in this browser.';
  progress.parentElement?.classList.add('error');
  errorMessage.textContent = message;
  errorBox.classList.remove('hidden');
  errorBox.style.display = 'block';
  console.error(error);
}

retryButton.addEventListener('click', () => location.reload());

function loadSavedSettings(): SavedSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY) ?? localStorage.getItem(LEGACY_SETTINGS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as SavedSettings;
    const out: SavedSettings = {};
    if (parsed.quality === 'low' || parsed.quality === 'medium' || parsed.quality === 'high') out.quality = parsed.quality;
    if (typeof parsed.hour === 'number' && Number.isFinite(parsed.hour)) out.hour = ((parsed.hour % 24) + 24) % 24;
    if (typeof parsed.spawnId === 'string' && SPAWN_POINTS.some((s) => s.id === parsed.spawnId)) out.spawnId = parsed.spawnId;
    return out;
  } catch {
    return {};
  }
}

function saveSettings(settings: SavedSettings): void {
  try {
    const current = loadSavedSettings();
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...current, ...settings }));
  } catch {
    // Private mode or blocked storage: settings just stay in memory.
  }
}

function loadSavedColors(): CharacterColors {
  try {
    const raw = localStorage.getItem(COLORS_KEY) ?? localStorage.getItem(LEGACY_COLORS_KEY);
    if (!raw) return { ...DEFAULT_CHARACTER_COLORS };
    const parsed = JSON.parse(raw) as Partial<Record<CharacterColorKey, unknown>>;
    const out = { ...DEFAULT_CHARACTER_COLORS };
    for (const key of Object.keys(out) as CharacterColorKey[]) {
      const value = parsed[key];
      // Hunt outfits can use colours outside the standard palette.
      if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffff) out[key] = value;
    }
    return out;
  } catch {
    return { ...DEFAULT_CHARACTER_COLORS };
  }
}

function saveColors(colors: CharacterColors): void {
  try {
    localStorage.setItem(COLORS_KEY, JSON.stringify(colors));
  } catch {
    // ignore
  }
}

function loadSavedStyle(): CharacterStyle {
  const out: CharacterStyle = { ...DEFAULT_CHARACTER_STYLE };
  try {
    const raw = localStorage.getItem(STYLE_KEY);
    if (!raw) return out;
    const parsed = JSON.parse(raw) as Partial<CharacterStyle>;
    if (HAIR_STYLES.some((option) => option.id === parsed.hairStyle)) out.hairStyle = parsed.hairStyle!;
    if (OUTFIT_STYLES.some((option) => option.id === parsed.outfit)) out.outfit = parsed.outfit!;
    if (typeof parsed.trail === 'boolean') out.trail = parsed.trail;
    if (typeof parsed.backpack === 'boolean') out.backpack = parsed.backpack;
  } catch {
    // Use the defaults when storage is blocked.
  }
  return out;
}

function saveStyle(style: CharacterStyle): void {
  try {
    localStorage.setItem(STYLE_KEY, JSON.stringify(style));
  } catch {
    // ignore
  }
}

// Cinematic title camera: slow moves between the real reconstructed places.
interface TitleShot { tx: number; ty: number; tz: number; radius: number; height: number; az: number; fov: number; }
const TITLE_SHOT_SECONDS = 9;
const TITLE_SHOTS: TitleShot[] = [
  { tx: 0, ty: 6, tz: 0, radius: 98, height: 21, az: -2.3, fov: 44 },        // Central Library forecourt
  { tx: -147, ty: 4, tz: 60, radius: 66, height: 27, az: 0.6, fov: 46 },     // Hostel courtyard
  { tx: 332, ty: 0, tz: -25, radius: 86, height: 23, az: 2.1, fov: 44 },     // Lake SNU
  { tx: 20, ty: 0, tz: -80, radius: 520, height: 300, az: -0.6, fov: 42 },   // Aerial campus
  { tx: 0, ty: 8, tz: -140, radius: 155, height: 50, az: 2.9, fov: 44 },     // Central Vista axis
];

function titleCamera(t: number, position: THREE.Vector3, target: THREE.Vector3): number {
  const count = TITLE_SHOTS.length;
  const seg = TITLE_SHOT_SECONDS;
  const wrapped = ((t % (seg * count)) + seg * count) % (seg * count);
  const index = Math.floor(wrapped / seg);
  const local = (wrapped - index * seg) / seg;
  const eased = local < 0.5 ? 2 * local * local : 1 - Math.pow(-2 * local + 2, 2) / 2;
  const a = TITLE_SHOTS[index];
  const b = TITLE_SHOTS[(index + 1) % count];
  let dAz = (b.az - a.az) % (Math.PI * 2);
  if (dAz > Math.PI) dAz -= Math.PI * 2;
  if (dAz < -Math.PI) dAz += Math.PI * 2;
  const az = a.az + dAz * eased;
  const radius = a.radius + (b.radius - a.radius) * eased;
  const height = a.height + (b.height - a.height) * eased;
  const tx = a.tx + (b.tx - a.tx) * eased;
  const ty = a.ty + (b.ty - a.ty) * eased;
  const tz = a.tz + (b.tz - a.tz) * eased;
  // Place the opening landmark right of the menu on wide screens.
  const offset = innerWidth > 840 ? radius * -.26 : 0;
  target.set(tx + Math.sin(az)*offset, ty, tz - Math.cos(az)*offset);
  position.set(tx + Math.cos(az) * radius, Math.max(3, ty + height), tz + Math.sin(az) * radius);
  return a.fov + (b.fov - a.fov) * eased;
}

async function start(): Promise<void> {
  const devMode = new URLSearchParams(location.search).get('dev') === '1';
  const canvas = document.createElement('canvas');
  const coarse=mobileGPU();
  const context = canvas.getContext('webgl2', {antialias: !coarse, powerPreference: coarse ? 'default':'high-performance'});
  if (!context) {
    throw new Error('WebGL 2 is required to explore the campus. Try a current browser with hardware acceleration enabled.');
  }
  app.append(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, context });
  const cameraPass = createCameraPass(renderer, coarse);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(innerWidth, innerHeight,false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(56, innerWidth / innerHeight, 0.25, 6_000);
  camera.position.set(700, 980, 960);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(20, 0, -80);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.minDistance = 2;
  controls.maxDistance = 2_600;
  controls.zoomToCursor = true;
  controls.enabled = false;

  setProgress('Loading the verified OpenStreetMap research pack…', 0.2);
  const dataset = await loadCampus(setProgress);
  setProgress('Building landmarks, landscape and environment systems…', 0.62);
  const world = buildWorld(dataset);
  scene.add(world.root);
  const lighting = createLightingRig(scene, renderer, world.materials);
  setProgress('Preparing walkable ground, collision and map…', 0.78);

  const saved = loadSavedSettings();
  let quality: QualityLevel = saved.quality ?? defaultQuality();
  let hour = saved.hour ?? 15.5;
  const shared = new URLSearchParams(location.search).get('start');
  let spawnId = SPAWN_POINTS.find(s => s.id === shared)?.id ?? saved.spawnId ?? DEFAULT_SPAWN;
  let colors = loadSavedColors();
  let style = loadSavedStyle();

  // ---------------- Player systems ----------------
  const collision = new CollisionWorld(world.environment.index, world.environment.obstacles, world.environment.amphitheatre);
  const people = walkers(scene,world.environment.index,collision);
  const character = createCharacter(colors, style);
  character.root.visible = false;
  scene.add(character.root);
  const player = new PlayerController(camera, collision, character);
  scene.add(player.rope);
  const input = new InputManager(renderer.domElement);

  // ---------------- Enterable interiors (data-driven, lazy built) ----------------
  const buildingRegistry = createBuildingRegistry(dataset, { libraryEntrance: world.libraryEntrance });
  connectEntrances(buildingRegistry,world.environment.index.buildings,world.entrances,collision);
  for (const b of buildingRegistry) {
    if (b.id !== 'shopping-arcade' && b.id !== 'auctus-supermarket') continue;
    const shape = world.environment.index.buildings.find(s => s.id === b.footprintId);
    if (shape) world.root.add(storefront(shape, b.entrance, b.floorHeight - 0.3, world.materials.vertexProps));
  }
  const interiors = new InteriorManager(scene, world.root, collision, player, lighting, renderer, coarse ? 1 : 2);
  interiors.setRegistry(buildingRegistry);
  type InteractionMode = 'enter' | 'exit' | 'sit' | 'stand' | 'door' | 'locked' | null;
  let interactionMode: InteractionMode = null;
  let interactionKey = '';
  let pendingBuilding: ReturnType<typeof buildingRegistry.find> | null = null;
  let pendingDoor: DoorRecord | null = null;
  let indoorKey = '';

  function nearbySeat() {
    if (player.bike || player.flying || !player.grounded || player.rope.visible) return;
    let closest;
    let distance = 1.85;
    const inside = interiors.isInside;
    const seats = inside && interiors.current ? interiors.current.seats : world.environment.seats;
    for (const seat of seats) {
      if (inside && Math.abs(seat.height - player.y) > 1.7) continue;
      const dx = player.x - seat.x, dz = player.z - seat.z;
      const d = Math.hypot(dx, dz);
      if (d >= distance || (!inside && dx * Math.sin(seat.yaw) + dz * Math.cos(seat.yaw) < 0)) continue;
      closest = seat;
      distance = d;
    }
    return closest;
  }

  function travelSpot(target: { x: number; z: number; name: string; id?:string; host?:string }) {
    const footprint=target.host ?? target.id;
    const building=buildingRegistry.find(b=>b.footprintId===footprint) ??
      buildingRegistry.find(b=>b.name===target.name);
    const entry = target.name === 'Amphitheatre' ? world.environment.amphitheatre?.approach : building?.entrance;
    // The turf is enclosed by nets. Travel to the outside of its long edge.
    const { center, halfDepth, dir } = BOX_CRICKET;
    const turf = target.name === 'Box Cricket' ? {
      x: center[0] - (halfDepth + 1.5) * dir[1],
      z: center[1] + (halfDepth + 1.5) * dir[0],
    } : undefined;
    const { x, z } = entry ?? turf ?? target;
    const spot = collision.nearestFree(x, z, 0.55);
    return { ...spot, yaw: entry?.yaw ?? Math.atan2(spot.x - target.x, spot.z - target.z) };
  }

  // ---------------- Invite-only multiplayer ----------------
  let localName = 'Student';
  const remoteState: {
    character: ReturnType<typeof createCharacter> | null;
    target: NetPlayerState | null;
    x: number; z: number; phase: number;
  } = { character: null, target: null, x: 0, z: 0, phase: 0 };
  function clearRemote(): void {
    if (remoteState.character) {
      scene.remove(remoteState.character.root);
      // Each remote avatar owns its meshes and one shared material.
      const materials = new Set<THREE.Material>();
      remoteState.character.root.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        node.geometry.dispose();
        for (const m of [node.material].flat()) materials.add(m);
      });
      materials.forEach((m) => m.dispose());
      remoteState.character = null;
    }
    remoteState.target = null;
  }
  function applyRemoteState(state: NetPlayerState): void {
    let ch = remoteState.character;
    if (!ch) {
      ch = createCharacter(state.colors, state.style);
      ch.root.name = 'remote-player';
      scene.add(ch.root);
      remoteState.character = ch;
      remoteState.x = state.x;
      remoteState.z = state.z;
    } else {
      if (JSON.stringify(ch.getColors()) !== JSON.stringify(state.colors)) ch.setColors(state.colors);
      if (JSON.stringify(ch.getStyle()) !== JSON.stringify(state.style)) ch.setStyle(state.style);
    }
    ch.root.visible = true;
    ch.setBike(state.bike);
    remoteState.target = state;
  }
  function updateRemote(dt: number): void {
    const ch = remoteState.character;
    const target = remoteState.target;
    if (ch && interiors.isInside) ch.root.visible = false;
    if (!ch || !target) return;
    const k = 1 - Math.exp(-10 * Math.max(0.001, dt));
    const prevX = remoteState.x;
    const prevZ = remoteState.z;
    remoteState.x += (target.x - remoteState.x) * k;
    remoteState.z += (target.z - remoteState.z) * k;
    const moved = dt > 0 ? Math.hypot(remoteState.x - prevX, remoteState.z - prevZ) / dt : target.speed;
    const speed = Math.max(moved, target.speed * 0.25);
    remoteState.phase += speed * dt * ((Math.PI * 2) / 3.4);
    ch.root.position.set(remoteState.x, target.y, remoteState.z);
    let diff = (target.facing - ch.root.rotation.y) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    ch.root.rotation.y += diff * k;
    ch.update(dt, {
      speed,
      phase: remoteState.phase,
      grounded: true,
      bike: target.bike,
      seated: target.seated,
    });
  }
  const multiplayer = new MultiplayerSession({
    onStatus: (status, detail) => {
      const labels: Record<string, string> = {
        idle: 'Not connected.',
        hosting: detail ?? 'Waiting for a reply code.',
        joining: detail ?? 'Preparing reply code…',
        connecting: detail ?? 'Connecting…',
        connected: 'Connected to ' + multiplayer.peerName + '.',
        disconnected: detail ?? 'Disconnected.',
        error: detail ?? 'Connection error.',
      };
      ui?.setMultiplayerStatus(labels[status] ?? status, status === 'connected');
      if (status === 'disconnected' || status === 'idle') clearRemote();
    },
    onConnected: (name) => {
      ui?.showToast('Connected with ' + name);
      ui?.setMultiplayerStatus('Connected to ' + name + '.', true);
    },
    onRemoteState: (state) => applyRemoteState(state),
    onDisconnected: (detail) => {
      clearRemote();
      ui?.showToast(detail || 'Multiplayer ended');
    },
  });

  // Estimated places placed from the user's relative-position report (17 Dec 2026):
  // simple schematic pads for Parking 3 and Box Cricket, plus the Inner Gate marker.
  function estimatedPadPlace(pad: EstimatedPad, name: string, kind: MapPlace['kind'], category: string): MapPlace {
    const ring = rectRing(pad);
    const xs = ring.map((p) => p[0]);
    const zs = ring.map((p) => p[1]);
    const poly = {
      id: pad.id, name, rings: [ring],
      bbox: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] as [number, number, number, number],
      area: pad.halfWidth * pad.halfDepth * 4, tags: {},
    };
    return {
      id: pad.id, name, shortName: name, category, kind,
      x: pad.center[0], z: pad.center[1], poly,
      trigger: Math.max(16, Math.max(pad.halfWidth, pad.halfDepth)), primary: true, area: poly.area,
    };
  }
  const estimatedPlaces: MapPlace[] = [
    estimatedPadPlace(PARKING3, 'Parking 3', 'parking', 'Parking'),
    estimatedPadPlace(BOX_CRICKET, 'Box Cricket', 'sports', 'Sports'),
    { id: INNER_GATE.id, name: 'Inner Gate', shortName: 'Inner Gate', category: 'Landmark', kind: 'landmark',
      x: INNER_GATE.center[0], z: INNER_GATE.center[1], poly: null, trigger: 14, primary: true, area: 0 },
  ];
  // Estimated navigation waypoints that have no OSM polygon (UI labels only, not geometry).
  const navPlaces: MapPlace[] = [
    { id: 'nav-hostel-1-courtyard', name: 'Hostel 1 Courtyard', shortName: 'Hostel 1', category: 'Courtyard', kind: 'hostel', x: -147.3, z: 60, poly: null, trigger: 17, primary: false, area: 0 },
    { id: 'nav-sports-courts', name: 'Sports Courts', shortName: 'Sports Courts', category: 'Sports area', kind: 'sports', x: -248, z: 76, poly: null, trigger: 18, primary: false, area: 0 },
    { id: 'nav-central-vista', name: 'Central Vista Walk', shortName: 'Central Vista', category: 'Campus axis', kind: 'landmark', x: -9.6, z: -73, poly: null, trigger: 20, primary: false, area: 0 },
    { id: 'nav-academic-blocks', name: 'Academic Blocks', shortName: 'Academic Blocks', category: 'Academic area', kind: 'academic', x: 96, z: -140, poly: null, trigger: 18, primary: false, area: 0 },
    ...estimatedPlaces,
    ...HOSTEL_TOWERS.map((tower) => ({ id: 'nav-' + tower.name.toLowerCase().replace(' ', '-'), name: tower.name, shortName: tower.name, category: 'Hostel tower', kind: 'hostel' as const, x: tower.center[0], z: tower.center[1], poly: null, trigger: 12, primary: true, area: 0 })),
    ...HOSTEL_TOWERS.map((tower) => ({ id: 'nav-' + tower.name.toLowerCase().replace(' ', '-'), name: tower.name, shortName: tower.name, category: 'Hostel tower', kind: 'hostel' as const, x: tower.center[0], z: tower.center[1], poly: null, trigger: 12, primary: true, area: 0 })),
  ];
  const map = new CampusMap(dataset, world.environment.index, navPlaces);
  // Shareable location link: ?place=<place id or exact name> starts there.
  const sharedPlaceParam = new URLSearchParams(location.search).get('place');
  let pendingPlace: MapPlace | null = sharedPlaceParam
    ? map.places.find((p) => p.id === sharedPlaceParam)
      ?? map.places.find((p) => p.name.toLowerCase() === sharedPlaceParam.toLowerCase())
      ?? null
    : null;
  setProgress('Preparing map, interface and controls…', 0.9);

  // ---------------- Environment panel (dev validation mode only) ----------------
  let envPanel: HTMLElement | null = null;
  let devPanel: HTMLElement | null = null;
  let envTimeSlider: HTMLInputElement | null = null;
  let envTimeOutput: HTMLOutputElement | null = null;
  const envQualityButtons: HTMLButtonElement[] = [];
  if (devMode) {
    envPanel = document.createElement('aside');
    envPanel.className = 'env-panel';
    envPanel.innerHTML = `
      <div class="env-row">
        <label for="env-time">Time</label>
        <input id="env-time" type="range" min="0" max="24" step="0.25" value="15.5" aria-label="Time of day">
        <output id="env-time-out" for="env-time">15:30</output>
      </div>
      <div class="env-row env-buttons">
        <button type="button" data-hour="12">Noon</button>
        <button type="button" data-hour="16.75">Golden</button>
        <button type="button" data-hour="21">Night</button>
      </div>
      <div class="env-row env-buttons">
        <span class="env-label">Quality</span>
        <button type="button" data-quality="low">Low</button>
        <button type="button" data-quality="medium">Medium</button>
        <button type="button" data-quality="high">High</button>
      </div>`;
    document.body.append(envPanel);
    envTimeSlider = envPanel.querySelector<HTMLInputElement>('#env-time');
    envTimeOutput = envPanel.querySelector<HTMLOutputElement>('#env-time-out');
    envQualityButtons.push(...envPanel.querySelectorAll<HTMLButtonElement>('[data-quality]'));
    devPanel = document.createElement('aside');
    devPanel.className = 'dev-panel';
    devPanel.innerHTML = `<h1>SNU campus · environment review</h1>
      <p>${world.stats.buildings} OSM footprints · ${world.stats.roads} road lines · ${world.stats.paths} paths · ${world.stats.trees.toLocaleString()} trees</p>
      <p>Terrain is a flat placeholder. Drag to rotate, right-drag to pan, scroll to zoom. Add <code>?dev=0</code> to open the normal title screen without this panel.</p>`;
    document.body.append(devPanel);
  }
  if (devMode) {
    const credit = document.createElement('div');
    credit.className = 'credit';
    credit.textContent = '© OpenStreetMap contributors · unofficial SNU visualisation';
    document.body.append(credit);
  }

  // ---------------- Modes and UI wiring ----------------
  let mode: AppMode = devMode ? 'free' : 'title';
  let titleClock = 0;
  let currentPlace: MapPlace | null = null;
  let placeAccum = 0;
  let lockWasHeld = false;

  let cost=0, samples=0;
  function resolutionLimit(): number {
    const preset = QUALITY_PRESETS[quality];
    if (!coarse) return Math.min(devicePixelRatio || 1, preset.maxPixelRatio);
    // Bound the full-screen buffers on large touch displays, including after rotation.
    const pixelBudget = quality === 'high' ? 1_500_000 : 1_000_000;
    return Math.min(devicePixelRatio || 1, preset.maxPixelRatioCoarse,
      Math.sqrt(pixelBudget / Math.max(1, innerWidth * innerHeight)));
  }

  function applyQuality(level: QualityLevel, persist = true): void {
    quality = level;
    world.environment.setQuality(level);
    lighting.setQuality(level);
    renderer.setDrawingBufferSize(innerWidth,innerHeight,resolutionLimit());
    renderer.shadowMap.needsUpdate=true;
    cost=samples=0;
    envQualityButtons.forEach((button) => button.classList.toggle('active', button.dataset.quality === level));
    ui?.setSettings(quality, hour);
    if (persist) saveSettings({ quality });
  }

  function applyTime(hours: number, persist = true): void {
    hour = ((hours % 24) + 24) % 24;
    lighting.setTimeOfDay(hour);
    renderer.shadowMap.needsUpdate=true;
    if (envTimeSlider && document.activeElement !== envTimeSlider) envTimeSlider.value = String(hour);
    if (envTimeOutput) envTimeOutput.textContent = formatHour(hour);
    ui?.setSettings(quality, hour);
    if (persist) saveSettings({ hour });
  }

  function applyColors(next: CharacterColors, persist = true): void {
    colors = { ...next };
    character.setColors(colors);
    ui?.setColors(colors);
    if (persist) saveColors(colors);
  }

  function applyStyle(next: CharacterStyle, persist = true): void {
    style = { ...next };
    character.setStyle(style);
    ui?.setStyle(style);
    if (persist) saveStyle(style);
  }

  function formatHour(value: number): string {
    const wrapped = ((value % 24) + 24) % 24;
    const h = Math.floor(wrapped);
    const m = Math.round((wrapped - h) * 60) % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function toggleFullscreen(): void {
    const doc = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> };
    const element = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
    if (document.fullscreenElement || doc.webkitFullscreenElement) {
      const exit = document.exitFullscreen?.bind(document) ?? doc.webkitExitFullscreen?.bind(doc);
      try { const r = exit?.() as unknown; if (r && typeof (r as Promise<void>).catch === 'function') (r as Promise<void>).catch(() => {}); } catch { /* ignore */ }
    } else {
      const request = element.requestFullscreen?.bind(element) ?? element.webkitRequestFullscreen?.bind(element);
      if (!request) {
        ui?.showToast('Fullscreen is not available in this browser.');
        return;
      }
      try {
        const r = request() as unknown;
        if (r && typeof (r as Promise<void>).catch === 'function') {
          (r as Promise<void>).catch(() => ui?.showToast('Fullscreen was blocked by the browser.'));
        }
      } catch {
        ui?.showToast('Fullscreen is not available in this browser.');
      }
    }
  }

  function refreshPlace(force = false): void {
    placeAccum = 0;
    const place = map.placeAt(player.x, player.z, ui.getDestination());
    if (force || place?.id !== currentPlace?.id) {
      currentPlace = place;
      ui.setPlace(place);
    }
  }

  let frontActive = false;
  function pushHud(dt: number): void {
    if (frontActive !== player.frontView) {
      frontActive = player.frontView;
      document.getElementById('hud-front')?.setAttribute('aria-pressed', String(frontActive));
    }
    const facingX = Math.sin(player.facing);
    const facingZ = Math.cos(player.facing);
    const camX = -Math.sin(player.camYaw);
    const camZ = -Math.cos(player.camYaw);
    const dest = ui.getDestination();
    const destDist = dest ? Math.hypot(dest.x - player.x, dest.z - player.z) : null;
    const indoorLabel = interiors.current && interiors.currentBuilding
      ? `${interiors.currentBuilding.name} · ${interiors.current.floorLabel(interiors.current.collision.level)}`
      : null;
    ui.updateHud({
      indoor: indoorLabel,
      x: player.x,
      z: player.z,
      facingX,
      facingZ,
      camX,
      camZ,
      destination: dest,
      destinationDistance: destDist,
      motion: player.rope.visible ? 'Swing' : player.flying ? 'Fly' : player.bike ? 'Bike' : player.sprinting ? 'Run' : 'Walk',
    }, dt);
  }

  function setPanelsVisible(visible: boolean): void {
    if (envPanel) envPanel.style.display = visible ? '' : 'none';
    if (devPanel) devPanel.style.display = visible ? '' : 'none';
  }

  let hunt: ReturnType<typeof import('./hunt').mount> | undefined;
  let huntLoading = false;
  function enterExplore(spawn?: string, resume = false): void {
    if (spawn && !resume) {
      spawnId = spawn;
      ui.setSpawn(spawnId);
      saveSettings({ spawnId });
    }
    if (!resume) {
      if (interiors.isInside) { interiors.exit(true); refreshIndoorUi(true); }
      if (pendingPlace) {
        const target = pendingPlace;
        const spot = travelSpot(target);
        player.teleport(spot.x, spot.z, spot.yaw);
        ui.setDestination(target);
        pendingPlace = null;
      } else {
        const point = findSpawn(spawnId);
        player.teleport(point.x, point.z, point.yaw);
      }
      currentPlace = null;
    }
    mode = 'explore';
    if (!hunt && !huntLoading) {
      huntLoading = true;
      void import('./hunt').then(({ mount }) => {
        hunt = mount({
          player, interiors, ui, map, camera, scene, hour: () => hour, setHour: (h) => applyTime(h, false),
          canopies: world.environment.pergolas, trailEnabled: () => style.trail,
          open: openMap, close: closeMap, name: () => localName, friend: () => remoteState.target,
          go(place) {
            if (interiors.isInside) { interiors.exit(true); refreshIndoorUi(true); }
            const spot = travelSpot({ ...place, id: place.mapId });
            player.teleport(spot.x, spot.z, spot.yaw);
            refreshPlace(true);
          },
          equip(tint, outfit) { applyColors({...colors,...tint}); applyStyle({...style,...outfit}); },
        });
      }).catch(error => { huntLoading = false; console.warn('Hunt unavailable',error); });
    }
    controls.enabled = false;
    character.root.visible = true;
    character.setHidden(player.firstPerson);
    if (devMode) setPanelsVisible(false);
    ui.setMode('explore');
    input.setEnabled(true);
    input.resetTransient();
    refreshPlace(true);
    pushHud(0);
    if (!ui.coarsePointer) input.requestPointerLock();
  }

  function pause(): void {
    if (mode !== 'explore') return;
    mode = 'paused';
    input.setEnabled(false);
    ui.setMode('paused');
    input.releasePointerLock();
  }

  function resume(): void {
    if (mode !== 'paused') return;
    if (ui.isSheetOpen()) ui.closeSheet();
    mode = 'explore';
    ui.setMode('explore');
    input.setEnabled(true);
    input.resetTransient();
    if (!ui.coarsePointer) input.requestPointerLock();
  }

  function refreshIndoorUi(force = false): void {
    const key = interiors.current ? `${interiors.current.id}|${interiors.current.collision.level}` : '';
    if (!force && key === indoorKey) return;
    indoorKey = key;
    ui?.setIndoor(interiors.indoorInfo());
  }

  function afterInteriorChange(): void {
    interactionMode = null;
    interactionKey = '';
    pendingBuilding = null;
    pendingDoor = null;
    ui.setInteraction(null);
    refreshIndoorUi(true);
    input.resetTransient();
    if (!ui.coarsePointer) input.requestPointerLock();
  }

  function resetInterior(): void {
    if (interiors.isInside) interiors.exit(true);
    lighting.setInterior(false);
    interactionMode = null;
    interactionKey = '';
    pendingBuilding = null;
    pendingDoor = null;
    indoorKey = '';
    ui?.setInteraction(null);
    ui?.setIndoor(null);
  }

  function updateInteraction(): void {
    if (mode !== 'explore') {
      if (interactionMode) {
        interactionMode = null;
        interactionKey = '';
        ui.setInteraction(null);
      }
      return;
    }
    let next: InteractionMode = null;
    let label: string | null = null;
    pendingBuilding = null;
    pendingDoor = null;
    if (player.seated) {
      next = 'stand'; label = 'Stand up';
    } else if (interiors.isInside && interiors.current) {
      const choice = interiors.insideInteraction();
      if (choice?.kind === 'exit') {
        next = 'exit'; label = choice.label;
      } else if (choice?.kind === 'door' && choice.door) {
        next = 'door'; label = choice.label; pendingDoor = choice.door;
      } else if (choice?.kind === 'locked') {
        next = 'locked'; label = choice.label;
      } else if (nearbySeat()) {
        next = 'sit'; label = 'Sit down';
      }
    } else if (!player.flying) {
      const building = interiors.nearestEntrance(player.x, player.z);
      if (building) {
        next = 'enter'; label = `Enter ${building.name}`; pendingBuilding = building;
      } else if (nearbySeat()) {
        next = 'sit'; label = 'Sit down';
      }
    }
    const key = next ? `${next}:${label ?? ''}` : '';
    if (key !== interactionKey) {
      interactionKey = key;
      interactionMode = next;
      ui.setInteraction(label);
    }
  }

  function enterInterior(buildingId?: string): boolean {
    if (interiors.isInside || mode !== 'explore') return false;
    const ok = interiors.enter(buildingId);
    if (ok) afterInteriorChange();
    return ok;
  }

  function leaveInterior(): void {
    if (!interiors.isInside) return;
    interiors.exit();
    afterInteriorChange();
  }

  function doInteract(): void {
    if (mode !== 'explore') return;
    updateInteraction();
    if (interactionMode === 'enter' && pendingBuilding) enterInterior(pendingBuilding.id);
    else if (interactionMode === 'exit') leaveInterior();
    else if (interactionMode === 'door' && pendingDoor) {
      interiors.activateDoor(pendingDoor);
      interactionKey = '';
      updateInteraction();
    } else if (interactionMode === 'locked') {
      ui.showToast('Locked · staff only');
    } else if (interactionMode === 'stand') player.stand();
    else if (interactionMode === 'sit') {
      const seat = nearbySeat();
      if (seat) player.sit(seat);
    }
  }

  function returnToTitle(): void {
    resetInterior();
    ui.closeSheet();
    input.setEnabled(false);
    input.releasePointerLock();
    mode = 'title';
    controls.enabled = false;
    player.rope.visible = false;
    character.root.visible = false;
    if (devMode) setPanelsVisible(true);
    ui.setMode('title');
  }

  function openMap(): void {
    if (mode !== 'explore') return;
    mode = 'map';
    input.setEnabled(false);
    ui.setMode('map');
    ui.openMap();
    input.releasePointerLock();
  }

  function closeMap(): void {
    if (mode !== 'map') return;
    ui.closeMap();
    mode = 'explore';
    ui.setMode('explore');
    input.setEnabled(true);
    input.resetTransient();
    if (!ui.coarsePointer) input.requestPointerLock();
  }

  function enterFreeCamera(): void {
    if (mode === 'free') return;
    if (interiors.isInside) { interiors.exit(true); refreshIndoorUi(true); }
    ui.closeSheet();
    ui.closeMap();
    input.setEnabled(false);
    input.releasePointerLock();
    mode = 'free';
    player.rope.visible = false;
    character.root.visible = false;
    controls.enabled = true;
    if (devMode) setPanelsVisible(true);
    ui.setMode('free');
  }

  function startExploreFromDev(id?: string): void {
    if (mode === 'free' || mode === 'title') {
      enterExplore(id ?? spawnId, false);
      return;
    }
    if (mode === 'map') ui.closeMap();
    if (mode === 'paused') ui.closeSheet();
    enterExplore(id ?? spawnId, false);
  }

  const ui = new GameUi({
    map,
    spawns: SPAWN_POINTS,
    input,
    rooms: (query, insideBuilding) => interiors.searchRooms(query, insideBuilding),
    initialQuality: quality,
    initialHour: hour,
    initialSpawnId: spawnId,
    initialColors: colors,
    initialStyle: style,
    stats: {
      features: world.stats.features,
      buildings: world.stats.buildings,
      roads: world.stats.roads,
      paths: world.stats.paths,
      trees: world.stats.trees,
      landmarks: world.stats.replacedBuildings,
    },
    handlers: {
      onExplore: (id) => enterExplore(id, false),
      onResume: () => resume(),
      onPauseRequest: () => pause(),
      onReturnToTitle: () => returnToTitle(),
      onVisit: (place) => {
        if (interiors.isInside) { interiors.exit(true); refreshIndoorUi(true); }
        const spot = travelSpot(place);
        if (!collision.isFree(spot.x,spot.z,.55) || Math.hypot(spot.x-place.x,spot.z-place.z)>145) {
          ui.showToast('No clear landing nearby');
          return;
        }
        player.teleport(spot.x, spot.z, spot.yaw);
        closeMap();
        refreshPlace(true);
        pushHud(0);
      },
      onSpawnTeleport: (id) => {
        if (interiors.isInside) { interiors.exit(true); refreshIndoorUi(true); }
        const point = findSpawn(id);
        spawnId = id;
        ui.setSpawn(id);
        saveSettings({ spawnId: id });
        player.teleport(point.x, point.z, point.yaw);
        currentPlace = null;
        if (mode === 'map') {
          ui.closeMap();
          mode = 'explore';
          ui.setMode('explore');
          input.setEnabled(true);
          input.resetTransient();
          refreshPlace(true);
          if (!ui.coarsePointer) input.requestPointerLock();
        } else if (mode === 'paused') {
          resume();
          refreshPlace(true);
        }
      },
      onQualityChange: (level) => applyQuality(level),
      onTimeChange: (value) => { clock.checked = false; applyTime(value); },
      onColorsChange: (next) => applyColors(next),
      onFullscreen: () => toggleFullscreen(),
      onGroundMode: () => {
        if (mode!=='explore') return false;
        if(player.flying){
          const message=player.toggleFlight();
          if(player.flying){ ui.showToast(message); return false; }
        }
        if(player.rope.visible) player.toggleRope();
        if(player.bike) player.setBike(false);
        return true;
      },
      onWebHold: held => {
        if(held===player.rope.visible) return;
        const message=player.toggleRope();
        if(held && !player.rope.visible) ui.showToast(message);
      },
      onFrontToggle: () => player.toggleFrontView(),
      onViewToggle: () => {
        if (mode !== 'explore') return;
        const firstPerson = player.toggleView();
        ui.showToast(firstPerson ? 'First-person view' : 'Third-person view');
      },
      onMapOpen: () => openMap(),
      onMapClose: () => closeMap(),
      onStyleChange: (next) => applyStyle(next),
      onInteract: () => doInteract(),
      onRoomVisit: (code) => {
        const found = interiors.travelToRoom(code);
        if (!found) { ui.showToast(`Room “${code}” was not found in the directory`); return; }
        if (mode === 'map') closeMap();
        refreshIndoorUi(true);
        refreshPlace(true);
        pushHud(0);
      },
      onIndoorFloor: (level) => {
        if (!interiors.isInside) return;
        interiors.travelToFloor(level);
        refreshIndoorUi(true);
        pushHud(0);
      },
      onIndoorExit: () => {
        leaveInterior();
        if (mode === 'map') closeMap();
      },
      onCreateInvite: async (name) => {
        localName = name.trim() || 'Student';
        clearRemote();
        return multiplayer.host(localName);
      },
      onJoinInvite: async (name, code) => {
        localName = name.trim() || 'Student';
        clearRemote();
        return multiplayer.join(code, localName);
      },
      onAcceptAnswer: async (code, name) => {
        if (name.trim()) localName = name.trim();
        await multiplayer.acceptAnswer(code, localName);
      },
      onLeaveMultiplayer: () => {
        multiplayer.leave();
        clearRemote();
      },
      onQuickMode: (mode) => {
        if (mode === 'run') {
          const on = input.toggleSprintMode();
          ui?.showToast(on ? 'Sprint mode on · walk to run faster' : 'Sprint mode off');
        } else if (mode === 'fly') {
          ui?.showToast(player.toggleFlight());
        } else if (mode === 'bike') {
          const riding = player.toggleBike();
          ui?.showToast(riding ? 'Bicycle mounted · Shift to pedal faster' : 'On foot');
        }
      },
    },
  });

  input.onAction = (action) => {
    if (action === 'pause') {
      if (mode === 'explore') pause();
      else if (mode === 'paused' && !ui.isSheetOpen()) resume();
      return;
    }
    if (mode !== 'explore') return;
    if (action === 'map') openMap();
    else if (action === 'front') player.toggleFrontView();
    else if (action === 'fly') {
      const starting = !player.flying;
      const message = player.toggleFlight();
      ui.showToast(ui.coarsePointer && starting && player.flying ? 'Hold Up or Down to change height' : message);
    }
    else if (action === 'rope') {
      const message = player.toggleRope();
      ui.showToast(ui.coarsePointer && player.rope.visible ? 'Steer with the stick · Tap Release to let go' : message);
    }
    else if (action === 'interact') doInteract();
    else if (action === 'fullscreen') toggleFullscreen();
    else if (action === 'bike') {
      const riding = player.toggleBike();
      ui.showToast(riding ? (ui.coarsePointer ? 'Tap Run to pedal faster' : 'Bicycle mounted · Shift to pedal faster') : 'On foot');
    } else if (action === 'view') {
      const firstPerson = player.toggleView();
      ui.showToast(firstPerson ? 'First-person view' : 'Third-person view');
    }
  };
  input.onPointerLock = (locked) => {
    if (locked) lockWasHeld = true;
    else {
      if (lockWasHeld && mode === 'explore' && input.isEnabled()) pause();
      lockWasHeld = false;
    }
  };

  envTimeSlider?.addEventListener('input', () => applyTime(Number(envTimeSlider!.value)));
  envPanel?.querySelectorAll<HTMLButtonElement>('[data-hour]').forEach((button) => {
    button.addEventListener('click', () => applyTime(Number(button.dataset.hour)));
  });
  envQualityButtons.forEach((button) => {
    button.addEventListener('click', () => applyQuality(button.dataset.quality as QualityLevel));
  });

  addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (ui.handleEscape()) {
        event.preventDefault();
        return;
      }
      if (mode === 'paused') {
        if (!ui.isSheetOpen()) resume();
      } else if (mode === 'explore') {
        pause();
      }
    } else if (event.key === 'Enter' && mode === 'title' && !ui.isSheetOpen()) {
      const active = document.activeElement;
      if (active instanceof HTMLButtonElement || active instanceof HTMLSelectElement || active instanceof HTMLInputElement) return;
      event.preventDefault();
      enterExplore(ui.getSpawnId(), false);
    } else if (event.key === 'KeyM' && mode === 'title' && ui.isSheetOpen()) {
      // Let the sheet handle its own keys; nothing to do.
    }
  });

  document.addEventListener('fullscreenchange', () => {
    ui.setFullscreen(Boolean(document.fullscreenElement));
    ui.redrawOpenMap();
  });

  for (const key of ['sensitivity','pace','field'] as const) {
    const slider = document.querySelector<HTMLInputElement>('#' + key)!;
    slider.value = String(player[key]);
    try { slider.value = localStorage.getItem('snu.' + key) ?? slider.value; } catch { /* defaults */ }
    player[key] = slider.valueAsNumber;
    slider.oninput = () => {
      player[key] = slider.valueAsNumber;
      try { localStorage.setItem('snu.' + key, slider.value); } catch { /* session only */ }
    };
  }
  const density = document.querySelector<HTMLInputElement>('#crowd')!;
  if (coarse) density.value = '25';
  bindAmbience(document.querySelector<HTMLInputElement>('#sound')!, () => hour>5.5 && hour<19);
  const clock = document.querySelector<HTMLInputElement>('#clock')!;
  const syncClock = () => {
    if (clock.checked) applyTime((Date.now()/3600000+5.5)%24,false);
  };
  clock.onchange = syncClock;
  setInterval(syncClock,30000);
  const auto = document.querySelector<HTMLInputElement>('#auto-quality')!;
  const info = context.getExtension('WEBGL_debug_renderer_info');
  const software = info && /swiftshader|llvmpipe|software/i.test(context.getParameter(info.UNMASKED_RENDERER_WEBGL));
  auto.checked = !devMode;
  try { if (!devMode) auto.checked = localStorage.getItem('snu.auto') !== 'false'; } catch { /* defaults */ }
  if (software && auto.checked && !saved.quality) quality = 'low';
  auto.onchange = () => {
    try { localStorage.setItem('snu.auto', String(auto.checked)); } catch { /* session only */ }
    applyQuality(quality, false);
  };
  applyQuality(quality, false);
  applyTime(hour, false);
  applyColors(colors, false);
  interiors.onToast = (message: string) => {
    ui.showToast(message);
    refreshIndoorUi(true);
  };
  ui.setSpawn(spawnId);
  ui.setPlace(null);

  // ---------------- Render loop ----------------
  const tmpTarget = new THREE.Vector3();
  const rendererCanvas = renderer.domElement;
  let animationFrame = 0;
  let lastTime = performance.now();

  let lastShadow = -Infinity;
  const shadowCamera = new THREE.Vector3();
  function drawScene(dt = 0): void {
    if (mode === 'free') {
      controls.enabled = true;
      controls.update();
      if (!interiors.isInside) {
        lighting.update(camera, controls.target);
        world.environment.update(camera, dt);
      }
    } else if (mode === 'title') {
      controls.enabled = false;
      const fov = titleCamera(titleClock, camera.position, tmpTarget);
      if (Math.abs(camera.fov - fov) > 0.01) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(tmpTarget);
      if (!interiors.isInside) {
        lighting.update(camera, tmpTarget);
        world.environment.update(camera, dt);
      }
    } else {
      controls.enabled = false;
      tmpTarget.set(player.x, player.y, player.z);
      if (!interiors.isInside) {
        lighting.update(camera, tmpTarget);
        world.environment.update(camera, dt);
      }
    }
    const insideNow = interiors.isInside;
    if(interiors.current) interiors.current.materials.daylight.value = Math.min(1,Math.max(0,Math.min(hour-5.6,19-hour)*.72));
    const peopleDt = (mode === 'title' || mode === 'explore') && !insideNow ? dt : 0;
    people(peopleDt, camera, insideNow ? 0 : density.valueAsNumber / 100);
    updateRemote(dt);
    if (coarse) {
      // Keep input and camera at full rate. Refresh moving shadows more
      // frequently than idle shadows and immediately after large jumps.
      const now = performance.now();
      renderer.shadowMap.autoUpdate = false;
      const interval = player.speed > .1 || player.flying || player.rope.visible ? 50 : 180;
      if (!dt || now - lastShadow >= interval || camera.position.distanceToSquared(shadowCamera) > 100) {
        renderer.shadowMap.needsUpdate = true;
        shadowCamera.copy(camera.position);
        lastShadow = now;
      }
    }
    cameraPass.render(scene, camera, quality === 'high' && !insideNow);
  }

  function renderFrame(): void {
    drawScene(0);
  }

  let lastMenuRender = -Infinity;
  function tick(now: number): void {
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    if (document.hidden) {
      animationFrame = requestAnimationFrame(tick);
      return;
    }
    if (coarse && mode === 'title' && now - lastMenuRender < 30) {
      titleClock += dt;
      animationFrame = requestAnimationFrame(tick);
      return;
    }
    hunt?.tick(now);
    if (auto.checked && (mode === 'explore' || (!coarse && mode === 'title'))) {
      cost += dt;
      samples++;
      // Respond to sustained pressure quickly, but wait before increasing resolution.
      if (samples >= 90 || (coarse && samples >= 24 && cost / samples > 0.022)) {
        const max = resolutionLimit();
        const ratio = renderer.getPixelRatio();
        const next =
          cost / samples > (coarse ? 0.021 : 0.023)
            ? Math.min(max, Math.max(0.65, ratio * 0.84))
            : cost / samples < 0.0175
              ? Math.min(max, ratio + 0.08)
              : ratio;
        if (Math.abs(next - ratio) > 0.01) renderer.setDrawingBufferSize(innerWidth, innerHeight, next);
        cost = samples = 0;
      }
    }
    if (mode === 'title') {
      lastMenuRender=now;
      titleClock += dt;
      drawScene(dt);
    } else if (mode === 'explore') {
      player.update(dt, input);
      interiors.update();
      if (!interiors.isInside) {
        // Walk into a building gate to enter; walls still block movement.
        if (!player.flying && player.grounded) {
          const gate = interiors.autoEnter();
          if (gate) enterInterior(gate.id);
        }
      } else if (interiors.atExit()) {
        leaveInterior();
      }
      if (interiors.isInside) {
        refreshIndoorUi();
      } else if (player.grounded && player.y === 0) {
        const index = world.environment.index;
        character.root.position.y = index.pathClearance(player.x,player.z,false) <= 0 ? .215
          : index.pathClearance(player.x,player.z,true) <= 0 ? .17 : .04;
      }
      player.updateCamera(dt);
      updateInteraction();
      if (!interiors.isInside && multiplayer.connected) {
        multiplayer.sendState({ name: localName, title: hunt?.engine.passport.title, x: player.x, y: player.y, z: player.z,
          facing: player.facing, camYaw: player.camYaw, bike: player.bike, seated: player.seated, speed: player.speed,
          colors, style });
      }
      placeAccum += dt;
      if (placeAccum > 0.18 && !interiors.isInside) refreshPlace();
      pushHud(dt);
      drawScene(dt);
    } else if (!coarse || mode === 'free' || now - lastMenuRender >= 80) {
      // Native menus stay responsive without redrawing the obscured 3D scene at 60 Hz.
      drawScene(dt);
      lastMenuRender = now;
    }
    animationFrame = requestAnimationFrame(tick);
  }

  if (devMode) {
    camera.position.set(700, 980, 960);
    camera.fov = 42;
    camera.updateProjectionMatrix();
    controls.target.set(20, 0, -80);
    controls.enabled = true;
    controls.update();
    ui.setMode('free');
  } else {
    ui.setMode('title');
    player.teleport(findSpawn(spawnId).x, findSpawn(spawnId).z, findSpawn(spawnId).yaw);
    player.rope.visible = false;
    character.root.visible = false;
  }

  installDevTools(renderer, scene, camera, controls, world, renderFrame, {
    setTimeOfDay: (hours: number) => applyTime(hours, false),
    setQuality: (level: QualityLevel) => applyQuality(level, false),
    getQuality: () => quality,
    getLightingState: () => lighting.getState(),
    enterFreeCamera,
    startExplore: (id?: string) => startExploreFromDev(id),
    pause,
    resume,
    returnToTitle,
    openMap,
    closeMap,
    openSheet: (name: SheetName) => ui.openSheet(name),
    onInteract: () => doInteract(),
    libraryEntrance: world.libraryEntrance,
    interior: {
        get inside() { return interiors.isInside; },
      enter: (id?: string) => enterInterior(id),
      exit: () => leaveInterior(),
      buildings: () => buildingRegistry.map((b) => ({ id: b.id, footprintId: b.footprintId, name: b.name, entrance: b.entrance, approaches: b.approaches })),
      current: () => interiors.indoorInfo(),
      debug: () => interiors.current ? {
        entry: interiors.current.entry, exit: interiors.current.exit, stats: interiors.current.stats,
        doors: interiors.current.doors.length, seats: interiors.current.seats.length,
        rooms: interiors.current.rooms.map((r) => ({ code: r.code, kind: r.kind, level: r.level, x: r.x, z: r.z, doorX: r.doorX, doorZ: r.doorZ })),
        doorsList: interiors.current.doors.map((door) => ({ id: door.id, label: door.label, level: door.level, open: door.open, locked: door.locked })),
        collision: interiors.current.collision,
        toggleDoor: (id: number) => interiors.current?.toggleDoor(id),
      } : null,
      travelToFloor: (level: number) => interiors.travelToFloor(level),
      travelToRoom: (code: string) => interiors.travelToRoom(code),
    },
    multiplayer: {
      host: (name: string) => { localName = name.trim() || 'Student'; return multiplayer.host(localName); },
      join: (code: string, name: string) => { localName = name.trim() || 'Student'; return multiplayer.join(code, localName); },
      accept: (code: string, name: string) => multiplayer.acceptAnswer(code, name),
      leave: () => { multiplayer.leave(); clearRemote(); },
      get connected() { return Boolean(multiplayer.connected); },
      get status() { return multiplayer.status; },
      remote: () => remoteState.character && remoteState.target
        ? { x: remoteState.x, z: remoteState.z, name: remoteState.target.name, targetX: remoteState.target.x, targetZ: remoteState.target.z }
        : null,
    },
    player,
    collisionWorld: collision,
    map,
    ui,
    spawns: SPAWN_POINTS,
  });

  let resizeFrame = 0;
  function resize() {
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      // The visual viewport can shrink independently when the keyboard opens.
      const viewport = window.visualViewport;
      if (viewport && viewport.scale === 1) {
        document.documentElement.style.setProperty('--visible-height', viewport.height + 'px');
        document.documentElement.style.setProperty('--visible-offset', viewport.offsetTop + 'px');
      }
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
      const ratio = Math.min(renderer.getPixelRatio(), resolutionLimit());
      if (
        canvas.width !== Math.floor(innerWidth * ratio) ||
        canvas.height !== Math.floor(innerHeight * ratio)
      ) {
        renderer.setDrawingBufferSize(innerWidth, innerHeight, ratio);
      }
      ui.redrawOpenMap();
    });
  }
  addEventListener('resize', resize);
  window.visualViewport?.addEventListener('resize', resize);
  window.visualViewport?.addEventListener('scroll', resize);
  document.addEventListener('visibilitychange', () => {
    lastTime = performance.now();
    cost = samples = 0;
    if (!document.hidden) resize();
  });

  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return; // Preserve the live scene in the back-forward cache.
    cancelAnimationFrame(animationFrame);
    cancelAnimationFrame(resizeFrame);
    controls.dispose();
    lighting.sun.shadow.dispose();
    cameraPass.dispose();
    renderer.dispose();
  });

  let recovery = 0;
  rendererCanvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    input.resetTransient();
    cancelAnimationFrame(animationFrame);
    loading.classList.remove('hidden');
    loadingStatus.textContent = 'Restoring campus graphics…';
    // Release the old target while its context is lost. Its GPU handles
    // cannot be passed to the replacement context after restoration.
    lighting.sun.shadow.map?.dispose();
    lighting.sun.shadow.map = null;
    recovery = window.setTimeout(
      () => fail(new Error('The graphics context was lost. Reload to retry.')),
      6500,
    );
  });
  rendererCanvas.addEventListener('webglcontextrestored', () => {
    clearTimeout(recovery);
    errorBox.style.display = 'none';
    progress.parentElement?.classList.remove('error');
    loading.classList.add('hidden');
    applyQuality(quality, false);
    lastTime = performance.now();
    animationFrame = requestAnimationFrame(tick);
  });

  lastTime = performance.now();
  drawScene(0);
  animationFrame = requestAnimationFrame(tick);
  setProgress('Campus ready.', 1);
  requestAnimationFrame(() => loading.classList.add('hidden'));
}

start().catch(fail);

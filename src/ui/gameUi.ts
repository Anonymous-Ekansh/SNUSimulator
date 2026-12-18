import { drawPlan, pickRoom } from './floorPlan';
import { guideEntry } from './guide';
import { mapGestures } from './mapGestures';
import type { QualityLevel } from '../environment/quality';
import type { InputManager } from '../player/input';
import type { SpawnPoint } from '../player/spawns';
import {
  CHARACTER_OPTIONS,
  HAIR_STYLES,
  OUTFIT_STYLES,
  type CharacterColorKey,
  type CharacterColors,
  type CharacterStyle,
} from '../player/character';
import type { CampusMap, MapPlace } from './campusMap';

export type AppMode = 'loading' | 'title' | 'explore' | 'paused' | 'map' | 'free';
export type SheetName = 'settings' | 'character' | 'controls' | 'multiplayer' | 'credits' | 'starts' | 'walks' | 'fieldguide' | 'stats';

export interface UiHandlers {
  onExplore(spawnId: string): void;
  onResume(): void;
  onPauseRequest(): void;
  onReturnToTitle(): void;
  onSpawnTeleport(spawnId: string): void;
  onVisit(place: Pick<MapPlace, 'x'|'z'|'name'> & Partial<Pick<MapPlace,'id'|'host'>>): void;
  onQualityChange(level: QualityLevel): void;
  onTimeChange(hour: number): void;
  onColorsChange(colors: CharacterColors): void;
  onFullscreen(): void;
  onGroundMode(): boolean;
  onWebHold(held:boolean): void;
  onViewToggle(): void;
  onFrontToggle(): void;
  onMapOpen(): void;
  onMapClose(): void;
  onStyleChange(style: CharacterStyle): void;
  onInteract(): void;
  onCreateInvite(name: string): Promise<string>;
  onJoinInvite(name: string, code: string): Promise<string>;
  onAcceptAnswer(code: string, name: string): Promise<void>;
  onLeaveMultiplayer(): void;
  onQuickMode?(mode: 'run' | 'fly' | 'bike'): void;
  onRoomVisit?(code: string): void;
  onIndoorFloor?(level: number): void;
  onIndoorExit?(): void;
}

export type IndoorUiState = import('../interiors/manager').IndoorInfo;

export interface RoomSearchUiResult {
  code: string; name: string; building: string; floor: string; level: number;
}

export interface GameUiOptions {
  map: CampusMap;
  spawns: SpawnPoint[];
  input: InputManager;
  initialQuality: QualityLevel;
  initialHour: number;
  initialSpawnId: string;
  initialColors: CharacterColors;
  initialStyle: CharacterStyle;
  stats?: { features: number; buildings: number; roads: number; paths: number; trees: number; landmarks: number };
  /** Indoor room search, supplied by the interior manager. */
  rooms?: (query: string, insideBuilding?: string) => RoomSearchUiResult[];
  handlers: UiHandlers;
}

export interface HudState {
  x: number;
  z: number;
  facingX: number;
  facingZ: number;
  camX: number;
  camZ: number;
  destination: MapPlace | null;
  destinationDistance: number | null;
  motion?: string;
  indoor?: string | null;
}

const QUALITY_HINTS: Record<QualityLevel, string> = {
  low: 'Fewer trees, no grass tufts and closer shadows. Best for slower phones.',
  medium: 'Balanced tree detail, light grass and medium shadows.',
  high: 'Full tree detail and density, grass tufts and the longest shadows.',
};

const TIME_PRESETS: { label: string; hour: number; name: string }[] = [
  { label: 'Day', hour: 12.5, name: 'Midday' },
  { label: 'Golden hour', hour: 16.75, name: 'Golden hour' },
  { label: 'Night', hour: 21, name: 'Night' },
];

interface GuiTour { id: string; name: string; stops: string[]; }
const TOURS: GuiTour[] = [
  { id: 'highlights', name: 'Campus highlights', stops: ['Central Vista Walk', 'Central Library', 'Academic Blocks', 'Lake SNU'] },
  { id: 'academics', name: 'Academic core', stops: ['Academic Blocks', 'Block A', 'CnD', 'G Block', 'Central Library'] },
  { id: 'residential', name: 'Residential quarter', stops: ['Hostel 1 Courtyard', 'Shopping Arcade', 'Dining Hall 1', 'Dining Hall 2'] },
  { id: 'sports', name: 'Sports and outdoors', stops: ['Sports Courts', 'Cricket Ground', 'Indoor Sports Complex', 'Chess Garden', 'Lake SNU'] },
];

const SHEET_TITLES: Record<SheetName, string> = {
  settings: 'Graphics and time',
  character: 'Player settings',
  controls: 'Controls',
  multiplayer: 'Invite-only multiplayer',
  credits: 'Credits and sources',
  starts: 'Choose starting point',
  walks: 'Campus walks',
  fieldguide: 'Field guide',
  stats: 'Source stats',
};

// Category chips for the map list.
const MAP_CHIPS: { id: string; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'hostel', label: 'Hostels' },
  { id: 'academic', label: 'Academics' },
  { id: 'essential', label: 'Essentials' },
  { id: 'food', label: 'Food' },
  { id: 'healthcare', label: 'Healthcare' },
  { id: 'dining', label: 'Dining Hall' },
  { id: 'sports', label: 'Sports' },
  { id: 'landmark', label: 'Landmarks' },
  { id: 'green-space', label: 'Green Places' },
];

const CHIP_BY_KIND: Record<string, string> = {
  hostel: 'hostel', academic: 'academic', library: 'academic', dining: 'dining',
  sports: 'sports', park: 'green-space', lake: 'green-space', services: 'essential',
  landmark: 'landmark', parking: 'landmark',
};

function formatHour(value: number): string {
  const wrapped = ((value % 24) + 24) % 24;
  const hours = Math.floor(wrapped);
  const minutes = Math.round((wrapped - hours) * 60) % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function timeOfDayName(hour: number): string {
  if (hour < 5 || hour >= 20.5) return 'Night';
  if (hour < 7) return 'Dawn';
  if (hour < 11.5) return 'Morning';
  if (hour < 14.5) return 'Midday';
  if (hour < 16.2) return 'Afternoon';
  if (hour < 18.2) return 'Golden hour';
  return 'Dusk';
}

function hexCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

function spawnOptions(spawns: SpawnPoint[]): string {
  return spawns
    .map((spawn) => `<option value="${spawn.id}">${spawn.name}</option>`)
    .join('');
}

// A second thumb may not produce a compatibility click while the first
// pointer is captured by the stick. Keep keyboard and mouse activation native.
function bindGameAction(button: HTMLButtonElement, action: () => void): void {
  let secondary = false;
  button.addEventListener('pointerdown', event => {
    secondary = event.pointerType === 'touch' && !event.isPrimary;
    if (secondary) {
      event.preventDefault();
      action();
    }
  });
  button.addEventListener('click', event => {
    if (!secondary || event.detail === 0) action();
  });
}

export class GameUi {
  readonly coarsePointer: boolean;
  private readonly options: GameUiOptions;
  private readonly map: CampusMap;
  private mode: AppMode = 'loading';
  private sheet: SheetName | null = null;
  private mapOpen = false;
  private destination: MapPlace | null = null;
  private selectedId: string | null = null;
  private readonly visited = new Set<string>();
  private placeId: string | null = null;
  private spawnId: string;
  private quality: QualityLevel;
  private hour: number;
  private colors: CharacterColors;
  private style: CharacterStyle;
  private interaction: string | null = null;
  private categoryFilter = 'all';
  private walkTotal = 0;
  private bannerTimer = 0;
  private toastTimer = 0;
  private hudTextAccum = 0;
  private lastDestText = '';
  private lastIndoorText = '';
  private indoor: IndoorUiState | null = null;
  private fullscreen = false;
  private readonly minimap: HTMLCanvasElement;
  private readonly transformMap: (reset?: boolean) => void;
  private readonly fullmap: HTMLCanvasElement;
  private readonly placeBanner: HTMLElement;
  private readonly placeCategory: HTMLElement;
  private readonly placeName: HTMLElement;
  private readonly minimapDest: HTMLElement;
  private readonly destClear: HTMLButtonElement;
  private readonly titleScreen: HTMLElement;
  private readonly pauseMenu: HTMLElement;
  private readonly hud: HTMLElement;
  private readonly mapOverlay: HTMLElement;
  private readonly sheetLayer: HTMLElement;
  private readonly sheetBackdrop: HTMLElement;
  private readonly touchControls: HTMLElement;
  private readonly mapSearch: HTMLInputElement;
  private readonly mapResults: HTMLElement;
  private readonly mapCount: HTMLElement;
  private readonly toast: HTMLElement;
  private readonly titleTimeLabel: HTMLElement;
  private readonly pausePlace: HTMLElement;
  private readonly sheetPanels: Record<SheetName, HTMLElement>;

  constructor(options: GameUiOptions) {
    this.options = options;
    this.map = options.map;
    try {
      for (const id of JSON.parse(localStorage.getItem('snu.visits') || '[]'))
        if (this.map.places.some((p) => p.id === id)) this.visited.add(id);
    } catch {
      /* Storage is optional. */
    }
    this.spawnId = options.initialSpawnId;
    this.quality = options.initialQuality;
    this.hour = options.initialHour;
    this.colors = { ...options.initialColors };
    this.style = { ...options.initialStyle };
    this.coarsePointer =
      typeof matchMedia === 'function' &&
      (matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints ?? 0) > 0);

    const root = document.createElement('div');
    root.id = 'game-ui';
    root.classList.toggle('touch', this.coarsePointer);
    root.innerHTML = `
      <section id="title-screen" class="overlay title-screen" aria-label="Title screen">
        <div class="title-scrim"></div>
        <div class="title-corners">
          <div class="title-location">
            <span class="title-mark" aria-hidden="true">SNU</span>
            <span class="title-location-text">Shiv Nadar University</span>
          </div>
          <div class="title-options">
            <button type="button" class="screen-control" data-open-sheet="character" aria-label="Player settings"><span aria-hidden="true">◉</span> Player</button>
            <button type="button" class="screen-control" data-open-sheet="controls" aria-label="Game controls"><span aria-hidden="true">⌨</span> Controls</button>
          </div>
        </div>
        <section class="title-menu">
          <h1 id="game-name"><span>SNU</span>
            <span class="h1-sub">SIMULATOR</span></h1>

          <div id="start-actions" class="title-actions">
            <button id="btn-explore" class="btn primary play-game" type="button"><span aria-hidden="true">▶</span> Play <kbd>↵</kbd></button>
            <button type="button" class="choose-start" id="choose-start" data-open-sheet="starts"><span aria-hidden="true">⌖</span> Choose starting point</button>
          </div>
          <div class="title-start-line">
            <label class="field start-field">
              <span>Start at</span>
              <select id="title-spawn">${spawnOptions(options.spawns)}</select>
            </label>
            <div class="title-pills" role="group" aria-label="Time of day">
              <span class="pill-label">Time</span>
              ${TIME_PRESETS.map((p) => `<button type="button" class="pill" data-title-hour="${p.hour}">${p.label}</button>`).join('')}
            </div>
          </div>
          <nav class="title-links" aria-label="Options">
            <button type="button" data-open-sheet="settings">Graphics &amp; Time</button>
            <button type="button" data-open-sheet="multiplayer">Multiplayer</button>
            <button type="button" id="share">Copy start link</button>
            <button type="button" id="title-fullscreen">Fullscreen</button>
          </nav>
          <p class="title-meta" id="title-time-label"></p>
        </section>
        <div class="title-bottom">
          <div class="title-credit" aria-label="Featured starting points">
            <button type="button" id="featured-prev" aria-label="Previous featured starting point">‹</button>
            <span id="featured-start" aria-live="polite">Central Library Forecourt</span>
            <button type="button" id="featured-next" aria-label="Next featured starting point">›</button>
          </div>
          <nav class="title-nav" aria-label="Game information">
            <button type="button" data-open-sheet="walks">Campus walks</button>
            <button type="button" data-open-sheet="fieldguide">Field guide</button>
            <button type="button" data-open-sheet="stats">Source stats</button>
            <button type="button" data-open-sheet="credits">Credits</button>
          </nav>
        </div>
        <p class="title-foot">© OpenStreetMap contributors · Unofficial simulation</p>
      </section>

      <section id="hud" class="hud hidden" aria-label="Exploration heads-up display">
        <div class="hud-actions">
          <button type="button" class="hud-btn" id="hud-pause" title="Pause menu (Esc)" aria-label="Pause"><span aria-hidden="true">←</span> <span class="hud-btn-label">Pause</span> <kbd>Esc</kbd></button>
          <button type="button" class="hud-btn" id="hud-map" title="Open campus map (M)" aria-label="Open campus map"><span aria-hidden="true">▦</span> <span class="hud-btn-label">Map</span> <kbd>M</kbd></button>
          <button type="button" class="hud-btn" id="hud-front" title="Toggle front camera (C)" aria-label="Front camera" aria-pressed="false"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h4l2-3h6l2 3h4v14H3Z"/><circle cx="12" cy="13" r="4"/></svg><span class="hud-btn-label">Front</span><kbd>C</kbd></button>
        </div>
        <div class="place-banner" id="place-banner" aria-live="polite">
          <span class="place-mode"><span class="eyebrow" id="mode-label">Walk</span> <span class="eyebrow" id="place-category"></span></span>
          <strong id="place-name"></strong>
        </div>
        <aside class="gameplay-tip" aria-label="Gameplay controls tip">
          <span class="gameplay-tip-key"><kbd class="tip-keyboard">ESC</kbd><span>QUICK TIP</span></span>
          <span class="tip-desktop">Press ESC to unlock your cursor and open the menu. Switch modes with Run, Bike, and Fly; change your character, controls, or settings there.</span>
          <span class="tip-touch">Use the on-screen buttons to switch modes. Open the menu for your character, controls, and settings.</span>
        </aside>
        <button type="button" id="interact-prompt" class="interact-prompt hidden" aria-live="polite">
          <kbd>E</kbd> <span id="interact-label"></span>
        </button>
        <div id="indoor-bar" class="indoor-bar hidden" aria-label="Current building and floor">
          <div class="indoor-bar-title"><span class="eyebrow">Inside</span><strong id="indoor-building"></strong><span id="indoor-floor"></span></div>
          <div id="indoor-floors" class="indoor-floors" role="group" aria-label="Floors"></div>
        </div>
        <aside class="minimap-card" aria-label="Minimap">
          <button type="button" class="minimap-canvas-btn" id="minimap-expand" title="Open full map (M)" aria-label="Open full campus map">
            <canvas id="minimap"></canvas>
          </button>
          <div class="minimap-foot">
            <span id="minimap-dest">Explore the campus</span>
            <button type="button" id="dest-clear" class="dest-clear hidden" aria-label="Clear destination">×</button>
          </div>
        </aside>
        <div class="quick-modes" aria-label="Movement shortcuts">
          <button type="button" data-quick-mode="run" aria-pressed="false">Run</button>
          <button type="button" data-quick-mode="fly" aria-pressed="false">Fly</button>
          <button type="button" data-quick-mode="bike" aria-pressed="false">Bike</button>
        </div>
        <div class="hud-hint" id="hud-hint" aria-hidden="true">
          <span><kbd>W A S D</kbd> move</span>
          <span><kbd>Shift</kbd> sprint</span>
          <span><kbd>Space</kbd> jump</span>
          <span><kbd>B</kbd> bike</span>
          <span><kbd>V</kbd> view</span>
          <span><kbd>E</kbd> use</span>
          <span><kbd>M</kbd> map</span>
          <span><kbd>P</kbd> pause</span>
        </div>
        <div class="toast" id="toast" role="status" aria-live="polite"></div>
        <p class="hud-credit">© OpenStreetMap contributors</p>
      </section>

      <div id="touch-controls" class="touch-controls hidden" aria-hidden="true">
        <section class="motion-panel hidden" id="motion-panel" aria-label="Movement and camera">
          <strong>Movement &amp; camera</strong>
          <button id="motion-settings">Speed, sensitivity &amp; field of view</button>
        </section>
        <div id="joystick" class="joystick" aria-label="Movement stick">
          <div class="joystick-ring"></div>
          <div id="joystick-knob" class="joystick-knob"></div>
        </div>
        <div class="touch-tip">Move on the left · Look on the right</div>
        <div class="touch-buttons" aria-label="Movement shortcuts">
          <button id="touch-walk" class="touch-btn" aria-pressed="true">Walk</button>
          <button id="touch-sprint" class="touch-btn" aria-pressed="false">Run</button>
          <button id="touch-fly" class="touch-btn">Fly</button>
          <button id="touch-web" class="touch-btn" aria-pressed="false">Web</button>
          <button id="touch-bike" class="touch-btn">Bike</button>
          <button id="touch-view" class="touch-btn">View</button>
          <button id="touch-down" class="touch-btn hidden">Down</button>
          <button id="touch-swing" class="touch-btn hidden">Hold Web</button>
          <button id="touch-jump" class="touch-btn">Jump</button>
        </div>
      </div>

      <section id="pause-menu" class="overlay pause-overlay hidden" role="dialog" aria-modal="true" aria-label="Pause menu">
        <div class="pause-card">
          <p class="eyebrow">Paused</p>
          <h2 id="pause-place">Campus</h2>
          <div class="pause-actions">
            <button type="button" id="btn-resume" class="btn primary">Resume <kbd>Esc</kbd></button>
            <div class="pause-spawn">
              <label class="field grow">
                <span>Start location</span>
                <select id="pause-spawn">${spawnOptions(options.spawns)}</select>
              </label>
              <button type="button" id="btn-pause-go" class="btn ghost">Move here</button>
            </div>
            <div class="grid-2">
              <button type="button" class="btn ghost" data-open-sheet="settings">Graphics &amp; Time</button>
              <button type="button" class="btn ghost" data-open-sheet="character">Character</button>
              <button type="button" class="btn ghost" data-open-sheet="controls">Controls</button>
              <button type="button" class="btn ghost" data-open-sheet="multiplayer">Multiplayer</button>
              <button type="button" class="btn ghost" data-open-sheet="credits">Credits</button>
              <button type="button" class="btn ghost" id="pause-fullscreen">Fullscreen</button>
            </div>
            <button type="button" id="btn-title" class="btn subtle">Return to title</button>
          </div>
        </div>
      </section>

      <section id="map-overlay" class="overlay map-overlay hidden" role="dialog" aria-modal="true" aria-label="Campus map">
        <div class="map-shell">
          <header class="map-head">
            <div>
              <p class="eyebrow">Campus map</p>
              <h2>Find your way</h2>
            </div>
            <div class="map-tour">
              <select id="tour-select" aria-label="Guided tour">
                ${TOURS.map((t) => `<option value="${t.id}">${t.name}</option>`).join('')}
              </select>
              <button type="button" id="tour" class="btn ghost">Start tour</button>
            </div>
            <button type="button" id="map-close"  class="btn ghost">Close <kbd>Esc</kbd></button>
          </header>
          <div class="map-body">
            <aside class="map-side">
              <div id="map-chips" class="map-chips" role="group" aria-label="Place categories">
                ${MAP_CHIPS.map((c) => `<button type="button" class="map-chip${c.id === 'all' ? ' active' : ''}" data-chip="${c.id}" aria-pressed="${c.id === 'all'}">${c.label}</button>`).join('')}
              </div>
              <div class="search-box">
                <input id="map-search" type="search" placeholder="Search destinations…" aria-label="Search destinations" autocomplete="off" spellcheck="false">
                <span id="map-count"></span>
              </div>
              <div id="guide" class="hidden">
                <strong id="guide-name"></strong>
                <p id="guide-info"></p>
                <div class="guide-actions">
                  <button class="result-go" id="visit">Travel nearby</button>
                  <button class="result-go" id="share-place">Copy link</button>
                </div>
              </div>
              <div id="indoor-panel" class="indoor-panel hidden" aria-label="This building">
                <div class="indoor-panel-head"><strong id="indoor-panel-name"></strong><span id="indoor-panel-floor"></span></div>
                <div id="indoor-panel-floors" class="indoor-floors" role="group" aria-label="Go to floor"></div>
                <div id="indoor-panel-rooms" class="indoor-rooms" aria-label="Rooms on this floor"></div>
                <button type="button" id="indoor-exit" class="result-go">Exit building</button>
              </div>
              <div id="map-results"  class="map-results" role="listbox" aria-label="Destinations and spawn points"></div>
            </aside>
            <div class="map-canvas-wrap">
              <canvas id="fullmap" aria-label="Map of the campus"></canvas>
              <div class="map-tools">
                <button data-zoom="1.4" aria-label="Zoom in">+</button>
                <button data-zoom="0.714" aria-label="Zoom out">−</button>
                <button data-zoom="0">Fit</button>
              </div>
              <p class="map-tip">${this.coarsePointer ? 'Pinch to zoom · Drag to pan · Tap a place to travel' : 'Click a place to show its name. Gold diamond: destination · Crimson arrow: you.'}</p>
            </div>
          </div>
        </div>
      </section>

      <div id="sheet-backdrop" class="sheet-backdrop hidden"></div>
      <div id="sheet-layer" class="sheet-layer hidden" role="dialog" aria-modal="true" aria-label="Options">
        <section class="sheet hidden" data-sheet="settings" aria-label="Graphics and time">
          <div class="sheet-head">
            <div><p class="eyebrow">Graphics</p><h2>Graphics &amp; time</h2></div>
            <button type="button" class="icon-close" data-close-sheet aria-label="Close">×</button>
          </div>
          <div class="sheet-body">
            <section>
              <h3>Quality</h3>
              <div class="seg" id="set-quality" role="group" aria-label="Graphics quality">
                <button type="button" data-q="low">Low</button>
                <button type="button" data-q="medium">Medium</button>
                <button type="button" data-q="high">High</button>
              </div>
              <label><input type="checkbox" id="auto-quality"> Auto resolution</label>
              <p class="hint" id="quality-hint">${QUALITY_HINTS[this.quality]}</p>
            </section>
            <section>
              <h3>Time of day</h3>
              <div class="range-row">
                <input id="set-time" type="range" min="0" max="24" step="0.25" aria-label="Time of day">
                <output id="set-time-out" for="set-time"></output>
              </div>
              <div class="pill-row" role="group" aria-label="Time presets">
                ${TIME_PRESETS.map((p) => `<button type="button" class="pill" data-set-hour="${p.hour}">${p.label}</button>`).join('')}
              </div>
            </section>
            <section>
              <h3>Movement &amp; camera</h3>
              <label class="range-row">Speed <input id="pace" type="range" min="0.5" max="2" step="0.1"></label>
              <label class="range-row">Sensitivity <input id="sensitivity" type="range" min="0.3" max="2.5" step="0.1"></label>
              <label class="range-row">Field of view <input id="field" type="range" min="45" max="85"></label>
            </section>
            <section>
              <h3>Campus life</h3>
              <label class="range-row">Pedestrians <input id="crowd" type="range" min="0" max="100" value="55"></label>
              <label><input type="checkbox" id="sound"> Wind and birds</label>
              <label><input type="checkbox" id="clock"> Follow India time</label>
            </section>
            <section>
              <h3>Display</h3>
              <button type="button" class="btn ghost full" id="set-fullscreen">Enter fullscreen</button>
            </section>
          </div>
        </section>

        <section class="sheet hidden" data-sheet="character" aria-label="Character customisation">
          <div class="sheet-head">
            <div><p class="eyebrow">Appearance</p><h2>Make it yours</h2></div>
            <button type="button" class="icon-close" data-close-sheet aria-label="Close">×</button>
          </div>
          <div class="sheet-body" id="character-body"></div>
        </section>

        <section class="sheet hidden" data-sheet="controls" aria-label="Controls">
          <div class="sheet-head">
            <div><p class="eyebrow">How to play</p><h2>Controls</h2></div>
            <button type="button" class="icon-close" data-close-sheet aria-label="Close">×</button>
          </div>
          <div class="sheet-body">
            <section class="controls-grid">
              <div>
                <h3>Keyboard &amp; mouse</h3>
                <dl>
                  <dt><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / arrows</dt><dd>Move</dd>
                  <dt>Mouse</dt><dd>Look around (click the view to lock the pointer, or drag)</dd>
                  <dt><kbd>G</kbd></dt><dd>Fly or land · Space rises, Q descends</dd>
                  <dt><kbd>R</kbd></dt><dd>Attach to a building ahead or release the rope</dd>
                  <dt><kbd>Shift</kbd></dt><dd>Sprint (walk) or pedal faster (bike)</dd>
                  <dt><kbd>Space</kbd></dt><dd>Jump</dd>
                  <dt><kbd>B</kbd></dt><dd>Mount or leave the bicycle</dd>
                  <dt><kbd>C</kbd></dt><dd>Show or hide the front camera</dd>
                  <dt><kbd>V</kbd></dt><dd>Switch first-person and third-person view</dd>
                  <dt><kbd>E</kbd></dt><dd>Use: enter or leave the Central Library ground floor</dd>
                  <dt><kbd>M</kbd></dt><dd>Open the campus map and destination search</dd>
                  <dt><kbd>P</kbd> / <kbd>Esc</kbd></dt><dd>Pause menu</dd>
                  <dt><kbd>F</kbd></dt><dd>Fullscreen</dd>
                </dl>
              </div>
              <div>
                <h3>Touch</h3>
                <dl>
                  <dt>Left thumb</dt><dd>Drag from anywhere on the left to move in any direction, including sideways.</dd>
                  <dt>Right thumb</dt><dd>Drag to look around</dd>
                  <dt>Fly</dt><dd>Hold Up or Down to change height. Tap Land to descend.</dd>
                  <dt>Swing</dt><dd>Select Web, face a nearby building, then press and hold the web button. Lift to release.</dd>
                  <dt>Interact</dt><dd>Tap the action that appears near a seat or library door.</dd>
                  <dt>Jump</dt><dd>Jump</dd>
                  <dt>Run</dt><dd>Run or pedal faster</dd>
                  <dt>Bike</dt><dd>Mount or leave the bicycle</dd>
                  <dt>View</dt><dd>Switch first-person and third-person view</dd>
                  <dt>Map</dt><dd>Map, search and destination planning</dd>
                </dl>
                <p class="hint">Walk around buildings and objects. Press E or tap the prompt near a bench to sit, or at the D Block side of the library to enter.</p>
              </div>
            </section>
          </div>
        </section>

        <section class="sheet hidden" data-sheet="multiplayer" aria-label="Invite-only multiplayer">
          <div class="sheet-head">
            <div><p class="eyebrow">Play together</p><h2>Invite-only multiplayer</h2></div>
            <button type="button" class="icon-close" data-close-sheet aria-label="Close">×</button>
          </div>
          <div class="sheet-body">
            <section>
              <h3>Your name</h3>
              <input id="mp-name" class="text-input" maxlength="20" placeholder="Student" autocomplete="off">
            </section>
            <section>
              <h3>Host an invite</h3>
              <p class="hint">Create a single-use invite code and send it to one friend. No account or server is used.</p>
              <button type="button" class="btn ghost" id="mp-host">Create invite code</button>
              <textarea id="mp-offer" class="code-box" readonly rows="3" placeholder="Your invite code appears here"></textarea>
              <button type="button" class="btn ghost" id="mp-copy-offer">Copy invite code</button>
              <textarea id="mp-answer" class="code-box" rows="3" placeholder="Paste your friend's reply code here"></textarea>
              <button type="button" class="btn primary" id="mp-accept">Connect</button>
            </section>
            <section>
              <h3>Join an invite</h3>
              <p class="hint">Paste the invite code your friend sent you, then send back the reply code.</p>
              <textarea id="mp-join" class="code-box" rows="3" placeholder="Paste the invite code here"></textarea>
              <button type="button" class="btn ghost" id="mp-reply">Create reply code</button>
              <textarea id="mp-reply-out" class="code-box" readonly rows="3" placeholder="Your reply code appears here"></textarea>
              <button type="button" class="btn ghost" id="mp-copy-reply">Copy reply code</button>
            </section>
            <section>
              <h3>Session</h3>
              <p id="mp-status" class="hint" aria-live="polite">Not connected.</p>
              <button type="button" class="btn subtle" id="mp-leave">Leave session</button>
            </section>
          </div>
        </section>

        <section class="sheet hidden" data-sheet="credits" aria-label="Credits and sources">
          <div class="sheet-head">
            <div><p class="eyebrow">About</p><h2>Credits &amp; sources</h2></div>
            <button type="button" class="icon-close" data-close-sheet aria-label="Close">×</button>
          </div>
          <div class="sheet-body credits-body">
            <section>
              <h3>Campus geography</h3>
              <p>Building footprints, roads, paths, water and sports grounds come from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> under the Open Database Licence (ODbL).</p>
            </section>
            <section>
              <h3>Campus directory</h3>
              <p>Place names follow a campus directory compiled from student sources. The in-game map is drawn from our own OpenStreetMap extract; no third-party map tiles, coordinates or artwork are included.</p>
            </section>
            <section>
              <h3>Visual references</h3>
              <p>The official SNU 3D walkthrough, the contemporary campus walkthrough and the supplied campus photographs were used as visual references. No video frames, photos, map tiles or third-party meshes ship with the simulator.</p>
            </section>
            <section>
              <h3>Software</h3>
              <p>Built with <a href="https://threejs.org/" target="_blank" rel="noopener">Three.js</a> (MIT). The character, bicycle, landmark models, textures and sound are original procedural work made for this project.</p>
            </section>
            <p class="hint">SNU Simulator is an unofficial student project and is not affiliated with Shiv Nadar University.</p>
          </div>
        </section>

        <section class="sheet hidden" data-sheet="starts" aria-label="Choose starting point">
          <div class="sheet-head">
            <div><p class="eyebrow">Start here</p><h2>Choose starting point</h2></div>
            <button type="button" class="icon-close" data-close-sheet aria-label="Close">×</button>
          </div>
          <div class="sheet-body" id="starts-body"></div>
        </section>

        <section class="sheet hidden" data-sheet="walks" aria-label="Campus walks">
          <div class="sheet-head">
            <div><p class="eyebrow">Guided visits</p><h2>Campus walks</h2></div>
            <button type="button" class="icon-close" data-close-sheet aria-label="Close">×</button>
          </div>
          <div class="sheet-body" id="walks-body"></div>
        </section>

        <section class="sheet hidden" data-sheet="fieldguide" aria-label="Field guide">
          <div class="sheet-head">
            <div><p class="eyebrow">Directory</p><h2>Field guide</h2></div>
            <button type="button" class="icon-close" data-close-sheet aria-label="Close">×</button>
          </div>
          <div class="sheet-body">
            <input id="fieldguide-search" class="text-input fieldguide-search" type="search" placeholder="Search all places…" aria-label="Search the field guide" autocomplete="off" spellcheck="false">
            <div id="fieldguide-list" class="guide-list"></div>
          </div>
        </section>

        <section class="sheet hidden" data-sheet="stats" aria-label="Source stats">
          <div class="sheet-head">
            <div><p class="eyebrow">Evidence</p><h2>Source stats</h2></div>
            <button type="button" class="icon-close" data-close-sheet aria-label="Close">×</button>
          </div>
          <div class="sheet-body credits-body" id="stats-body"></div>
        </section>
      </div>
    `;
    document.body.append(root);

    this.titleScreen = root.querySelector('#title-screen')!;
    this.hud = root.querySelector('#hud')!;
    this.pauseMenu = root.querySelector('#pause-menu')!;
    this.mapOverlay = root.querySelector('#map-overlay')!;
    this.sheetLayer = root.querySelector('#sheet-layer')!;
    this.sheetBackdrop = root.querySelector('#sheet-backdrop')!;
    this.touchControls = root.querySelector('#touch-controls')!;
    this.placeBanner = root.querySelector('#place-banner')!;
    this.placeCategory = root.querySelector('#place-category')!;
    this.placeName = root.querySelector('#place-name')!;
    this.minimap = root.querySelector('#minimap')!;
    this.fullmap = root.querySelector('#fullmap')!;
    this.minimapDest = root.querySelector('#minimap-dest')!;
    this.destClear = root.querySelector('#dest-clear')!;
    this.mapSearch = root.querySelector('#map-search')!;
    this.mapResults = root.querySelector('#map-results')!;
    this.mapCount = root.querySelector('#map-count')!;
    this.toast = root.querySelector('#toast')!;
    this.titleTimeLabel = root.querySelector('#title-time-label')!;
    this.pausePlace = root.querySelector('#pause-place')!;
    this.sheetPanels = {
      settings: root.querySelector('[data-sheet="settings"]')!,
      character: root.querySelector('[data-sheet="character"]')!,
      controls: root.querySelector('[data-sheet="controls"]')!,
      multiplayer: root.querySelector('[data-sheet="multiplayer"]')!,
      credits: root.querySelector('[data-sheet="credits"]')!,
      starts: root.querySelector('[data-sheet="starts"]')!,
      walks: root.querySelector('[data-sheet="walks"]')!,
      fieldguide: root.querySelector('[data-sheet="fieldguide"]')!,
      stats: root.querySelector('[data-sheet="stats"]')!,
    };

    this.buildCharacterSheet();
    this.buildStartsSheet();
    this.buildWalksSheet();
    this.buildFieldGuide();
    this.buildStatsSheet();
    this.transformMap = mapGestures(this.fullmap, (x, y) => {
      if (!this.mapOpen) return;
      if(this.indoor) return this.visitPlan(x,y);
      const local = this.map.unproject(x, y, this.fullmap);
      this.options.handlers.onVisit(this.map.pickAt(local.x, local.z) ?? { ...local, name: 'Map point' });
    });
    this.bindEvents();
    this.setSettings(this.quality, this.hour);
    this.setColors(this.colors);
    this.setStyle(this.style);
    this.setSpawn(this.spawnId);
    this.setMode('loading');
  }

  // -------------------------------------------------------------------------
  // Event wiring
  // -------------------------------------------------------------------------

  private bindEvents(): void {
    const q = <T extends HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;
    const root = q('#game-ui');

    q<HTMLSelectElement>('#title-spawn').addEventListener('change', (e) => {
      this.setSpawn((e.target as HTMLSelectElement).value);
    });
    q<HTMLButtonElement>('#featured-prev').addEventListener('click', () => this.cycleSpawn(-1));
    q<HTMLButtonElement>('#featured-next').addEventListener('click', () => this.cycleSpawn(1));
    q<HTMLSelectElement>('#pause-spawn').addEventListener('change', (e) => {
      this.setSpawn((e.target as HTMLSelectElement).value);
    });
    q<HTMLButtonElement>('#btn-explore').addEventListener('click', () => {
      if (this.sheet) { this.closeSheet(); return; }
      this.options.handlers.onExplore(this.spawnId);
    });
    root.querySelectorAll<HTMLButtonElement>('[data-title-hour]').forEach((button) => {
      button.addEventListener('click', () => this.options.handlers.onTimeChange(Number(button.dataset.titleHour)));
    });
    root.querySelectorAll<HTMLButtonElement>('[data-open-sheet]').forEach((button) => {
      button.addEventListener('click', () => this.openSheet(button.dataset.openSheet as SheetName));
    });
    root.querySelectorAll<HTMLButtonElement>('[data-close-sheet]').forEach((button) => {
      button.addEventListener('click', () => this.closeSheet());
    });
    this.sheetBackdrop.addEventListener('click', () => this.closeSheet());

    q<HTMLButtonElement>('#title-fullscreen').addEventListener('click', () => this.options.handlers.onFullscreen());
    q<HTMLButtonElement>('#pause-fullscreen').addEventListener('click', () => this.options.handlers.onFullscreen());
    q<HTMLButtonElement>('#set-fullscreen').addEventListener('click', () => this.options.handlers.onFullscreen());

    // Graphics & time sheet.
    root.querySelectorAll<HTMLButtonElement>('#set-quality button').forEach((button) => {
      button.addEventListener('click', () => this.options.handlers.onQualityChange(button.dataset.q as QualityLevel));
    });
    const timeSlider = q<HTMLInputElement>('#set-time');
    timeSlider.addEventListener('input', () => this.options.handlers.onTimeChange(Number(timeSlider.value)));
    root.querySelectorAll<HTMLButtonElement>('[data-set-hour]').forEach((button) => {
      button.addEventListener('click', () => this.options.handlers.onTimeChange(Number(button.dataset.setHour)));
    });

    // Pause menu.
    q<HTMLButtonElement>('#btn-resume').addEventListener('click', () => this.options.handlers.onResume());
    q<HTMLButtonElement>('#btn-pause-go').addEventListener('click', () => {
      this.options.handlers.onSpawnTeleport(this.spawnId);
    });
    q<HTMLButtonElement>('#btn-title').addEventListener('click', () => this.options.handlers.onReturnToTitle());
    bindGameAction(q<HTMLButtonElement>('#hud-pause'), () => this.options.handlers.onPauseRequest());
    bindGameAction(q<HTMLButtonElement>('#hud-front'), () => this.options.handlers.onFrontToggle());
    bindGameAction(q<HTMLButtonElement>('#hud-map'), () => this.options.handlers.onMapOpen());
    bindGameAction(q<HTMLButtonElement>('#minimap-expand'), () => this.options.handlers.onMapOpen());

    // Destination chip.
    this.destClear.addEventListener('click', () => this.setDestination(null));

    // Full map overlay.
    q<HTMLButtonElement>('#map-close').addEventListener('click', () => this.options.handlers.onMapClose());
    q('#map-chips').addEventListener('click', (event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-chip]');
      if (!button) return;
      this.categoryFilter = button.dataset.chip ?? 'all';
      document.querySelectorAll<HTMLButtonElement>('#map-chips [data-chip]').forEach((chip) => {
        const active = chip.dataset.chip === this.categoryFilter;
        chip.classList.toggle('active', active);
        chip.setAttribute('aria-pressed', String(active));
      });
      this.renderMapResults();
    });
    this.mapSearch.addEventListener('input', () => this.renderMapResults());
    this.mapSearch.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const first = this.mapResults.querySelector<HTMLButtonElement>('.result-row.destination');
        first?.click();
      }
    });
    this.fullmap.addEventListener('click', (event) => {
      if(this.indoor) return this.visitPlan(event.clientX,event.clientY);
      const local = this.map.unproject(event.clientX, event.clientY, this.fullmap);
      const place = this.map.pickAt(local.x, local.z);
      if (place) {
        this.setDestination(place);
        this.showToast(`Destination set: ${place.name}`);
      }
    });
    this.mapOverlay.addEventListener('click', (event) => {
      if (event.target === this.mapOverlay) this.options.handlers.onMapClose();
    });

    q('#visit').onclick = () => {
      if (this.destination) this.options.handlers.onVisit(this.destination);
    };
    q('#share-place').onclick = async () => {
      if (!this.destination) return;
      const url = new URL(location.href);
      url.search = '';
      url.searchParams.set('start', this.spawnId);
      url.searchParams.set('place', this.destination.id);
      try {
        await navigator.clipboard.writeText(url.href);
        this.showToast('Location link copied');
      } catch { window.prompt('Copy location link', url.href); }
    };
    q('#share').onclick = async () => {
      const url = new URL(location.href);
      url.search = '?start=' + this.spawnId;
      try {
        await navigator.clipboard.writeText(url.href);
        this.showToast('Start link copied');
      } catch { window.prompt('Copy start link', url.href); }
    };
    const tourSelect = q<HTMLSelectElement>('#tour-select');
    q('#tour').onclick = () => {
      if (this.walk.length) {
        this.walk = [];
        this.walkTotal = 0;
        this.setDestination(null);
        this.showToast('Tour ended');
        return;
      }
      this.startTour(tourSelect.value);
      this.options.handlers.onMapClose();
    };

    // HUD quick modes mirror the Harvard-style Run / Fly / Web shortcuts.
    document.querySelectorAll<HTMLButtonElement>('[data-quick-mode]').forEach((button) => {
      button.addEventListener('click', () => {
        const mode = button.dataset.quickMode as 'run' | 'fly' | 'bike';
        if (mode === 'run') {
          const next = button.getAttribute('aria-pressed') !== 'true';
          button.setAttribute('aria-pressed', String(next));
          button.classList.toggle('active', next);
        } else {
          button.classList.toggle('active');
        }
        this.options.handlers.onQuickMode?.(mode);
      });
    });

    // Interaction prompt (building doors, room doors, seats).
    bindGameAction(q<HTMLButtonElement>('#interact-prompt'), () => {
      this.options.handlers.onInteract();
    });
    q('#indoor-exit').addEventListener('click', () => this.options.handlers.onIndoorExit?.());

    // Invite-only multiplayer controls.
    const mpName = q<HTMLInputElement>('#mp-name');
    try {
      const savedName = localStorage.getItem('snu.mp-name');
      if (savedName) mpName.value = savedName;
    } catch { /* storage is optional */ }
    mpName.addEventListener('change', () => {
      try { localStorage.setItem('snu.mp-name', mpName.value); } catch { /* session only */ }
    });
    const mpStatus = q('#mp-status');
    q('#mp-host').addEventListener('click', async () => {
      try {
        mpStatus.textContent = 'Creating invite code…';
        const code = await this.options.handlers.onCreateInvite(mpName.value);
        q<HTMLTextAreaElement>('#mp-offer').value = code;
        mpStatus.textContent = 'Invite code ready. Send it to one friend, then paste the reply code below.';
      } catch (error) {
        mpStatus.textContent = error instanceof Error ? error.message : String(error);
      }
    });
    q('#mp-copy-offer').addEventListener('click', () => this.copyText(q<HTMLTextAreaElement>('#mp-offer').value, 'Invite code copied'));
    q('#mp-accept').addEventListener('click', async () => {
      try {
        mpStatus.textContent = 'Connecting…';
        await this.options.handlers.onAcceptAnswer(q<HTMLTextAreaElement>('#mp-answer').value, mpName.value);
      } catch (error) {
        mpStatus.textContent = error instanceof Error ? error.message : String(error);
      }
    });
    q('#mp-reply').addEventListener('click', async () => {
      try {
        mpStatus.textContent = 'Creating reply code…';
        const code = await this.options.handlers.onJoinInvite(mpName.value, q<HTMLTextAreaElement>('#mp-join').value);
        q<HTMLTextAreaElement>('#mp-reply-out').value = code;
        mpStatus.textContent = 'Reply code ready. Send it back to the host.';
      } catch (error) {
        mpStatus.textContent = error instanceof Error ? error.message : String(error);
      }
    });
    q('#mp-copy-reply').addEventListener('click', () => this.copyText(q<HTMLTextAreaElement>('#mp-reply-out').value, 'Reply code copied'));
    q('#mp-leave').addEventListener('click', () => {
      this.options.handlers.onLeaveMultiplayer();
      mpStatus.textContent = 'Not connected.';
    });
    this.bindTouchControls();
  }

  private syncTouch = (_motion: HudState['motion']) => {};

  private bindTouchControls(): void {
    if (!this.coarsePointer) return;
    const { input, handlers } = this.options;
    const button = (id: string) => document.getElementById(id) as HTMLButtonElement;
    const joystick = document.getElementById('joystick')!;
    const knob = document.getElementById('joystick-knob')!;
    input.bindSurface(joystick);
    input.onStick = (x, y, dx, dy, active) => {
      joystick.classList.toggle('active', active);
      joystick.style.left = active ? x - 45 + 'px' : '';
      joystick.style.top = active ? y - 45 + 'px' : '';
      knob.style.transform = 'translate(' + dx * 27 + 'px,' + dy * 27 + 'px)';
    };

    const panel = document.getElementById('motion-panel')!;
    const front = button('hud-front');
    const toggle = document.createElement('button');
    toggle.className = 'hud-btn';
    toggle.id = 'motion-toggle';
    toggle.setAttribute('aria-label', 'Movement and camera');
    toggle.setAttribute('aria-controls', panel.id);
    toggle.innerHTML =
      '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M1 6h5m4 0h9M1 14h9m4 0h5"/><circle cx="8" cy="6" r="2"/><circle cx="12" cy="14" r="2"/></svg>';
    front.replaceWith(toggle);
    panel.append(front);
    front.classList.remove('hud-btn');
    front.textContent = 'Front camera';
    const drawer = (open: boolean) => {
      panel.classList.toggle('hidden', !open);
      toggle.setAttribute('aria-expanded', String(open));
    };
    bindGameAction(toggle, () => drawer(panel.classList.contains('hidden')));
    bindGameAction(button('motion-settings'), () => {
      handlers.onPauseRequest();
      this.openSheet('settings');
      document.getElementById('pace')!.scrollIntoView({ block: 'center' });
    });
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (
          !panel.classList.contains('hidden') &&
          !panel.contains(e.target as Node) &&
          !toggle.contains(e.target as Node)
        )
          drawer(false);
      },
      true,
    );

    const run = button('touch-sprint'),
      web = button('touch-web'),
      swing = button('touch-swing');
    const up = button('touch-jump'),
      down = button('touch-down');
    let running = false,
      webMode = false;
    const held = new Map<number, HTMLButtonElement>();
    const lift = () => {
      let direction: -1 | 0 | 1 = 0;
      for (const target of held.values()) {
        if (target === up) direction = 1;
        if (target === down) direction = -1;
      }
      input.setTouchLift(direction);
    };
    const release = (id: number) => {
      const target = held.get(id);
      if (!target) return;
      held.delete(id);
      target.classList.remove('held');
      if (target === swing) handlers.onWebHold(false);
      else lift();
    };
    const releaseAll = () => {
      for (const id of held.keys()) release(id);
    };
    for (const target of [up, down, swing]) {
      target.addEventListener('pointerdown', (e) => {
        if (!input.isEnabled() || e.button !== 0 || [...held.values()].includes(target)) return;
        e.preventDefault();
        if (target === up && this.lastHud?.motion !== 'Fly') return input.queueJump();
        if (e.isTrusted) target.setPointerCapture(e.pointerId);
        held.set(e.pointerId, target);
        target.classList.add('held');
        if (target === swing) handlers.onWebHold(true);
        else lift();
      });
      target.addEventListener('lostpointercapture', (e) => release(e.pointerId));
      target.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    for (const name of ['pointerup', 'pointercancel'] as const)
      window.addEventListener(name, (e) => release(e.pointerId), true);
    window.addEventListener(
      'pointermove',
      (e) => {
        if (
          held.has(e.pointerId) &&
          (e.clientX < 0 || e.clientY < 0 || e.clientX >= innerWidth || e.clientY >= innerHeight)
        )
          release(e.pointerId);
      },
      true,
    );

    const pressed = (target: HTMLElement, value: boolean) =>
      target.setAttribute('aria-pressed', String(value));
    this.syncTouch = (motion) => {
      const flying = motion === 'Fly',
        riding = motion === 'Bike';
      if (flying || riding) webMode = false;
      if (!flying) for (const [id, target] of held) if (target !== swing) release(id);
      pressed(button('touch-walk'), !running && !webMode && !flying && !riding);
      pressed(run, running);
      run.classList.toggle('active', running);
      pressed(web, webMode);
      pressed(button('touch-fly'), flying);
      pressed(button('touch-bike'), riding);
      pressed(swing, motion === 'Swing');
      button('touch-fly').textContent = flying ? 'Land' : 'Fly';
      up.textContent = flying ? 'Up' : 'Jump';
      down.classList.toggle('hidden', !flying);
      swing.classList.toggle('hidden', !webMode);
      up.classList.toggle('hidden', webMode);
    };
    const select = (sprint = false, webSelected = false) => {
      releaseAll();
      running = sprint;
      input.setTouchSprint(sprint);
      webMode = webSelected;
      this.syncTouch('Walk');
    };
    const ground = (sprint = false, webSelected = false) => {
      if (handlers.onGroundMode()) select(sprint, webSelected);
    };
    bindGameAction(button('touch-walk'), () => ground());
    bindGameAction(run, () => {
      if (this.lastHud?.motion === 'Bike') {
        running = !running;
        input.setTouchSprint(running);
        this.syncTouch('Bike');
      } else ground(!running);
    });
    bindGameAction(web, () => ground(false, !webMode));
    bindGameAction(button('touch-fly'), () => {
      if (this.lastHud?.motion === 'Fly') return ground();
      select();
      input.onAction('fly');
    });
    bindGameAction(button('touch-bike'), () => {
      if (this.lastHud?.motion === 'Bike') return ground();
      if (handlers.onGroundMode()) {
        select();
        input.onAction('bike');
      }
    });
    bindGameAction(button('touch-view'), () => handlers.onViewToggle());
    input.onReset = () => {
      drawer(false);
      select();
      this.syncTouch(this.lastHud?.motion ?? 'Walk');
    };
  }

  private buildCharacterSheet(): void {
    const body = document.querySelector<HTMLElement>('#character-body')!;
    const keys: CharacterColorKey[] = ['shirt', 'trousers', 'skin', 'hair', 'shoes', 'bike'];
    body.innerHTML = '';
    for (const key of keys) {
      const group = CHARACTER_OPTIONS[key];
      const row = document.createElement('div');
      row.className = 'swatch-row';
      const label = document.createElement('span');
      label.className = 'swatch-label';
      label.textContent = group.label;
      const list = document.createElement('div');
      list.className = 'swatches';
      list.setAttribute('role', 'group');
      list.setAttribute('aria-label', group.label);
      for (const option of group.options) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'swatch';
        button.dataset.key = key;
        button.dataset.hex = String(option.hex);
        button.style.setProperty('--c', hexCss(option.hex));
        button.setAttribute('aria-label', `${option.name} ${group.label.toLowerCase()}`);
        button.title = option.name;
        button.addEventListener('click', () => {
          const next: CharacterColors = { ...this.colors, [key]: option.hex };
          this.options.handlers.onColorsChange(next);
        });
        list.append(button);
      }
      row.append(label, list);
      body.append(row);
    }
    const styleRow = (labelText: string, options: { id: string; name: string }[], key: 'hairStyle' | 'outfit') => {
      const row = document.createElement('div');
      row.className = 'swatch-row';
      const label = document.createElement('span');
      label.className = 'swatch-label';
      label.textContent = labelText;
      const list = document.createElement('div');
      list.className = 'swatches';
      list.setAttribute('role', 'group');
      list.setAttribute('aria-label', labelText);
      for (const option of options) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'style-option';
        button.dataset.styleKey = key;
        button.dataset.styleValue = option.id;
        button.textContent = option.name;
        button.addEventListener('click', () => {
          this.options.handlers.onStyleChange({ ...this.style, [key]: option.id } as CharacterStyle);
        });
        list.append(button);
      }
      row.append(label, list);
      body.append(row);
    };
    styleRow('Hair style', HAIR_STYLES, 'hairStyle');
    styleRow('Outfit', OUTFIT_STYLES, 'outfit');
    const packRow = document.createElement('div');
    packRow.className = 'swatch-row';
    const packLabel = document.createElement('span');
    packLabel.className = 'swatch-label';
    packLabel.textContent = 'Backpack';
    const packList = document.createElement('div');
    packList.className = 'swatches';
    const packButton = document.createElement('button');
    packButton.type = 'button';
    packButton.className = 'style-option';
    packButton.dataset.styleKey = 'backpack';
    packButton.textContent = 'Backpack';
    packButton.addEventListener('click', () => {
      this.options.handlers.onStyleChange({ ...this.style, backpack: !this.style.backpack });
    });
    packList.append(packButton);
    packRow.append(packLabel, packList);
    body.append(packRow);
    const note = document.createElement('p');
    note.className = 'hint';
    note.textContent = 'Your choices are saved in this browser. The character and bicycle are original procedural models.';
    body.append(note);
  }

  private buildStartsSheet(): void {
    const body = document.querySelector<HTMLElement>('#starts-body')!;
    body.innerHTML = '';
    const intro = document.createElement('p');
    intro.className = 'hint';
    intro.textContent = 'Pick one of the eight public starting points. You can also travel between them from the map.';
    const list = document.createElement('div');
    list.className = 'guide-list';
    for (const spawn of this.options.spawns) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'result-row start-option';
      row.dataset.startId = spawn.id;
      const icon = document.createElement('span');
      icon.className = 'result-icon';
      icon.textContent = '⌖';
      const text = document.createElement('span');
      text.className = 'result-text';
      const strong = document.createElement('strong');
      strong.textContent = spawn.name;
      const small = document.createElement('small');
      small.textContent = spawn.description;
      text.append(strong, small);
      const go = document.createElement('span');
      go.className = 'result-go';
      go.textContent = 'Select';
      row.append(icon, text, go);
      row.addEventListener('click', () => {
        this.setSpawn(spawn.id);
        this.closeSheet();
        this.showToast('Start set: ' + spawn.name);
      });
      list.append(row);
    }
    body.append(intro, list);
  }

  private buildWalksSheet(): void {
    const body = document.querySelector<HTMLElement>('#walks-body')!;
    body.innerHTML = '';
    const intro = document.createElement('p');
    intro.className = 'hint';
    intro.textContent = 'Guided routes through the reconstructed campus. Each stop becomes your destination; the next stop starts when you arrive.';
    const list = document.createElement('div');
    list.className = 'guide-list';
    for (const tour of TOURS) {
      const card = document.createElement('div');
      card.className = 'walk-card';
      const head = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = tour.name;
      const small = document.createElement('small');
      small.textContent = tour.stops.join(' → ');
      head.append(strong, small);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn ghost';
      button.dataset.tourId = tour.id;
      button.textContent = 'Start walk';
      button.addEventListener('click', () => this.launchTour(tour.id));
      card.append(head, button);
      list.append(card);
    }
    body.append(intro, list);
  }

  private buildFieldGuide(): void {
    const list = document.querySelector<HTMLElement>('#fieldguide-list');
    const search = document.querySelector<HTMLInputElement>('#fieldguide-search');
    if (!list || !search) return;
    const render = (query: string): void => {
      const lower = query.trim().toLowerCase();
      list.innerHTML = '';
      let shown = 0;
      for (const row of this.map.directory) {
        const haystack = `${row.name} ${row.category} ${row.status}`.toLowerCase();
        if (lower && !lower.split(/\s+/).every(token => haystack.includes(token))) continue;
        const place = row.shared
          ? this.map.places.find(p => p.id === 'poi/' + row.id)
          : this.map.places.find(p => p.id === row.geometry_ref);
        const card = document.createElement('article');
        card.className = 'guide-card';
        const head = document.createElement('div');
        head.className = 'guide-card-head';
        const strong = document.createElement('strong');
        strong.textContent = row.name;
        const tags = document.createElement('span');
        tags.className = 'guide-tags';
        const cat = document.createElement('span');
        cat.className = 'guide-tag';
        cat.textContent = row.category.replace('-', ' ');
        const status = document.createElement('span');
        status.className = 'guide-tag status-' + row.status;
        status.textContent = row.status;
        tags.append(cat, status);
        head.append(strong, tags);
        const text = document.createElement('p');
        text.textContent = place
          ? guideEntry(place)
          : row.status === 'unresolved' ? 'Location unconfirmed. No mapped footprint matches this name.' : 'No mapped pin yet.';
        card.append(head, text);
        list.append(card);
        shown += 1;
      }
      if (!shown) {
        const empty = document.createElement('p');
        empty.className = 'hint';
        empty.textContent = 'No places match this search.';
        list.append(empty);
      }
    };
    render('');
    search.addEventListener('input', () => render(search.value));
  }

  private buildStatsSheet(): void {
    const body = document.querySelector<HTMLElement>('#stats-body');
    if (!body) return;
    const locations = this.map.directory;
    const count = (status: string) => locations.filter((row: { status: string }) => row.status === status).length;
    const stats = this.options.stats ?? { features: 0, buildings: 0, roads: 0, paths: 0, trees: 0, landmarks: 0 };
    body.innerHTML = `
      <section>
        <h3>Directory</h3>
        <div class="stat-grid">
          <div><strong>${locations.length}</strong><span>named places</span></div>
          <div><strong>${count('verified')}</strong><span>verified names</span></div>
          <div><strong>${count('estimated')}</strong><span>estimated names</span></div>
          <div><strong>${count('unresolved')}</strong><span>unresolved names</span></div>
        </div>
      </section>
      <section>
        <h3>OpenStreetMap extract</h3>
        <div class="stat-grid">
          <div><strong>${stats.features}</strong><span>features</span></div>
          <div><strong>${stats.buildings}</strong><span>building footprints</span></div>
          <div><strong>${stats.roads}</strong><span>road lines</span></div>
          <div><strong>${stats.paths}</strong><span>paths</span></div>
        </div>
        <p class="hint">Trees and planting are rule-based estimates (${Math.round(stats.trees).toLocaleString()} planted instances). Terrain is a flat placeholder datum.</p>
      </section>
      <section>
        <h3>Method</h3>
        <p>Geometry comes from a bounded OpenStreetMap extract (ODbL). Every spatial or architectural statement is classified as verified, estimated or unresolved. The map is drawn from the same dataset in the site's paper-and-crimson theme. The Research Block design is estimated from a supplied photograph.</p>
      </section>`;
  }

  private cycleSpawn(delta: number): void {
    const spawns = this.options.spawns;
    if (!spawns.length) return;
    const index = Math.max(0, spawns.findIndex(s => s.id === this.spawnId));
    const next = spawns[(index + delta + spawns.length) % spawns.length];
    this.setSpawn(next.id);
  }

  private startTour(id: string): void {
    const tour = TOURS.find((item) => item.id === id) ?? TOURS[0];
    this.walk = tour.stops.flatMap(name => this.map.places.filter(p => p.name === name));
    this.walkTotal = this.walk.length;
    this.advanceWalk();
  }

  private launchTour(id: string): void {
    this.closeSheet();
    if (this.mode === 'title') this.options.handlers.onExplore(this.spawnId);
    this.startTour(id);
  }

  // -------------------------------------------------------------------------
  // State updates called by the app
  // -------------------------------------------------------------------------

  setMode(mode: AppMode): void {
    this.mode = mode;

    if (mode === 'free') {
      this.titleScreen.classList.add('hidden');
      this.hud.classList.add('hidden');
      this.pauseMenu.classList.add('hidden');
      this.mapOverlay.classList.add('hidden');
      this.touchControls.classList.add('hidden');
      this.sheetLayer.classList.add('hidden');
      this.sheetBackdrop.classList.add('hidden');
      return;
    }
    this.titleScreen.classList.toggle('hidden', mode !== 'title');
    this.hud.classList.toggle('hidden', mode !== 'explore' && mode !== 'map' && mode !== 'paused');
    this.pauseMenu.classList.toggle('hidden', mode !== 'paused');
    this.mapOverlay.classList.toggle('hidden', mode !== 'map');
    this.touchControls.classList.toggle('hidden', mode !== 'explore' || !this.coarsePointer);
    this.touchControls.setAttribute('aria-hidden', String(mode !== 'explore' || !this.coarsePointer));
    this.titleScreen.setAttribute('aria-hidden', String(mode !== 'title'));
    if (mode !== 'explore') {
      this.setInteraction(null);
    }
  }

  getMode(): AppMode {
    return this.mode;
  }

  isMapOpen(): boolean {
    return this.mapOpen;
  }

  isSheetOpen(): boolean {
    return this.sheet !== null;
  }

  openSheet(name: SheetName): void {
    this.options.input.resetTransient();
    this.sheet = name;
    for (const key of Object.keys(this.sheetPanels) as SheetName[]) {
      this.sheetPanels[key].classList.toggle('hidden', key !== name);
    }
    this.sheetLayer.classList.remove('hidden');
    this.sheetBackdrop.classList.remove('hidden');
    this.sheetLayer.setAttribute('aria-label', SHEET_TITLES[name]);
  }

  closeSheet(): void {
    this.sheet = null;
    this.sheetLayer.classList.add('hidden');
    this.sheetBackdrop.classList.add('hidden');
  }

  /** Returns true when an overlay consumed the Escape key. */
  handleEscape(): boolean {
    if (this.sheet) {
      this.closeSheet();
      return true;
    }
    if (this.mapOpen) {
      this.options.handlers.onMapClose();
      return true;
    }
    return false;
  }

  openMap(): void {
    this.mapOpen = true;
    this.mapSearch.value = '';
    this.renderIndoorPanel();
    this.renderMapResults();
    // Let the overlay lay out before drawing the canvas.
    requestAnimationFrame(() => this.redrawFullMap());
  }

  closeMap(): void {
    this.transformMap(true);
    this.mapOpen = false;
    this.mapSearch.value = '';
    this.mapOverlay.classList.add('hidden');
  }

  private visitPlan(x:number,y:number):void {
    if(!this.indoor) return;
    const room=pickRoom(this.fullmap,this.indoor,x,y);
    if(room) this.options.handlers.onRoomVisit?.(room.code);
  }

  redrawFullMap(): void {
    if (!this.mapOpen) return;
    const wrap = this.fullmap.parentElement!;
    const availW = Math.max(1, wrap.clientWidth - 8);
    const availH = Math.max(1, wrap.clientHeight - 34);
    const aspect = this.indoor ? 1.4 : this.map.base.width / this.map.base.height;
    let w = availW;
    let h = w / aspect;
    if (h > availH) {
      h = availH;
      w = h * aspect;
    }
    this.fullmap.style.width = `${Math.floor(w)}px`;
    this.fullmap.style.height = `${Math.floor(h)}px`;
    this.transformMap();
    const state = this.lastHud;
    if(this.indoor) return drawPlan(this.fullmap,this.indoor,state,false);
    this.map.drawFullMap(this.fullmap, {
      x: state?.x ?? 0,
      z: state?.z ?? -36,
      facingX: state?.facingX ?? 0,
      facingZ: state?.facingZ ?? -1,
      destination: this.destination,
      selectedId: this.destination?.id ?? this.selectedId,
    });
  }

  private placeMatchesChip(place: MapPlace): boolean {
    if (this.categoryFilter === 'all') return true;
    const category = this.map.entryFor(place.id)?.category;
    const chip = category ?? CHIP_BY_KIND[place.kind] ?? 'landmark';
    return chip === this.categoryFilter;
  }

  private renderMapResults(): void {
    const query = this.mapSearch.value.trim();
    const lower = query.toLowerCase();
    this.mapResults.innerHTML = '';
    const spawns = this.categoryFilter === 'all' ? this.options.spawns.filter((spawn) =>
      !lower || `${spawn.name} ${spawn.description}`.toLowerCase().includes(lower)) : [];
    const places = this.map.search(query).filter((place) => this.placeMatchesChip(place));

    const addSection = (title: string): void => {
      const head = document.createElement('p');
      head.className = 'result-heading';
      head.textContent = title;
      this.mapResults.append(head);
    };

    if (spawns.length > 0) {
      addSection(query ? 'Spawn points' : 'Public spawn points · travel');
      for (const spawn of spawns) {
        const row = document.createElement('div');
        row.className = 'result-row spawn';
        row.setAttribute('role', 'option');
        const icon = document.createElement('span');
        icon.className = 'result-icon';
        icon.textContent = '⌂';
        const text = document.createElement('span');
        text.className = 'result-text';
        const strong = document.createElement('strong');
        strong.textContent = spawn.name;
        const small = document.createElement('small');
        small.textContent = spawn.description;
        text.append(strong, small);
        const go = document.createElement('button');
        go.type = 'button';
        go.className = 'result-go';
        go.textContent = 'Go';
        go.setAttribute('aria-label', `Travel to ${spawn.name}`);
        go.addEventListener('click', (event) => {
          event.stopPropagation();
          this.options.handlers.onSpawnTeleport(spawn.id);
        });
        row.append(icon, text, go);
        this.mapResults.append(row);
      }
    }

    if (places.length > 0) {
      addSection(query ? 'Destinations' : 'Destinations · set a waypoint');
      for (const place of places) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'result-row destination';
        row.setAttribute('role', 'option');
        row.dataset.placeId = place.id;
        const active = this.destination?.id === place.id;
        row.classList.toggle('active', active);
        row.setAttribute('aria-selected', String(active));
        const icon = document.createElement('span');
        icon.className = `result-icon kind-${place.kind}`;
        icon.textContent = kindGlyph(place.kind);
        const text = document.createElement('span');
        text.className = 'result-text';
        const strong = document.createElement('strong');
        const entry = this.map.entryFor(place.id);
        strong.textContent = entry && entry.name !== place.name ? place.name + ' · ' + entry.name : place.name;
        const small = document.createElement('small');
        small.textContent = [place.category, entry?.status === 'estimated' && 'Estimated', this.visited.has(place.id) && 'Visited', active && 'Destination'].filter(Boolean).join(' · ');
        text.append(strong, small);
        row.append(icon, text);
        row.addEventListener('click', () => {
          this.setDestination(place);
          this.showToast(`Destination set: ${place.name}`);
        });
        this.mapResults.append(row);
      }
    }

    const pending = this.map.directory.filter(item => !this.map.places.some(p => p.id === item.geometry_ref)
      && (this.categoryFilter === 'all' || item.category === this.categoryFilter)
      && lower.split(/\s+/).every(token => (item.name + ' ' + item.category).toLowerCase().includes(token)));
    if (pending.length) {
      addSection('Location unconfirmed');
      for (const item of pending) {
        const note = document.createElement('p');
        note.className = 'hint';
        note.textContent = item.name + ' · ' + item.category;
        this.mapResults.append(note);
      }
    }
    const rooms = this.options.rooms ? this.options.rooms(query, this.indoor?.buildingId) : [];
    if (rooms.length) {
      addSection(query ? 'Rooms & indoor spaces' : (this.indoor ? `Rooms in ${this.indoor.building}` : 'Rooms'));
      for (const room of rooms) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'result-row destination';
        row.setAttribute('role', 'option');
        const icon = document.createElement('span');
        icon.className = 'result-icon';
        icon.textContent = '▭';
        const text = document.createElement('span');
        text.className = 'result-text';
        const strong = document.createElement('strong');
        strong.textContent = `${room.code} · ${room.name}`;
        const small = document.createElement('small');
        small.textContent = `${room.building} · ${room.floor}`;
        text.append(strong, small);
        row.append(icon, text);
        row.addEventListener('click', () => {
          this.options.handlers.onRoomVisit?.(room.code);
        });
        this.mapResults.append(row);
      }
    }
    if (!pending.length && spawns.length === 0 && places.length === 0 && rooms.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'result-empty';
      empty.textContent = `No places match “${query}”. Try “library”, “hostel”, “lake”, “courts” or a room code such as “D319”.`;
      this.mapResults.append(empty);
    }
    this.mapCount.textContent = query ? String(places.length + pending.length + rooms.length) + ' results' : this.visited.size + '/' + this.map.places.length + ' visited';
  }

  setSpawn(id: string): void {
    this.spawnId = id;
    const titleSel = document.querySelector<HTMLSelectElement>('#title-spawn');
    const pauseSel = document.querySelector<HTMLSelectElement>('#pause-spawn');
    if (titleSel) titleSel.value = id;
    if (pauseSel) pauseSel.value = id;
    const featured = document.querySelector<HTMLElement>('#featured-start');
    if (featured) {
      const spawn = this.options.spawns.find((s) => s.id === id) ?? this.options.spawns[0];
      if (spawn) featured.textContent = spawn.name;
    }
  }

  getSpawnId(): string {
    return this.spawnId;
  }

  setSettings(quality: QualityLevel, hour: number): void {
    this.quality = quality;
    this.hour = hour;
    document.querySelectorAll<HTMLButtonElement>('#set-quality button').forEach((button) => {
      button.classList.toggle('active', button.dataset.q === quality);
      button.setAttribute('aria-pressed', String(button.dataset.q === quality));
    });
    const hint = document.querySelector<HTMLElement>('#quality-hint');
    if (hint) hint.textContent = QUALITY_HINTS[quality];
    const slider = document.querySelector<HTMLInputElement>('#set-time');
    if (slider && document.activeElement !== slider) slider.value = String(hour);
    const out = document.querySelector<HTMLOutputElement>('#set-time-out');
    if (out) out.textContent = formatHour(hour);
    document.querySelectorAll<HTMLButtonElement>('[data-set-hour]').forEach((button) => {
      button.classList.toggle('active', Math.abs(Number(button.dataset.setHour) - hour) < 0.2);
    });
    document.querySelectorAll<HTMLButtonElement>('[data-title-hour]').forEach((button) => {
      button.classList.toggle('active', Math.abs(Number(button.dataset.titleHour) - hour) < 0.2);
    });
    const label = `${timeOfDayName(hour)} · ${formatHour(hour)} · ${quality[0].toUpperCase()}${quality.slice(1)} graphics`;
    this.titleTimeLabel.textContent = label;
  }

  setColors(colors: CharacterColors): void {
    this.colors = { ...colors };
    document.querySelectorAll<HTMLButtonElement>('.swatch').forEach((button) => {
      const key = button.dataset.key as CharacterColorKey;
      const active = colors[key] === Number(button.dataset.hex);
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  setStyle(style: CharacterStyle): void {
    this.style = { ...style };
    document.querySelectorAll<HTMLButtonElement>('.style-option').forEach((button) => {
      const key = button.dataset.styleKey;
      const active = key === 'backpack'
        ? this.style.backpack
        : key === 'hairStyle'
          ? button.dataset.styleValue === this.style.hairStyle
          : button.dataset.styleValue === this.style.outfit;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
      if (key === 'backpack') button.textContent = this.style.backpack ? 'Wearing' : 'None';
    });
  }

  /** Shows or hides the contextual E-key prompt (for example library doors). */
  /** Update the indoor HUD bar, map panel and minimap label. */
  setIndoor(info: IndoorUiState | null): void {
    this.indoor = info;
    this.placeBanner.hidden = Boolean(info);
    this.mapElapsed = 1;
    if(!info && !this.destination) this.minimapDest.textContent='Explore the campus';
    this.fullmap.setAttribute('aria-label',info ? info.building+' · '+info.floorLabel : 'Campus map');
    const tip=this.mapOverlay.querySelector('.map-tip');
    if(tip) tip.textContent=info ? 'Illustrative floor plan · Select a room to visit its door' : 'Select a place · Drag to pan · Zoom for details';
    const bar = document.querySelector<HTMLElement>('#indoor-bar');
    const panel = document.querySelector<HTMLElement>('#indoor-panel');
    if (!info) {
      bar?.classList.add('hidden');
      panel?.classList.add('hidden');
      this.lastIndoorText = '';
      return;
    }
    bar?.classList.remove('hidden');
    panel?.classList.remove('hidden');
    const buildingEl = bar?.querySelector<HTMLElement>('#indoor-building');
    const floorEl = bar?.querySelector<HTMLElement>('#indoor-floor');
    if (buildingEl) buildingEl.textContent = info.building;
    if (floorEl) floorEl.textContent = info.floorLabel;
    const fillFloors = (host: Element | null | undefined, compact: boolean) => {
      if (!host) return;
      host.innerHTML = '';
      for (const f of info.floors) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'indoor-floor' + (f.level === info.level ? ' active' : '');
        btn.textContent = compact ? f.label.replace(' floor', '') : f.label;
        btn.title = f.label;
        btn.setAttribute('aria-pressed', String(f.level === info.level));
        btn.addEventListener('click', () => this.options.handlers.onIndoorFloor?.(f.level));
        host.append(btn);
      }
    };
    fillFloors(bar?.querySelector('#indoor-floors'), true);
    if (panel) {
      const nameEl = panel.querySelector<HTMLElement>('#indoor-panel-name');
      const panFloor = panel.querySelector<HTMLElement>('#indoor-panel-floor');
      if (nameEl) nameEl.textContent = info.building;
      if (panFloor) panFloor.textContent = info.floorLabel;
      fillFloors(panel.querySelector('#indoor-panel-floors'), false);
      const list = panel.querySelector<HTMLElement>('#indoor-panel-rooms');
      if (list) {
        list.innerHTML = '';
        for (const room of info.rooms) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'indoor-room';
          const code = document.createElement('strong');
          code.textContent = room.code;
          const label = document.createElement('span');
          label.textContent = room.name;
          btn.append(code, label);
          btn.addEventListener('click', () => this.options.handlers.onRoomVisit?.(room.code));
          list.append(btn);
        }
        if (!info.rooms.length) {
          const empty = document.createElement('p');
          empty.className = 'hint';
          empty.textContent = info.buildingId === 'central-library'
            ? (info.level ? 'Open stacks and quiet reading · Stairs to ground floor' : 'Open reading hall · Help desk and café')
            : 'Open hall · Return through the entrance.';
          list.append(empty);
        }
      }
    }
    if (this.mapOpen) this.renderMapResults();
  }

  private renderIndoorPanel(): void {
    if (this.indoor) this.setIndoor(this.indoor);
  }

  setInteraction(label: string | null): void {
    if (label === this.interaction) return;
    this.interaction = label;
    const prompt = document.querySelector<HTMLButtonElement>('#interact-prompt');
    const text = document.querySelector<HTMLElement>('#interact-label');
    if (!prompt || !text) return;
    prompt.classList.toggle('hidden', !label);
    text.textContent = label ?? '';
  }

  setMultiplayerStatus(text: string, connected = false): void {
    const status = document.querySelector<HTMLElement>('#mp-status');
    if (status) status.textContent = text;
    const leave = document.querySelector<HTMLButtonElement>('#mp-leave');
    if (leave) leave.classList.toggle('active', connected);
  }

  private async copyText(text: string, toast: string): Promise<void> {
    if (!text.trim()) {
      this.showToast('Generate a code first');
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      this.showToast(toast);
    } catch {
      window.prompt('Copy this code', text);
    }
  }

  setFullscreen(fullscreen: boolean): void {
    this.fullscreen = fullscreen;
    const title = document.querySelector<HTMLButtonElement>('#title-fullscreen');
    if (title) title.textContent = fullscreen ? 'Exit fullscreen' : 'Fullscreen';
    const pause = document.querySelector<HTMLButtonElement>('#pause-fullscreen');
    if (pause) pause.textContent = fullscreen ? 'Exit fullscreen' : 'Fullscreen';
    const sheet = document.querySelector<HTMLButtonElement>('#set-fullscreen');
    if (sheet) sheet.textContent = fullscreen ? 'Exit fullscreen' : 'Enter fullscreen';
  }

  isFullscreen(): boolean {
    return this.fullscreen;
  }

  setPlace(place: MapPlace | null): void {
    const id = place?.id ?? null;
    if (id === this.placeId) return;
    this.placeId = id;
    if (!place) {
      this.placeBanner.classList.remove('visible');
      return;
    }
    const fresh = !this.visited.has(place.id);
    if (fresh) {
      this.visited.add(place.id);
      try { localStorage.setItem('snu.visits', JSON.stringify([...this.visited])); } catch { /* session only */ }
    }
    this.placeCategory.textContent = fresh ? 'Discovered · ' + place.category : place.category;
    this.placeName.textContent = place.name;
    this.pausePlace.textContent = place.name;
    this.placeBanner.classList.remove('visible');
    // Restart the entrance animation.
    void this.placeBanner.offsetWidth;
    this.placeBanner.classList.add('visible');
    window.clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => this.placeBanner.classList.remove('visible'), 4200);
  }

  private walk: MapPlace[] = [];

  private advanceWalk(): void {
    const stop = this.walk[0];
    this.setDestination(stop ?? null, true);
    if (!stop) {
      this.walkTotal = 0;
      this.showToast('Tour complete');
      return;
    }
    const step = this.walkTotal - this.walk.length + 1;
    this.showToast((this.walkTotal > 1 ? 'Stop ' + step + '/' + this.walkTotal + ' · ' : '') + stop.name);
  }

  setDestination(place: MapPlace | null, touring = false): void {
    if (!touring) {
      this.walk = [];
      this.walkTotal = 0;
    }
    document.querySelector('#tour')!.textContent = this.walk.length ? 'End tour' : 'Start tour';
    document.querySelector('#guide')!.classList.toggle('hidden', !place);
    document.querySelector('#guide-name')!.textContent = place?.name ?? '';
    document.querySelector('#guide-info')!.textContent = place ? [
      this.map.entryFor(place.id)?.status === 'estimated' ? 'Estimated location.' : '',
      place.host ? 'At ' + this.map.places.find(p => p.id === place.host)?.name + '.' : '',
      guideEntry(place),
    ].filter(Boolean).join(' ') : '';
    this.destination = place;
    this.destClear.classList.toggle('hidden', !place);
    this.lastDestText = '';
    if (place) {
      this.minimapDest.textContent = `◎ ${place.name}`;
    } else {
      this.minimapDest.textContent = 'Explore the campus';
    }
    if (this.mapOpen) {
      this.renderMapResults();
      this.redrawFullMap();
    }
  }

  getDestination(): MapPlace | null {
    return this.destination;
  }

  private mapElapsed = 1;
  private lastHud: HudState | null = null;

  updateHud(state: HudState, dt: number): void {
    if (this.lastHud?.motion !== state.motion) this.syncTouch(state.motion);
    this.lastHud = state;
    const stop = this.walk[0];
    if (stop && (this.placeId === stop.id || Math.hypot(stop.x-state.x, stop.z-state.z) < 9)) {
      this.walk.shift();
      this.advanceWalk();
    }
    const minimapMode = this.mode === 'explore' || this.mode === 'paused' || this.mode === 'map';
    if (!minimapMode) return;
    // The tiny map can refresh at 20 Hz without delaying gestures or movement.
    this.mapElapsed += dt;
    if (state.indoor) {
      if(this.indoor && (this.mapElapsed>=.08 || !dt)){
        this.mapElapsed=0;
        drawPlan(this.minimap,this.indoor,state,true);
      }
      if (state.indoor !== this.lastIndoorText) {
        this.lastIndoorText = state.indoor;
        this.minimapDest.textContent = '◆ ' + state.indoor;
      }
    } else {
      if (this.lastIndoorText) {
        this.lastIndoorText = '';
        this.lastDestText = '';
      }
      if (!this.coarsePointer || this.mapElapsed >= .05 || !dt) {
        this.mapElapsed = 0;
        this.map.drawMinimap(this.minimap, {
          x: state.x,
          z: state.z,
          facingX: state.facingX,
          facingZ: state.facingZ,
          camX: state.camX,
          camZ: state.camZ,
          destination: state.destination,
        });
      }
    }
    const modeLabel = document.querySelector<HTMLElement>('#mode-label');
    if (modeLabel && state.motion && modeLabel.textContent !== state.motion) modeLabel.textContent = state.motion;
    this.hudTextAccum += dt;
    if (!state.indoor && state.destination && state.destinationDistance !== null && this.hudTextAccum > 0.15) {
      this.hudTextAccum = 0;
      const dist = Math.round(state.destinationDistance);
      const text = `◎ ${state.destination.name} · ${dist} m`;
      if (text !== this.lastDestText) {
        this.lastDestText = text;
        this.minimapDest.textContent = text;
      }
    }
  }

  redrawOpenMap(): void {
    if (this.mapOpen) this.redrawFullMap();
  }

  showToast(message: string): void {
    this.toast.textContent = message;
    this.toast.classList.add('visible');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toast.classList.remove('visible'), 2400);
  }
}

function kindGlyph(kind: MapPlace['kind']): string {
  switch (kind) {
    case 'library': return '▤';
    case 'hostel': return '⌂';
    case 'academic': return '▦';
    case 'dining': return '◉';
    case 'sports': return '◎';
    case 'park': return '♣';
    case 'lake': return '≈';
    case 'services': return '✚';
    case 'parking': return 'P';
    default: return '◆';
  }
}

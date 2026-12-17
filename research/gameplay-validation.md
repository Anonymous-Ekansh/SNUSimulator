# Playable exploration phase — validation

Date: 2026-12-17

This phase turns the reconstructed campus into a playable browser exploration simulator. The application title is **SNU Simulator**. No interface element, branding or asset is copied from Stanford Simulator.

> **Later update (17 December 2026):** this document is the phase-5 record. Multiplayer, the Central Library ground-floor interior, guided tours, share links, extended character styles, campus audio/pedestrians/clock and later directory resolutions are covered in [PROJECT_STATUS](../PROJECT_STATUS.md) and [uncertainties](uncertainties.md). Statements below such as "no multiplayer" or "no audio or NPCs" describe phase 5 only and are superseded.

## Scope delivered

- Third-person controller with optional first-person mode; WASD/arrow movement, mouse look, walking, sprinting, jumping, smooth acceleration and deceleration, character rotation, camera collision handling.
- Bicycle mode (mount/dismount with B or the touch button) with its own speed, camera distance and pedalling pose.
- Collision against verified OSM building footprints, water polygons, the campus boundary, and circular obstacles for tree trunks, lamp posts, benches and signs.
- Terrain-aware placement through a single `terrainHeight(x, z)` sampler used by player feet, jump landing and the camera floor. The sampler currently returns the flat placeholder datum y = 0 because the verified dataset has no elevation model.
- Minimap and full-screen campus map drawn from the same `data/campus.geojson` features as the 3D world: player location, facing direction and view cone, landmark dots and labels, destination marker, searchable destinations, searchable public spawn points and map-click destination selection.
- Landmark name banner while exploring, destination chip with live distance, clear-destination button.
- Eight predefined public spawn locations.
- Original minimal interface: cinematic title screen with the real reconstructed campus, Explore Campus, graphics quality, time-of-day slider and Day / Golden hour / Night shortcuts, character customisation, control instructions, pause menu, fullscreen button, loading progress display, touch controls.
- Graceful handling of unsupported WebGL 2, dataset connection failure (with Reload) and WebGL context loss (with Reload).
- No multiplayer, authentication or database code.

## Modules added

| File | Role |
|---|---|
| `src/player/terrain.ts` | Terrain height sampler (flat placeholder datum). |
| `src/player/collisionWorld.ts` | Circle collision against buildings, water, boundary and props; sliding; nearest-free search; camera obstruction samples. |
| `src/player/character.ts` | Original procedural humanoid and bicycle; vertex-coloured geometry with one shared material; idle, walk, run, jump, pedal poses; colour schemes. |
| `src/player/controller.ts` | Player state, acceleration, jump, bicycle and view modes, rotation, step phase, camera orbit and obstruction pull-in. |
| `src/player/input.ts` | Keyboard, pointer-lock / drag mouse look, touch look, joystick and button hooks. |
| `src/player/spawns.ts` | Eight predefined public spawn points (estimated walkable spots). |
| `src/ui/campusMap.ts` | Map model, pre-rendered base map from the dataset, minimap, full map, destinations, search, picking. |
| `src/ui/gameUi.ts` | Title screen, HUD, pause menu, map overlay, settings / character / controls sheets, touch controls, persistence hooks. |
| `src/main.ts` | Mode state machine (title, explore, paused, map, dev free camera), title camera, lighting / shadow focus, quality and time wiring, error and context-loss handling. |
| `src/debug/devTools.ts` | Extended with player, collision, map, UI, spawn, mode and sheet handles for tests. |

`src/environment/props.ts` and `src/environment/index.ts` now expose obstacle circles (lamps, benches, signs and tree trunks) built from the same placement data as the visible props.

## Player numbers (art-directed)

| Value | Walk | Sprint | Bicycle | Bicycle + Shift |
|---|---:|---:|---:|---:|
| Top speed | 3.4 m/s | 6.2 m/s | 7.8 m/s | 10.5 m/s |
| Acceleration | 26 m/s² | 26 m/s² | 9 m/s² | 9 m/s² |
| Deceleration (no input) | 30 m/s² | 30 m/s² | 10 m/s² | 10 m/s² |

- Jump: 7.5 m/s upward with 21 m/s² gravity (peak about 1.34 m); disabled while riding the bicycle.
- Player radius: 0.36 m; collision steps are at most 0.2 m, so sprinting and cycling cannot tunnel through walls.
- Camera: third person at 4.9 m (6.2 m on the bicycle), first person at eye height 1.64 m (1.42 m seated on the bicycle); look sensitivity 0.0026 rad/px (mouse and drag).
- Character rotation follows the move direction with an exponential turn (14 /s). Limbs blend toward target poses at 15 /s.
- Step phase advances with distance travelled, so feet do not slide while accelerating.

## Collision and safety model

- **Buildings:** circle-vs-footprint distance against the same OSM polygons used for the 3D walls; wall heights match `buildWorld` (measured `height`, level tags, or the documented estimate). Footprints are solid, so openings and underpasses are not walkable.
- **Water:** three OSM water polygons block entry with a 0.72 × radius margin at the shoreline.
- **Campus boundary:** the whole player circle must stay inside the OSM boundary polygon.
- **Props:** 2,093 tree trunks (0.22–0.55 m radius by species and crown size), 230 lamp posts (0.24 m), 48 benches (0.95 m) and 9 signs (0.22 m) are circular obstacles. Hedges, shrubs, reeds, grass and markings are passable.
- **Sliding and recovery:** movement tries the full step, then X only, then Z only, giving wall sliding. `teleport` calls `nearestFree`, which searches rings from 0.5 m to 140 m, so an invalid spawn, waypoint or test placement is pushed to the nearest free spot instead of trapping the player. Tested by teleporting to the Central Library centroid.
- **Terrain:** after horizontal collision, the vertical solver lands on `terrainHeight(x, z)` and clamps to it; the player cannot drop below the ground plane. Camera height is clamped at least 0.4 m above the terrain.
- **Camera obstruction:** the segment from the player's head to the desired camera position is sampled every 0.3 m. If a building footprint higher than the ray is met, the camera is pulled in front of the wall. Pull-in is fast (26 /s blend) and pull-out is slower (7 /s), so the view does not snap. Only buildings obstruct the camera; trees and props do not.

## Map accuracy and destinations

- The base map is pre-rendered once (1400 px wide) from the dataset: campus boundary, vegetation, parking, sports, water, footways, roads, buildings (Central Library highlighted), using the project coordinate convention (north up: +z south maps down).
- The minimap crops a 260 m × 260 m window around the player from that base map and overlays the player arrow, camera view cone, destination diamond (clamped to the edge when far) and short labels for primary mapped places. The full map draws the whole base map with priority labels and collision avoidance.
- Destinations come from named OSM features (buildings, sports grounds, park, water, named amenities): 39 mapped destinations plus 4 estimated navigation waypoints (43 searchable entries). `Dining Hall 3` (two conflicting OSM matches) and point-only amenities without coordinates are excluded from destinations and the banner; the conflict stays recorded in `research/uncertainties.md`.
- Four additional navigation waypoints have no OSM polygon. They are UI labels at estimated gathering spots, not geometry: Hostel 1 Courtyard (-147.3, 60), Sports Courts (-248, 76), Central Vista Walk (-9.6, -73) on a verified OSM footway, and Academic Blocks (96, -140). Waypoints lose to a real mapped place when both are close.
- Landmark banner triggers: inside a named feature or within its trigger distance (Central Library 42 m from its footprint; sports and park polygons 8 m; water 10 m; other buildings 13 m; courtyard/sports/vista/academic waypoints 17–20 m from the point).
- Map click picks the smallest containing polygon, else the nearest destination centroid within 38 m.

## Public spawn points (estimated walkable spots)

| ID | Name | Local x, z (m) | Facing | Basis |
|---|---|---|---:|---|
| `library-forecourt` | Central Library Forecourt | -4, -62 | Library entrance | Photo-estimated plaza approach facing the verified library footprint |
| `central-vista` | Central Vista Walk | -9.6, -73 | Library | Verified OSM footway node |
| `hostel-1-courtyard` | Hostel 1 Courtyard | -147.3, 60 | Hostel 1C | Centre of the verified hostel cluster courtyard lawn |
| `lake-shore` | SNU Lake Shore | 283, -46 | Lake | Open west bank, 3.6 m from the verified lake polygon |
| `sports-courts` | Sports Courts | -248, 76 | Courts | Open strip beside verified court polygons |
| `cricket-ground` | Cricket Ground | -130, -128 | Pitch | Inside the verified cricket ground polygon |
| `academic-core` | Academic Blocks | 96, -140 | Block C | Verified OSM footway between Block C and the circular road |
| `management-block` | Management Block | -8, -285 | Block M | Open lawn approach |

The authoritative list is `SPAWN_POINTS` in `src/player/spawns.ts` (eight entries).

## Character, bicycle and interface assets

- The character is an original procedural figure (capsule limbs, cylinder torso, sphere head with simple face and hair cap) built from vertex-coloured geometry with one standard material: 5 meshes (body, two arms, two legs). It has idle, walk, run, jump and pedalling poses; no third-party model, rig, animation clip or texture is used.
- The bicycle is original procedural geometry (frame tubes, saddle, handlebar, crank, two spinning wheels): 3 meshes. It is mounted anywhere while on foot; no bicycle racks exist in the dataset, so mounting is not tied to a location.
- Character colours: 6 shirts, 4 trousers, 4 skin tones, 4 hair colours, 4 shoe colours, 5 bicycle colours — 7,680 combinations, saved in `localStorage` under `snu-simulator-character-v1` (with legacy Nadar Trails migration). Quality, time of day and spawn persist under `snu-simulator-settings-v1`; invalid stored values fall back to defaults.
- Interface style: deep green glass panels, cream text, muted gold accents and a serif display face for titles; HUD keeps the centre of the view clear (minimap top-right, small buttons top-left, transient banner top-centre, hint fades after 9 s).
- Title screen uses a slow camera move across five real reconstructed places (library, hostel courtyard, lake, aerial campus, vista axis). It is art direction, not a claim about campus layout.
- Touch layout (coarse pointer): left virtual stick, drag anywhere on the view to look, Sprint (toggle), Bike, View and Jump buttons bottom-right, map and pause top-left; the HUD hint and attribution are hidden on touch to avoid overlap.

## Evidence classification

| Element | Class | Basis |
|---|---|---|
| Building, water, boundary, road, path and named-place positions | verified | OSM dataset |
| Spawn points | estimated | Walkable spots on or beside verified paths, lawns and courtyards; all 8 were free without adjustment |
| Navigation waypoints (courtyard, sports courts, vista walk, academic blocks) | estimated | UI labels at gathering points; not geometry |
| Building wall heights used for collision and camera obstruction | estimated | Same rules as the 3D build (`height`, `building:levels`, or documented estimate) |
| Tree, bench, lamp and sign obstacle radii | estimated | Fitted to the procedural models |
| Walk/sprint/bike speeds, jump, camera distances, look sensitivity, camera pull-in rates | art direction | Playability values |
| Character and bicycle models, animations, colour palettes | original work | Procedural geometry in `src/player/character.ts`; no external asset |
| Title, menu, HUD and map styling | original work | Not copied from any existing simulator |
| Terrain elevation | unresolved | No elevation data; flat placeholder sampler |
| Dining Hall 3 destination | unresolved | Conflicting double OSM match, excluded from UI lists |

## Verification

Reproduce with `npx playwright test tests/gameplay.spec.ts --workers=1` (6 tests, serial) plus the existing `base-world`, `landmark-views` and `environment-views` tests.

Covered by `tests/gameplay.spec.ts`:

1. **Title and menus:** provisional title text, no dev panels in normal mode, 8 spawn options, Day / Golden / Night selection changes lighting, settings sheet quality + slider + presets, character swatch changes the live model and writes localStorage, controls sheet opens and closes with Escape, fullscreen button either enters fullscreen or shows a message, Explore from a selected spawn, HUD and minimap drawn, landmark banner, pause via button, spawn change in pause, Escape pause, return to title, Enter to start, P to pause and resume. No console errors.
2. **Movement:** walk speed and displacement on the cricket ground, deceleration to rest, sprint above 5.2 m/s, strafe, jump above 0.35 m and landing at y = 0, drag look turns the camera, V switches first person (eye height, character hidden) and back, B mounts the bicycle (bike mesh visible, speed above 6.5 m/s), jump is disabled while riding, dismount hides the bike. No console errors.
3. **Collision and traversal:** all 8 spawns are free, grounded and named; walking into the library wall stops with `blocked = building`; walking into the lake stops with `blocked = water`; walking outward near the boundary stops with `blocked = boundary` while staying inside; a tree/prop obstacle stops the player at its radius; standing near the library with the camera behind sets `cameraObstructed`, pulls the camera to 2.48 m and keeps it outside the footprint; open ground restores camera distance above 4.4 m; teleporting to the library centroid resolves to a free spot; 16 deterministic random free points across the campus each walk forward and stay free, inside the boundary, grounded at y = 0, with the camera above ground and not inside a building. No console errors.
4. **Map:** full map canvas has area and many colours (drawn from the dataset); search finds Lake SNU; clicking a result sets the destination; Escape closes the map; minimap chip shows the destination and a live distance that decreases when walking toward it; clear button resets; searching a spawn and pressing Go travels there; clicking the Library on the full map sets it as the destination. No console errors.
5. **Mobile (390 × 844, DPR 2, touch emulation):** title layout, Explore by tap, touch controls visible, virtual stick moves the player, touch drag turns the camera, Jump button jumps and lands, Sprint toggles, Bike mounts, View switches to first person, Map opens, search returns Cricket Ground, close and pause/resume by tap. No console errors.
6. **Reliability:** WebGL 2 unavailable shows the error message and Reload button; aborted dataset request shows the error and Reload recovers to the title screen; `WEBGL_lose_context.loseContext()` shows the context-loss message and Reload button.

Full suite: `npx playwright test tests/base-world.spec.ts tests/landmark-views.spec.ts tests/environment-views.spec.ts tests/gameplay.spec.ts --workers=1` → 9 passed in 6.8 min. The gameplay spec alone passes in about 1.2 min. A parallel run of all four files did not finish inside the 5-minute command window on this machine, so `--workers=1` is the recommended reproducible check. Existing environment metrics are unchanged: 72 draw calls / 606,242 triangles at the free aerial spawn on High, 0 WebGL error, 0 console errors.

## Measurements (desktop Chromium headless, 1440 × 900 or 1000 viewport, DPR 1, High quality)

| View | Draw calls | Triangles | Explicit render average |
|---|---:|---:|---|
| Free aerial spawn (dev) | 72 | 606,242 | 2.76–3.63 ms (earlier runs 3.4–4.0 ms) |
| Explore · Central Library forecourt | 69 | 493,782 | 2.42–2.92 ms |
| Explore · Hostel 1 Courtyard | 59 | 486,371 | 2.52–5.01 ms |
| Explore · Lake SNU shore | 49 | 377,719 | 1.88–2.17 ms |
| Title screen (library shot) | 63 | 493,016 | 7.46 ms (one noisy sample) |

- The playable character adds 5 draw calls and a few thousand triangles over the environment baseline; the bicycle adds 3 more draw calls when visible.
- One sample set taken while the machine was busy showed 7.5–9.6 ms in explore. In headless Chrome the requestAnimationFrame interval was capped at about 33 ms (30 Hz), so rAF deltas were not used as a frame-cost measure.
- Production build: JS 712.7 kB minified (197.4 kB gzip), CSS 19.2 kB (4.9 kB gzip), plus the GeoJSON data file. Bundle warning: chunk above 500 kB is non-blocking.
- WebGL errors: 0. Console errors: 0 in all passing tests. The deliberate failure tests log the expected error messages.

## Screenshots

- `research/screenshots/game-title.png` — cinematic title screen with the reconstructed library
- `research/screenshots/game-explore-library.png`, `game-explore-lake.png` — exploration at two spawns
- `research/screenshots/game-bicycle.png`, `game-first-person.png`, `game-walk.png`
- `research/screenshots/game-map.png`, `game-map-destination.png` — full map and destination search
- `research/screenshots/game-settings.png`, `game-character.png`, `game-pause.png`
- `research/screenshots/game-mobile-title.png`, `game-mobile-explore.png`, `game-mobile-map.png`
- `research/screenshots/game-webgl-error.png`
- Overview sheets: `gameplay-overview.png`, `gameplay-settings-character.png`, `gameplay-mobile.png`

## Discrepancies and limits

- The character is a simple original procedural figure without a skeleton, hand detail, cloth or facial animation; first person hides the character and shows no hands.
- Terrain is still the flat placeholder. "Terrain-aware" means all placement uses the shared sampler; walking up slopes, steps and raised terrain is not supported yet.
- Vertical collision is ground-only: players cannot stand on benches or buildings, and cannot jump over water or boundary lines.
- Hedges, shrubs, reeds and grass are passable. Low hedge strips can be walked through.
- Buildings are solid extruded footprints for collision; covered walkways, verandah gaps and internal courtyards inside a single footprint are not walkable.
- Pointer lock on desktop is wired (click the view to lock, Esc to pause) with drag-look as a fallback. Headless Chrome did not grant pointer lock, so the click-to-lock and pointer-lock-loss pause paths were not verified in an automated test; keyboard and drag look were verified.
- Touch controls were tested in mobile emulation with Playwright taps and synthetic pointer events, not on a physical phone. Mobile frame time was not measured.
- The fullscreen button calls the standard Fullscreen API; headless Chrome blocked it in the test, which showed the fallback message. Real fullscreen behaviour was not observed in a normal browser window.
- The minimap has fixed zoom and north-up orientation; the full map has no pan or zoom, only search and click selection.
- The bicycle can be mounted anywhere; there is no bicycle-rack placement in the dataset.
- No gamepad support, audio or NPCs. Player position is not restored between sessions (only spawn choice, quality, time and character colours are saved).
- Spawn points and the four navigation waypoints are estimated; `Dining Hall 3` stays out of map search until the OSM name conflict is resolved.
- Parallel execution of all four Playwright specs exceeded the command time window on this machine; run the full suite with `--workers=1` for a stable check.

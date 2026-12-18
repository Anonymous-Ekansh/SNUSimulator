# Roadmap

## Phase 0 — Design and research foundation (complete)

Acceptance criteria:

- Licensed campus boundary, WGS84 geometry and local metre projection exist.
- Required landmark inventory records evidence status and nulls ambiguous placement.
- Sources and legal restrictions are documented.
- Labelled top-down preview is compared against reference maps.
- Outstanding placement and massing conflicts are explicit.

## Phase 1 — Diagnostic scaffold (complete)

- Vite + TypeScript + pinned Three.js.
- WebGL 2 failure messaging, static loading shell, deterministic frame stepping, screenshot and benchmark handles.
- Neutral terrain plane and open-data footprint renderer only.
- Cloudflare Pages-compatible build and Playwright boot check.

## Phase 2 — Geographic base (complete with documented data gaps)

- Simplified/corrected OSM buildings, roads, paths, land cover, water and sports geometry.
- Survey-grade origin consistency and collision index.
- Open DEM evaluation; use a flat documented placeholder if no suitable licensed elevation source is found.

Acceptance record:

- 51 exact OSM building footprints extruded at 1:1 scale.
- Building/transport geometry merged into 225 m chunks.
- Shared world/collision/minimap coordinate contract implemented.
- Development aerial pan/zoom/rotation, uncertainty overlay and benchmark handles implemented.
- Cloudflare-compatible static build and Playwright boot check pass.
- Screenshot, performance measurement and discrepancy report are in `research/`.

Phase 3 remains gated on review/acceptance of the unresolved footprint and elevation items in `research/base-world-accuracy.md`.

## Phase 3 — Recognisable procedural campus (environment layer complete 2026-12-17)

Implemented:

- Shared lightweight material library for cream plaster, red brick, sandstone, concrete, teal glass, brick paving, stone paving, asphalt, grass and water; textured roads and brick-paved footways merged globally.
- Rule-based landscaping from OSM land cover: 2,093 trees (three species-like types, importance-sorted density, detailed/simple/impostor LOD), hedges, shrubs, reeds, 48 benches, 230 lamp posts, 9 campus signs, distance-based grass tufts on lawns only.
- Sports surfaces and markings for all 12 OSM sports features, including the Chess Garden checkerboard.
- Lake and pond water with animated ripple, wetland fringe and reeds; schematic patchwork farmland with field-edge tree lines.
- Time-of-day lighting (night to dusk keyframes, solar direction, sky dome shader, fog to horizon, shadows, night window/lamp glow) and Low/Medium/High quality presets with UI controls.
- Environment views, lighting/quality comparisons and discrepancy notes in `research/environment-validation.md`.

Still open:

- Walking camera review from player height; Vista, lake and sports views still lack reference photographs in the project.
- Species-accurate tree and hedge detail; flat terrain still uses a placeholder datum.

## Phase 4 — Landmark modelling (in progress)

### Implemented 2026-12-17

- Central Library custom model: curved body, extended roof canopy, off-white columns, sandstone cladding, teal glazing, red base, entrance glazing, platform/stairs/ramp, signage, forecourt landscape.
- Parameterised hostel system applied to every hostel footprint (individual footprints, 6 levels, wing geometry, courtyards) with cream upper floors, brick lower floors, piers, recessed panels, subtle arched windows, cornices, parapets, towers and entrances.
- Archetype builders for academic blocks A–D, Management Block, Research Annexe, dining halls, large unnamed institutional/service footprints and the Indoor Sports Centre barrel-vault shell.
- Shared materials, merged geometry and instanced windows/columns/hedges/trees: 113 draw calls, 352k triangles, ~1.9–3.0 ms/frame headless.
- Visual comparison loop completed for Central Library and hostel cluster 1 against the supplied photographs; comparison sheets and discrepancy notes in `research/landmark-validation.md`.
- Still open: verify unresolved footprints (SARC, F/G/R, Shopping Arcade, DH3), further match hostel connecting wings and library cornice detail after review.

### Remaining goals

- One isolated builder per verified landmark or building cluster.
- Photo-matched Central Library, academic core, hostels, ISC, dining and recreation landmarks.
- Each landmark stays below 20k triangles and three draw calls.

## Phase 5 — Playable exploration (complete 2026-12-17)

Implemented (details and measurements in `research/gameplay-validation.md`):

- Third-person controller with first-person toggle, WASD/arrows, mouse look (pointer lock or drag), walk, sprint, jump, acceleration and deceleration, rotation and step animation.
- Bicycle mode with its own speed, camera distance and pedalling pose; original procedural character and bicycle models with colour customisation saved in the browser.
- Collision with building footprints, water, campus boundary and circular prop obstacles; sliding, nearest-free recovery, ground clamp, camera obstruction pull-in.
- Minimap and full-screen map rendered from the same dataset; player arrow and view cone, landmark labels, searchable destinations, map-click waypoints, live destination distance.
- Eight estimated public spawn points; estimated navigation waypoints for Hostel 1 Courtyard, Sports Courts, Central Vista Walk and Academic Blocks.
- Original title screen "SNU Simulator" with cinematic campus camera, Explore Campus, graphics and time controls, character sheet, controls, pause menu, fullscreen button, loading progress and touch controls.
- Graceful WebGL 2 fallback, dataset failure with Reload, and context-loss message with Reload.
- Six automated gameplay tests plus the existing three suites passing; screenshots and overview sheets in `research/screenshots/game-*.png`.

Still open / accepted limits:

- Terrain is flat; vertical collision is ground-only. First person shows no hands; character is a simple procedural figure.
- Pointer lock, real-device touch and real fullscreen need a manual check in a normal browser window; DPR 2 laptop and phone frame times are not measured yet.
- Spawn and navigation waypoints are estimated; Dining Hall 3 stays out of map search until the name conflict is resolved.

## Phase 6 — Performance, accessibility and release

- Laptop/mobile benchmarks, adaptive resolution, LOD and progressive loading.
- Legal credits, hashed static build, failure tests and Cloudflare Pages deployment.

## The SNU Hunt

- Implemented six chapters, letter pickup, daily routes, a persistent passport, free cosmetics, shared titles and a sunset finale.
- Future checks include physical phone testing and rechecking estimated locations as campus evidence changes. Exclude private or unresolved destinations until access and placement are documented.

# Architecture

## Offline pipeline

```text
OSM XML + licensed DEM + researched style records
    -> parse and validate
    -> project to local metres
    -> simplify and classify
    -> resolve names only when unambiguous
    -> chunk and pack
    -> static versioned data files
```

The browser will never call Overpass, OSM or a terrain service at runtime. Raw data is cached for reproducibility. `tools/build_research.py` is the initial auditable transform; production packing will be a separate deterministic stage with input hashes.

## Runtime modules implemented in the base-world phase

- `src/main.ts`: WebGL 2 renderer, loading/failure state, lighting rig and environment wiring, resize/context-loss handling, development aerial camera (`?dev=1`) and later the mode state machine for title, explore, pause and map.
- `src/data/`: typed GeoJSON loading and validation.
- `src/geo/coordinates.ts`: the single WGS84/local/minimap conversion contract.
- `src/world/`: 225 m chunks, exact polygon/line geometry, height policy, land cover and shared collision index.
- `src/debug/`: deterministic frame stepping, aerial bookmark, uncertainty visibility and GPU-synchronised benchmark handle.
- `tests/`: Playwright boot, console, WebGL and draw-call regression checks.

## Runtime modules implemented in the landmark and environment phases

- `src/landmarks/`: isolated landmark builders (`centralLibrary.ts`, `hostels.ts`, `archetypes.ts`), shared facade kit (`facadeKit.ts`) and orchestrator (`index.ts`) that emits photo-based landscape requests.
- `src/environment/materials.ts`: one shared material library and small procedural canvas tiles; vertex-colour merge helpers.
- `src/environment/lighting.ts`: painted sky dome, sun/moon key light, hemisphere fill, fog, time-of-day keyframes and solar direction.
- `src/environment/quality.ts`: Low/Medium/High presets.
- `src/environment/spatial.ts`: polygon/line spatial index, footprint frames and deterministic noise.
- `src/environment/trees.ts`: rule-based tree placement and instanced near/simple/impostor LOD system.
- `src/environment/ground.ts`: farmland, land cover, water/wetland, sports surfaces and markings.
- `src/environment/props.ts`: hedges, shrubs, reeds, benches, lamp posts, signs and distance-based grass tufts.
- `src/environment/index.ts`: environment orchestrator and per-frame update hook.
- `src/environment/requests.ts`: landscape placement hints emitted by landmarks.
- `src/ui/` (inline in `src/main.ts`): time-of-day slider, golden/noon/night shortcuts and quality buttons.

## Runtime modules implemented in the playable phase (2026-12-17)

- `src/player/terrain.ts`: single terrain height sampler (flat placeholder datum) used by feet, jump landing and camera floor.
- `src/player/collisionWorld.ts`: circle collision against OSM building footprints, water polygons, campus boundary and prop circles; sliding; nearest-free recovery; camera obstruction samples.
- `src/player/character.ts`: original procedural humanoid and bicycle built from vertex-coloured geometry with one material; pose blending and colour palettes.
- `src/player/controller.ts`: walk / sprint / jump / bicycle motion, camera orbit and obstruction pull-in, first-person and third-person modes.
- `src/player/input.ts`: keyboard, pointer-lock / drag mouse look, touch look and virtual-stick hooks.
- `src/player/spawns.ts`: eight estimated public spawn points.
- `src/ui/campusMap.ts`: map model and pre-rendered base map from the same dataset, minimap, full map, destinations, search and picking.
- `src/ui/gameUi.ts`: title screen, HUD, pause menu, map overlay, settings / character / controls sheets and touch controls.
- `src/main.ts`: mode state machine (`title`, `explore`, `paused`, `map`, and `free` for `?dev=1` validation), title camera, lighting / shadow focus on the player, quality and time wiring, settings persistence and failure handling.
- `src/environment/props.ts` / `index.ts`: expose obstacle circles for lamps, benches, signs and tree trunks.
- `src/debug/devTools.ts`: adds player, collision, map, UI, spawn, mode and sheet handles for automated tests.

## Planned later modules

- `tools/`: geospatial builds, asset validation, preview render and pack verification.
- `labs/`: local tuning pages excluded from production builds.
- Optional later: gamepad input, audio, and a real terrain height field behind `terrainHeight`.

## Spatial strategy

- Ordinary building and transport geometry is partitioned into 225 m cells for merging, culling and collision lookup.
- Detailed landmark meshes replace their procedural footprint by stable OSM/inventory ID.
- Repeated trees, lamps, benches and sports props use instancing.
- The same terrain sampler must serve CPU placement/collision and GPU displacement.
- All ordinary façades share shader/material state; time, sun and fog uniforms are globally shared.

## Data ownership

- `data/campus.geojson`: interoperable WGS84 research geometry with local-coordinate copies.
- `research/campus-inventory.json`: evidence-rich human/research record.
- `data/landmarks.json`: compact runtime-facing landmark index.
- Future production packs are derived databases under ODbL where applicable and must retain attribution.

## Base-world rendering contract

- The runtime fetches baked local data only; it makes no third-party network requests.
- Polygon rings are extruded directly, including inner rings where supplied. Building geometry is never replaced by generic bounding boxes.
- Height confidence is `measured`, `levels` or `estimated`. Development mode colours estimated masses orange.
- Collision uses the same building rings and the same 225 m grid as rendering; minimap conversion uses the same campus bounds.
- The current flat height datum is deliberate. A future DEM must replace it through one shared CPU/GPU terrain sampler rather than ad-hoc offsets.

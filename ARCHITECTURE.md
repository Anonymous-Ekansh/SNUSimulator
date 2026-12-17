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

- `src/main.ts`: WebGL 2 renderer, loading/failure state, light/fog, resize/context-loss handling and development aerial camera.
- `src/data/`: typed GeoJSON loading and validation.
- `src/geo/coordinates.ts`: the single WGS84/local/minimap conversion contract.
- `src/world/`: 225 m chunks, exact polygon/line geometry, height policy, land cover and shared collision index.
- `src/debug/`: deterministic frame stepping, aerial bookmark, uncertainty visibility and GPU-synchronised benchmark handle.
- `tests/`: Playwright boot, console, WebGL and draw-call regression checks.

## Planned later modules

- `src/buildings/`: merged procedural buildings and shared façade shader.
- `src/landmarks/`: isolated landmark builders registered by stable inventory ID.
- `src/vegetation/`: instanced placement, three tree LOD tiers and near grass.
- `src/lighting/`: shared sun, sky, fog and time-of-day uniforms.
- `src/player/`: movement, collision, camera and touch input.
- `src/ui/`: loading, map, place banners and settings.
- `src/debug/`: local-only deterministic frames, camera bookmarks, screenshots and benchmarks.
- `tools/`: geospatial builds, asset validation, preview render and pack verification.
- `labs/`: local tuning pages excluded from production builds.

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

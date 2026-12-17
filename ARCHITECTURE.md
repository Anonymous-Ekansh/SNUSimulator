# Proposed architecture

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

## Planned runtime modules

- `src/core/`: renderer, loop, lifecycle, WebGL/context-loss handling.
- `src/data/`: manifest streaming, decompression, schema validation and projection helpers.
- `src/world/`: spatial chunks, terrain, roads, ground cover and scene-layer registry.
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

- Ordinary geometry is partitioned into roughly 250 m cells for merging, culling and collision lookup.
- Detailed landmark meshes replace their procedural footprint by stable OSM/inventory ID.
- Repeated trees, lamps, benches and sports props use instancing.
- The same terrain sampler must serve CPU placement/collision and GPU displacement.
- All ordinary façades share shader/material state; time, sun and fog uniforms are globally shared.

## Data ownership

- `data/campus.geojson`: interoperable WGS84 research geometry with local-coordinate copies.
- `research/campus-inventory.json`: evidence-rich human/research record.
- `data/landmarks.json`: compact runtime-facing landmark index.
- Future production packs are derived databases under ODbL where applicable and must retain attribution.


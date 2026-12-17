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

## Phase 3 — Recognisable procedural campus

- Chunked ordinary building extrusion and campus-specific façade archetypes.
- Road/path widths, paving, Central Vista, lawns, tree belts and sports surfaces.
- Review from player height against reference views.

## Phase 4 — Landmark modelling

- One isolated builder per verified landmark or building cluster.
- Photo-matched Central Library, academic core, hostels, ISC, dining and recreation landmarks.
- Each landmark stays below 20k triangles and three draw calls.

## Phase 5 — Navigation and presentation

- Walking camera, collision, minimap and place-name resolution.
- Touch controls and quality presets.
- Original title/UI identity and any confirmed SNU-specific mechanic.

## Phase 6 — Performance, accessibility and release

- Laptop/mobile benchmarks, adaptive resolution, LOD and progressive loading.
- Legal credits, hashed static build, failure tests and Cloudflare Pages deployment.

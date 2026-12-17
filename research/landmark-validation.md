# Landmark reconstruction and visual validation

Date: 2026-12-17

## Scope implemented

- **Central Library** (`src/landmarks/centralLibrary.ts`): custom geometry from OSM way 369149870. Curved lens footprint, sandstone body, red base band, tall teal glazing strips, extended curved concrete roof canopy with raised roof block and clerestory openings, tall off-white cylindrical columns on plinths, glazed main entrance with stone surround, elevated platform, broad staircase and accessible ramp, "CENTRAL LIBRARY" canvas-texture signage, forecourt paving, lawns, clipped hedges, walkway and ornamental trees.
- **Hostel system** (`src/landmarks/hostels.ts`): one parameterised builder driven by each footprint ring, floor count, height, corner geometry and courtyard anchor. Applies cream upper floors, red-brick lower two storeys with brick piers, recessed cream panels and dark windows, subtle arched window heads, floor cornices and roof parapets with decorative merlons, corner stair/lift towers, rooftop service volumes, entrance portal with canopy and steps, and hedge strips. Used for all 9 named OSM hostels (1A–3C, 6 levels from OSM) and the unnamed dormitory footprints (clusters 4–6, 6 levels classified as estimated). Each building uses its own OSM footprint and orientation; none are duplicated copies.
- **Hostel courtyards** (`src/landmarks/index.ts`): a lawn disc, paved perimeter walkway and clipped hedge ring are fitted into the clear space between wings of each multi-building cluster.
- **Other campus archetypes** (`src/landmarks/archetypes.ts`): individual-footprint models for academic Blocks A–D, Management Block, Research Annexe, large unnamed university footprints, Dining Halls 1–3 (both conflicting OSM DH3 footprints are modelled; naming remains unresolved), large unnamed service/dining pavilions (including the 2,969 m² footprint near the amphitheatre, estimated as a dining pavilion), and the Indoor Sports Complex (long-span barrel-vault shell, high-level glazing, entrance canopy).
- **Optimisation**: shared flat-colour materials, merged geometry per material across each system (hostels 4 meshes, institutional 5, dining 5, sports 4), and global `InstancedMesh` batches for all windows, columns, plinths, hedges and library trees. All 37 modelled footprints replace their procedural extrusion; collision rings are unchanged.

## Evidence classification

| Element | Class | Basis |
|---|---|---|
| All building footprints and positions | verified | OSM polygons in `data/campus.geojson` |
| Library height (12 m, 3 levels) | verified | OSM `height` and `building:levels` tags |
| Library curved body, roof canopy, colonnade, glazing, red base, entrance, stairs, sign, landscape | verified form / estimated detail | Supplied `research/photos/central-library.jpeg`; exact curvature, overhang (5.6 m), column spacing (10.5 m), portal geometry and forecourt layout are estimated from the photo |
| Library entrance orientation (north-west façade) | estimated | Nearest OSM pedestrian path (way 454615136) and Central Vista axis; no survey confirms the door position |
| Hostel 1A–3C form, 6 storeys, cream/red-brick palette, windows, parapets | verified form / estimated detail | Supplied `research/photos/hostel1.jpeg`, `hostel2.jpeg`; OSM level tags. Bay spacing (3.4 m), floor height (3.35 m), brick band height (6.7 m), tower placement, entrance placement and courtyard landscape are estimated |
| Unnamed dormitory footprints (clusters 4–6) | estimated | OSM `building=dormitory` footprints; 6-storey hostel type is an explicit placeholder pending confirmation |
| Academic, management, annexe, dining and ISC massing | estimated archetypes | OSM footprints and levels; researched descriptions in `research/building-archetypes.json`; exact elevations and openings remain unresolved |
| SARC/UARC, F/G/R blocks, Shopping Arcade, Eagle Nest, Towers 6/9, resolved DH3 | unresolved | No verified footprint; deliberately not placed |

## Reference-photo comparison loop

Reproduced with `npx playwright test tests/landmark-views.spec.ts` (saves all rendered views to `research/screenshots/`).

1. **Central Library** — supplied photo vs `library-photo-match.png`.
   - First render: floating/misaligned glazing (fixed normalised wall tangent bug), dark brown cladding, narrow glazing strips, cluttered column spacing, sign on the wrong side of the entrance, orange uncertainty mass behind the building.
   - Corrections: lighter warm sandstone and off-white concrete, red base, wider teal strips (3.0 m, 4.6 m bays), 10.5 m column spacing with thicker shafts and plinths, deep 1.25 m roof slab, raised roof block with clerestory square openings, sign moved west of the entrance and enlarged, stair widened, smaller ornamental trees, large unnamed footprint given a dining-pavilion archetype.
   - Remaining differences: panel joints and the upper cornice dentils are not modelled; entrance recess depth and terrace geometry are simplified; trees and hedges are schematic; background context uses open-data masses.
2. **Hostel cluster 1 courtyard** — supplied `hostel1.jpeg` vs `hostel-courtyard-a.png`.
   - First render: oversized/heavily arched windows, pale grey-cream walls, crossing paths cutting the lawn.
   - Corrections: smaller, subtly arched windows with cream sills, lighter cream, thicker cornices and parapet cap, removed cross paths and added a paved perimeter walkway and hedge ring around one open lawn, towers and merlons added.
   - Remaining differences: connecting low brick gateway wings and bay-window projections are simplified; trees, benches and paving pattern are not modelled.
3. **Hostel façade** — supplied `hostel2.jpeg` vs `hostel-facade-comparison.png`.
   - Corrections: shallow arch profile, cream lower panels with dark recessed windows between brick piers, thicker brick/cream cornice.
   - Remaining differences: brown window frames and brick bond texture are simplified to flat colour, as required by the no-photo-texture rule.

Comparison sheets: `research/screenshots/library-comparison.png`, `hostel-comparison.png`, `hostel-facade-comparison.png`.

## Measured result (Playwright headless Chrome, 1440×1000, DPR 1)

| Metric | Base world | With landmarks |
|---|---:|---:|
| Explicit render average | 2.54 ms/frame | 2.1–3.0 ms/frame (3 runs: 1.93, 2.62, 3.03) |
| Draw calls | 95 | 113 |
| Triangles | 6,935 | 352,078 |
| WebGL error | 0 | 0 |
| Console errors | 0 | 0 |
| Building batches | 26 | 10 |
| Landmark triangles / calls | — | 347,528 / 34 |

The merged landmark batches stay under the 150 draw-call and 1–2 million triangle scene budgets. Landmark triangle totals are above the ~20k per-landmark target because windows, cornices and piers are kept for recognisability; the whole landmark set still adds about 0.1–0.5 ms at the spawn view. Per-landmark geometry is batched by shared material, so each system uses 4–5 draw calls rather than 3 per building.

> Note: these numbers cover the landmark phase only. The environment phase changed materials, ground, vegetation and lighting; see `research/environment-validation.md` and `PERFORMANCE.md` for the current scene measurement (72 draw calls, 606k triangles at spawn on High).

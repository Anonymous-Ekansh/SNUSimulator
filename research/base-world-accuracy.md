# Base-world geographic accuracy report

Date: 2026-12-17

## Phase result

The browser base world is generated directly from `data/campus.geojson` in the shared local-metre coordinate frame. No building is placed on an arbitrary grid. All 51 rendered building masses preserve their OSM footprint rings, orientation and WGS84-relative position. Polygon holes are passed to the extrusion path as courtyards where present.

The rendered extent is 1,330.15 m east–west by 1,768.55 m north–south. World origin remains the Central Library footprint centroid at 28.524987548 N, 77.574293948 E; +X is east, +Z is south and one scene unit is one metre.

## Rendered evidence classes

| Layer | Rendered basis | Confidence / treatment |
|---|---|---|
| Campus boundary | OSM way 369248213 | Verified open-data polygon |
| Buildings | 51 OSM polygons | Footprints verified to OSM; heights classified separately |
| Building height | 1 explicit OSM height, 14 level-derived, 36 type/area estimates | Estimates are orange in development mode |
| Roads | 81 line features plus 5 area features | OSM centreline/area geometry; widths use OSM width/lanes, then documented class defaults |
| Paths | 178 line features plus 5 area features | OSM centreline/area geometry; class-default width where width is absent |
| Vegetation / lawns | 33 OSM polygons | Geometry retained; no invented individual trees |
| Sports | 12 OSM polygons | Footprints and orientation retained |
| Water | 3 OSM polygons | Footprints retained; incomplete mapping remains visible as incomplete |
| Parking / amphitheatre | 4 OSM amenity polygons | Actual polygons, simplified material treatment |
| Surrounding farmland | Deterministic 240 m visual cells outside the campus | Explicitly schematic, not cadastral geometry |
| Terrain elevation | Flat y=0 campus datum | Documented placeholder pending a suitable licensed DEM |

OSM road and path point features are retained in the source dataset but are not drawn as surfaces because they are topology/control nodes rather than linear or areal geometry.

## Aerial comparison

The rendered aerial view was compared with the previous labelled OSM preview and the visually inspected Snoopy/satellite references. The following high-level relationships agree:

- the Central Library remains the curved origin landmark between the academic and residential zones;
- Blocks C and D retain their angled wings and actual orientations;
- the western hostel clusters retain their curved/U-shaped masses and spacing around dining/open areas;
- the main north–south and perimeter road hierarchy connects the academic, hostel, sports and southern access zones;
- the large western/southern playing-field distribution and eastern water features occupy the expected open-space zones;
- peripheral buildings remain sparse rather than being filled with invented massing.

The comparison is suitable for proceeding with data correction, but not yet for claiming student-recognisable architectural fidelity.

## Outstanding inaccuracies

1. No licensed elevation raster has been acquired. Terrain, building pads and roads are flat.
2. Thirty-six building heights are formula estimates because OSM provides neither height nor levels. They are deliberately orange in development mode.
3. F, G and R blocks; hostel clusters 4–6; Eagle Nest; Towers 6 and 9; SARC; Shopping Arcade; UAC; Chess Garden; Central Vista and several food outlets remain unresolved or lack distributable footprints. They have not been invented.
4. DH3 still has a naming/duplication conflict in the research inventory.
5. Water mapping is fragmented compared with the visually observed lake system.
6. OSM centreline-derived widths do not yet capture every curb, median, paving transition or service lane edge.
7. Courtyards are preserved only when encoded as polygon inner rings; no courtyard was inferred from imagery.
8. The surrounding farmland is a lightweight visual context layer, not verified parcel geometry.
9. Roof profiles, façade articulation, entrances, trees and architectural materials remain for later, evidence-led phases.

## Validation record

- Production build: passed (`npm run build`).
- Dependency audit: zero known vulnerabilities (`npm audit --audit-level=high`).
- Playwright desktop boot: passed with no page/console errors.
- WebGL error after rendering: 0.
- Fixed aerial benchmark in headless installed Chrome, 1440×1000: 2.54 ms/frame over 30 explicit renders, 95 draw calls and 6,935 triangles, including the road/path area surfaces.
- Development-browser visual inspection: no console warnings/errors; corrected campus-boundary underlay and depth-fighting artifacts before checkpoint.

Screenshots: `research/screenshots/base-world-aerial.png` and `research/screenshots/base-world-playwright.png`.

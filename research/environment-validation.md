# Environment reconstruction and visual validation

Date: 2026-12-17

This phase adds the realistic environment layer on top of the base world and landmarks: landscaping, shared materials, time-of-day lighting and quality presets. All geometry is procedural; no photo textures or third-party models are shipped.

## What was implemented

### Landscaping (`src/environment/`)

- **Trees** (`trees.ts`): three species-like procedural types (broadleaf, tall/eucalyptus-like, palm) with per-tree height, crown size, yaw and colour variation; about 7% of broadleaf trees carry orange or yellow blossom tints. Placement is rule-based and deterministic (seed `20261217`):
  - OSM forest and scrub polygons: clumped woodland from value-noise masks, never an even grid.
  - OSM parks: Biodiversity Park gets groves with clearings; small parks (Shivaji Park) keep the central lawn open with edge trees only.
  - Recreation ground and sports lawns: perimeter tree belts only, so playing surfaces stay clear.
  - Roadside lines along OSM service roads, spaced about 18 m with gaps and alternating sides.
  - OSM lake and pond shorelines, the campus boundary green belt, and lawn edges only (open lawn interiors stay open).
  - Photo-estimated trees at the Central Library forecourt (passed as requests from `centralLibrary.ts`), plus courtyard trees placed around each hostel courtyard walkway.
  - Sparse schematic hedgerow trees along some surrounding farmland field edges.
- **Grass** (`props.ts`): distance-based instanced tufts on OSM grass and park polygons only, within a quality-dependent radius around the camera. Tufts are excluded from paths, roads, buildings, water, sports surfaces and parking.
- **Hedges, shrubs, reeds**: clipped hedge strips along verified OSM footways in the formal corridor north of the library forecourt (kept out of the library forecourt itself); rounded shrubs at building corners; reed and cattail clumps around all three water bodies on a darker wetland fringe underlay.
- **Props**: 48 benches (library plaza, hostel courtyards, corridor paths, lake shore), 230 lantern lamp posts (library forecourt, courtyards, corridor, service roads) with emissive lanterns and additive ground glow pools at night, and 9 campus sign boards with an "SNU" face (no invented place names).
- **Sports facilities** (`ground.ts`): surfaces and painted markings for all 12 OSM sports features: football and unnamed soccer pitches (mown stripes, lines, centre circle, penalty areas, goal frames), cricket ground (pitch strip, creases, boundary ring), golf course (greens and bunkers, schematic), sand volleyball court, tennis, basketball, badminton and squash courts (court lines; basketball key paint; tennis net), equestrian ground, and an 8x8 checkerboard in the OSM Chess Garden.
- **Lake and wetland**: animated procedural ripple texture on all three OSM water polygons, darker wetland fringe underlay and shoreline reeds/trees. No new shoreline geometry is claimed.
- **Surrounding farmland**: schematic patchwork of 798 fields outside the campus boundary (some split into strips), soil base, and sparse field-edge tree lines. This is visual context, not cadastral data.
- **Central Vista**: the exact boundary is unresolved in OSM. Only the verified OSM pedestrian/footway corridor north of the library is treated, with formal hedges, lamps, benches and tree lines alongside the existing paths. No new path or lawn footprint is invented.

### Materials (`materials.ts`)

One shared library is used by the ground, landmarks, ordinary building masses and props.

| Material | Hex / treatment | Notes |
|---|---|---|
| Cream plaster | `#f0e5d0`, trim `#faf4e8` | Hostels, academic blocks, ordinary buildings (`#e8dec8`) |
| Red brick | `#b2513a` | Hostel lower storeys, piers, plinths |
| Beige sandstone | `#dcba9c`, red base `#b2533c` | Central Library |
| Concrete | `#efebe2` | Columns, canopy, trim, steps |
| Blue-green glass | teal `#2f6570`, dark `#242b29` | Emissive warm glow at night |
| Brick paving | `#cfbca7` + procedural 2.4 m brick-bond tile | Footways and pedestrian paths |
| Stone paving | `#d6cfc2` + procedural 4 m slab tile | Library plaza, hostels courtyards |
| Asphalt | `#686c69` + procedural speckle tile | Roads and parking |
| Grass / lawns | ground `#a0ad8a`, lawn `#88a86a`, woodland `#6a8760` + procedural detail tile | Sports turf shares the lawn material |
| Water | `#3f727b` + animated ripple tile | Roughness 0.2, no reflections or env maps |
| Vertex-coloured props | — | Markings, benches, lamps, signs, pitch details in one draw call each |

Small procedural textures: 128 px ground/brick/slab/asphalt/water tiles and a painted tree impostor. No photo textures, normal maps or environment maps.

### Lighting and time of day (`lighting.ts`)

- Time-of-day keyframe table from night through dawn, morning, noon, afternoon, golden hour, sunset and dusk, interpolated by clock hour; slider step 0.25 h.
- Sun direction comes from a solar-position formula at latitude 28.525 N for day 280 (early October): sunrise about 06:15, sunset about 17:45. Moonlight takes over at night from a fixed high south-east direction.
- Painted sky dome shader: horizon, mid and zenith gradient, sun glow and disc, stars that fade in only after dusk. Fog colour is tied to the horizon colour, so distant terrain melts into the sky.
- One shadow-casting directional light with a shadow frustum that follows the view target; radius depends on quality. Soft hemisphere fill; ACES tone mapping; exposure keyed by time of day.
- Night: deep blue sky, warm emissive windows and lanterns, additive ground pools under lamps. No bloom, reflections or full-screen effects.

### Performance and quality (`quality.ts`)

- Trees: one detailed instanced mesh and one simplified instanced mesh per species plus one billboard impostor mesh (crossed quads, loaded only below 45 m camera height and beyond the impostor distance). Detailed/simple/impostor buckets rebuild only after the camera moves more than 12 m (or 6 m vertically).
- Grass tufts rebuild only after the camera moves more than 5 m. Quality changes rebuild on the next rendered frame.
- Trees are sorted by importance (landmark/photo trees first, farmland trees last); quality density keeps a prefix of that list, so there is no pop between favoured and unfavoured locations.
- Roads and footways were merged from per-chunk meshes into two global textured meshes (asphalt, brick paving), freeing draw calls for vegetation and props.

| Preset | Tree share | Detail radius | Impostor from | Grass radius / density | Shadow radius | Shadow map | Max DPR desktop / touch |
|---|---:|---:|---:|---|---:|---:|---|
| Low | 55% | 70 m | off (simplified mesh only) | off | 130 m | 1024 | 1.0 / 1.0 |
| Medium | 80% | 100 m | 300 m | 20 m / 0.32 | 210 m | 2048 | 1.5 / 1.2 |
| High | 100% | 140 m | 420 m | 30 m / 0.48 | 320 m | 2048 | 2.0 / 1.4 |

Default is High on a fine pointer and Medium on a coarse pointer. All presets share the same materials, sky, fog, landmarks and props, so the scene stays coherent. Low removes grass tufts and disables billboard impostors (simplified meshes remain); Medium and High trade tree detail, grass density and shadow distance.

## Evidence classification

| Element | Class | Basis |
|---|---|---|
| Building footprints, roads, paths, land cover, water, sports, boundaries | verified | OSM in `data/campus.geojson` |
| Tree and reed positions | estimated | Deterministic rule-based placement inside verified OSM polygons and along verified lines; no tree survey exists |
| Tree species, heights, crown sizes, colours, blossom tint | estimated | Species-like proxies (broadleaf, tall, palm) chosen to read as a tropical/subtropical campus; not a botanical inventory |
| Lawn-edge and farmland-edge tree placement | estimated | Landscape design rule; farmland has no mapped boundaries |
| Courtyard trees, benches, lamps, hedges, signs | estimated | Fitted around the verified hostel courtyards and OSM paths; library forecourt elements are photo-estimated from `central-library.jpeg` |
| Central Vista formal treatment | estimated | Only along verified OSM footways; the Central Vista boundary itself stays unresolved |
| Sports markings, chess garden tiles, golf greens/bunkers | estimated | Standard sports proportions fitted inside verified OSM footprints; not surveyed |
| Lake fringe, reeds, water ripple | estimated | Visual treatment inside and just around verified OSM water polygons |
| Farmland patchwork | schematic | Visual context outside the campus boundary; not verified parcel geometry |
| Tree and planting positions in the library and hostel photos | verified form / estimated position | Supplied reference photos; counts and spacing are approximations |
| Material colours | estimated | Chosen against supplied photos and adjusted under the shared lighting model |
| Time-of-day keyframes and solar date | art direction | Solar formula uses a notional date (day 280) for pleasant sunset timing; not tied to a capture timestamp |

## Photo reference comparison loop

Reproduce with `npx playwright test tests/environment-views.spec.ts`. Reference photos are the three supplied images only; no other campus photographs were downloaded in this phase.

1. **Central Library forecourt** — `research/photos/central-library.jpeg` vs `env-library-day.png` and `library-comparison.png`.
   - First render: grass tufts read as dark spikes, the library lawns and the adjacent cricket-ground turf had mismatched flat and textured greens, corridor hedges spilled across the forecourt, trees looked like wide balloons, and the scene was darker and cooler than the photo.
   - Corrections: grass tufts made smaller, thinner and closer to lawn colour; all grass sports turf and the library lawn now share the same textured lawn material; corridor planting restricted to paths north of the forecourt (outside 72 m); broadleaf crowns rebuilt from 8 smaller blobs; ornamental trees made slimmer; palette warmed and brightened; tuft density and radius reduced.
   - Remaining differences: reference photo is overcast and hazy; reconstruction uses a blue-sky afternoon. Hedges are simple clipped boxes without fine leaf texture. Trees are stylised blob crowns, not species-accurate. Paving has no joint-level pattern at path scale. Building detail is unchanged from the landmark phase (no panel joints or cornice dentils).
2. **Hostel cluster 1 courtyard** — `research/photos/hostel1.jpeg` vs `env-hostel-courtyard.png` and `hostel-comparison.png`.
   - First render: spiky grass tufts, few trees on the right side of the courtyard, no benches or lamps in the courtyard, cool grey-cream walls.
   - Corrections: tufts reduced to subtle low blades; courtyard trees placed around the full ring (trying wider radii when wings crowd the walkway) plus lawn-edge trees; benches and lamp posts added to the ring; walls warmed; sun/ambient balance adjusted for morning light.
   - Remaining differences: reference lawn is rectangular with paver edging, reconstruction uses an oval lawn with a paved ring and hedge segments; reference trees line the building bases more densely; connecting brick gateway wings and brown window frames are still simplified from the landmark phase.
3. **Hostel façade** — `research/photos/hostel2.jpeg` vs `env-hostel-facade.png` and `hostel-facade-comparison.png`.
   - Corrections from environment pass: warmer cream, brighter orange-red brick, lawn brightened, trees and lamps visible in the mid-ground.
   - Remaining differences: flat-colour façade with no brick bond or window frames; trees remain simplified crowns.

Comparison sheets: `research/screenshots/library-comparison.png`, `hostel-comparison.png`, `hostel-facade-comparison.png`.

## Other views and atmosphere check

- **Central Vista** (`env-central-vista.png`, `env-central-vista-golden.png`): eye-level view along the verified footway corridor toward the Management Block, with brick paving, formal hedges, lamp posts, benches, tree lines and the open lawns. Compared against the OSM path layout and the research description of a formal central quadrangle axis. No campus reference photo for this view was available in the project.
- **SNU Lake** (`env-lake.png`, `env-lake-shore.png`): elevated and shore views of the verified lake polygon with ripple water, wetland fringe, reeds and shoreline trees including palms. OSM water mapping is known to be incomplete; the visible lake extent is limited to the mapped polygon. No reference photo was available.
- **Sports courts and grounds** (`env-courts.png`, `env-sports.png`): tennis, basketball, volleyball, football and cricket facilities in their verified footprints with estimated markings and perimeter trees. No reference photo was available.
- **Aerial day, golden hour and night** (`env-aerial-*.png`, `environment-aerial-comparison.png`): campus footprint, tree belts, farmland patchwork and atmospheric fade. Farmland is deliberately schematic.
- **Lighting comparison** (`environment-lighting-comparison.png`): day 15:30, golden hour 16:45 and night 21:00 at the library. Night is deep blue with warm windows and lamp pools, not black.
- **Quality comparison** (`environment-quality-comparison.png`): Low, Medium and High at the hostel courtyard. Composition, palette and lighting are the same; tree detail/density, grass tufts and shadow distance change.

Largest remaining visual limits: tree crowns are proxy shapes rather than species-accurate; no reference photographs exist in the project for Vista, lake and sports, so those views are checked against map data and the research record only; the terrain is still flat; farm buildings and distant settlement are not modelled.

## Measured result (Playwright headless Chrome, 1440×1000, DPR 1)

| Metric | Value |
|---|---:|
| Draw calls, spawn aerial, High | 72 |
| Triangles, spawn aerial, High | 606,242 |
| Explicit render average, spawn aerial (runs) | 3.4–4.0 ms/frame |
| Draw calls / triangles, library view | Low 62 / 525,588 · Medium 63 / 456,306 · High 64 / 487,246 |
| Explicit render average, library view | Low ~2.4 ms · Medium ~3.5 ms · High ~5.7 ms (single run each, noisy) |
| Landmark geometry | 346,696 triangles, 32 draw calls |
| Trees planted (visible at High, spawn) | 2,093 (broadleaf 1,313 · tall 661 · palm 119; 1,153 Low · 1,676 Medium) |
| Environment props | 81 hedges · 170 shrubs · 446 reeds · 48 benches · 230 lamps · 9 signs |
| Farmland fields / sports features / water bodies | 798 / 12 / 3 |
| Grass tuft capacity (High) | 2,800 instances; 33 visible on the library view |
| WebGL error / console errors | 0 / 0 |
| Production build | passed (see `PERFORMANCE.md` for bundle size) |

The scene stays inside the 100–150 draw-call and 1–2 million triangle budgets. Headless Chrome numbers are a regression baseline, not a physical laptop or phone test; DPR 2, motion, touch controls and real-phone performance were not measured.

UI check: time slider set to 21 gives night = 1; the Golden button sets 16.75 (16:45); quality buttons switch the live systems and active state.

## Known gaps to revisit with gameplay work

- Add a proper walking camera; grass LOD rebuild thresholds and shadow focus are tuned for orbit views and long camera jumps.
- Replace proxy tree crowns with two or three better species silhouettes if close-up walking views need it.
- Re-check night readability on a real display; emissive windows are uniform because landmark windows share instanced materials.
- Verify Vista, lake and sports surroundings when campus photographs or survey data become available.
- Re-measure on a recent laptop at DPR 2 and on a supported phone before release.

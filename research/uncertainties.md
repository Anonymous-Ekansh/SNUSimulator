# Research uncertainties and conflicts

## Placement blockers

- **F, G and R academic blocks:** named in Snoopy, but no current OSM footprint is unambiguously tagged with those names. Do not infer them from proximity alone.
- **Central Vista:** the masterplan and footage verify the axial formal landscape, but OSM does not provide a single named polygon. Its exact modelling boundary must be surveyed from open geometry and reference views.
- **Hostel naming:** OSM has generic Hostels 1A–3C; Snoopy uses Sunderbans, Chilika, Kaziranga, Hemis, Periyar, Gir, Dibang and Kanha. The mapping used for 1A/1B/2A/2B/2C/3A/3B/3C is name-number based and requires student/facilities confirmation. OSM Hostel 1C does not cleanly correspond to Snoopy's 2BX.
- **Hostel clusters 4–6:** Snoopy names Manas, Marine, Mudumalai, Betla, Bandipur, Bandhavgarh, Sariksa/Sariska and Satpura, but OSM has only unnamed or construction-era shapes. Exact footprints remain null.
- **Eagle Nest, Tower 6 and Tower 9:** present in Snoopy but not unambiguously named in OSM.
- **SARC/UARC:** official handbook uses UARC while Snoopy lists SARC Food Court. It is unclear whether these are the same structure or adjacent functions.
- **UAC/Management Block:** OSM's Management Block is a candidate but equivalence to UAC is not verified.
- **Shopping Arcade and associated food outlets:** visually verified and named, but the footprint is not tagged in OSM.
- **DH3 conflict:** OSM currently contains two Dining Hall 3 footprints at materially different positions. Coordinates are deliberately null until verified.

## Architectural blockers

- Block-specific elevations, entrances and roof equipment for A/B/C/D/F/G/R.
- Exterior height and entrance orientation of ISC.
- Exterior forms of DH1/DH2/DH3 and SARC/UARC.
- Whether the six-storey photographed hostel archetype applies unchanged to clusters 4–6 and the tower accommodation.
- Exact curvature, overhang depth and rooftop service volumes of Central Library.
- Amphitheatre seating profile and stage orientation.
- Chess Garden paving/furniture pattern.

## Landscape and temporal uncertainty

- OSM and imagery dates differ; newer construction in the south and north-east may post-date some sources.
- SNU Lake shoreline and minor ponds are seasonal. Use date-stamped observations before final terrain grading.
- Biodiversity Park internal paths, habitat zones and vegetation density are not sufficiently mapped.
- Tree inventory is incomplete; no claim of exact tree placement should be made from the current data.

## Source limitations

- Snoopy's map and satellite layers were inspected, including all 64 listed place names. Its data license/reuse permission was not established, so its coordinates were not copied into distributable files.
- Google Earth overhead and tilted views loaded, but detailed 3D building meshes were not available for this location. No Google imagery or geometry was extracted.
- The official 42-second campus video was frame-reviewed. A later third-party 4K drone tour was identified, but full frame inspection was incomplete because the public source throttled retrieval.
- Supplied photographs do not carry capture dates, lens information or explicit reuse terms. They are treated as reference-only.


## Architectural modelling assumptions recorded in this phase

- **Central Library entrance orientation:** estimated on the north-west façade, facing the OSM pedestrian path (way 454615136) and the Central Vista / Management Block axis. Survey confirmation is still required.
- **Central Library colonnade, roof overhang and rooftop block:** form verified from the supplied photograph; overhang depth (5.6 m), column spacing (10.5 m), clerestory band and forecourt layout are estimates made to match the photo, not measured drawings.
- **Hostel bay rhythm, floor heights and entrance placement:** window bay spacing (3.4 m), floor height (3.35 m), brick band height (6.7 m) and courtyard-facing entrances are estimates derived from `hostel1.jpeg` and `hostel2.jpeg`.
- **Hostel clusters 4–6:** unnamed OSM dormitory footprints are modelled with the documented 6-storey cream/red-brick type. The name mapping (Manas, Marine, Mudumalai, Betla, Bandipur, Bandhavgarh, Sariksa, Satpura) remains unresolved.
- **Dining Hall 3 conflict:** both OSM "Dining Hall 3" footprints receive the dining-pavilion archetype as placeholders; the duplicate naming conflict is still unresolved.
- **Large unnamed service/dining footprints:** classified as estimated dining-pavilion or academic archetypes (no verified names). No verified landmark (SARC/UARC, F/G/R, Shopping Arcade, Eagle Nest, Towers 6/9) has been invented or placed.
- **Courtyard lawns, hedges, walkways and library forecourt planting:** estimated landscape design matching the supplied photos; not surveyed assets.

## Environment assumptions recorded in the 2026-12-17 phase

- **Tree inventory and species:** OSM has no individual tree points. All 2,093 trees are rule-based estimates inside verified OSM vegetation polygons, along OSM roads and boundary, around water, and at OSM lawn edges. Broadleaf, tall and palm are proxy types, not a botanical survey; flowering tint is decorative.
- **Tree heights, crown sizes and spacing:** estimated from the supplied photos and typical campus planting; no LiDAR or survey data.
- **Courtyard and library forecourt trees, hedges, benches, lamps and signs:** photo-estimated positions around verified buildings and paths (`central-library.jpeg`, `hostel1.jpeg`, `hostel2.jpeg`). Library tree, lamp, bench and sign requests are approximate.
- **Central Vista planting:** the Vista boundary remains unresolved. Hedges, benches and lamp posts are placed only along verified OSM footways north of the library (outside 72 m from the library centre); no new path, lawn or boundary polygon is claimed.
- **Lawn interiors:** generic trees are placed only at lawn edges (3.5–8 m inward); the open interiors stay clear by rule. This is a design rule, not a surveyed landscape plan.
- **Sports markings:** court and pitch lines, goal frames, cricket pitch strip, golf greens/bunkers and Chess Garden tiles are standard-proportion estimates fitted inside verified OSM footprints; none are surveyed.
- **Lake wetland fringe and reeds:** drawn inside and just outside the verified OSM water polygons. The actual shoreline and wetland extent may differ, especially if the lake is seasonal; OSM water mapping is already known to be incomplete.
- **Farmland:** 798 fields are a deterministic schematic patchwork outside the campus boundary, not cadastral parcels. Field-edge tree lines are schematic.
- **Surrounding land cover:** only OSM features inside the boundary are rendered as verified layers; areas outside remain schematic soil/farmland.
- **Materials:** hex values are estimated from the supplied photos under a single lighting model; they are not colorimetric samples.
- **Lighting keyframes and solar date:** art-directed. The solar-position formula uses latitude 28.525 N and day 280 (early October) so sunrise is about 06:15 and sunset about 17:45; it is not tied to any photo capture time. Night window glow is uniform because landmark windows share instanced materials.
- **Performance:** headless Chrome 1440×1000 DPR 1 only; DPR 2 laptop and phone performance remain unmeasured.

## Playable layer assumptions recorded in the 2026-12-17 phase

- **Spawn points:** all eight public spawn points are estimated walkable spots on or beside verified OSM paths, lawns, courtyards and sports grounds; they are not surveyed entrances or gates. When a tree, lamp, bench or sign stands on the exact point, the controller moves the player to the nearest free spot.
- **Navigation waypoints:** Hostel 1 Courtyard (-147.3, 60), Sports Courts (-248, 76), Central Vista Walk (-9.6, -73) and Academic Blocks (96, -140) are estimated UI labels for waypoints/gathering spots. They add no geometry. Central Vista Walk lies on a verified OSM footway, but the Vista boundary itself stays unresolved.
- **Landmark banner categories:** building categories (Library, Hostel, Academic block, Dining hall, Sports, Services, Landmark) are derived from OSM tags for display only.
- **Dining Hall 3:** excluded from destinations, landmark banners and map labels because the OSM name matches two separate footprints (conflict recorded above). It remains modelled only as a placeholder from the current dataset.
- **Collision geometry:** building collision reuses the verified footprints with the same estimated heights as the 3D walls; footprints are solid, so covered gaps and underpasses are not walkable. Water collision uses the verified polygons with an estimated margin; the campus boundary acts as a fence. Prop and tree-trunk collision radii are estimated from the procedural models. Hedges, shrubs, reeds and grass are passable.
- **Terrain:** no elevation model exists in the verified dataset. Character placement, jump landing and camera floor all use `terrainHeight(x, z)`, which returns the flat placeholder datum y = 0. Paths are drawn about 0.2 m above the ground mesh, but the player walks on the datum without step bumps.
- **Character and bicycle:** original procedural models and poses made for this project. They are not based on any real person, campus uniform or specific bicycle model.
- **Player values:** walk/sprint/bike speeds, jump height, acceleration, camera distance, look sensitivity and camera pull-in rates are playability choices, not measured campus facts.
- **Title camera:** the five title shots and their timings are art direction showing the reconstructed campus.
- **Map content:** minimap and full map draw only verified dataset features plus the four estimated waypoints. Names come from OSM. The map has fixed north-up orientation and fixed zoom.
- **Persistence:** only quality, time of day, last spawn choice and character colours are saved in browser storage; player position is not saved.
- **Application title:** The project is now named "SNU Simulator".

## December visual revision

The [current audit](campus-coverage.md) supersedes prior map and coverage notes. DH 3 is searchable with null geometry. Chess Garden has a named OSM outline, but the paving layout is estimated. The 24/7 shop cannot be inferred from the older Mini Mart point alone. Unnamed parking, gate, food and sports locations remain unassigned. See the audit for all null matches. The older partial Snoopy coordinate file is excluded from runtime. No new survey or DEM was obtained.

Roads and paths use the existing width estimates. Rounded joins use half the width. Pale edging is estimated by visual proportion from the contemporary road and hostel views at 00:12 and 04:27, 22 cm per side on roads and 12 cm on paths. The denser planting uses alternating sides of long mapped road segments at a nominal 9 m pitch with clearance rejection, estimated from 01:30–02:20. Gaps in OSM centrelines remain unresolved, including the approach near the library spawn. The visual layer does not infer missing links.

Building observations and estimates are in [library](library.md), [academic](academic.md) and [hostels](hostels.md). Modelled walkable surfaces are limited to the library approach plus the flat campus datum. Flight, tether height, simulated walkers, character and time-of-day settings are game mechanics. The rope attaches using collision heights, which may differ from the visible parapet. The guided walk is a sequence of destinations without pathfinding.

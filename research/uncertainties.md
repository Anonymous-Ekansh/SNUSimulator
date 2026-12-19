# Research uncertainties and conflicts

## Placement blockers

- **F Block:** named in Snoopy, but no current OSM footprint is unambiguously tagged F Block. It remains unresolved. G Block (`way/1330195551`) and R Block (`way/369231611`) are estimated on unnamed footprints. The earlier caution against inferring academic blocks from proximity still applies to any new mapping.
- **Central Vista:** the masterplan and footage verify the axial formal landscape, but OSM does not provide a single named polygon. Its exact modelling boundary must be surveyed from open geometry and reference views.
- **Hostel naming:** OSM has generic Hostels 1A–3C; Snoopy uses Sunderbans, Chilika, Kaziranga, Hemis, Periyar, Gir, Dibang and Kanha. The mapping used for 1A/1B/2A/2B/2C/3A/3B/3C is name-number based and requires student/facilities confirmation. OSM Hostel 1C does not cleanly correspond to Snoopy's 2BX.
- **Hostel clusters 4–6:** Snoopy names Manas, Marine, Mudumalai, Betla, Bandipur, Bandhavgarh, Sariksa/Sariska and Satpura. Each is now matched to a separate unnamed OSM dormitory footprint as an estimate; the name-to-footprint mapping is not verified.
- **Eagle Nest, Tower 6 and Tower 9:** present in Snoopy but not unambiguously named in OSM. Eagle Nest is estimated on `way/369149874`; Tower 6 and Tower 9 remain unresolved because no footprint names them.
- **SARC/UARC:** official handbook uses UARC while Snoopy lists SARC Food Court. It is unclear whether these are the same structure or adjacent functions.
- **UAC/Management Block:** UAC is estimated on `way/1283357960`, shared with SARC Food Court. The equivalence is not verified.
- **Shopping Arcade and associated food outlets:** estimated on `way/1330195549` (the Pharmacy building beside the health centre), shared with Pharmacy and India Post. The handbook places the Arcade next to the F Block health centre and the Snoopy marker is about 18 m from this footprint; the name is not tagged in OSM. CnD (`way/393954586`) and AnB (`way/393954587`) are similarly estimated from unnamed buildings between the C/D and A/B blocks and the handbook's eatery note.
- **DH3 conflict:** OSM contains two Dining Hall 3 footprints at materially different positions. `way/1473676593` is selected from tags and position but remains estimated; the other candidate is not rendered as DH 3.
- **Fruits Shop conflict:** Snoopy's marker is about 600 m from the handbook's Chess Garden location, so the two sources disagree and the shop remains unresolved.
- **Other unresolved names:** F Block, Tower 6, Tower 9, Fruits Shop, Box Cricket, Inner Gate and Parking 3 have no verified footprint. They stay searchable without a pin, travel target or model.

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

The [current audit](campus-coverage.md) supersedes prior map and coverage notes. DH 3 (estimated, `way/1473676593`), CnD, AnB and Shopping Arcade are now searchable with estimated geometry. Gym and Gate 1 are verified; Shopping Arcade, Gym and several eateries share existing building footprints. Chess Garden has a named OSM outline, but the paving layout is estimated. The 24/7 shop cannot be inferred from the older Mini Mart point alone. Seven names remain unresolved: Tower 6, Tower 9, F Block, Fruits Shop, Box Cricket, Inner Gate and Parking 3. The older partial Snoopy coordinate file is excluded from runtime. No new survey or DEM was obtained.

Roads and paths use the existing width estimates. Rounded joins use half the width. Pale edging is estimated by visual proportion from the contemporary road and hostel views at 00:12 and 04:27, 22 cm per side on roads and 12 cm on paths. The denser planting uses alternating sides of long mapped road segments at a nominal 9 m pitch with clearance rejection, estimated from 01:30–02:20. Gaps in OSM centrelines remain unresolved, including the approach near the library spawn. The visual layer does not infer missing links.

Building observations and estimates are in [library](library.md), [academic](academic.md) and [hostels](hostels.md). Modelled walkable surfaces are limited to the library approach, the Central Library ground-floor interior and the flat campus datum. Flight, tether height, simulated walkers, character and time-of-day settings are game mechanics. The rope attaches using collision heights, which may differ from the visible parapet. Guided walks and tours are sequences of destinations without pathfinding.

## Feature assumptions recorded on 17 December 2026

- **Central Library interior:** only the ground floor is modelled, at a separate offset (12,000 m) from the exterior. Reading hall, shelves, tables, service desk, café corner, stairs and washroom volumes are an estimated public design based on the student handbook's description of a library café and reading spaces. The layout and furniture are not surveyed and do not represent restricted areas. Interior collision uses the room walls and furniture AABBs; the exterior campus collision is restored on exit.
- **Interior prompt and entrance:** the entrance point is an estimated free spot on the library's raised forecourt platform. The prompt appears within 6.5 m; leave is triggered near the interior door.
- **Character customisation:** hairstyles (short, long, bun, cap), outfits (tee, hoodie, jacket) and the backpack toggle are original procedural options. They are saved with colours in browser storage under `snu-simulator-style-v1`; no real uniform is represented.
- **Invite-only multiplayer:** peer-to-peer WebRTC with one remote peer and Google's public STUN server (`stun.l.google.com:19302`). Invite and reply codes are gzip+base64 SDP blobs shared by hand; nothing is stored on a server. No authentication, database or host server is involved. NAT restrictions that block direct peer-to-peer connections cannot relay through a server; failed or closed connections show a disconnected state. Only position, facing, camera yaw, bike flag, speed, colours and style are synchronised, at roughly 10 Hz; avatars interpolate on the receiver and are hidden while the local player is inside the library.
- **Guided tours and share links:** the four tours (Highlights, Academics, Residential, Sports) are curated sequences of existing directory destinations. `?place=<id or exact name>` opens a shared place on load; it does not encode a live position and unresolved names stay unlinked.
- **Discovery, sounds and clock:** discovery state, last spawn, quality, time of day and style are saved locally in browser storage. Ambient wind and bird sounds are opt-in and procedural. The clock toggle uses Asia/Kolkata (UTC+5:30).
- **Map category overrides:** CnD and AnB display as Food court and Shopping Arcade as a shared Campus shop; Gym shows as a shared sports facility at ISC. These labels are presentation choices, not new survey data.
- **Credits:** the in-app Credits & sources sheet lists OpenStreetMap/ODbL, Snoopy as a reference, and the supplied SNU videos/photos as reference-only material not redistributed in the build.

## Map, free roam and Research Block assumptions recorded on 17 December 2026

- **Pastel map:** the full map and minimap are drawn at runtime from our own OpenStreetMap extract and directory registry. The palette follows the friendly light pastel style of the reference map in the site's cream, gold and crimson theme (cream paper with soft field washes, fresh green lawns, pastel category buildings, white footpaths, gold roads, sky-blue water, bold dashed crimson boundary, north badge, scale bar, crimson player arrow and gold destination diamond). Place names are not drawn permanently; a place name tag appears only for the selected place, chosen by clicking the map or the list. Colours, category chips and icon choices are presentation design choices, not survey data; no third-party map tiles, coordinates or artwork are copied or redistributed. Category assignment follows the directory entry for each place, so shared or estimated places inherit the first matching category as a presentation choice.
- **Place naming by request:** the OSM footprint tagged "Management Block" (`way/1330195551`) is displayed as G Block in the map, guide, tour stops and start list; the OSM tag stays as the internal builder key. The OSM name "Shivaji park" (`way/1039250649`) is hidden from the map list, markers and labels by request; its vegetation polygon is still drawn as open space. Neither change adds survey evidence to the earlier estimated G Block mapping.
- **Free roam:** walking is intentionally unblocked inside ±1,600 m of the library origin (`worldLimit`), including through building shells, water, trees, props and outside the OSM campus boundary. This is a game-mechanic choice, not a claim about real access. Spawn selection, teleport and map travel still use the strict footprint/water/obstruction/boundary check to land the player on a clear spot. Outside-boundary ground is drawn 0.62 m below the campus datum for visual separation; it is not survey elevation. The Central Library ground-floor interior keeps its own room and furniture collision.
- **Research Block (R Block / Research Annexe, `way/369231611`):** footprint, position and long-axis orientation come from the OSM way. The facade design is estimated from one supplied photograph (no date, lens or dimensions): four storeys, floor height 3.85 m, wall height 15.4 m, parapet 1.05 m (top about 16.45 m), and a taller left tower about 3.4 m above the parapet are estimates. The two-storey central teal curtain wall with white-framed doors, paired teal windows with white frames, top-row AC units, string courses, cornice brackets and parapet slots follow visible features in the photo. Which long side carries the main front (chosen as the +z-facing long facade) and all rear and end elevations are inferred from OSM shape and symmetry. The photo is reference-only and is not redistributed.
- **Harvard Simulator-inspired UI:** the title layout, paper/crimson editorial theme, serif headings, Player/Controls pills, quick modes and information sheets (starts, walks, field guide, source stats, credits) follow the structure and feature set of Harvard Simulator as an interface reference. All CSS, markup and text are original; no Harvard assets, branding or code are copied. The in-app credits sheet no longer includes a design/technology benchmark section; the reference is recorded only in project documentation.

## Campus photo pass, 17 December 2026

This entry supersedes the earlier generic dining, sports, chess and Management Block models. All eight user images were visual references only. The repository contains procedural geometry and simulator captures.

- **Verified** against the local OSM extract are the building and pitch outlines and the footway grid. **Estimated** throughout are dimensions, heights, colours, materials, planting, openings and depth. These use visible proportions fitted to mapped spans and pedestrian scale. The photographs do not establish exact coordinates or a surveyed floor plan.
- **Central Vista, images 7–8.** The paired posts, slatted roof, vines and opposing seats follow image 7. Seat height of about 45 cm provides scale. Six is the lower requested count. Placement is **estimated** from image 8's repeated roadside pattern, using alternate cross-paths in the series way/706854543–554 ordered from the Library toward G. Seats face across each passage. Small connecting walks, trees, hedge lengths and lamps follow the same grid. Individual surveyed locations and the garden boundary remain **unresolved**.
- **Dining, image 1.** The arch, blue glazing, recessed centre and Roman lettering follow DH1. Fronts on ways 369149872 and 394600733 are **estimated** from path connections. DH2 and DH3 repeat DH1 by request. DH3 uses the existing **estimated** residential match way/1473676593 and the corresponding road-facing projection. The competing way/729630264 remains **unresolved** and unsigned. Other elevations and roof depth are **unresolved**.
- **Sports, images 2–3.** The overhang, V supports and illuminated screen face the field on the long side of way/454615138. The rear roof extent and night brightness are **estimated**. The board uses the short dimension of way/904404333 with space reserved for its border. White sits left when looking toward the field. Piece profiles and sizes use the visible ratios to a square. The standard opening position is a display choice. The field sightline differs from the photograph because the mapped separation, intervening scenery and camera perspective are retained.
- **G Block, images 4–6.** The user identification of Management Block remains **estimated**. The long face visible from the B Block approach on way/1330195551 carries the tower and curtain wall. Five rear bays follow image 5. The five vertical intervals of about 4.2 m use the stacked gallery rails and the linked upper windows as scale cues. The palm court, bridge and passage fit between the two front masses. Their exact depth, internal circulation and unpictured rooms remain **unresolved**. Only the visible gallery and court are modelled inside.

Reproduce the comparison views in `test-results/reference` with `npx playwright test tests/reference-campus.spec.ts tests/revision.spec.ts --workers=1`. The camera coordinates are estimated viewpoints for inspection.

Final Chrome check at 1280 × 720 CSS pixels, High, DPR 2, 2560 backing width. Library exploration spawn measured 11.40 ms/render across 60 renders, 69 calls and 724,566 triangles. This exceeds the approximate 10 ms target. The preceding run before the final sports lighting adjustment measured 9.81 ms. Observed animation frame intervals were 33.3 ms median and 33.4 ms p95, about 29 fps in headless Chrome. The separate fixed forecourt camera measured 4.53 ms/render across 40 renders. No console errors during reference capture or WebGL errors in either benchmark. See [the rendered comparison views](screenshots/campus-pass/) and [spawn](screenshots/spawn-high.jpg). The simplified foliage, opaque glazing, night illumination and court landscaping remain stylised.

## Seating, collision and entry correction, 17 December 2026

This supersedes the previous wall pass-through setting and the earlier Library and Box Cricket placement notes.

- **Library entrance** — The D Block side is verified by the user's correction. The specific bay is estimated as the suitable façade segment nearest the mapped junction of ways 454615136 and 547223021. The door, canopy projection, steps, ramp, sign, height sampler and interaction use that frame. The spawn uses the next mapped footway vertex toward D Block. The footprint and origin remain unchanged. Exact door and planting positions are unresolved.
- **Box Cricket** — The right edge is interpreted while facing G Block from Central Vista. The estimated right net aligns with the right endpoint of the long front edge of way/1330195551. The centre is inset by half the turf width and offset 24 m outward along the estimated normal, allowing for the road, kerb and half-depth. The map and scene use the same pad. Net gate location is unresolved. Travel stops outside the net.
- **Seating and obstacles** — Interaction points use existing generated seat surfaces. Library reading chairs are estimated just beyond the table ends using chair and table widths. Solid footprints follow the mapped buildings. Exterior object collisions approximate generated geometry with circles. Fine decoration and moving pedestrians have no individual collision meshes. The courtyard inside G's mapped outline is visible but treated as part of the building. Explicit public library entry, flight above rooftops, lake and farmland traversal remain available.
- **Verification** — Run `npx playwright test tests/seating.spec.ts tests/revision.spec.ts --workers=1`. Compare [sitting](screenshots/pergola-seating.jpg), [library](screenshots/library-d-block.jpg) and [turf](screenshots/g-turf.jpg).

The final High, DPR 2 library spawn run at 1280 × 720 CSS pixels measured 6.41 ms per render over 60 renders, 78 calls and 715,656 triangles. Headless Chrome displayed about 27 fps with a median frame interval of 33.3 ms. The preceding single-worker run measured 9.78 ms per render. No WebGL errors or browser errors were reported in the final focused checks. The timing measures repeated rendering separately from displayed frame cadence.

## Title typography, 17 December 2026

The [desktop](screenshots/game-title.png) and [mobile](screenshots/game-mobile-title.png) titles use the same serif family and weight on both lines. SIMULATOR remains smaller to match the width of SNU. Reproduce with `npx playwright test tests/gameplay.spec.ts tests/revision.spec.ts --grep 'title screen, options|mobile touch controls|High fixed library' --workers=1 --timeout=75000`. All three checks passed without console or WebGL errors. The High DPR 2 fixed library spawn measured 15.04 ms/render, above the 10 ms target, at 78 calls and 715,656 triangles. This change affects title text and styling only.

## Box Cricket rotation and front camera, 17 December 2026

The user specified a 90° turn. The [turf](screenshots/g-turf.jpg) keeps the previous estimated corner nearest the road at G Block's right edge. The long side now runs perpendicular to the frontage. The estimated centre moves 6 m along the frontage and 6 m away from the road to account for swapping the 14.5 m and 8.5 m half-extents. The field, map, net collision, tree clearance and landing point use the rotated frame. Surveyed coordinates remain unresolved.

Press C or select the camera button to toggle the [front view](screenshots/front-camera.jpg). It follows the final avatar pose and falls back to the usual view if a wall prevents a clear front angle. All four hairstyles were inspected. The build and four focused browser checks passed with no WebGL errors. High at DPR 2 measured 15.65 ms/render at the fixed library spawn, above the 10 ms target, with 78 calls and 724,844 triangles. Reproduce with `npx playwright test tests/front-view.spec.ts tests/revision.spec.ts tests/seating.spec.ts tests/gameplay.spec.ts --grep 'front camera|High fixed|pergola seating|walking, sprinting' --workers=1 --timeout=75000`.

## Title location removal, 17 December 2026

The desktop and mobile title captures above now show the heading without the location line. The same three title, mobile and fixed-view checks passed without console or WebGL errors. The High DPR 2 library spawn measured 12.68 ms/render, above the 10 ms target, with 78 calls and 724,844 triangles. No scene geometry changed.

### DH1 amphitheatre · 17 December 2026

- **Verified** against the local OpenStreetMap extract, way/1444743649 gives the theatre name and D-shaped footprint. The user identifies it as the amphitheatre in front of Dining Hall 1. This replaces its flat paving model.
- **Estimated** from the supplied visual reference, seven rows rise around a circular stage. The stage sits 24% of the mapped depth inward from the midpoint of the longest edge. Its radius is 85% of that inset. The seating radii scale to the remaining depth. The central aisle bisects the fan. Each row rises 39 cm in two steps, using seated leg height as a scale cue. The low deck, pale paving, brown slats, dark insets, rim posts and small planter approximate relative sizes and colours visible in the photo. All geometry is procedural.
- **Unresolved** on site are the exact orientation, tier count, elevations, finish materials, lighting and side access. The model raises tiers above the flat campus datum. The photo shows grass at the rim, but no elevation survey establishes a sunken floor or surrounding slope. The reference image is excluded from the repository.
- **Verification** with `npm run build` and `npx playwright test tests/amphitheatre.spec.ts --workers=1` covers map arrival, the aisle route, all fourteen steps, seated interaction and standing. [Front](screenshots/amphitheatre-front.jpg), [side](screenshots/amphitheatre.jpg) and [seated](screenshots/amphitheatre-seat.jpg) views use High at 1280 × 720, DPR 2. The landmark replaces the paving batch with one mesh of 14,049 triangles.
- **Fixed views** in headless Chrome averaged 9.62 ms/frame at the amphitheatre (30 frames, 64 calls) and 10.40 ms/frame at the library spawn (60 frames, 78 calls), after ten warm-up frames each. No console, page or WebGL errors.

### Mobile controls and tree rendering

- **Verified** the placement functions, seeds and source tree descriptors are unchanged from 7dab984. Campus geometry, maps and movement physics are unchanged.
- **Estimated** rendering profiles use the existing height, crown scale and species of each instance. Seeded branches, leaf fans and two procedural canopy views approximate the appearance of vegetation at different distances. The artwork is original. Actual branch patterns and site-specific foliage colours remain **unresolved**. The painted distance views can change silhouette at the detail boundary.
- Reproduce with `npm run build` and `npx playwright test tests/touch-layout.spec.ts tests/gameplay.spec.ts tests/revision.spec.ts -g 'two thumbs|touch layouts|mobile touch|mobile canopy|High fixed|title screen' --workers=1 --timeout=60000`. See [ground](screenshots/canopy-ground.jpg), [flight](screenshots/canopy-aerial.jpg), [mobile HUD](screenshots/game-mobile-explore.png), [lift controls](screenshots/touch-flight.jpg) and [library spawn](screenshots/spawn-high.jpg).
- High library spawn at 1280 × 720, DPR 2 averaged 11.63 ms per fixed render over 60 frames, 78 calls and 674,818 triangles. This exceeds the approximate 10 ms target. The medium mobile sample uses headless Chrome at 844 × 390 with emulated DPR 3 and the simulator's resolution cap. It measures rendering on the host GPU. Physical phone performance and Safari gestures remain unverified.
- Mobile Medium averaged 6.50 ms per fixed render over 45 frames, 79 calls and 629,088 triangles. Chrome reported no console or WebGL errors in the mobile canopy check. Two-finger input was tested in portrait and landscape with both horizontal directions, Run, simultaneous look and touch cancellation.

### Vegetation and ground detail

- **Verified** against the prior scene in 9633109. The placement generator, root coordinates, source heights, planting requests, obstacle records, buildings and map are unchanged. Landmark edits only affect planting. The library test reports 2,717 tree descriptors.
- **Estimated** visual treatment. Branch sprays and palm leaflets use the existing crown scales and seeded variation. Tints approximate the muted greens and browns in the supplied campus references. Irregular hedge profiles use their previous box dimensions. The soil mask falls off with distance from active roots, scaled by crown size. The two lawn colour scales, blade grain, roughness and paving grain are procedural. No third-party assets or reference imagery are shipped.
- **Unresolved** actual species by location, seasonal colours, lawn moisture, soil exposure and surface finishes. The ground variations illustrate these effects and are not surveyed data. Distant trees simplify at 52, 76 and 105 metres on Low, Medium and High respectively. The transition can be visible in flight. Nearby foliage receives a single shadow sample per fragment to limit overlapping work, while the lawn retains soft shadows. Low omits grass tufts.
- Reproduce with `npm run build` and `npx playwright test tests/planting.spec.ts tests/revision.spec.ts tests/touch-layout.spec.ts -g 'landscape detail|mobile canopy|High fixed' --workers=1 --timeout=60000`. Compare [day](screenshots/planting-day.jpg), [dusk](screenshots/planting-dusk.jpg), [Central Vista](screenshots/planting-vista.jpg), [shore](screenshots/planting-shore.jpg), [spawn](screenshots/spawn-high.jpg), [mobile ground](screenshots/canopy-ground.jpg) and [flight](screenshots/canopy-aerial.jpg).
- Final headless Chrome fixed renders averaged 6.51 ms over 30 frames for the lawn view (73 calls, 669,998 triangles), 16.99 ms over 60 frames at High spawn (1280 × 720, DPR 2, 78 calls, 690,238 triangles), and 6.39 ms over 45 frames on Medium (844 × 390 emulated touch, DPR 3 capped at 1.2, 79 calls, 651,829 triangles). No WebGL errors or landscape console errors. Spawn still exceeds the approximate 10 ms goal. The separate animation loop averaged 35.5 fps in headless Chrome. Physical phone performance remains unverified.

### Mobile controls and render budget

- **Verified** no campus coordinates, source geometry, building models or collision records changed. Touch map travel uses the existing landing checks. Pointer IDs retain their initial stick or look assignment until release, cancellation or reset. The WebGL loss test exercises restoration and interaction after recovery. The separate failure test checks the reload fallback.
- **Estimated** mobile visibility margins and prop distance cutoffs are rendering heuristics. See [performance measurements](../PERFORMANCE.md). **Unresolved** physical phone frame rates, native browser edge gestures and device-specific safe areas.
- Reference review covered the public [Harvard Simulator source](https://github.com/dev1niscool/harvard-simulator), including the title and game styles, touch capture, map, render budget and shadow tracking. SNU uses its own input and rendering code.
- Reproduce with `npm run build` and `npx playwright test tests/mobile-input.spec.ts tests/touch-layout.spec.ts tests/revision.spec.ts tests/gameplay.spec.ts -g 'mobile|touch layouts|two thumbs|High fixed|registry|handles unsupported|campus map, search' --workers=1 --timeout=65000`. All ten checks passed. The mobile landscape and portrait checks reported no unexpected console or WebGL errors.
- Compare [title](screenshots/game-mobile-title.png), [exploration](screenshots/game-mobile-explore.png), [flight](screenshots/touch-flight.jpg), [map search](screenshots/game-mobile-map.png), [pinch and pan](screenshots/mobile-pinch.jpg), [ground](screenshots/canopy-ground.jpg), [aerial](screenshots/canopy-aerial.jpg) and [desktop High](screenshots/spawn-high.jpg).

## Phase 2 — enterable interiors and grounds corrections, 18 December 2026

### Initial scope before the representative wing redesign

- **Confirmed by the user:** every major building is enterable; D Block room count and numbering (odd left, even right, D001–D026 per floor); D016 Academic Office (ground, right); D317 and D319 laboratories (third floor); B012, B016 and B315 large classrooms; G Block auditorium on the first floor; G101–G105, G201–G205 and G301–G305 classrooms on the right side of upper floors; staff offices in the middle; Finance and IT departments on the ground floor; A Block classrooms/PhD/departmental offices; C Block teaching laboratories; R Block research laboratories; hostels enterable with rooms, corridors, washrooms and common rooms; outdoor trees must leave the cricket and football grounds clear.
- **Estimated interior layouts:** floor layouts, room dimensions, door positions, stair core placement, furniture counts, materials and signage are procedural reconstructions. They are deterministic (fixed seeds) and stored in the registry and templates (`src/interiors/buildings.ts`, `templates*.ts`). They are not measured floor plans.
- **Unresolved:** exact room-by-room assignments for A, B, C and R Blocks; actual corridor widths and ceiling heights; real stair and lift positions; exact hostel room widths and bed layouts; whether every listed block has the exact storey count used here. The G Block auditorium is modelled on level 1 with a raised stage, screen, black curtains, truss lighting and tiered seating from the supplied reference photo.
- **Restricted areas:** server rooms, stores and records rooms use closed locked doors and simple shelving, as requested.

### Initial implementation notes, superseded by the representative wings below

- Interiors are built lazily on first entry in far pocket coordinates. The campus world and its collision are swapped for the interior collision and lighting while inside. At most two built interiors stay cached; floors within one level of the current floor are visible and only the current floor carries point lights.
- Each floor is merged into a few meshes (solid, glass, emissive, signs, instanced doors): for example D Block has 104 rooms over 4 floors, 18 draw calls and about 270k triangles in total; G Block 70 rooms, 20 draw calls, about 251k triangles; Central Library 18 rooms over 3 floors, 15 draw calls, about 108k triangles. Hostels have 16–26 rooms per floor. Whole-visible-scene and frame-time budgets were not re-measured for this phase.
- Room search supports letter-prefixed codes (D, A, B, C, G, R, L). Selecting a room from outside teleports to that building's entrance and shows a direction hint; selecting a room while inside the same building moves to the corridor outside the room door. Numeric hostel room codes can be browsed from the indoor map panel once inside a hostel.
- Access to a room requires opening its door with the interact key (`E`), except when a room is locked. Stair flights, landing and floor collision were checked with scripted walk probes in D Block: lobby → corridor → first flight → landing → return flight → first-floor corridor reaches 3.95 m. Door blocking and opening were also checked on D001.
- Entry points (estimated): each building's gate point is placed about 1.8 m outside its footprint wall on the door side, then moved to the nearest walkable ground with a clear approach in front of the gate (sideways or closer to the wall in tight gaps). The old points often sat inside the building footprint, so players could not reach the prompt zone. The prompt radius is 6.2 m (7.5 m for the Central Library); `E` or the prompt still enters.
- Free walk-in access, 18 December 2026: like Harvard Simulator's walk-in interior approach, walking into a gate enters the building without a key press (small 1.4 m gate zone, only from the front of the gate and only while walking, so map jumps stay outside). Walking into the inside exit door on the ground floor leaves the building; one step inside arms the exit so a small lobby cannot bounce the player back out. No room door is locked, and every closed room door opens as the player walks up to it (2.5 m). Walls and objects still block movement. Checked in the browser: all 37 gates entered by walking, all 37 exits worked without re-entering, wall collision stopped the player 7 m beside the D Block gate, and the D Block testing door D001 opened on approach with 0 locked doors. Build passed with no console or WebGL errors.
- Ground correction: request-based trees now reject positions on playing fields, buildings and paths. Trees around recreation grounds are placed outside the field boundary in a thinned perimeter belt, and the general sports clearance margin was increased from 2.5 m to 6.0 m.

### G Block exterior update, 18 December 2026

- **Confirmed by the user:** the canopies / B Block side of G Block was too plain and whitish. Two new photos show the side from the canopies / B Block. Storey count, exact bay widths and true materials remain **unresolved**.
- **Estimated** from the photos: five 4.2 m storeys, pale beige stone with joint lines, an open stair frame at the left end, a two-storey blue curtain wall, a ground porch with columns and slats, ribbon and tall framed windows, the dark "G" wall letters, deep projecting roof slabs with slatted screens and the stepped right-hand rear bay. All geometry is procedural.
- The exterior entrance porch is placed on the right short end at the interior entrance prompt point. Viewpoints for the screenshots are estimated camera positions.

### Representative wings and indoor wayfinding

- **Verified from the project and user brief.** The registry reuses the existing campus feature IDs and Library entry. The brief identifies D016 as Academic Office, D317 and D319 as labs, B012, B016 and B315 as large teaching spaces and G100 as the first-floor auditorium. These are design anchors, without independent surveying.
- **Estimated by layout and furniture clearances.** The simulated wings use the previous template ceiling and depth assumptions. The longest room schedule on either side sets the corridor length. Widths use desk, bed and aisle modules. A, C, research and residences show two example levels, B, D and G show four and the Library shows three. These are playable selections. The overview uses generated walk surfaces, room bounds, walls, stairs and door centres. It is unsuitable for real navigation.
- **Estimated by visual comparison.** Gallery openings, relief artwork, lighting positions, seating, joinery, materials, colour, room specialisations, numbering beyond the anchors, and the public reception at Health are illustrative. The reference manifest records visual cues. No photographs, frames or third-party models ship with this change. Restricted rooms are omitted from the representative schedules.
- **Unresolved.** Surveyed door and stair locations, room assignments, full floor counts, entrance alignment and the identities of unnamed residential footprints. Residence indices are display identifiers only. Windows use translucent, time-dependent shading without a real campus sightline.
- **Runtime.** Room search reads descriptors without constructing scenes. One interior is retained on coarse devices and two on desktop. Small props and furniture use batched instances and merged surfaces with up to four light pools per active floor. Enclosed rooms hide adjacent floors. The exterior map and footprint data remain unchanged.
- **Budget.** The existing exterior landmark limit of three draws and 20k triangles stays unchanged. These indoor scenes replace the visible campus and contain an entire furnished floor. The following measurements are whole-view totals, not individual facade budgets.

Run `npm run build`, then `npx playwright test tests/interior-design.spec.ts --workers=1`. The latter writes `research/screenshots/indoor-*.jpg`. Desktop headless Chrome, High, noon, fixed first-person views, synchronized render loop. The final pass recorded no console exceptions, console errors or GL errors.

| View | Frames | ms per render | Calls | Triangles |
| --- | ---: | ---: | ---: | ---: |
| G100 | 20 | 1.75 | 7 | 83,642 |
| D001 | 3 | 1.97 | 7 | 45,000 |
| R001 | 3 | 2.87 | 6 | 14,326 |
| L201 | 3 | 5.40 | 8 | 27,626 |
| Shared room 002 | 3 | 1.90 | 8 | 12,254 |
| Dining Hall I | 3 | 5.20 | 8 | 142,748 |

These brief samples exclude initial construction, input and UI costs. They do not establish sustained device FPS or memory limits. Physical mobile hardware, all staircase routes and all entrances remain unverified. The production bundle is 956.52 kB minified and 284.76 kB gzipped. Vite warns about its size.

### Building access correction

- **Verified in the simulator.** The previous collision query returned distance to a rectangular bound when outside it. That could stop a player crossing a clear area beside a diagonal wall. Walking now checks the polygon edges and holes. Manual entry uses the same footprint identity, including shared map destinations. Automatic entry still requires inward movement near a gate.
- **Estimated for interaction.** Where available, the landmark builder supplies the location and outward direction of its visible door. G Block exposes both porches. Without a modelled door, use the existing footprint and path estimate. Try small offsets, then a clear edge of that footprint if necessary. A 3 m approach with 0.55 m clearance covers the map landing and exit. The 3.5 m manual interaction range around a building is a convenience for recessed or obstructed doors, not a claim about additional physical entrances.
- **Unresolved.** Surveyed doorway coordinates and continuous routes from every campus path. No change to mapped geometry or the list of buildings with interiors.
- **Verification.** Run `npm run build` and `npx playwright test tests/entrances.spec.ts --workers=1`. All 38 short approaches to 37 registered buildings passed the collision sweep. Walk-in at D, map travel and keyboard entry at A and manual prompt entry beside a solid wall at D passed in desktop Chrome. No console or WebGL errors. High at noon, D Block approach, 12 fixed renders averaged 3.98 ms with 60 calls and 664,987 triangles. See `research/screenshots/entry-d.jpg`. Physical phones were not tested.

### Campus visual pass

- **Verified in the simulator.** Existing polygon rings drive the building and shoreline mask. Floor plans, fixtures, window panels and furniture positions drive indoor shading. No footprint, entrance, level count, terrain height, collision rule or tree placement changes.
- **Estimated appearance.** Seeded grain, joint spacing, glazing, water ripples, leaf distribution, fabric, character proportions and colours are artistic approximations using existing surface roles, silhouettes and reference palettes. Light spill and contact shading use projected coverage, not measured illumination. Windows and water approximate the sky and horizon without rendering another copy of the campus.
- **Unresolved.** Exact surface finishes and reflectance are unknown. Repeated silhouettes remain visible at long distances. Close portraits are still stylized. The top-down lighting approximation can soften shadows across thin partitions. Mobile hardware and sustained FPS remain unverified.
- **Reproduction.** Run `npm run build` followed by `npx playwright test tests/visual-design.spec.ts --workers=1`. Chrome High, 1280 × 720 CSS pixels, DPR 2, 2560 × 1440 drawing buffer. No console or WebGL errors. Spawn averaged 14.87 ms over 30 fixed renders, 59 calls and 676,726 triangles. [Library](screenshots/design-library.jpg) averaged 15.27 ms over 30 renders. The short four-render [Vista](screenshots/design-vista.jpg) sample reached 22.48 ms, [lake](screenshots/design-lake.jpg) 10.70 ms and [night](screenshots/design-night.jpg) 16.80 ms. These exceed the approximate 10 ms target. Six room samples measured 3.70–5.13 ms with 6–8 calls. See [classroom](screenshots/design-D001.jpg), [library interior](screenshots/design-L201.jpg), [auditorium](screenshots/design-G100.jpg) and [portrait](screenshots/design-avatar.jpg). The existing Vite chunk warning remains at 970.59 kB minified and 290.65 kB gzip. Review images stay outside the application bundle.

### Open library and indoor camera

- **Verified by the user.** Central Library has two open floors without separate rooms. This supersedes the previous three-level room directory.
- **Estimated.** Reused the existing representative wing dimensions, stairs and furnishings. The previous reading and stack zones now share a continuous floor with the lobby and main aisle. Exact furniture locations and dimensions remain unresolved.
- **Verified in desktop Chrome.** Run `npm run build` and `npx playwright test tests/open-library.spec.ts --workers=1`. [Ground](screenshots/open-library-0.jpg) and [first floor](screenshots/open-library-1.jpg) measured 2.02 and 2.30 ms per fixed render over 15 frames each on High, 22 calls and 62,920 triangles. No console or WebGL errors. The [wall view](screenshots/indoor-wall-camera.jpg) temporarily switches to eye level and restores third person on walking forward. Other buildings share the controller but were not individually checked.

### Retail wayfinding, hostel reception and circular DH1 venue

- **Verified.** OSM ways 1330195550 and 1330195549 identify Auctus and the pharmacy. The user confirms a circular amphitheatre, hostel reception on entry and one common room and one study lounge on a given floor.
- **Estimated.** The shop signs, emblem colours, display panels and framing are simulator wayfinding fitted to existing wall spans, interior ceiling heights and resolved entry approaches. Exact branding and facade details remain unresolved. The shared hostel template uses the existing counter, faces arrivals toward it and assigns the provisional 105 single room to common use. The adjacent hostel rooms share the original wing span with widths redistributed by the existing template. Actual numbers and furnishing layouts remain unresolved.
- **Estimated.** The D-shaped OSM theatre is retained as source evidence. Keep its original stage centre and use the nearest mapped building, road edge and parking boundary to limit the complete circle. The parking boundary controls the resulting 19.53 m outer radius, previously about 13.26 m. Preserve stage proportions and provide two radial aisles where the mapped path meets the rim. Exact dimensions and entrances remain unresolved.
- **Checks.** Run `npm run build` and `npx playwright test tests/amphitheatre.spec.ts tests/shop-hostel.spec.ts --workers=1`. Desktop Chrome passed without console or WebGL errors. [Auctus](screenshots/auctus-supermarket.jpg) and [pharmacy](screenshots/shopping-arcade.jpg) averaged 13.33 and 3.64 ms in short 12-render samples. [Hostel reception](screenshots/hostel-reception.jpg) and counts checked on a representative two-floor hostel. Both ground-level aisles, 14 steps, seating and travel passed. [Circular venue](screenshots/amphitheatre.jpg) uses 16,710 triangles in one batch. At High DPR 2 the overview averaged 21.84 ms over 30 frames and spawn 13.62 ms over 60 frames, above the 10 ms target. Physical phones were not measured.

### The SNU Hunt

- **Verified** against the local registry, OSM extract and live simulator building list. Every indoor target has a matching footprint. G100 checks the model room boundary and level. Course names, operating times, offerings, residents and real access permissions are outside this evidence.
- **Estimated** model details follow the existing builders. The Vista reuses the navigation coordinate and six existing pergola clearances. Outdoor radii are play tolerances measured from the local centroids, with shoreline proximity for the lake. No new architecture or placements were added.
- **Unresolved or excluded** names remain coordinate-null. The seven unresolved names, private cricket ground, nonpublic interiors and duplicated or weakly supported stops are omitted. The [hunt report](hunt-report.md) records the distinctions, screenshots and measurements.
- **Checks** in Chrome, High DPR 2 at the library forecourt, averaged 11.80 ms over 60 fixed renders after 10 warmups. This exceeds the 10 ms target. There were 81 calls, 700,185 triangles and no reported WebGL or console errors. The benchmark measures fixed renders only. Touch was emulated.

### Walk-through food courts

- **Verified** by the user for the simulator. AnB has Quench on the left and Anna’s Cafe on the right. CnD has Monginis on the left and Naveen Tea, Surya Beverages, A One Rama Cafe and Kathi Roll on the right. Both have central round tables with long benches. The connector polygons are pinned OSM ways 393954587 and 393954586 respectively.
- **Estimated** side convention and fit. Left and right are viewed from the planted courtyard. The counters follow samples along both mapped edges under the existing gallery slabs. The seating aisle passes through the mapped centroid along the average end normal. The number, dimensions and colours of furniture, counters, signs, fittings and lighting adapt the simulator’s existing canteen, retail and bench proportions to the available span. Stock is decorative and makes no menu claims. Existing upper gallery geometry is retained, with the ground-level cross walls cleared for walk-through access.
- **Unresolved** exact stall spans, sign designs, opening dimensions, furnishings and ordering within the right bank beyond the supplied list. These remain model estimates. No new campus footprint, independent map coordinate or branded image was added.
- **Verified in Chrome.** Run `npm run build` and `npx playwright test tests/food-courts.spec.ts --workers=1`. [AnB](screenshots/AnB-court.jpg) and [CnD](screenshots/CnD-court.jpg) each use two batches, under 10,600 triangles including labels. Both central routes, bench interactions, hunt arrivals, console and WebGL checks passed. At High, DPR 2 and 1280×720 the library forecourt measured 17.07 ms over 60 fixed renders after 10 warmups, above the 10 ms target, with 81 calls and 700,185 triangles. No physical phone measurement.

### UAC frontage and campus towers · photo-guided revision
- **Estimated from supplied photos.** The UAC/SARC Food Court footprint remains the mapped candidate `way/1283357960`; the updated facade uses warm stone bands, dark glazing, a deep roof edge, and a shaded colonnade. The supplied food-court photo informs the interior. Outlet names Quench and Anna's Cafe are assigned to the two ends as directed; precise shop positions and the building's equivalence to UAC remain unverified.
- **Unresolved.** The supplied sixth image depicts a covered walkway and does not show a tower route. The current research extract has no Tower 6/9 footprints, and no separate placements for Towers 7/8. Do not construct or position these buildings until usable footprint/location evidence is available.
- **Amphitheatre constraint.** It remains a full circle at an estimated 19.53 m outer radius. The mapped parking boundary is the controlling clearance; enlarging it would intersect that boundary. Verify the parking relation before increasing the radius.

## Graphics refinement pass recorded on 19 December 2026

- **Shader surfaces are presentation only.** Stone jointing, patina, aggregate grain, glazing reflection, water ripple, lawn mottling and interior material wear are procedural shader effects layered on existing materials. They add no coordinates, footprints, floors, openings or surveyed facts.
- **Water rendering:** the lake shader uses the existing OSM water polygons and site mask for depth colour, with a low-amplitude ripple normal and a clamped fresnel reflection. Earlier patchy white reflections came from the reflection mask and were removed.
- **Lighting and atmosphere:** daylight keyframes now lower hemisphere fill and reduce fog density so shadows and aerial perspective read clearly. The interior lighting model is unchanged in structure. Fog and exposure remain art-directed.
- **Foliage:** tree species, placement, crown sizes and trunk forms are unchanged. Leaf-card density, colour range, branch thickness and bark tone were adjusted for a more natural silhouette; they remain rule-based estimates.
- **Avatar:** face sculpting, cloth weave shading and finer bicycle spokes are presentation refinements of the original procedural character. No real person, uniform or bicycle model is represented.
- **Post pass:** a high-quality exterior-only camera pass adds corner darkening and colour grading. It is disabled indoors and on coarse-pointer devices. Frame times vary with machine load.

## Facade, avatar and interior refinement recorded on 19 December 2026

- **G Block and generic blocks:** the G Block photo estimate gains deeper eaves, dentils, full-height stone piers, window sunshades and a rooftop plant group. The generic institutional blocks gain pilasters, window sills and lintels, dentils, a roof monitor with a pitched cap, stair bulkheads, tanks and solar panels. All new forms are estimated roofscape and facade depth; no footprint, storey height or surveyed opening was changed.
- **UAC/SARC:** the photo-derived facade gains deeper glazing reveals, pier rhythm, balcony rail, sunshade fins, roof plant, tank, solar panels and a rooftop pergola. These are design inferences on the mapped footprint.
- **Avatar:** head pieces are scaled about the neck so the figure reads closer to seven heads tall. Shoulders, chest and waist are narrower, the arms move inward, and the hair uses a shorter tapered outline with a swept fringe and temple wisps.
- **Interiors:** shared shells gain skirting, cornice, wall seams, part-lowered blinds, window reveals and entry mats. Classrooms add storage walls, cork boards, desk stationery and bottles. Dining halls add timber wainscot, a slat feature wall and trays. Hostel rooms add pleated curtains and bedside shelving. Library floors add pilasters, beams, plinth and capital details, shelf crowns, rugs and table items. The library lobby adds ceiling beams, pilasters, a rug, light surrounds and framed prints. These are presentation details only; room layouts, doors and collision geometry are unchanged.

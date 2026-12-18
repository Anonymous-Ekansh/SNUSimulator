# SNU Simulator · 17 December 2026

Local development build on `main`. The campus photo pass is checkpoint `07b5eda`.

## Current exploration controls

Press E or tap the prompt to sit on a campus bench, under a Vista pergola or at a library chair. Move or use the prompt again to stand. Buildings and solid props stop ground movement. The library opens from the D Block side. Use the entrance prompt to visit the ground floor. Box Cricket is near the right corner when facing G Block from Central Vista. See [placement notes](research/uncertainties.md).

## Run and verify

- Local dev server: `http://127.0.0.1:5173` (`npm run dev -- --host 127.0.0.1 --port 5173`). The server was started and returned HTTP 200.
- Production build (this pass): `npm run build` passed (TypeScript check + Vite build). `dist/assets/index-DT_TVRLx.js` is 806.66 kB minified (230.23 kB gzip); CSS 28.90 kB (6.78 kB gzip); HTML 4.25 kB (1.85 kB gzip). `node tools/check_pages.mjs` smoke-tests `dist` below `/SNUSimulator/`.
- Focused browser tests run for this pass (all passed): `tests/gameplay.spec.ts` — title screen, collision/free roam, map/search; `tests/landmark-views.spec.ts`; `tests/features.spec.ts` — resolved directory, deep links, tours and map chips; `tests/revision.spec.ts` — registry, normals, starts, zoom, walk. The full 15-test suite and the High DPR 2 spawn metric were not rerun; the earlier full suite passed 15/15 before this pass. The research validator last passed before this pass (411 features, 43 inventory records). Do not run the broad suite again for small edits; use focused tests.
- Controls: WASD/arrows move, Shift sprints, Space jumps, B bicycle, V first/third-person view, E enters or leaves the Central Library ground floor, M opens the map/guide/search/tours, Esc pauses, F fullscreen, P pause, G flight, R rope, B bicycle. Guided tours and destination travel live in the map panel. Copy link in the map guide shares `?place=<id or exact name>`.
- Performance at the fixed library spawn, 1280 × 720 CSS pixels, High, DPR 2 (latest run, 60-frame render batch with readback): **12.69 ms/frame, 66 draw calls, 693,964 triangles, WebGL error 0**, browser cadence p50 33.3 ms / p95 33.4 ms (about 27.3 FPS), JS heap about 70.4 MB. An earlier run of the same test measured 4.12 ms, 67 draw calls and 603,508 triangles; batch time varies with machine load and is not GPU timer data or a sustained FPS guarantee. No measurements on a physical phone or DPR 2 laptop screen.

## Map polish and naming revision (17 December 2026)

- **Map palette:** the base map now combines the friendly Snoopy-like pastel look with the site theme: cream paper with soft gold and green field washes, fresh green lawns, pastel category buildings (blue hostels, rose academics, orange dining, green sports, purple services, gold library and G Block with crimson outline), white footpaths, gold roads, sky-blue water and a bold dashed crimson boundary. North badge, scale bar and serif tags remain.
- **Names on click only:** the full map and minimap no longer draw permanent place labels. Primary and secondary dots stay; clicking a place or choosing it from the list draws a paper name tag above the selected marker and opens its guide card. The minimap footer shows the destination name.
- **Naming:** the Management Block footprint (`way/1330195551`) now displays as **G Block** in the map, guide, tour stops and start list; the OSM name stays internal for the 3D builder. The name "Shivaji park" is removed from the map list, markers and labels; the park polygon stays drawn as open space. The in-game count is 63 named places while the directory still has 64 rows.
- **Checks:** `npm run build` passed. Focused tests passed: features (directory, tours, map chips, G Block search, removed names), gameplay campus map, revision (registry, zoom, movement). Clean map and clicked-library map checked in screenshots.

## Previous follow-up UI and map revision (17 December 2026)

- **Map restyled to the site theme:** the full map and minimap now use the site's paper-and-crimson editorial palette instead of the bright pastel Snoopy-like palette: warm paper ground with a faint survey grid, muted sage open space, ink-outlined category-tinted buildings with soft shadows, ivory roads with taupe casings, cream footways, slate water, a fine dotted crimson boundary, serif labels on paper pills, a north badge and a scale bar. Destination markers use gold; the player arrow stays crimson.
- **Title and credits cleanup:** removed the directory credit from the title caption and the Dadri/Uttar Pradesh line from the corner mark; the corner SNU mark, loading mark and favicon are now cream with red SNU/artwork. Removed the "Design and technical benchmark" section from Credits & sources and removed Snoopy mentions from the title, credits, loading screen, loading progress and Source stats. Credits now list OpenStreetMap/ODbL, campus directory, visual references and software.
- **Checks:** `npm run build` passed. Focused tests passed: gameplay title screen, features (directory, deep links, tours, map chips), revision (registry, zoom, movement). Map, title, credits and HUD screens verified in screenshots.

## Implemented in the previous pass (map, free roam, Research Block, Harvard-style UI)

- **Map style (superseded by the follow-up revision above):** the full map, minimap and map panel were first changed to a light pastel style, then restyled to the site's paper-and-crimson editorial theme. The map is rendered from our own OSM extract and registry; no third-party tiles are redistributed. Category chips (All, Hostels, Academics, Essentials, Food, Healthcare, Dining Hall, Sports, Landmarks, Green Places) filter the destination list.
- **Free roam:** the player can walk anywhere inside ±1,600 m, including through buildings, water, props and outside the campus boundary; the camera no longer pulls in near walls. Spawn points and map travel still land on a clear spot using a separate strict check. Ground outside the boundary sits 0.62 m below the campus datum as a simple height step. The library interior keeps its room collision.
- **Research Block (R Block / Research Annexe, `way/369231611`):** replaced the generic block with a dedicated four-storey builder estimated from the supplied photo: warm cream walls, string courses, cornice brackets and parapet slots, central two-storey teal curtain wall with white-framed double doors, paired teal windows with white frames, AC units under the top-row windows, a taller slotted tower at the left end and a shorter tower at the right. Three draw calls (`research-stone`, `research-glass`, `research-frame`), about 19k triangles. Height, storeys, facade rhythm and tower heights are photo estimates, not measurements.
- **Harvard Simulator-inspired UI:** paper/crimson editorial theme with Georgia serif headings; title screen with top-left location mark, top-right Player/Controls pills, centred SNU Simulator title, Play + Choose starting point, bottom-left featured start arrows and bottom-right nav. New sheets: Choose starting point, Campus walks, Field guide (searchable directory with evidence badges), Source stats and Credits. HUD adds Run/Fly/Bike quick modes and a mode label; minimap and panels restyled in the light theme. No Harvard assets, artwork, branding or code were copied.
- **Tests updated for free roam:** `tests/gameplay.spec.ts` now checks walking through the library, into the lake and outside the boundary, passing props, free camera placement, and that spawns/teleport still land clear. `tests/features.spec.ts` checks map chip filtering; `tests/landmark-views.spec.ts` adds `research-block-front.png`.

## Implemented in the previous pass

- **Directory resolutions:** CnD → `way/393954586` (Food court, estimated), AnB → `way/393954587` (Food court, estimated), Shopping Arcade → `way/1330195549` shared with Pharmacy (Campus shop, estimated). Gym is a shared sports point at ISC; Gate 1 uses its OSM node. 7 names remain unresolved: Tower 6, Tower 9, F Block, Fruits Shop, Box Cricket, Inner Gate, Parking 3. All 64 names stay searchable; unresolved names have no pin or travel target.
- **Architecture refinement:** hostels use warmer cream plaster, stronger string courses, narrower upper windows and richer red brick; Central Library uses lighter beige cladding and narrower teal glass bays; academic flanking panels use maroon/brown to match the supplied photo. These remain photo-estimated details.
- **Central Library ground-floor interior:** lazy-loaded separate interior at a 12 km offset, with reading hall, shelves, tables, service desk, café corner, stairs, signs, warm lighting and its own collision. E enters on the forecourt and exits near the interior door. Layout is an estimated public design, not a survey.
- **Invite-only multiplayer:** peer-to-peer WebRTC with manual invite and reply codes (gzip+base64 SDP, public STUN only, no server/account/database). One remote peer; position, facing, camera yaw, bike flag, speed, colours and style sync; avatar interpolation; disconnect and leave states. Fixed a status race where the connecting label could overwrite the connected state. Not tested across restrictive NATs or real remote networks.
- **Guided tours and sharing:** four themed tours (Highlights, Academics, Residential, Sports) in the map panel; `?place=` deep links; Copy link button; guide notes for CnD, AnB and Shopping Arcade.
- **Character customisation:** hairstyles (short, long, bun, cap), outfits (tee, hoodie, jacket), backpack toggle, saved with colour choices under `snu-simulator-style-v1`.
- **Credits & sources sheet:** lists OpenStreetMap/ODbL, Snoopy as a reference, and supplied SNU videos/photos as reference-only.

## Earlier work retained

- Rebuilt Central Library, academic blocks A–D and 20 residential buildings; repaired road/path triangle winding; improved trees, clouds, glazing, lighting and the student avatar; added flight, rope traversal, pedestrians, ambient sounds, discovery saving, minimap/full map, search, teleportation, spawn selection, quality presets and time-of-day/Asia/Kolkata clock.
- Evidence: 411-feature OSM extract (51 building footprints, 86 roads, 183 paths, 2,720 trees as rule-based estimates). Directory reconciliation is in [campus-coverage](research/campus-coverage.md); assumptions and conflicts are in [uncertainties](research/uncertainties.md). Visual index in `research/visual-review.json`; screenshots in `research/screenshots/` (including `features-library-entrance.png`, `features-library-interior.png`, `features-multiplayer.png`).

## Remaining limitations

- Seven Snoopy names lack a verified physical placement. Building name matches do not verify architectural detail.
- Architecture is still stylised. Library frontage, repeated hostel bays and academic courts differ from the photos. Planting is sparser than the real campus; terrain is flat; some OSM paths end abruptly.
- Water and the campus boundary remain traversable. Buildings block ground movement and only the library ground floor has a modelled interior with room collision. Interiors, furniture and the library café corner are estimated. The Research Block facade is based on one supplied photo; other elevations were inferred.
- Guided walks and tours are waypoint sequences without pathfinding. Pedestrians follow short screened path segments.
- Multiplayer is single-peer and needs manual code exchange; restrictive NATs may block direct connections. No relay server exists. Not verified on real remote networks or mobile devices.
- Pointer lock, real mobile performance, physical-device touch and real fullscreen remain unverified in a normal browser window.

## The SNU Hunt

Implemented a lazy, client-only quest with 123 riddles at 41 destinations. A seven-stop run includes six letters and one celebration. Progress and daily stamps stay on the device. Real-world redemption defaults off. See the [hunt report](research/hunt-report.md) for scope, exclusions and the focused Chrome checks.

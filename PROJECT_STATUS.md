# SNU Simulator · 17 December 2026

Local development build. Latest committed checkpoint before this pass: `3166110`. This feature pass is committed on `main`. Nothing published or deployed.

## Run and verify

- Local dev server: `http://127.0.0.1:5173` (`npm run dev -- --host 127.0.0.1 --port 5173`). The server was started and returned HTTP 200.
- Production build: `npm run build` passed (TypeScript check + Vite build). `dist/assets/index-DzjnZj9X.js` is 788.03 kB minified (224.79 kB gzip); CSS 22.27 kB (5.56 kB gzip); HTML 4.45 kB (1.90 kB gzip). `node tools/check_pages.mjs` smoke-tests `dist` below `/SNUSimulator/`.
- Automated browser tests: `npm test -- --workers=1` passed **15/15 in 2.4 min** (base world, environment views, gameplay, landmark views, revision, and the new feature spec). The research validator passed (411 features, 43 inventory records). Do not run the broad suite again for small edits; use focused tests.
- Controls: WASD/arrows move, Shift sprints, Space jumps, B bicycle, V first/third-person view, E enters or leaves the Central Library ground floor, M opens the map/guide/search/tours, Esc pauses, F fullscreen, P pause, G flight, R rope, B bicycle. Guided tours and destination travel live in the map panel. Copy link in the map guide shares `?place=<id or exact name>`.
- Performance at the fixed library spawn, 1280 × 720 CSS pixels, High, DPR 2 (latest run, 60-frame render batch with readback): **12.69 ms/frame, 66 draw calls, 693,964 triangles, WebGL error 0**, browser cadence p50 33.3 ms / p95 33.4 ms (about 27.3 FPS), JS heap about 70.4 MB. An earlier run of the same test measured 4.12 ms, 67 draw calls and 603,508 triangles; batch time varies with machine load and is not GPU timer data or a sustained FPS guarantee. No measurements on a physical phone or DPR 2 laptop screen.

## Implemented in this pass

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
- Buildings are solid extruded footprints for collision; only the library ground floor is walkable inside. Interiors, furniture and the library café corner are estimated.
- Guided walks and tours are waypoint sequences without pathfinding. Pedestrians follow short screened path segments.
- Multiplayer is single-peer and needs manual code exchange; restrictive NATs may block direct connections. No relay server exists. Not verified on real remote networks or mobile devices.
- Pointer lock, real mobile performance, physical-device touch and real fullscreen remain unverified in a normal browser window.

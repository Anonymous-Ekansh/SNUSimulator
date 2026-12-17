# SNU Simulator · 17 December 2026

Local development build. Existing work checkpointed at 391f650. No deployment.

## Run and verify

- Run `npm run dev` for interactive development, `npm run build` for the static dist directory, and `node tools/check_pages.mjs` to smoke-test dist below /SNUSimulator/.
- Run `npm test -- --workers=1` with local Chrome. All 11 tests passed in the final run. The research pack validator also passed. See [spawn](research/screenshots/spawn-high.jpg), [library](research/screenshots/library-photo-match.png), [D Block](research/screenshots/academic-d-front.png), [hostels](research/screenshots/hostel-courtyard-a.png) and [mobile](research/screenshots/game-mobile-map.png).
- Use M for the guide, search, waypoint walk and travel. B toggles cycling, V changes view, G toggles flight, Space and Q change altitude, R attaches or releases a rope toward a nearby building. Wind and birds are opt-in. The clock uses India’s UTC+5:30 offset.
- The fixed library spawn at 1280 × 720 CSS pixels, High, DPR 2, measured 67 draws, 603,508 triangles, WebGL error 0 and 4.12 ms per frame in a 60-frame render batch with readback at the ends. Browser cadence over 90 intervals was 29.35 FPS, median 33.3 ms and p95 33.4 ms. JS heap estimate 58.2 MB. Batch time is not GPU timer data or a sustained FPS guarantee. Earlier batch estimates varied. No physical mobile measurements.
- Production subpath smoke test loaded four files, 300,620 bytes by local gzip estimate. One local run reached the ready state in 6.50 s with other tests active. Vite warns about a JS chunk over 500 kB uncompressed. No video, photos, map tiles or reference models in dist.

## Evidence and limitations

The 409-feature extract includes 51 building footprints, 86 road features and 183 paths. The library, academic blocks A–D and hostel family have revised builders. Corrected downward road normals and added continuous joins. [Directory reconciliation](research/campus-coverage.md) covers 64 Snoopy entries, with 24 verified name matches, 9 estimates and 31 unlocated. Name matches do not verify architectural details. The [visual index](research/visual-review.json) and [uncertainties](research/uncertainties.md) supersede earlier phase notes. Run `python3 tools/contact_sheets.py` with the local source videos, FFmpeg and Pillow to regenerate review sheets.

The architecture is still stylised. Library frontage, repeated hostel bays and the academic courts differ from the photos. Planting is sparser, the ground is flat and paths still end abruptly at some mapped endpoints. Buildings remain solid. The route is a waypoint sequence. Pedestrians follow short screened path segments. Flight and rope are keyboard-only. Simulated walkers, clock and sound have not had dedicated user testing.

Next priority is licensed, contemporary mapping of the unresolved hostel, academic, retail and gate locations and entrances, then connected approach geometry, terrain, close-range detail and physical-device profiling. Public interiors and invite-only multiplayer are deferred. Full benchmark parity, continuous routes, complete campus coverage and 60 FPS remain unverified.

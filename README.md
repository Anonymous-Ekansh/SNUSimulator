# SNU Simulator

A browser-based 3D campus explorer for Shiv Nadar University, Delhi-NCR (Dadri, Uttar Pradesh, India). Walk, run, cycle and fly around a reconstructed campus built from OpenStreetMap data and hand-made procedural models. Enter the major buildings and explore their interiors, search for rooms, take guided tours and invite a friend to walk with you.

Built with Three.js, TypeScript and Vite. It runs as a static site and needs no server, account or database.

---

## Quick start

```bash
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

Open `http://127.0.0.1:5173/`.

Other commands:

| Command | What it does |
| --- | --- |
| `npm run build` | Type check with TypeScript and build the static site to `dist/` |
| `npm run preview` | Serve the built site locally |
| `npm run test` | Run the Playwright browser tests (uses installed Chrome, port 4173) |
| `node tools/check_pages.mjs` | Smoke-test the built site under the `/SNUSimulator/` path |

`dist/` is about 2 MB in total. The main JavaScript bundle is about 975 kB before gzip.

---

## Controls

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` or arrow keys | Move |
| `Shift` | Sprint |
| `Space` | Jump |
| Mouse drag or pointer lock | Look around |
| `V` | Switch between third-person and first-person view |
| `E` | Use the prompt: enter or leave a building, sit or stand, open a door |
| `M` | Open the map, guide, room search and tours |
| `B` | Ride the bicycle |
| `G` | Fly mode |
| `R` | Rope traversal |
| `P` | Pause |
| `F` | Fullscreen |
| `Esc` | Pause or close the current panel |

On phones and tablets: the left side has a virtual stick, drag the view to look, and the buttons at the bottom right control Sprint, Bike, View and Jump. The map supports pinch zoom and tap travel.

---

## What you can do

### Explore the campus

- The full campus within about ±1.6 km: 51 building footprints, 86 roads, 183 paths, 2,720 trees, 12 sports areas, the SNU Lake, wetlands, lawns, the Biodiversity Park and surrounding farmland.
- Free roam: walk anywhere inside the map bounds. Buildings, props and walls stop you; water and the campus edge are open.
- Time-of-day slider from night to dusk, with a moving sun, sky dome, fog, lit windows and lamp pools at night.
- Low, Medium and High quality presets that change tree detail, shadows and pixel ratio.
- Eight start points, plus map travel to any resolved destination.
- Local time shown for Asia/Kolkata.

### Enter buildings and walk inside

All 37 major buildings have enterable interiors:

- **Academic and admin:** A, B, C, D and G Blocks, Research Block (R Block) and the Central Library.
- **Residences:** every hostel footprint.
- **Dining:** Dining Halls 1, 2 and 3.
- **Food:** UAC, CnD and AnB food courts.
- **Shops and services:** Auctus Supermarket, Shopping Arcade (pharmacy), Indoor Sports Complex and Gym, and the Health & Wellness Centre reception.

How interiors work:

- **Walk in, no key needed.** Walk to a building gate from the front and you enter automatically. A prompt also appears, so `E` and clicking still work.
- **Walk out.** Walk into the exit door on the ground floor to leave.
- **No locked doors.** Every room door opens as you walk up to it. Walls, furniture and counters still block you.
- **Multi-floor layouts.** Each building has a data-driven floor plan. Use the floor buttons indoors (or `travelToFloor` in dev tools) to move between levels. Stairs, landings and upper floors are modelled where the building has them.
- **Indoor HUD.** Shows the building name and floor, the current room, a floor plan minimap, and room search.
- **Indoor camera.** The camera pulls back or moves to eye level when a wall would block the view, so the avatar does not clip through partitions.
- **Interiors load on demand.** Only the current interior and one more are kept in memory. The campus is hidden while you are inside.

Interior designs come from supplied photos and general campus references where available. Exact room plans are estimates. Each interior is labelled with its evidence note in the code.

Notable interiors:

- **Central Library:** two open floors with no separate rooms, reading areas, stacks, service desk, café corner, stairs and continuous aisles.
- **Hostels:** each floor has one study lounge and one common room. The ground floor opens into a reception area with a counter, so arrivals face reception first.
- **G Block:** four levels, including the G100 auditorium on level 1, classrooms, staff offices and Finance & IT.
- **Dining halls:** steel trusses, pendant lamps, long tables and blue chairs.
- **Food courts:** colourful outlets, yellow chairs and round pendant lamps.
- **Auctus Supermarket and Pharmacy:** fitted with black-and-gold wrap signs, glass storefronts and display strips so each shop is easy to identify.

### Buildings and landmarks

- **Central Library:** the signature curved building, with roof canopy, off-white columns, sandstone cladding, teal glazing, red base, entrance stairs and ramp, signage and forecourt.
- **G Block:** rebuilt from new photos with an open stair tower, blue curtain wall, porch columns and slats, ribbon and tall windows, cladding seams, rear pergolas, roof eave, corner glazing and a glazed entrance porch at the right end. About 10,100 triangles in two draw calls.
- **Hostels:** every footprint has cream upper floors, red-brick lower storeys, piers, arched windows, cornices, parapets and towers.
- **A, B, C, D Blocks:** court-forming wings with glazed stair bays and named large classrooms and labs.
- **Research Block:** four-storey facade with cream walls, a teal curtain wall, paired windows, AC units and two towers.
- **F Block:** dedicated builder estimated from reference photos.
- **Sports:** Indoor Sports Centre barrel-vault shell, football and cricket grounds, basketball courts and Box Cricket.
- **Other places:** Dining Halls, Central Vista with six pergolas, Chess Garden, Auctus, Shopping Arcade, UAC, amphitheatre, campus signs and the lake.

### Seating

Press `E` (or tap the prompt) to sit on campus benches, at library chairs, under a Vista pergola or on the amphitheatre steps. Move or press again to stand up.

### Amphitheatre

The DH1 amphitheatre is a complete circle, about 19.5 m in outer radius. It is kept inside the parking boundary and has two ground-level aisles lined up with the mapped footpath so you can walk in at grade. Fourteen steps lead down to the stage, and every tier has seats. It uses about 16,700 triangles in one batch.

### Map, search and tours

- Full map and minimap drawn from the same campus data, with north up. Labels appear when you click a place or pick it from the list.
- Search all 64 names from the campus directory. Resolved places get a pin and travel target; 7 unresolved names stay searchable but have no pin, by design.
- Filter places by category: All, Hostels, Academics, Essentials, Food, Healthcare, Dining Hall, Sports, Landmarks and Green Places.
- Four guided tours: Highlights, Academics, Residential and Sports.
- Guide notes with evidence badges for each place.
- `?place=<id or exact name>` links open the map on a place. The Copy link button builds these for you.
- Walking distance to the current destination is shown live.

### Character and style

- Choose hairstyle (short, long, bun, cap), outfit (tee, hoodie, jacket), backpack on or off, and colours for shirt, trousers, skin, hair, shoes and bicycle.
- Choices are saved in the browser under `snu-simulator-style-v1`.

### Multiplayer (invite only)

- Peer-to-peer WebRTC with no server. One person creates an invite code, the other sends back a reply code through any chat app. Codes are gzip-compressed and base64-encoded. Only public STUN is used.
- One remote player at a time. Position, facing, camera yaw, bicycle state, speed, colours and outfit are shared, with smoothing between updates.
- Works only when both browsers can reach each other directly. Restrictive networks may block it. There is no relay server.

### Sound and ambience

- Ambient campus sounds and pedestrian walkers along screened paths.

---

## Project structure

```text
data/                 OSM extract, campus GeoJSON, landmark index, registry
research/             Evidence notes, validation records, screenshots
src/
  main.ts             App entry, renderer, mode state machine, wiring
  data/               Dataset loading and types
  geo/                WGS84 to local metre conversion
  world/              Chunked campus geometry and collision
  landmarks/          One builder per landmark or landmark family
  environment/        Materials, lighting, sky, trees, ground, props, ambience
  interiors/          Data-driven interior engine, templates and registry
  player/             Controller, input, collision, character, terrain
  ui/                 Title, HUD, map, floor plan, guide and sheets
  multiplayer/        WebRTC invite and sync
  debug/              Development handles used by tests (?dev=1)
tests/                Playwright browser tests
tools/                Research build and validation scripts
```

### Interior engine

- `src/interiors/buildings.ts`: the registry. Each building gets an entrance anchor placed about 1.8 m outside its wall, refined so a clear walking corridor exists. Generators cover linear buildings (corridor with rooms on both sides), hall buildings (one large room with a door wall) and the library.
- `src/interiors/templates*.ts`: room templates for classrooms, labs, offices, hostels, washrooms, dining halls, food courts, shops, gym, health reception and more.
- `src/interiors/builder.ts`: turns a floor plan into walls, floors, ceilings, doors, furniture and signs. Merges geometry to keep draw calls low.
- `src/interiors/manager.ts`: entry, exit, floor travel, door state, interaction prompts and the lazy cache.
- `src/interiors/collision.ts`: wall and furniture collision inside buildings.
- Interiors sit in far-away pockets (`x ≈ 20000`, `z ≈ 20000`), so they never touch the campus coordinates.

---

## Evidence rules

This project follows `AGENTS.md`:

- Never invent a coordinate, footprint, height, floor count, material, opening, entrance or roof form.
- Mark each claim as **verified**, **estimated** (with method) or **unresolved**.
- Geometry comes from OpenStreetMap (ODbL) and other licensed sources. Photos and videos are visual references only. No reference photos, map tiles, third-party meshes or video frames ship with the app.
- Coordinates use the `data/campus.geojson` convention: origin at the Central Library OSM centroid, +x east, +z south, metres.
- Ambiguous names stay coordinate-null. Conflicts are listed in `research/uncertainties.md`.

All assumptions and checks are recorded in:

- `research/uncertainties.md`: every estimate and unresolved item.
- `research/reference-manifest.json`: reference sources and what each one supports.
- `research/*-validation.md` and `research/screenshots/`: validation notes, visual checks and measurements.

---

## Checks and tests

The browser tests use Playwright with the locally installed Chrome channel. Start the app or let Playwright start its own server as configured.

Focused tests added for recent work:

```bash
npx playwright test tests/amphitheatre.spec.ts tests/shop-hostel.spec.ts --workers=1
```

This checks the two amphitheatre aisles, the 14 steps, sitting and standing, the hostel room counts on two floors, the shop screenshots, and that there are no console or WebGL errors.

Other test files cover the base world, entrances, environment views, guided features, gameplay, interiors, mobile controls, the open library, planting, seating, touch layout and visual design.

The development build exposes `window.__SNU_DEV__` when the page has `?dev=1`. It provides camera, benchmark, teleport, collision, interior and floor travel handles used by the tests.

---

## Performance

Budgets:

- Spawn view on High at DPR 2: about 10 ms per frame on a recent laptop.
- Whole visible scene: roughly 100–150 draw calls and 1–2 million triangles.
- Hand-built landmarks: at most 20,000 triangles and three draw calls.

Current measurements vary with machine load. Recent High DPR 2 samples: spawn about 13–17 ms with 60–81 draw calls and about 640–700k triangles; interiors about 2–5 ms with 6–22 draw calls; landmark close-ups about 3–13 ms. Large campus views are still above the 10 ms target. Physical phones were not measured.

Techniques used: merged geometry in 225 m chunks, shared material library, instanced trees and props, tree level of detail with impostors, distance-based grass, lazy interior loading, mobile quality limits and capped pixel ratio.

---

## Known limits

- Architecture is stylised, not survey-accurate. Façade rhythm, floor counts and room layouts are estimates unless noted.
- Terrain is flat. Vertical collision is ground level only; upper floors are reached through interior stairs and floor travel.
- Building interiors are representative designs, not as-built plans. Some rooms are marked restricted and left unmodelled, for example consulting rooms at the Health Centre.
- 7 directory names (Tower 6, Tower 9, F Block, Fruits Shop, Box Cricket, Inner Gate, Parking 3) have no verified placement, so they have no map pin.
- Guided tours are waypoint sequences, not pathfinding.
- Multiplayer is single-peer invite only and may not connect across restrictive networks.
- Pointer lock, real mobile performance and fullscreen need a manual check on real devices.
- Large campus views on High DPR 2 are slower than the 10 ms target and the bundle triggers Vite's chunk size warning.

---

## Credits and licences

- **Map data:** © OpenStreetMap contributors, ODbL.
- **Campus directory:** publicly available SNU campus information, used for names and cross-checking.
- **Visual references:** supplied SNU photos and videos are used for research only and are not redistributed in the app.
- **Software:** Three.js (MIT), Vite (MIT), TypeScript (Apache-2.0), Playwright (Apache-2.0), DM Sans and Instrument Serif fonts (SIL Open Font License).

This is an unofficial student project and is not affiliated with Shiv Nadar University.

## Treasure hunt

Start exploring to receive **The SNU Hunt**. Read the letter with **L** or tap it. Solve six clues, approach an outdoor spot or enter the building, and pick up the next envelope. For the auditorium, step inside the room. The final letter takes you to a sunset celebration.

Use **H** for a hint, **K** to check your location and **J** for your passport. **M → Hunt** also opens the journal, daily challenge, search circle, restart, rewards and spoiler-free sharing. The hunt is optional and movement stays available while reading. A seed link such as `?hunt=41` starts the same route for friends.

See the [authoring guide](data/hunt/README.md) and [coverage and performance report](research/hunt-report.md).

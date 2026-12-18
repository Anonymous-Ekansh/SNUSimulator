# The SNU Hunt · release notes

The hunt begins when exploration starts. Each correct arrival earns a stamp and exposes a sealed envelope. Tap the envelope or press L to read the next letter. The sixth envelope takes the player to the seventh destination for a sunset celebration. The passport, daily hunt and equipment are available via J or the map.

[Letter](screenshots/hunt-letter.jpg) · [Pickup](screenshots/hunt-found.jpg) · [Phone](screenshots/hunt-phone.jpg) · [Finale](screenshots/hunt-finish.jpg) · [Passport](screenshots/hunt-map.jpg)

## Coverage

Each named destination below has **three riddles**. There are 30 easy observations, 30 medium lore clues and 30 hard wordplay clues, totalling 90. The 30 target IDs represent 29 distinct map references because Gym and ISC share an entrance. They never appear in the same run.

| Chapter | Riddles | Places, three per place |
|---|---:|---|
| STEM LAB RUN | 15 | R Block, A Block, B Block, C Block, D Block |
| FOOD TRAIL | 24 | DH 1, DH 2, DH 3, UAC, CnD, AnB, Auctus Supermarket, Shopping Arcade |
| CURTAIN CALL | 6 | G Block, Amphitheatre |
| HOSTEL HOP | 18 | Eagle Nest (1C), Kaziranga 2B, Gir 3A, Mudumalai 4C, Bandipur 5B, Sariksa 6A |
| SPORTS & SKY | 18 | ISC, Gym, Basketball Court, Football Ground, Chess Garden, Central Vista |
| QUIET CORNERS | 9 | Central Library, Lake SNU, SNU Biodiversity Park |

## Twelve letters with answers

### STEM LAB RUN

**R Block** — It worked on my machine. Better try it in the labs between two towers. The letter you need starts both report and results.

**B Block** — My wet lab has sinks. My computing lab has bugs. They share a floor, so please think twice before trying to wash one away. Which wing has the big lecture hall on top?

### FOOD TRAIL

**DH 2** — Look for the mess with two straight lines on its sign. It looks like a pause button, which is exactly what lunch is for.

**Auctus Supermarket** — You went in for one snack. Your basket is now a group project. Look for the gold lettering near the green crosses.

### CURTAIN CALL

**Amphitheatre** — Fourteen steps down to a stage under the sky. Even the back row curves around it. Start outside the first dining hall.

**G Block · G100** — I’m one short of room 101 and a whole floor above Finance. Little lights mark my aisles and speakers flank my stage. Step inside before the applause starts.

### HOSTEL HOP

**Kaziranga 2B** — My missing mug has a return address. Say “to be” aloud, then write it as a number and a letter. Take it to reception.

**Gir 3A** — Three friends went to study. Two found the sofa. Deliver the surviving textbook to the front desk for their original headcount and the grade they wanted.

### SPORTS & SKY

**Central Vista** — I offer six chances to sit down on the walk from the Library towards G Block. My roofs grow leaves and my benches face each other. Take a shady detour.

**Chess Garden** — My knights move in an L and my castles go straight. Step onto the giant black-and-white board outdoors.

### QUIET CORNERS

**Central Library** — My ground floor has a café. Upstairs, rows of spines stand perfectly still. Which curved building lets you go from a coffee break to chapter one?

**Lake SNU** — I inspired the name of the campus newsletter, Whistling Teal. Look for the water where winter visitors land without a runway.

## Evidence and exclusions

The verified placement sources are the pinned [campus registry](../data/campus-registry.json) and [OSM extract](../data/campus.geojson) © OpenStreetMap contributors. Riddle facts link individual elements and local files. Model-based clues use [academic notes](academic.md), [uncertainties](uncertainties.md), [interiors](../src/interiors) and [landmark builders](../src/landmarks). Estimated entries describe simulator appearances and assignments. Existing storefront graphics and room layouts are not assertions about actual branding or floor plans.

The university’s [quality report, p. 36](https://snu.edu.in/site/assets/files/16490/aqar_202223.pdf#page=36) supplies the Research Block area. Its [Life on Land report](https://snu.edu.in/site/assets/files/16490/shiv_nadar_university__sdg_15_life_on_land.pdf#page=14) covers the Dadri wetlands and lake restoration. The [biodiversity brochure, p. 5](https://snu.edu.in/site/assets/files/3875/bd_brcohure_10_march_2023_-_low_res.pdf#page=5) connects the lake to the newsletter name Whistling Teal.

No placement was assigned to Tower 6, Tower 9, F Block, Fruits Shop, Box Cricket, Inner Gate or Parking 3. The [cricket ground](https://www.openstreetmap.org/way/1330195547) is marked private in the pinned data. The Health Centre, private rooms and other restricted spaces are excluded. The residential clues end at reception and use simulator address codes. The shared 2BX reference, individual counters, benches, shaded seats and wetlands are not independent stops. Their shared locations are represented by the corresponding hostel, food court, Vista or lake. The sports exterior follows the simulator’s projecting roof and angled supports. No extra barrel roof was assumed.

## Reproduction and cost

Run `npm run hunt:build`, `npm run hunt:validate`, `node --test tests/hunt-tools.test.mjs`, `npm run build` and `npx playwright test tests/hunt.spec.ts --workers=1`. Seed 41 covers a timed outdoor stop, hostel reception, a room-specific arrival, reload and a lake finale. Three focused Playwright cases passed, including 200 route seeds and touch layouts at 375×740, 320×568 and 844×390. All eight negative validator fixtures passed.

| Measure | Previous local checkpoint | Hunt build |
|---|---:|---:|
| Main JS, minified | 975.53 kB | 979.88 kB |
| Main JS, gzip | 292.50 kB | 293.86 kB |
| Lazy hunt JS, gzip | — | 22.22 kB |
| Lazy hunt CSS, gzip | — | 2.37 kB |
| Library forecourt, High DPR 2 | 13.62 ms | 17.18 ms |

The compact riddle file is 95,330 bytes raw. The first play loads the hunt chunk. Vite still warns about the main JS chunk exceeding 500 kB. The existing amphitheatre test supplied the historical baseline. Both samples used 1280×720 desktop Chrome, 10 warmups and 60 fixed renders. The last run used 81 calls and 700,185 triangles with zero WebGL errors. These are noisy fixed-view samples, not evidence of a speedup. The 10 ms target is still unmet. No real phone or live peer session was benchmarked. DOM celebrations add zero WebGL calls. An enabled flight trail adds one Points batch while flying.

## Changes

- src/hunt/engine.ts, index.ts, code.ts, trail.ts and hunt.css implement routing, storage, interactions, letter design, rewards and celebrations.
- src/main.ts, src/environment/index.ts, src/ui/campusMap.ts, src/player/character.ts and src/multiplayer/multiplayer.ts connect play, existing pergola locations, the hint circle, saved style and peer titles.
- data/hunt/ contains riddles.json, themes.json, rewards.json and [authoring instructions](../data/hunt/README.md).
- tools/build_hunt.mjs, hunt_places.mjs, hunt_content_stem.mjs, hunt_letters.mjs, hunt_facts.mjs, validate_hunt.mjs and verify_hunt_code.mjs supply generation and verification. package.json runs validation during builds.
- tests/hunt.spec.ts and tests/hunt-tools.test.mjs cover the focused checks. README.md, ROADMAP.md, PROJECT_STATUS.md and research/uncertainties.md document the change alongside this report and the five linked screenshots.

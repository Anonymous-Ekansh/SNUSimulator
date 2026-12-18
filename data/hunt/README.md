# The SNU Hunt content desk

Run commands at the repository root. Use Node 22.12+ with npm dependencies installed.

- `npm run hunt:build` reads the registry and local OSM export, joins the hand-written sources, validates in memory, writes compact riddles.json and themes.json and reports coverage. The JSON ships in the lazy hunt chunk. There is no runtime authoring service.
- `npm run hunt:validate` checks the checked-in data. Production builds run it too. Run `node --test tests/hunt-tools.test.mjs` for negative fixtures.
- `npx playwright test tests/hunt.spec.ts --workers=1` exercises the engine, phone controls, collection and finale. For a manual walkthrough use `/?dev=1&hunt=41` and start exploring. The query selects the seed once. The dev engine is available as window.__HUNT__.

## Add or revise a stop

1. Resolve a public destination through data/campus-registry.json and data/campus.geojson. Use the existing geometry reference and local centroid. An estimated location needs visible model evidence. The two special lookups are Auctus (OSM convenience shop footprint, also referenced by the retail builder) and Central Vista (existing navigation point in src/main.ts). Detection radii are game tolerances in metres, not measurements of structures. AnB and CnD use their mapped walk-through polygons in the campus scene, with no interior transition or radius shortcut. The lake accepts the shoreline, and the Vista also accepts the model's pergola clearances. No hunt geometry changes the campus.
2. Edit tools/hunt_places.mjs for theme labels, clue ideas, abbreviations, entry rules and dusk candidates. The generator derives membership from eligible targets. Use roomCode only for a walkable, public room with a tested boundary. Hostels stop at reception. The curated residences table keeps one address per numbered group. The validator caps the full catalogue at 98 riddles. Gym and ISC share a footprint and cannot occur together. Unresolved, private and restricted targets stay excluded.
3. Edit tools/hunt_letters.mjs (id, observation, purpose, twist, three hints and reveal separated by vertical bars), tools/hunt_content_stem.mjs for individual fact lists, or the address puzzles in tools/build_hunt.mjs. Update the source mapping and add source notes for new claims. The fact helpers are in tools/hunt_facts.mjs. Cite local files or a direct official URL or OSM element. Never distribute imagery. Evidence status describes placement. Interior assignments and model details describe this simulation only.
4. Write three original clues, one each for easy observation, medium lore and hard wordplay. Use 44 words or fewer per clue. Keep the answer and aliases out of the clue. Check that the final hint distinguishes neighbours. No private spaces, names of people, gossip, promises, stereotypes or invented campus details. Review the humour, source and accessibility by hand. A string validator cannot check truth or every pun.
5. Regenerate, validate and inspect the coverage diff. Keep the required five chapters, a wildcard, two outdoor clues and two interior clues viable, with at least 40 m between successive centres. Verify any changed targets in play. Reordering the catalogue can change seeded routes. Saved routes are checked against their riddle IDs when resuming.

## Rewards and persistence

Edit rewards.json to tune stamp icons and messages, themeRewards, finishRewards, stars, cosmetic palette recipes, the flight trail, finale destinations and hour, and the daily option. Cosmetic IDs reference cosmetics, using existing avatar styles and RGB hex colours. Every reward is free. Claim it in the passport. Three stars unlock the higher Pathfinder title in place of Hunt Finisher. Hint waits are sequential at 30, 60 and 90 seconds. The search circle costs two hint points once per stop. Skipping to dusk is free.

The run and best elapsed wall time use snu.hunt.v1. Cards, titles, unlocks, UTC completion dates and streak use snu.hunt.passport.v1. A UTC daily route ignores visits. The same day earns only one daily stamp. Regular runs softly prefer unvisited early stops. Browser storage failure leaves a session-only run. Shared links contain only a seed. No hunt account, analytics, remote service or leaderboard is involved.

## Optional offline redemption

realWorld.enabled defaults to false. A code and prize text appear only if the flag is true and prizeText is nonblank. Before enabling, the maintainer must arrange any real prize with the relevant vendor or university in advance and is responsible for permission, terms and fulfilment. Keep codePrefix alphanumeric. Rebuild after edits. Verify a transcription with `node tools/verify_hunt_code.mjs CODE`. The prefix, seed and ordered clue IDs determine a digest with an additional checksum. This only detects errors. A static site cannot prevent code sharing, forgery or reuse, or prove completion. Do not treat this as secure verification.

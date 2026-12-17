# Sources and provenance

All proprietary imagery, photographs and videos are reference-only and are not included as distributable game assets. Snoopy is now the primary current named-place source; the local GeoJSON remains the physical fallback geometry until footprint reconciliation is complete.

## Open geodata

- [OpenStreetMap campus boundary, way 369248213](https://www.openstreetmap.org/way/369248213) — campus boundary and address. Retrieved 2026-12-17 through the official bounded map API.
- [OpenStreetMap copyright and ODbL terms](https://www.openstreetmap.org/copyright) — all OSM-derived geometry in `data/campus.geojson`; attribution required in the application and repository. A distributed derived database remains subject to ODbL obligations.
- The exact bounded research query and source extract are retained as `research/osm-query.overpass` and `data/osm-raw.osm`. Overpass endpoints failed during this phase; the official OSM map API supplied the extract.

## Interactive visual references

- [Snoopy campus map](https://snoopy.rohitjg.com/) — inspected in map and satellite modes. Rohit J G’s 64-name directory was checked against [the coverage registry](data/campus-registry.json). The older partial coordinate cache is research-only. Runtime anchors use local OSM geometry or an explicitly estimated walk waypoint; no Snoopy imagery, tiles or proprietary meshes are redistributed.
- [Google Earth SNU search](https://earth.google.com/web/search/Shiv+Nadar+University,+Dadri,+India) — overhead and tilted views inspected for organisation, roof patterns, vegetation and surroundings. Detailed 3D building meshes were unavailable. No imagery, tiles or meshes were extracted.

## Official university sources

- [Life at Shiv Nadar](https://snu.edu.in/life-at-shiv-nadar/) — 286-acre residential campus, facilities and landscape context.
- [Sports facilities](https://snu.edu.in/facilities/sports/) — 120,000 sq ft ISC, 571,410 sq ft outdoor facilities and sports inventory.
- [Cafe & Dining](https://snu.edu.in/facilities/cafe/) — DH1/DH2 and campus food functions.
- [Parents Handbook](https://snu.edu.in/site/assets/files/4259/parents_handbook_a5_040724.pdf?v=2) — DH3, UARC and campus services.
- [Student Handbook](https://snu.edu.in/site/assets/files/16490/student_handbook_5_8_2025.pdf?v=2) — ship-like Central Library description and ISC.
- [Official campus experience video](https://www.youtube.com/watch?v=rSj2NbEQ5cY) — inspected frames at 0, 4, 12, 16, 20, 28 and 36 seconds for academic massing, ISC interior, C&D Atrium, Shopping Arcade, Central Library and the night aerial layout.
- [Biodiversity / life-on-land report](https://snu.edu.in/site/assets/files/3875/snioe_report_sdg_15_-_life_on_land_final.pdf) — official biodiversity map and habitat context.

## Architecture and planning sources

- [SNU Masterplan — INI Design Studio](https://inidesignstudio.com/portfolio/architect-masterplan-shiv-nadar-university-dadri-greater-noida-utterpradesh-india/) — planning axis, central quadrangle and multidisciplinary campus design scope.
- [Indoor Sports Stadium — INI Design Studio](https://inidesignstudio.com/portfolio/indoor-sports-stadium-snu/) — long-span steel concept and programme.
- [2017 NDTV Design & Architecture Award](https://sites.ndtv.com/daawards/awards-2017-architecture-award-institutional-indoor-sports-complex/) — ISC award reference.
- [Hostels 4 and 5 — AEON](https://aeonconsultants.in/projects/hostel-45-shiv-nadar-university-dadri/) — hostel estate/project context.
- [Official 3D walkthrough (local copy)](research/3dwalkthrough.mp4) — sampled locally every 4 seconds; cached contact sheets and scene notes in `research/video-walkthrough-manifest.json`. Used for architectural appearance and public-realm cues only; no frames or meshes are shipped as runtime textures/models.
- [Third-party 4K drone fly-through](https://www.youtube.com/watch?v=IkUshWBjqes) — source identified; full frame review incomplete due public-source throttling, so it does not currently support inventory facts.

## User-provided references

- `research/photos/central-library.jpeg` — exterior library massing, columns, glazing, stairs/ramp and formal landscape.
- `research/photos/hostel1.jpeg` — courtyard massing, six-storey rhythm, cream/red-brick palette and central lawn.
- `research/photos/hostel2.jpeg` — close hostel façade, punched windows, brick piers, flat parapet and paving.

Capture dates and reuse rights for these files were not supplied. They remain reference-only and are hashed in `research/reference-manifest.json` for provenance.

## December visual revision

- [Snoopy by Rohit J G](https://snoopy.rohitjg.com/) supplied the directory cross-check. The registry ships names and open-data references only.
- [Harvard Simulator](https://dev1niscool.github.io/harvard-simulator/) and its [source](https://github.com/dev1niscool/harvard-simulator) were reviewed as references, including the local source snapshot 372b3ae. No assets or source files were imported.
- [Design walkthrough](https://www.youtube.com/watch?v=svksUhlL7No) and [contemporary drive](https://youtu.be/8W9R11ONulY) were sampled locally, alongside all five supplied photographs. See research/visual-review.json. This pass could reach the Google Earth landing page only.

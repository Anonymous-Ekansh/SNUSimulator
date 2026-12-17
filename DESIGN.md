# SNU Simulator design record

## Confirmed brief

- Campus: Shiv Nadar University, Delhi-NCR, Dadri, Uttar Pradesh, India.
- Priority: architectural and geographical recognition first; gameplay is secondary.
- Look: realistic proportions, moderately detailed, clean, restrained and light enough for browser use. Avoid cartoon massing, generic towers and invented landscaping.
- Devices: capable laptops at a stable 60 FPS target; supported phones at 30–60 FPS.
- Delivery: single-player static site deployable to Cloudflare Pages.
- Stack: Three.js, TypeScript, Vite, WebGL 2, offline Python/Node geospatial preprocessing, optional Blender-to-GLB for selected landmarks, and Playwright verification.

## Coordinate frame

- Campus boundary: OpenStreetMap way 369248213.
- Boundary extent: south 28.5178089, west 77.5679531, north 28.5338032, east 77.5815529.
- Origin: Central Library OSM footprint centroid at 28.524987548 N, 77.574293948 E.
- Axes: +x east, +z south, y up; horizontal unit is one metre.
- GeoJSON geometry remains WGS84. Each feature also stores local metre geometry in `properties.local_geometry`.

## Landmark scope

Central Library, Central Vista, A/B/C/D/F/G/R academic blocks, all named hostel clusters, Eagle Nest, Towers 6 and 9, DH1/DH2/DH3, SARC and food outlets, ISC and sports facilities, Shopping Arcade, UAC, Chess Garden, cricket and football grounds, Amphitheatre, SNU Lake, Biodiversity Park, public roads, pedestrian areas and connecting paths.

## Evidence-led visual direction

- Recurring campus palette observed in supplied photos and official footage: warm cream/beige walls, red-brick lower storeys and piers, off-white monumental columns, dark green-grey glazing, neutral pale paving, clipped green lawns and dense tree belts.
- Clear daytime is the current neutral research condition, not final art direction.
- The final time-of-day mood, UI identity and signature campus mechanic remain unresolved design choices; they do not affect the geographic research pack.

## Current phase gate

The scaffold, geographic base, landmark models and environment layer are implemented. Unresolved buildings remain absent and the known placement/elevation gaps in `research/base-world-accuracy.md` and `research/uncertainties.md` are still recorded. Gameplay (walking camera, UI, minimap) is the next phase.

## Environment art direction (implemented 2026-12-17)

- **Style:** optimised architectural realism: flat albedo, light procedural tiles, one sun, soft sky fill, distance fog to the horizon colour. No cartoon outlines, no photo textures, no bloom or reflections.
- **Sky and fog:** blue daytime sky from a painted dome shader; fog colour follows the horizon colour. Night is deep blue with warm windows and lamp pools.
- **Time of day:** smooth slider 0–24 h driving a keyframe table (night, dawn, morning, noon, afternoon, golden hour, sunset, dusk). Default view is 15:30. Sun position uses a solar formula for latitude 28.525 N and day 280; timings are art-directed.
- **Quality:** Low, Medium and High presets change tree detail/density, billboard impostors, grass-tuft radius, shadow distance and resolution, and pixel-ratio caps. Palette, lighting model and landmarks do not change with quality.

### Palette record

| Element | Hex |
|---|---|
| Cream plaster / trim | `#f0e5d0` / `#faf4e8` |
| Red brick | `#b2513a` |
| Sandstone / red base | `#dcba9c` / `#b2533c` |
| Concrete | `#efebe2` |
| Teal / dark glass | `#2f6570` / `#242b29` |
| Brick paving / stone paving | `#cfbca7` / `#d6cfc2` |
| Asphalt | `#686c69` |
| Lawn / campus grass / woodland | `#88a86a` / `#a0ad8a` / `#6a8760` |
| Water | `#3f727b` |
| Hedge / shrub | `#456f41` / `#557f48` |

Landscape placement rules, evidence classes and measurements are in `research/environment-validation.md`.

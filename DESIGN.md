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

The diagnostic scaffold and geographic base are implemented. The current 3D masses use only distributable OSM footprints; uncertain heights are visibly marked and unresolved buildings remain absent. Do not start detailed landmark modelling until the placement/elevation gaps in `research/base-world-accuracy.md` are reviewed or explicitly accepted.

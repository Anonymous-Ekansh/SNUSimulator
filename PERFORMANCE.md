# Performance plan

## Budgets

| Scope | Budget |
|---|---:|
| Spawn view, High, DPR 2, recent laptop | approximately 10 ms/frame |
| Visible scene | approximately 100–150 draw calls |
| Visible geometry | approximately 1–2 million triangles |
| One landmark | at most 20k triangles and 3 draw calls |
| One incremental feature | at most 0.5 ms without explicit review |
| First compressed load | a few MB |
| High desktop internal pixels | about 3.7 million maximum |
| High phone internal pixels | about 2 million maximum |

## Required structure

- Spatially merge ordinary building and ground geometry while retaining chunk-level culling.
- Instance repeated vegetation and street furniture.
- Use coarse massing at distance, detail only near the camera, and three tree tiers.
- Cap shadow maps at 2048 on phones; never briefly allocate a 4096 map on touch-first devices.
- Avoid PBR/environment maps and hot-fragment `sin()` hashes. Use small noise textures and a shared two-tone lighting/fog path.
- Build the world across frames and release large CPU arrays after GPU upload.

## Measurement protocol

- Benchmark the same spawn bookmark and quality preset before and after every phase.
- GPU-synchronise samples, record frame milliseconds, calls, triangles, resolution and machine/load notes.
- Validate console errors, `gl.getError()`, context loss and background-tab throttling.
- Test in motion and at several sun angles; a still image does not expose shimmer, popping or hitches.

## Base-world measurement — 2026-12-17

Environment: installed Chrome driven by Playwright, headless, 1440×1000 viewport. This is a repeatable regression number, not a substitute for a physical-phone test.

| Metric | Result |
|---|---:|
| Explicit render average | 2.54 ms/frame |
| Draw calls | 95 |
| Triangles | 6,935 |
| WebGL error | 0 |
| Console/page errors | 0 |
| Chunk size | 225 m |
| Building batches | 26 |

This is the final acceptance run including all five road and five path area surfaces. The base geometry remains well inside the phase budget; later façade, vegetation, shadow and landmark work must preserve that headroom.

## Landmark reconstruction measurement — 2026-12-17

Environment: same Playwright/Chrome headless setup at 1440×1000.

| Metric | Base world | With landmark reconstruction |
|---|---:|---:|
| Explicit render average (3 runs) | 2.54 ms/frame | 1.93 / 2.62 / 3.03 ms/frame |
| Draw calls | 95 | 113 |
| Triangles | 6,935 | 352,078 |
| Landmark geometry | — | 347,528 triangles, 34 draw calls |
| Replaced procedural extrusions | — | 37 |
| Console / WebGL errors | 0 / 0 | 0 / 0 |

Shared flat materials, merged geometry per material system and global instancing (windows, columns, plinths, hedges, trees) keep the full reconstruction inside the 150 draw-call budget. The triangle total is well inside the 1–2 million scene budget. Spawn-view frame time remains within noise of the 10 ms target. The numbers above describe the landmark phase only and are superseded by the environment measurement below.

## Environment measurement — 2026-12-17

Environment: same Playwright/Chrome headless setup, 1440×1000 viewport, DPR 1. High preset unless noted. Headless numbers are a regression baseline, not a physical device test.

| Metric | Result |
|---|---:|
| Draw calls, spawn aerial, High | 72 |
| Triangles, spawn aerial, High | 606,242 |
| Explicit render average, spawn aerial (High runs) | 3.4–4.0 ms/frame |
| Draw calls, library view: Low / Medium / High | 62 / 63 / 64 |
| Triangles, library view: Low / Medium / High | 525,588 / 456,306 / 487,246 |
| Explicit render average, library view | Low ~2.4 ms, Medium ~3.5 ms, High ~5.7 ms (single noisy runs) |
| Trees visible, spawn: Low / Medium / High | 1,153 / 1,676 / 2,093 |
| Landmark geometry | 346,696 triangles, 32 draw calls |
| Environment static geometry at build (no trees/grass) | 59,160 triangles, 21 draw calls |
| WebGL error / console errors | 0 / 0 |
| Production bundle (JS) | 642.50 kB minified / 177.47 kB gzip (CSS 2.15 kB / 0.84 kB gzip) |

### How the budget is held

- Roads and footways merged globally into 2 meshes (asphalt, brick paving) instead of per-chunk meshes. Ordinary building chunks remain at 225 m.
- Trees: 3 species × (near detail + far simple) instanced meshes plus 1 billboard impostor mesh = 7 draw calls total. Instance buckets rebuild only after camera movement (12 m horizontal, 6 m vertical). Trees are importance-sorted so density presets keep a prefix.
- Grass: 1 instanced mesh (capacity 2,800 tufts, 5 crossed blades each), rebuilt only after 5 m camera movement and only on grass/park polygons inside the grass radius. 0 at Low, 20 m radius at Medium, 30 m at High.
- Props: 1 draw call each for hedges, shrubs, reeds, benches, lamp poles, lamp lanterns, lamp glow and signs (2 for sign text). Shared materials across landmarks, buildings, ground and props.
- Textures: small procedural canvas tiles (128 px ground/brick/slab/asphalt/water, 128 px impostor, 64 px lamp glow, canvas sign faces). No photo textures, env maps or normal maps.
- Shadows: one directional shadow map; 2048 at Medium/High, 1024 at Low. Shadow camera covers 130/210/320 m around the view target.

Not yet measured: DPR 2 on a real laptop, touch-first phones, continuous camera motion, and effect of the night-mode emissive and additive lamp glow on low-end GPUs.

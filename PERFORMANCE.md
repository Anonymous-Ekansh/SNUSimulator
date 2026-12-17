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

Shared flat materials, merged geometry per material system and global instancing (windows, columns, plinths, hedges, trees) keep the full reconstruction inside the 150 draw-call budget. The triangle total is well inside the 1–2 million scene budget. Spawn-view frame time remains within noise of the 10 ms target.

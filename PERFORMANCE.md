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


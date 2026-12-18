# Visual polish checkpoint — night readability

This visual checkpoint adjusts shared nighttime fill light, window glow, and sky star contrast; raises the player sphere mesh resolution for close third-person views; and replaces the middle-distance flat tree cards with clustered canopy meshes. Campus placement, building footprints, interiors, controls, and collision remain unchanged.

## Reproduction

Run `npx playwright test tests/visual-design.spec.ts`. The test writes the `design-*.jpg` fixed views in this directory. Capture setup: desktop Chromium, 2560 × 1440, DPR 2, High quality, automated headless browser.

## Visual and runtime check

| View | Before (ms) | After (ms) | Calls | Triangles | WebGL error |
|---|---:|---:|---:|---:|---:|
| Spawn | 11.22 | 4.75 | 57 | 968,535 | 0 |
| Library | 12.06 | 6.64 | 60 | 965,693 | 0 |
| Central Vista | 12.95 | 11.45 | 74 | 995,377 | 0 |
| Lake | 8.18 | 7.08 | 47 | 751,389 | 0 |
| Night | 15.70 | 9.95 | 90 | 992,367 | 0 |

These are fixed render samples and are sensitive to shared host load; the per-view values are regression signals rather than a physical-device performance claim. The revised campus captures use rounded, clustered tree silhouettes at mid distance and preserve the existing near/detail and far/impostor tiers. The scene remains below 100 draw calls and one million triangles in each captured view. The night capture shows more readable façade and ground detail, with a sparser star field. No material regressions were observed in interiors.

## Remaining visual discrepancy

The fixed screenshots still show the limitations of a browser-rendered procedural campus: distant vegetation simplifies to silhouettes, and close-up character proportions/material response remain stylized. This pass intentionally avoids speculative changes to mapped campus geometry. A further realism pass should compare each landmark against its documented references and remain inside the existing geometry, draw-call, and texture budgets.

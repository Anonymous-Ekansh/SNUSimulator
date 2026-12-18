# Visual polish checkpoint — night readability

This pass adjusts the shared nighttime fill light, window glow, and sky star contrast. It also raises the player sphere mesh resolution for close third-person views. It does not change campus placement, building geometry, interiors, controls, or collision.

## Reproduction

Run `npx playwright test tests/visual-design.spec.ts`. The test writes the `design-*.jpg` fixed views in this directory. Capture setup: desktop Chromium, 2560 × 1440, DPR 2, High quality, automated headless browser.

## Visual and runtime check

| View | Before (ms) | After (ms) | Calls | Triangles | WebGL error |
|---|---:|---:|---:|---:|---:|
| Spawn | 11.22 | 4.44 | 57 | 695,885 | 0 |
| Library | 12.06 | 5.90 | 60 | 706,393 | 0 |
| Central Vista | 12.95 | 10.00 | 74 | 714,737 | 0 |
| Lake | 8.18 | 7.28 | 47 | 532,579 | 0 |
| Night | 15.70 | 11.20 | 90 | 712,417 | 0 |

These are fixed render samples and are sensitive to shared host load; the per-view values are regression signals rather than a physical-device performance claim. The night capture shows more readable façade and ground detail, with a sparser star field. No material regressions were observed in the daylight or interior captures.

## Remaining visual discrepancy

The fixed screenshots still show the limitations of a browser-rendered procedural campus: distant vegetation simplifies to silhouettes, and close-up character proportions/material response remain stylized. This pass intentionally avoids speculative changes to mapped campus geometry. A further realism pass should compare each landmark against its documented references and remain inside the existing geometry, draw-call, and texture budgets.

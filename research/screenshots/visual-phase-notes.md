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

## Follow-up checkpoint — canopy and close-view polish

The current pass subdivides the shared middle-distance broadleaf canopy clumps once, then applies muted per-vertex light variation and a small irregular silhouette. The instanced placement, tree count, LOD ranges, species mix, and campus geometry remain unchanged. The close-view avatar cross sections were smoothed, and the top-left gameplay tip gained a tested clearance from the indoor floor controls. Desktop and touch layout checks now assert those overlays do not collide.

### Reproduction and validation

Run `npm run build`, then `npx playwright test tests/visual-design.spec.ts tests/touch-layout.spec.ts --workers=1 --reporter=line`. The Playwright suite refreshes the fixed views in this directory. Capture setup: desktop Chromium at 2560 × 1440, DPR 2, High quality; mobile Chromium at 844 × 390 with the mobile pixel cap. Four focused Playwright tests passed and the build passed. The screenshots were refreshed by the test run; the indoor HUD has at least 15 px of clearance from the gameplay tip in the tested building views. Mobile dual-thumb movement passed, and no WebGL errors were recorded.

### Fixed-view render samples

| View | Render sample (ms) | Calls | Triangles | WebGL error |
|---|---:|---:|---:|---:|
| Spawn | 5.50 | 57 | 1,280,271 | 0 |
| Library | 10.08 | 60 | 1,261,473 | 0 |
| Central Vista | 13.18 | 74 | 1,317,825 | 0 |
| Lake | 8.97 | 47 | 997,545 | 0 |
| Night | 14.27 | 90 | 1,314,971 | 0 |
| Mobile Medium | 2.31 | 96 | 659,648 | 0 |

The detailed campus views stay below the 1–2 million triangle and 100–150 call budgets. Several desktop samples exceed the approximate 10 ms target; headless timings vary with host load, and should be rechecked on a physical laptop. The higher clump resolution adds about 0.3 million triangles in tree-rich views compared with the preceding checkpoint. Keep an eye on that cost before extending this detail level to additional species or views.

### Discrepancies and next visual work

The refreshed Central Vista and avatar captures improve canopy shading and close-view contour smoothness, while the overall character remains visibly stylized and distant trees still simplify to small silhouettes. The environment is still procedural rather than photorealistic; the sky, broad lawns, road/path surfaces, and ordinary building blocks remain visually simpler than the custom landmarks. This pass did not alter any unverified footprint, floor count, entrance, roof, or placement. A broader art pass should use verified reference-backed landmark builders and shared procedural surface materials, with a measured frame-time comparison before increasing geometry further.

## Follow-up checkpoint — campus-scale ground texture mapping

Review of the Central Vista capture exposed a texture-coordinate mismatch: polygon-based ground meshes carried ShapeGeometry's normalized 0–1 UVs while shared lawn, asphalt, stone and brick textures were configured to repeat per metre. That stretched each procedural tile over large polygons. `mergeGroundWithWorldUv` now projects horizontal ground vertices onto world X/Z in metres. It is applied to the campus base, lawns, parks, woodland, parking, wetlands, water, sports turf, road/path polygons and transport edging. Building meshes keep their existing geometry UV handling. The change reuses current textures/materials and adds no draw calls or texture allocations.

### Verification

`npm run build` passed (hunt validation and TypeScript included). `npx playwright test tests/visual-design.spec.ts --workers=1 --reporter=line` passed and refreshed fixed views. No WebGL errors appeared; the test's interior HUD clearance remained 15.03 px. Fixed-view samples were spawn 12.2 ms / 57 calls / 1,280,271 triangles; library 10.39 / 60 / 1,261,473; Vista 13.88 / 74 / 1,317,825; lake 10.9 / 47 / 997,545; night 13.93 / 90 / 1,314,971. One interior sample ranged from 7.26 to 14.13 ms, reinforcing that headless timing is noisy. Draw calls and geometry are unchanged by UV projection. Lawn and paving pattern scale now follows shared material repeat values in metres. On the fixed captures, the ground response is deliberately restrained; physical-device timing remains unmeasured.

The remaining limitations listed above still apply. This work materially corrects campus-scale procedural texture mapping, but does not make ordinary buildings or the avatar photorealistic. A full transformation remains a sequence of evidence-backed art passes, and further shader or mesh complexity should be justified against the roughly 10 ms High-quality target.

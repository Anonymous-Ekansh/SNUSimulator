# SNU Simulator contributor rules

## Evidence before geometry

- Never invent a coordinate, footprint, height, floor count, material, opening, entrance or roof form.
- Classify every spatial or architectural assertion as `verified`, `estimated` (with method), or `unresolved`.
- Use OpenStreetMap and other appropriately licensed sources for distributable geometry. Snoopy, Google Earth, photographs and videos are visual references only unless separate reuse permission is documented.
- Never ship reference photographs, map tiles, Google imagery, third-party meshes or video frames.
- Preserve the local coordinate convention in `data/campus.geojson`: origin at the Central Library OSM centroid, +x east, +z south, metres.
- An ambiguous name match stays coordinate-null. Record the conflict in `research/uncertainties.md`.

## Rendering and asset budgets

- Target spawn view on High at DPR 2: about 10 ms/frame on a recent laptop.
- Whole visible scene: roughly 100–150 draw calls and 1–2 million triangles.
- Each hand-built landmark: at most 20,000 triangles and three draw calls.
- A feature should cost no more than about 0.5 ms without an explicit budget decision.
- First load should remain a few compressed megabytes. Cap rendered pixels and texture memory on phones.
- Merge ordinary buildings in 225 m chunks for the current dataset; change this only after a recorded benchmark. Instance repeated props and vegetation; share materials and lighting uniforms.
- No per-building PBR stacks or photo textures. Use massing, depth, colour, procedural detail, and one coherent light/fog model.

## Phase gates

- End each implementation phase with a reproducible screenshot, console/WebGL check, fixed-view frame-time measurement, discrepancy notes, and a Git checkpoint.
- Do not begin large-scale landmark modelling until the research uncertainties that affect placement and massing have been resolved or explicitly accepted as placeholders.
- Agents working on landmarks must use separate builder files and must not commit independently.

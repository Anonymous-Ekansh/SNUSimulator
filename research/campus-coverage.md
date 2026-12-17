# SNU Simulator campus coverage

The existing walking simulator now uses the name **SNU Simulator**. The geographic base remains the verified OSM/Snoopy-aligned dataset; the official walkthrough is cached as a visual architecture reference rather than imported as an asset.

The canonical 64-location reconciliation is [data/campus-registry.json](../data/campus-registry.json). It keeps verified, approximate and unresolved entries explicit so an absent reference is never presented as surveyed geometry.

## Coverage inventory

| Status | Included locations |
|---|---|
| Completed / recognisable | Central Library; Central Vista axis; Blocks A–D; Management Block; Research Annexe; Hostel 1A–3C; unnamed dormitory clusters 4–6; Dining Halls 1–3; Indoor Sports Complex; Lake SNU; Cricket Ground; Football Ground; tennis, basketball, badminton, squash and volleyball courts; Amphitheatre; Parking 1; HDFC Bank; Post Office; Health and Wellness Centre; Mini Mart/Auctus/Pharmacy/Belleza footprints; campus roads, pedestrian paths, lawns, planted areas and mapped water. |
| Approximate / replaceable archetype | Unnamed academic/service buildings; unnamed dormitories; dining/service pavilions; ISC roof/entrance articulation; some sports and parking structures. These retain actual footprints and are driven by the walkthrough’s cream/white, teal-glass, red-base campus language. |
| Mapped but unresolved / intentionally not invented | F, G and R labels where no confirmed distributable footprint is resolved; SARC/UARC; Shopping Arcade; Eagle Nest; Towers 6 and 9; Chess Garden; Central Vista polygon; exact DH3 identity conflict; detailed food-outlet interiors. Their map anchors remain in research uncertainty records or are represented by the underlying OSM amenity/land-cover geometry where available. |

## Walkthrough-derived architecture cues

The cached 4-second frame sheets show a coherent SNU language: pale cream/white institutional façades, red-brick residential bases, teal-tinted vertical glazing, flat roof parapets, raised roof/service volumes, covered walkways, planted courtyards, clipped hedges, palms and brick-edged pedestrian routes. The current landmark builders already use these cues, with the Central Library and hostel system receiving the most detailed treatment.

## Replaceability

Approximate buildings are generated from each actual OSM footprint and are not duplicated transforms of one arbitrary box. Their appearance is isolated in `src/landmarks/archetypes.ts`, `src/landmarks/hostels.ts` and `src/landmarks/centralLibrary.ts`, so later reference-driven replacements do not alter the shared coordinate, collision, map or walking systems.

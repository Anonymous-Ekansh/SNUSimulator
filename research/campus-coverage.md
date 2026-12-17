# Campus directory audit

The [registry](../data/campus-registry.json) follows the 64 names listed by [Snoopy](https://snoopy.rohitjg.com/) on 17 December 2026. Status describes the name-to-map match. A match does not establish architectural accuracy. Search includes unlocated names but offers no travel or pin for them.

The 43-record inventory in the earlier research pack uses different grouping. For geometry, join geometry_ref to the id in campus.geojson. Central Vista uses a navigation waypoint. A `shared` entry points at a building already used by another destination, so the map shows two points of interest over one physical model.

|Status|Count|Names|
|---|---:|---|
|verified|26|A Block, B Block, C Block, D Block, Central Library, Pharmacy, Health and Wellness Center, DH 1, DH 2, Football Ground, Cricket Ground, Basketball Court, Tennis Courts, Volleyball Court, Badminton Court, Squash Courts, Golf Course, Amphitheatre, ISC, Gym, Gate 1 (Main Gate), India Post, Chess Garden, Parking 1, SNU Biodiversity Park, Lake SNU|
|estimated|31|Sunderbans 1A, Chilika 1B, Kaziranga 2BX, Kaziranga 2B, Hemis 2A, Periyar 2C, Gir 3A, Dibang 3B, Kanha 3C, Manas 4A, Marine 4B, Mudumalai 4C, Betla 5A, Bandhavgarh 5C, Bandipur 5B, Sariksa 6A, Satpura 6B, Eagle Nest, G Block, R Block, Shopping Arcade, 24/7 Minimart, CnD, AnB, SARC Food Court, Grub Square, Nescafe, DH 3, UAC, Central Vista, Parking 2|
|unresolved|7|Tower 6, Tower 9, F Block, Fruits Shop, Box Cricket, Inner Gate, Parking 3|

## Resolved since the first audit

- **CnD** → `way/393954586`, the unnamed building between C and D blocks. The SNU student handbook lists eateries between the C and D academic blocks. Estimated, because OSM does not tag the name.
- **AnB** → `way/393954587`, the unnamed building between A and B blocks. Estimated for the same reason.
- **Shopping Arcade** → `way/1330195549` (the Pharmacy building beside the health centre). The handbook places the Shopping Arcade next to the F Block health centre, and the Snoopy marker is about 18 m from this footprint. Estimated, shared with Pharmacy and India Post.
- **Gym** → `way/454615138`, shared with ISC. Verified by OSM tags and the handbook.
- **Gate 1 (Main Gate)** → `node/10801539736`, now imported and rendered as a gate marker.
- **DH 3** → `way/1473676593`. Two OSM footprints carry the Dining Hall 3 name; this one was selected from tags and position but remains estimated.
- **Hostels 1A–3C and clusters 4–6** → each named hostel is matched to a separate OSM dormitory footprint by the earlier audit. The name mapping is estimated; see [uncertainties](uncertainties.md).

## Remaining unresolved names

- **Tower 6, Tower 9:** no OSM footprint or public plan names these towers.
- **F Block:** no current OSM building is tagged F Block. The handbook's "F Block health centre" does not give a footprint.
- **Fruits Shop:** Snoopy's marker is about 600 m from the handbook's Chess Garden location, so the two sources conflict.
- **Box Cricket:** no mapped footprint or verified location.
- **Inner Gate:** no mapped node or footprint; the route through Gate 1 is not enough to place it.
- **Parking 3:** OSM has unnamed parking areas but none is tagged Parking 3.

Unresolved entries stay in search and the directory without a pin, travel target or physical model.

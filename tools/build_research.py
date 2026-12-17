#!/usr/bin/env python3
"""Build the phase-1 SNU research datasets from a cached OSM XML extract.

GeoJSON remains RFC 7946 WGS84. Every feature also carries a local metre-based
geometry in properties.local_geometry using +x east, +z south.  This keeps the
file interoperable while giving the renderer deterministic campus coordinates.
"""

from __future__ import annotations

import hashlib
import json
import math
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
RAW_OSM = ROOT / "data" / "osm-raw.osm"
BOUNDARY_WAY_ID = 369248213
OSM_TIMESTAMP = "2026-12-17"


def tags(element: ET.Element) -> dict[str, str]:
    return {tag.attrib["k"]: tag.attrib["v"] for tag in element.findall("tag")}


def closed(coords: list[list[float]]) -> bool:
    return len(coords) > 3 and coords[0] == coords[-1]


def centroid(coords: list[list[float]]) -> list[float]:
    points = coords[:-1] if closed(coords) else coords
    return [sum(p[0] for p in points) / len(points), sum(p[1] for p in points) / len(points)]


def point_in_polygon(point: tuple[float, float], ring: list[list[float]]) -> bool:
    x, y = point
    inside = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i]
        xj, yj = ring[j]
        if ((yi > y) != (yj > y)) and x < (xj - xi) * (y - yi) / ((yj - yi) or 1e-15) + xi:
            inside = not inside
        j = i
    return inside


def orientation_from_north(local_coords: list[list[float]]) -> float | None:
    points = local_coords[:-1] if closed(local_coords) else local_coords
    if len(points) < 2:
        return None
    mx = sum(p[0] for p in points) / len(points)
    mz = sum(p[1] for p in points) / len(points)
    xx = sum((p[0] - mx) ** 2 for p in points)
    zz = sum((p[1] - mz) ** 2 for p in points)
    xz = sum((p[0] - mx) * (p[1] - mz) for p in points)
    theta_from_x = 0.5 * math.atan2(2 * xz, xx - zz)
    dx, dz = math.cos(theta_from_x), math.sin(theta_from_x)
    return round(math.degrees(math.atan2(dx, -dz)) % 180, 1)


def polygon_area(coords: list[list[float]]) -> float | None:
    if not closed(coords):
        return None
    return abs(sum(coords[i][0] * coords[i + 1][1] - coords[i + 1][0] * coords[i][1] for i in range(len(coords) - 1))) / 2


def feature_class(t: dict[str, str]) -> str | None:
    if t.get("amenity") == "university" and t.get("barrier") == "fence":
        return "campus_boundary"
    if "building" in t or "building:part" in t:
        return "building"
    if t.get("natural") == "water" or "water" in t or "waterway" in t:
        return "water"
    if t.get("leisure") in {"pitch", "track", "stadium", "sports_centre", "golf_course"}:
        return "sports"
    if t.get("leisure") in {"park", "garden", "playground"} or t.get("landuse") in {
        "grass", "meadow", "forest", "recreation_ground", "village_green"
    } or t.get("natural") in {"wood", "scrub", "grassland", "wetland"}:
        return "vegetation"
    if "highway" in t:
        return "path" if t["highway"] in {"footway", "path", "pedestrian", "steps", "cycleway"} else "road"
    if t.get("barrier") == "gate" and t.get("name"):
        return "amenity"
    if "amenity" in t or "shop" in t:
        return "amenity"
    return None


tree = ET.parse(RAW_OSM)
root = tree.getroot()
nodes = {
    node.attrib["id"]: [float(node.attrib["lon"]), float(node.attrib["lat"])]
    for node in root.findall("node")
}
ways = {int(way.attrib["id"]): way for way in root.findall("way")}
boundary_way = ways[BOUNDARY_WAY_ID]
boundary_coords = [nodes[nd.attrib["ref"]] for nd in boundary_way.findall("nd")]

library_way = next(way for way in ways.values() if tags(way).get("name") == "Central Library")
library_coords = [nodes[nd.attrib["ref"]] for nd in library_way.findall("nd")]
origin_lon, origin_lat = centroid(library_coords)
KX = 111320.0 * math.cos(math.radians(origin_lat))
KZ = 110574.0


def local(coord: list[float]) -> list[float]:
    lon, lat = coord
    return [round((lon - origin_lon) * KX, 2), round(-(lat - origin_lat) * KZ, 2)]


def local_geometry(geometry: dict[str, Any]) -> dict[str, Any]:
    if geometry["type"] == "Point":
        return {"type": "Point", "coordinates": local(geometry["coordinates"])}
    if geometry["type"] == "LineString":
        return {"type": "LineString", "coordinates": [local(p) for p in geometry["coordinates"]]}
    return {"type": "Polygon", "coordinates": [[local(p) for p in geometry["coordinates"][0]]]}


features: list[dict[str, Any]] = []
osm_index: dict[str, list[dict[str, Any]]] = {}

campus_gates = {"10801539736", "10801539738"}  # Named OSM gate nodes just outside the fence ring.
for node in root.findall("node"):
    t = tags(node)
    cls = feature_class(t)
    if not cls:
        continue
    coord = nodes[node.attrib["id"]]
    if not point_in_polygon((coord[0], coord[1]), boundary_coords) and cls not in {"road"} and node.attrib["id"] not in campus_gates:
        continue
    geom = {"type": "Point", "coordinates": coord}
    props = {
        "osm_type": "node", "osm_id": int(node.attrib["id"]), "class": cls,
        "name": t.get("name"), "tags": t, "local_geometry": local_geometry(geom),
    }
    feature = {"type": "Feature", "id": f"node/{node.attrib['id']}", "geometry": geom, "properties": props}
    features.append(feature)
    if t.get("name"):
        osm_index.setdefault(t["name"].casefold(), []).append(feature)

for way in ways.values():
    t = tags(way)
    cls = feature_class(t)
    if not cls:
        continue
    coords = [nodes[nd.attrib["ref"]] for nd in way.findall("nd") if nd.attrib["ref"] in nodes]
    if len(coords) < 2:
        continue
    c = centroid(coords)
    if not point_in_polygon((c[0], c[1]), boundary_coords) and int(way.attrib["id"]) != BOUNDARY_WAY_ID:
        continue
    geom_type = "Polygon" if closed(coords) else "LineString"
    geom = {"type": geom_type, "coordinates": [coords] if geom_type == "Polygon" else coords}
    local_geom = local_geometry(geom)
    local_coords = local_geom["coordinates"][0] if geom_type == "Polygon" else local_geom["coordinates"]
    props = {
        "osm_type": "way", "osm_id": int(way.attrib["id"]), "class": cls,
        "name": t.get("name"), "tags": t, "local_geometry": local_geom,
        "centroid_wgs84": [round(c[0], 7), round(c[1], 7)],
        "centroid_local_xz_m": local(c),
        "orientation_deg_from_true_north": orientation_from_north(local_coords),
        "area_m2": round(polygon_area(local_coords), 1) if geom_type == "Polygon" else None,
    }
    feature = {"type": "Feature", "id": f"way/{way.attrib['id']}", "geometry": geom, "properties": props}
    features.append(feature)
    if t.get("name"):
        osm_index.setdefault(t["name"].casefold(), []).append(feature)


def source(url: str, role: str) -> dict[str, str]:
    return {"url": url, "role": role}


OSM_COPYRIGHT = "https://www.openstreetmap.org/copyright"
SNOOPY = "https://snoopy.rohitjg.com/"
OFFICIAL_LIFE = "https://snu.edu.in/life-at-shiv-nadar/"
OFFICIAL_SPORTS = "https://snu.edu.in/facilities/sports/"
OFFICIAL_CAFE = "https://snu.edu.in/facilities/cafe/"
PARENTS_HANDBOOK = "https://snu.edu.in/site/assets/files/4259/parents_handbook_a5_040724.pdf?v=2"
STUDENT_HANDBOOK = "https://snu.edu.in/site/assets/files/16490/student_handbook_5_8_2025.pdf?v=2"
OFFICIAL_TOUR = "https://www.youtube.com/watch?v=rSj2NbEQ5cY"
MASTERPLAN = "https://inidesignstudio.com/portfolio/architect-masterplan-shiv-nadar-university-dadri-greater-noida-utterpradesh-india/"
ISC_ARCH = "https://inidesignstudio.com/portfolio/indoor-sports-stadium-snu/"
HOSTEL_ARCH = "https://aeonconsultants.in/projects/hostel-45-shiv-nadar-university-dadri/"

archetypes = {
    "academic_block": {
        "label": "Cream institutional academic block",
        "evidence": "Supplied library photograph and official tour frames at 0 s and 4 s",
        "massing": "Rectilinear four-storey wings forming courts and atria; flat parapeted service roofs.",
        "facade": {"materials": ["cream/beige rendered or panelled wall", "dark green-grey glazing", "limited red-brick accents"], "confidence": "medium"},
        "windows": "Deep-set rectangular punched windows mixed with tall glazed stair/atrium bays.",
        "roof": "Flat, parapeted, visibly carrying service equipment.",
        "entrance": "Recessed or double-height glazed entrance within a projecting rectilinear frame.",
        "landscape": "Formal lawns, clipped hedges, orthogonal paths and tree-lined internal roads.",
    },
    "central_library": {
        "label": "Monumental ship-like library",
        "evidence": "User photograph, official handbook description, official tour frame at 28 s",
        "massing": "Three-storey asymmetric institutional volume wrapped by a deep roof slab and perimeter colonnade.",
        "facade": {"materials": ["warm beige wall panels", "off-white concrete columns", "green-tinted curtain wall", "muted terracotta base band"], "confidence": "high"},
        "windows": "Tall narrow green-tinted bays plus a multi-storey glazed entrance wall.",
        "roof": "Broad flat slab/parapet with a subtly curved ship-like plan edge and service volumes.",
        "entrance": "Broad steps and accessible ramp to a glazed entrance under the colonnade.",
        "landscape": "Formal lawns, hedges, paved forecourt, sparse ornamental trees and tall lamp posts.",
    },
    "hostel_courtyard": {
        "label": "Six-storey cream-and-brick courtyard hostel",
        "evidence": "User photographs hostel1.jpeg and hostel2.jpeg; OSM level tags for clusters 1-3",
        "massing": "Multiple rectilinear wings around lawn courts, with stair/lift towers projecting above parapets.",
        "facade": {"materials": ["warm cream render", "red brick lower two floors and piers", "dark brown/green window frames"], "confidence": "high for photographed type"},
        "windows": "Regular small punched windows; occasional tall glazed stair bays and shallow arched heads.",
        "roof": "Flat parapeted roof with tanks and service elements.",
        "entrance": "Recessed glazed lobby, often centred on a courtyard-facing wing.",
        "landscape": "Central lawn, clipped perimeter hedges, small shade trees, benches and paved connectors.",
    },
    "dining_hall": {
        "label": "Campus dining pavilion",
        "evidence": "OSM footprint plus official dining sources; exterior architecture not yet photo-verified",
        "massing": "Low institutional pavilion attached to or near hostel clusters.",
        "facade": {"materials": [], "confidence": "low"},
        "windows": None, "roof": None, "entrance": None,
        "landscape": "Pedestrian forecourt and hostel circulation.",
    },
    "indoor_sports_complex": {
        "label": "Long-span sports shell",
        "evidence": "Official sports page, INI project page and official tour frame at 12 s",
        "massing": "Large column-free steel long-span hall, approximately 120,000 sq ft.",
        "facade": {"materials": ["light neutral exterior shell", "large shaded openings", "colour-saturated blue interior"], "confidence": "medium"},
        "windows": "Limited exterior glazing appropriate to a sports hall; high-level openings.",
        "roof": "Broad long-span low-slope roof.",
        "entrance": "Large sheltered public entrance; exact orientation needs ground-level photography.",
        "landscape": "Adjacent football field, courts, parking and service circulation.",
    },
    "retail_pavilion": {
        "label": "Shopping/food pavilion",
        "evidence": "Official tour frames at 16 s and 20 s",
        "massing": "Low one-to-two-storey rectilinear pavilion with shopfront modules.",
        "facade": {"materials": ["warm brown cladding/brick", "grey metal fascia", "green-grey glazing and shutters"], "confidence": "medium"},
        "windows": "Full-height storefront bays and metal shutters.",
        "roof": "Flat projecting fascia/parapet.",
        "entrance": "Individual shopfront entrances from a pedestrian court.",
        "landscape": "Hardscape court with small ornamental trees and seating.",
    },
    "open_space": {
        "label": "Formal campus landscape",
        "evidence": "OSM, Snoopy visual reference, Google Earth and official tour frames",
        "massing": None, "facade": None, "windows": None, "roof": None, "entrance": None,
        "landscape": "Large lawns subdivided by orthogonal and diagonal paths, clipped hedges, rows of small trees and curving service roads.",
    },
}


def spec(identifier: str, official: str, common: list[str], category: str, archetype: str,
         osm_names: list[str] | None = None, notes: list[str] | None = None,
         refs: list[dict[str, str]] | None = None) -> dict[str, Any]:
    candidates: list[dict[str, Any]] = []
    for name in osm_names or [official]:
        candidates.extend(osm_index.get(name.casefold(), []))
    match = candidates[0] if len(candidates) == 1 else None
    match_props = match["properties"] if match else None
    t = match_props["tags"] if match_props else {}
    levels = int(t["building:levels"]) if t.get("building:levels", "").isdigit() else None
    height = None
    height_status = "unresolved"
    height_method = None
    if t.get("height"):
        try:
            height = float(t["height"].split()[0])
            height_status = "verified_osm_tag"
            height_method = "OSM height"
        except ValueError:
            pass
    elif levels:
        height = round(levels * 3.6 + 1.5, 1)
        height_status = "estimated_from_osm_levels"
        height_method = "levels × 3.6 m + 1.5 m"
    geom = match["geometry"] if match and match["geometry"]["type"] == "Polygon" else None
    local_geom = match_props["local_geometry"] if geom else None
    confidence = "high" if match and category in {"building", "sports", "water", "landscape"} else "low"
    outstanding = list(notes or [])
    if not match:
        outstanding.insert(0, "No unambiguous OSM feature match; coordinates and footprint deliberately left null.")
    return {
        "id": identifier,
        "official_names": [official],
        "common_names": common,
        "category": category,
        "coordinates": ({
            "lat": match_props["centroid_wgs84"][1], "lon": match_props["centroid_wgs84"][0],
            "local_x_m": match_props["centroid_local_xz_m"][0], "local_z_m": match_props["centroid_local_xz_m"][1],
            "status": "verified_openstreetmap_geometry",
            "source": f"https://www.openstreetmap.org/{match_props['osm_type']}/{match_props['osm_id']}",
        } if match and match_props.get("centroid_wgs84") else None),
        "footprint_polygon_wgs84": geom["coordinates"][0] if geom else None,
        "footprint_polygon_local_xz_m": local_geom["coordinates"][0] if local_geom else None,
        "orientation_deg_from_true_north": match_props.get("orientation_deg_from_true_north") if match_props else None,
        "height_m": {"value": height, "status": height_status, "method": height_method},
        "visible_floors": {"value": levels, "status": "verified_osm_tag" if levels else "unresolved"},
        "architectural_style": archetypes[archetype]["label"],
        "facade_materials_and_colours": archetypes[archetype]["facade"],
        "window_design": archetypes[archetype]["windows"],
        "roof_geometry": archetypes[archetype]["roof"],
        "entrance_configuration": archetypes[archetype]["entrance"],
        "surrounding_landscaping": archetypes[archetype]["landscape"],
        "reference_sources": refs or [source(OSM_COPYRIGHT, "open geometry"), source(SNOOPY, "visual/name cross-check only")],
        "confidence": confidence,
        "outstanding_uncertainties": outstanding,
    }


inventory: list[dict[str, Any]] = []
inventory.append(spec("central-library", "Central Library", ["Library"], "building", "central_library",
    notes=["OSM height and levels are usable, but the curved/ship-like perimeter and roof service volumes need photogrammetric dimension checks."],
    refs=[source("https://www.openstreetmap.org/way/369149870", "footprint, height, levels"), source(STUDENT_HANDBOOK, "official name and ship-like description"), source(OFFICIAL_TOUR, "exterior at 28 s and aerial context at 36 s"), source("research/photos/central-library.jpeg", "user-provided exterior photograph")]))
inventory.append(spec("central-vista", "Central Vista", ["Central quadrangle", "Central lawn"], "landscape", "open_space",
    notes=["The official masterplan verifies the axial landscaped quadrangle, but no named OSM polygon separates it from adjacent lawns."], refs=[source(MASTERPLAN, "masterplan axis and ceremonial landscape"), source(SNOOPY, "visual/name cross-check only"), source(OFFICIAL_TOUR, "aerial layout at 0 s and 36 s")]))

for letter in ["A", "B", "C", "D"]:
    inventory.append(spec(f"academic-{letter.lower()}", f"{letter} Block", [f"Block {letter}", f"Academic Block {letter}"], "building", "academic_block", osm_names=[f"Block {letter}"], notes=["Façade assignment is archetypal; block-specific entrances and elevations require ground-level photographs."], refs=[source(OSM_COPYRIGHT, "footprint and levels"), source(SNOOPY, "name cross-check only"), source(OFFICIAL_TOUR, "academic massing at 0 s and 4 s")]))
for letter in ["F", "G", "R"]:
    inventory.append(spec(f"academic-{letter.lower()}", f"{letter} Block", [f"Block {letter}", "Research Block" if letter == "R" else f"Academic Block {letter}"], "building", "academic_block", notes=["Snoopy names the location, but the current OSM extract has no unambiguous matching footprint."], refs=[source(SNOOPY, "visual/name cross-check only"), source(OFFICIAL_TOUR, "campus architecture reference")]))

hostels = [
    ("1a", "Sunderbans 1A", ["Hostel 1A"], "Hostel 1A"),
    ("1b", "Chilika 1B", ["Hostel 1B"], "Hostel 1B"),
    ("2bx", "Kaziranga 2BX", ["Hostel 2BX"], None),
    ("2b", "Kaziranga 2B", ["Hostel 2B"], "Hostel 2B"),
    ("2a", "Hemis 2A", ["Hostel 2A"], "Hostel 2A"),
    ("2c", "Periyar 2C", ["Hostel 2C"], "Hostel 2C"),
    ("3a", "Gir 3A", ["Hostel 3A"], "Hostel 3A"),
    ("3b", "Dibang 3B", ["Hostel 3B"], "Hostel 3B"),
    ("3c", "Kanha 3C", ["Hostel 3C"], "Hostel 3C"),
    ("4a", "Manas 4A", ["Hostel 4A"], None),
    ("4b", "Marine 4B", ["Hostel 4B"], None),
    ("4c", "Mudumalai 4C", ["Hostel 4C"], None),
    ("5a", "Betla 5A", ["Hostel 5A"], None),
    ("5b", "Bandipur 5B", ["Hostel 5B"], None),
    ("5c", "Bandhavgarh 5C", ["Hostel 5C"], None),
    ("6a", "Sariksa 6A", ["Hostel 6A", "possibly Sariska 6A"], None),
    ("6b", "Satpura 6B", ["Hostel 6B"], None),
    ("eagle", "Eagle Nest", ["Eagle's Nest"], None),
    ("tower-6", "Tower 6", [], None),
    ("tower-9", "Tower 9", [], None),
]
for ident, official, common, osm_name in hostels:
    refs = [source(SNOOPY, "current common name and visual location only"), source(HOSTEL_ARCH, "hostel 4/5 project context"), source("research/photos/hostel1.jpeg", "courtyard type photograph"), source("research/photos/hostel2.jpeg", "façade type photograph")]
    inventory.append(spec(f"hostel-{ident}", official, common, "building", "hostel_courtyard", osm_names=[osm_name] if osm_name else [], notes=["Confirm current official naming, exact footprint and whether the photographed six-storey archetype applies to this block."], refs=refs))

for n in [1, 2, 3]:
    inventory.append(spec(f"dh-{n}", f"Dining Hall {n}", [f"DH {n}", f"DH{n}"], "building", "dining_hall", osm_names=[f"Dining Hall {n}"], notes=["Exterior elevations, floor count and entrance side are not photo-verified."] + (["OSM contains two conflicting Dining Hall 3 footprints; this record is intentionally unresolved until field verification."] if n == 3 else []), refs=[source(OFFICIAL_CAFE, "official dining function"), source(PARENTS_HANDBOOK, "DH1/DH2 and satellite DH3 description"), source(OSM_COPYRIGHT, "candidate footprints")]))

inventory.extend([
    spec("sarc", "Student Activity and Recreation Centre", ["SARC", "SARC Food Court", "UARC"], "building", "retail_pavilion", notes=["Official handbook uses UARC while Snoopy uses SARC Food Court; confirm whether these names refer to the same building."], refs=[source(PARENTS_HANDBOOK, "UARC description"), source(SNOOPY, "SARC common name and visual location only")]),
    spec("isc", "Indoor Sports Complex", ["ISC", "Indoor Sports Stadium"], "building", "indoor_sports_complex", osm_names=["Indoor Sports Complex"], notes=["OSM supplies footprint but not height; external shell profile requires additional elevations."], refs=[source("https://www.openstreetmap.org/way/454615138", "footprint"), source(OFFICIAL_SPORTS, "official area and facilities"), source(ISC_ARCH, "architectural concept"), source(OFFICIAL_TOUR, "interior at 12 s")]),
    spec("shopping-arcade", "Shopping Arcade", [], "building", "retail_pavilion", notes=["Snoopy and official sources verify the name, but OSM has no named footprint."], refs=[source(SNOOPY, "visual/name cross-check only"), source(OFFICIAL_TOUR, "exterior at 20 s")]),
    spec("uac", "University Administrative Centre", ["UAC", "Management Block"], "building", "academic_block", notes=["Management Block is an OSM candidate, but equivalence to UAC is not verified; no coordinate is assigned."], refs=[source(SNOOPY, "UAC name and visual location only"), source("https://www.openstreetmap.org/way/1330195551", "unconfirmed Management Block candidate")]),
    spec("chess-garden", "Chess Garden", [], "landscape", "open_space", osm_names=["Chess Garden"], notes=["OSM maps a leisure polygon; paving pattern, chess furniture and planting need photographs."]),
    spec("cricket-ground", "Cricket Ground", [], "sports", "open_space", osm_names=["Cricket Ground"], notes=["Boundary is OSM-mapped; wicket, nets, stands and lighting need current photography."], refs=[source("https://www.openstreetmap.org/way/1330195547", "pitch polygon"), source(OFFICIAL_SPORTS, "official cricket facilities")]),
    spec("football-ground", "Football Ground", ["Soccer field"], "sports", "open_space", osm_names=["Football Ground"], notes=["OSM spelling includes both Football Ground and a duplicate typo elsewhere; selected named pitch is within campus."], refs=[source("https://www.openstreetmap.org/way/754563858", "pitch polygon"), source(OFFICIAL_SPORTS, "official soccer field")]),
    spec("amphitheatre", "Amphitheatre", ["Amphitheater"], "landscape", "open_space", osm_names=["Amphitheatre"], notes=["OSM centroid is verified; seating geometry and stage orientation are incomplete."], refs=[source("https://www.openstreetmap.org/way/1444743649", "location/outline"), source(SNOOPY, "name cross-check only")]),
    spec("snu-lake", "SNU Lake", ["Lake SNU", "University Lake"], "water", "open_space", osm_names=["Lake SNU"], notes=["OSM shoreline is usable, but seasonal water level and bank vegetation require date-stamped reference photography."], refs=[source("https://www.openstreetmap.org/way/369162950", "shoreline polygon"), source(OFFICIAL_LIFE, "official campus amenity reference")]),
    spec("biodiversity-park", "SNU Biodiversity Park", ["Biodiversity Park"], "landscape", "open_space", osm_names=["SNU Biodiversity Park"], notes=["OSM park outline is recent but internal habitat boundaries, trails and vegetation density are not mapped."], refs=[source("https://www.openstreetmap.org/way/1330195553", "park polygon"), source("https://snu.edu.in/site/assets/files/3875/snioe_report_sdg_15_-_life_on_land_final.pdf", "official biodiversity map")]),
    spec("public-circulation", "Campus roads and pedestrian network", ["Circular Road", "2011 Street"], "circulation", "open_space", notes=["OSM supplies individual road/path ways rather than one footprint; validate missing pedestrian connectors against current field survey."], refs=[source(OSM_COPYRIGHT, "road and path geometry"), source(SNOOPY, "visual cross-check only"), source(MASTERPLAN, "campus circulation intent")]),
])

# Explicitly neutralize the ambiguous DH3 coordinates generated by the duplicate-name index.
for item in inventory:
    if item["id"] == "dh-3":
        item["coordinates"] = None
        item["footprint_polygon_wgs84"] = None
        item["footprint_polygon_local_xz_m"] = None
        item["orientation_deg_from_true_north"] = None
        item["confidence"] = "low"

campus_geojson = {
    "type": "FeatureCollection",
    "name": "Shiv Nadar University research geometry",
    "bbox": [77.5679531, 28.5178089, 77.5815529, 28.5338032],
    "properties": {
        "source": "OpenStreetMap contributors, ODbL",
        "source_url": OSM_COPYRIGHT,
        "source_extract_date": OSM_TIMESTAMP,
        "campus_boundary_osm_way": BOUNDARY_WAY_ID,
        "local_coordinate_system": {
            "origin": "Central Library OSM footprint centroid",
            "lat0": round(origin_lat, 9), "lon0": round(origin_lon, 9),
            "axes": "+x east, +z south", "units": "metres",
            "projection": "local equirectangular", "kx_m_per_lon_degree": round(KX, 6), "kz_m_per_lat_degree": KZ,
            "storage": "properties.local_geometry; primary GeoJSON geometry remains WGS84",
        },
    },
    "features": features,
}

landmarks = {
    "schema_version": 1,
    "origin": campus_geojson["properties"]["local_coordinate_system"],
    "source_inventory": "../research/campus-inventory.json",
    "landmarks": [
        {
            "id": item["id"], "name": item["official_names"][0], "category": item["category"],
            "local_xz_m": [item["coordinates"]["local_x_m"], item["coordinates"]["local_z_m"]] if item["coordinates"] else None,
            "latlon": [item["coordinates"]["lat"], item["coordinates"]["lon"]] if item["coordinates"] else None,
            "confidence": item["confidence"], "geometry_status": item["coordinates"]["status"] if item["coordinates"] else "unresolved",
        }
        for item in inventory
    ],
}

photo_manifest = []
for photo in sorted((ROOT / "research" / "photos").glob("*.jpeg")):
    photo_manifest.append({
        "id": f"local-{photo.stem}", "type": "user_provided_photo", "path": str(photo.relative_to(ROOT)),
        "sha256": hashlib.sha256(photo.read_bytes()).hexdigest(), "rights": "Reference only; redistribution rights not asserted",
        "inspected": True,
    })

reference_manifest = {
    "generated": OSM_TIMESTAMP,
    "policy": "Reference photos, proprietary map imagery and videos are not shipped as game assets.",
    "sources": [
        {"id": "osm", "title": "OpenStreetMap", "url": OSM_COPYRIGHT, "type": "open_geodata", "license": "ODbL", "used_for": ["boundary", "footprints", "roads", "paths", "sports", "water", "vegetation"], "access_status": "retrieved"},
        {"id": "snoopy", "title": "Snoopy campus map", "url": SNOOPY, "type": "interactive_reference", "license": "not established", "used_for": ["place names", "visual cross-check"], "access_status": "map and satellite layers inspected; no data copied into distributable geometry"},
        {"id": "google-earth", "title": "Google Earth web view", "url": "https://earth.google.com/web/search/Shiv+Nadar+University,+Dadri,+India", "type": "visual_reference", "license": "proprietary reference only", "used_for": ["campus organisation", "surrounding landscape", "overhead and tilted verification"], "access_status": "overhead and tilted imagery inspected; detailed 3D building mesh unavailable"},
        {"id": "official-life", "title": "Life at Shiv Nadar", "url": OFFICIAL_LIFE, "type": "official_web", "used_for": ["campus extent", "facilities", "tree count"]},
        {"id": "official-sports", "title": "Sports facilities", "url": OFFICIAL_SPORTS, "type": "official_web", "used_for": ["ISC area and sports inventory"]},
        {"id": "official-cafe", "title": "Cafe & Dining", "url": OFFICIAL_CAFE, "type": "official_web", "used_for": ["dining hall functions"]},
        {"id": "parents-handbook", "title": "Parents Handbook", "url": PARENTS_HANDBOOK, "type": "official_pdf", "used_for": ["DH1/DH2/DH3", "UARC", "campus services"]},
        {"id": "student-handbook", "title": "Student Handbook", "url": STUDENT_HANDBOOK, "type": "official_pdf", "used_for": ["library description", "ISC"]},
        {"id": "masterplan", "title": "SNU Masterplan", "url": MASTERPLAN, "type": "architect_portfolio", "used_for": ["central quadrangle", "campus axes", "planning intent"]},
        {"id": "isc-architecture", "title": "Indoor Sports Stadium, SNU", "url": ISC_ARCH, "type": "architect_portfolio", "used_for": ["ISC structural concept"]},
        {"id": "hostel-45", "title": "Hostels 4 and 5", "url": HOSTEL_ARCH, "type": "consultant_portfolio", "used_for": ["hostel estate context"]},
        {"id": "official-tour", "title": "Discover the All-Inclusive Campus Experience", "url": OFFICIAL_TOUR, "type": "official_video", "used_for": ["academic massing", "Central Vista", "ISC interior", "Shopping Arcade", "Central Library", "night aerial"], "inspected_timestamps_seconds": [0, 4, 12, 16, 20, 28, 36]},
        {"id": "drone-tour", "title": "SNU Campus Tour 4K Drone Fly-Through", "url": "https://www.youtube.com/watch?v=IkUshWBjqes", "type": "third_party_video", "used_for": ["candidate future façade verification"], "access_status": "metadata and public listing inspected; full frame review incomplete due source throttling"},
        *photo_manifest,
    ],
}

outputs = {
    ROOT / "data" / "campus.geojson": campus_geojson,
    ROOT / "data" / "landmarks.json": landmarks,
    ROOT / "research" / "campus-inventory.json": {
        "schema_version": 1,
        "research_date": OSM_TIMESTAMP,
        "classification": {"verified": "direct open-data or official-source fact", "estimated": "derived from levels/photos with method stated", "unresolved": "deliberately null pending evidence"},
        "origin": campus_geojson["properties"]["local_coordinate_system"],
        "items": inventory,
    },
    ROOT / "research" / "building-archetypes.json": {"schema_version": 1, "archetypes": archetypes},
    ROOT / "research" / "reference-manifest.json": reference_manifest,
}

for path, payload in outputs.items():
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

print(json.dumps({
    "origin": [origin_lat, origin_lon], "features": len(features), "inventory_items": len(inventory),
    "resolved_landmarks": sum(1 for item in inventory if item["coordinates"]),
    "unresolved_landmarks": sum(1 for item in inventory if not item["coordinates"]),
}, indent=2))

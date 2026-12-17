#!/usr/bin/env python3
"""Fail fast when the research pack loses required records or provenance."""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def load(path: str):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


geo = load("data/campus.geojson")
inventory = load("research/campus-inventory.json")
archetypes = load("research/building-archetypes.json")
manifest = load("research/reference-manifest.json")
landmarks = load("data/landmarks.json")

assert geo["type"] == "FeatureCollection" and len(geo["features"]) > 300
assert geo["properties"]["local_coordinate_system"]["axes"] == "+x east, +z south"
assert any(f["properties"]["osm_id"] == 369248213 for f in geo["features"])
assert all("local_geometry" in f["properties"] for f in geo["features"])

items = inventory["items"]
ids = {item["id"] for item in items}
required = {
    "central-library", "central-vista", "academic-a", "academic-b", "academic-c", "academic-d",
    "academic-f", "academic-g", "academic-r", "hostel-eagle", "hostel-tower-6", "hostel-tower-9",
    "dh-1", "dh-2", "dh-3", "sarc", "isc", "shopping-arcade", "uac", "chess-garden",
    "cricket-ground", "football-ground", "amphitheatre", "snu-lake", "biodiversity-park",
    "public-circulation",
}
assert required <= ids, sorted(required - ids)
assert len(items) == len(ids)

fields = {
    "official_names", "common_names", "coordinates", "footprint_polygon_wgs84",
    "orientation_deg_from_true_north", "height_m", "visible_floors", "architectural_style",
    "facade_materials_and_colours", "window_design", "roof_geometry", "entrance_configuration",
    "surrounding_landscaping", "reference_sources", "confidence", "outstanding_uncertainties",
}
for item in items:
    assert fields <= item.keys(), (item["id"], sorted(fields - item.keys()))
    assert item["confidence"] in {"high", "medium", "low"}
    if item["coordinates"] is None:
        assert item["footprint_polygon_wgs84"] is None
        assert item["outstanding_uncertainties"]

assert "central_library" in archetypes["archetypes"]
assert any(source["id"] == "osm" and source["license"] == "ODbL" for source in manifest["sources"])
assert len(landmarks["landmarks"]) == len(items)

for path in [
    "research/campus-preview.png", "research/campus-preview.svg", "research/uncertainties.md",
    "SOURCES.md", "DESIGN.md", "ARCHITECTURE.md", "PERFORMANCE.md", "ROADMAP.md", "RESEARCH.md",
]:
    assert (ROOT / path).is_file(), path

print(f"research pack valid: {len(geo['features'])} features, {len(items)} inventory records")

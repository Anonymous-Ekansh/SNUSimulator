#!/usr/bin/env python3
"""Render a north-up, labelled QA preview from the open campus dataset."""

from __future__ import annotations

import json
import os
from pathlib import Path

os.environ.setdefault("MPLCONFIGDIR", "/tmp/snu-matplotlib")
os.environ.setdefault("MPLBACKEND", "Agg")

import matplotlib.pyplot as plt
from matplotlib.patches import Patch
from matplotlib.lines import Line2D

ROOT = Path(__file__).resolve().parents[1]
geo = json.loads((ROOT / "data" / "campus.geojson").read_text())
landmarks = json.loads((ROOT / "data" / "landmarks.json").read_text())["landmarks"]

COLORS = {
    "campus_boundary": "#c95f3f",
    "building": "#c7b79f",
    "road": "#6e7278",
    "path": "#d8c9a7",
    "vegetation": "#98b879",
    "sports": "#69a977",
    "water": "#67a9cf",
    "amenity": "#9a7fb7",
}

fig, ax = plt.subplots(figsize=(13, 12), dpi=180)
fig.patch.set_facecolor("#f5f1e8")
ax.set_facecolor("#f5f1e8")

order = ["vegetation", "water", "sports", "road", "path", "building", "amenity", "campus_boundary"]
for cls in order:
    for feature in geo["features"]:
        props = feature["properties"]
        if props["class"] != cls:
            continue
        geom = props["local_geometry"]
        color = COLORS[cls]
        if geom["type"] == "Polygon":
            ring = geom["coordinates"][0]
            xs, zs = zip(*ring)
            if cls == "campus_boundary":
                ax.plot(xs, zs, color=color, linewidth=2.0, linestyle=(0, (5, 3)), zorder=20)
            else:
                alpha = 0.78 if cls in {"building", "water", "sports"} else 0.48
                ax.fill(xs, zs, facecolor=color, edgecolor="#514d46" if cls == "building" else color,
                        linewidth=0.35, alpha=alpha, zorder=8 if cls == "building" else 3)
        elif geom["type"] == "LineString":
            xs, zs = zip(*geom["coordinates"])
            width = 2.2 if cls == "road" else 0.8
            ax.plot(xs, zs, color=color, linewidth=width, alpha=0.9, solid_capstyle="round", zorder=6)
        elif geom["type"] == "Point" and cls == "amenity":
            x, z = geom["coordinates"]
            ax.scatter([x], [z], s=7, color=color, zorder=9)

priority = {
    "central-library": (8, -4), "academic-a": (7, -9), "academic-b": (7, 8),
    "academic-c": (7, -8), "academic-d": (7, 8), "hostel-1a": (-8, -8),
    "hostel-1b": (-8, 8), "hostel-2a": (-8, 8), "hostel-2b": (-8, 8),
    "hostel-2c": (-8, 8), "hostel-3a": (-8, -8), "hostel-3b": (-8, 8),
    "hostel-3c": (-8, -8), "dh-1": (8, 7), "dh-2": (-8, 7),
    "isc": (-8, 9), "chess-garden": (8, 8), "cricket-ground": (8, -8),
    "football-ground": (-8, 8), "amphitheatre": (8, -8), "snu-lake": (8, 8),
    "biodiversity-park": (8, 8),
}
name_override = {
    "central-library": "Central Library", "chess-garden": "Chess Garden",
    "cricket-ground": "Cricket", "football-ground": "Football",
    "biodiversity-park": "Biodiversity Park", "snu-lake": "SNU Lake",
    "amphitheatre": "Amphitheatre", "isc": "ISC",
}
for item in landmarks:
    if item["id"] not in priority or item["local_xz_m"] is None:
        continue
    x, z = item["local_xz_m"]
    dx, dz = priority[item["id"]]
    label = name_override.get(item["id"], item["name"].replace("Sunderbans ", "").replace("Chilika ", "").replace("Kaziranga ", "").replace("Hemis ", "").replace("Periyar ", "").replace("Gir ", "").replace("Dibang ", "").replace("Kanha ", ""))
    ax.scatter([x], [z], s=13, facecolor="#282621", edgecolor="#f5f1e8", linewidth=0.6, zorder=30)
    ax.annotate(label, (x, z), xytext=(dx, dz), textcoords="offset points", fontsize=6.6,
                color="#282621", ha="left" if dx > 0 else "right", va="center",
                bbox={"boxstyle": "round,pad=0.14", "facecolor": "#f5f1e8", "edgecolor": "none", "alpha": 0.86},
                zorder=31)

# North is -z in the local frame.
ax.annotate("N", xy=(0.955, 0.955), xycoords="axes fraction", ha="center", va="bottom", fontsize=10, fontweight="bold")
ax.annotate("", xy=(0.955, 0.945), xytext=(0.955, 0.885), xycoords="axes fraction",
            arrowprops={"arrowstyle": "-|>", "color": "#282621", "lw": 1.5})

# 250 m scale bar.
x0, x1 = -610, -360
z0 = 700
ax.plot([x0, x1], [z0, z0], color="#282621", linewidth=2)
ax.plot([x0, x0], [z0 - 8, z0 + 8], color="#282621", linewidth=1)
ax.plot([x1, x1], [z0 - 8, z0 + 8], color="#282621", linewidth=1)
ax.text((x0 + x1) / 2, z0 - 20, "250 m", ha="center", va="top", fontsize=7, color="#282621")

legend = [
    Patch(facecolor=COLORS["building"], edgecolor="#514d46", label="Buildings"),
    Line2D([0], [0], color=COLORS["road"], lw=2.2, label="Roads"),
    Line2D([0], [0], color=COLORS["path"], lw=1.2, label="Pedestrian paths"),
    Patch(facecolor=COLORS["vegetation"], label="Vegetation / parks"),
    Patch(facecolor=COLORS["sports"], label="Sports"),
    Patch(facecolor=COLORS["water"], label="Water"),
    Line2D([0], [0], color=COLORS["campus_boundary"], lw=2, ls=(0, (5, 3)), label="OSM campus boundary"),
]
ax.legend(handles=legend, loc="lower right", frameon=False, ncol=2, fontsize=7)
ax.set_title("Shiv Nadar University — open-data research preview", loc="left", fontsize=15, fontweight="bold", color="#282621", pad=14)
ax.text(0.0, 1.005, "North-up · WGS84 projected locally around Central Library · OSM extract 2026-12-17",
        transform=ax.transAxes, fontsize=8, color="#5b574f", va="bottom")
ax.text(0.0, -0.035, "Geometry: © OpenStreetMap contributors (ODbL). Labels shown only where an OSM match is unambiguous; unresolved Snoopy-only places are intentionally omitted.",
        transform=ax.transAxes, fontsize=7, color="#5b574f", va="top")

ax.set_aspect("equal", adjustable="box")
ax.set_xlim(-680, 740)
ax.set_ylim(780, -860)
ax.set_xlabel("metres east of Central Library")
ax.set_ylabel("metres south of Central Library")
ax.grid(color="#d8d1c3", linewidth=0.35, alpha=0.55)
for spine in ax.spines.values():
    spine.set_visible(False)
fig.tight_layout()

for suffix in ["png", "svg"]:
    fig.savefig(ROOT / "research" / f"campus-preview.{suffix}", bbox_inches="tight", facecolor=fig.get_facecolor())
print("wrote research/campus-preview.png and research/campus-preview.svg")

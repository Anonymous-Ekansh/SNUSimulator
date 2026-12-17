import registry from '../../data/campus-registry.json';
import type { CampusDataset, CampusFeature, Position2 } from '../data/types';
import {
  linesOf,
  pointInPoly,
  polyDistance,
  polygonsOf,
  type LandscapeIndex,
  type PolyShape,
} from '../environment/spatial';

export type PlaceKind =
  | 'library' | 'hostel' | 'academic' | 'dining' | 'sports'
  | 'park' | 'lake' | 'services' | 'landmark' | 'parking';

export interface MapPlace {
  id: string;
  host?: string;
  name: string;
  shortName: string;
  category: string;
  kind: PlaceKind;
  x: number;
  z: number;
  poly: PolyShape | null;
  trigger: number;
  primary: boolean;
  area: number;
}

export interface MapLabel {
  text: string;
  x: number;
  z: number;
  priority: number;
}

export interface MapMarkerState {
  x: number;
  z: number;
  /** Unit facing direction in world x/z. */
  facingX: number;
  facingZ: number;
  destination: MapPlace | null;
  selectedId?: string | null;
}

export interface MinimapState {
  x: number;
  z: number;
  facingX: number;
  facingZ: number;
  camX: number;
  camZ: number;
  destination: MapPlace | null;
}

const AMBIGUOUS_OR_GENERIC = new Set([
  'Dining Hall 3', // Only the audited residential-cluster match is exposed.
  'Stage', 'Belleza', 'HDFC Bank', 'Mini Mart', 'PNB ATM',
  'Ground', '2011 Street', 'Circular Road', 'Shiv Nadar University',
]);

const SHORT_NAMES: Record<string, string> = {
  'Central Library': 'Library',
  'Indoor Sports Complex': 'ISC',
  'SNU Biodiversity Park': 'Biodiversity Park',
  'Health and wellness centre, SNU': 'Health Centre',
  'Shiv Nadar University Post Office': 'Post Office',
  'Entrance Security Office': 'Security Office',
  'Hostel 1A': 'H1A', 'Hostel 1B': 'H1B', 'Hostel 1C': 'H1C',
  'Hostel 2A': 'H2A', 'Hostel 2B': 'H2B', 'Hostel 2C': 'H2C',
  'Hostel 3A': 'H3A', 'Hostel 3B': 'H3B', 'Hostel 3C': 'H3C',
};

const PRIMARY_NAMES = new Set([
  'Central Library', 'Management Block', 'Indoor Sports Complex', 'Lake SNU',
  'Block A', 'Block B', 'Block C', 'Block D',
  'Dining Hall 1', 'Dining Hall 2', 'Auctus Supermarket', 'Research Annexe',
  'SNU Biodiversity Park', 'Shivaji park', 'Cricket Ground', 'Football Ground',
  'Tennis Courts', 'Basketball Courts', 'Squash Courts', 'Amphitheatre',
]);

function widthFromFeature(feature: CampusFeature): number {
  const tags = feature.properties.tags;
  const explicit = tags.width ? Number(tags.width.match(/[\d.]+/)?.[0]) : null;
  if (explicit && explicit > 0) return Math.min(20, explicit);
  const lanes = tags.lanes ? Number(tags.lanes.match(/[\d.]+/)?.[0]) : null;
  if (lanes) return Math.min(18, lanes * 3.2 + 1.2);
  if (feature.properties.class === 'path') {
    return tags.highway === 'pedestrian' ? 4.5 : tags.highway === 'steps' ? 2.2 : 2.8;
  }
  if (tags.highway === 'primary' || tags.highway === 'trunk') return 11;
  if (tags.highway === 'secondary' || tags.highway === 'tertiary') return 8;
  if (tags.highway === 'service') return 5;
  return 6.5;
}

function entryKind(category: string): PlaceKind | null {
  switch (category) {
    case 'food': case 'dining': return 'dining';
    case 'essential': return 'services';
    case 'healthcare': return 'services';
    case 'landmark': return 'landmark';
    case 'green-space': return 'park';
    case 'sports': return 'sports';
    case 'academic': return 'academic';
    case 'hostel': return 'hostel';
    default: return null;
  }
}

function entryCategory(category: string): string {
  switch (category) {
    case 'food': return 'Food court';
    case 'essential': return 'Campus shop';
    case 'green-space': return 'Green space';
    case 'healthcare': return 'Healthcare';
    default: return category.charAt(0).toUpperCase() + category.slice(1);
  }
}

function classify(feature: CampusFeature): { kind: PlaceKind; category: string } {
  const p = feature.properties;
  const tags = p.tags;
  if (p.class === 'building') {
    if (tags.amenity === 'library') return { kind: 'library', category: 'Library' };
    if (tags.building === 'dormitory' || /^Hostel\b/i.test(p.name ?? '')) return { kind: 'hostel', category: 'Hostel' };
    if (tags.amenity === 'food_court') return { kind: 'dining', category: 'Dining hall' };
    if (tags.building === 'university') return { kind: 'academic', category: 'Academic block' };
    if (tags.sport || tags.leisure === 'sports_centre' || /sports/i.test(p.name ?? '')) return { kind: 'sports', category: 'Sports' };
    if (tags.amenity === 'clinic') return { kind: 'services', category: 'Health centre' };
    if (tags.amenity === 'pharmacy') return { kind: 'services', category: 'Pharmacy' };
    if (tags.amenity === 'post_office') return { kind: 'services', category: 'Post office' };
    if (/^Research\b/i.test(p.name ?? '')) return { kind: 'academic', category: 'Research' };
    if (/Management/i.test(p.name ?? '')) return { kind: 'landmark', category: 'Landmark' };
    return { kind: 'landmark', category: 'Campus building' };
  }
  if (p.class === 'water') return { kind: 'lake', category: 'Lake' };
  if (p.class === 'sports') return { kind: 'sports', category: 'Sports ground' };
  if (p.class === 'vegetation') return { kind: 'park', category: 'Park' };
  if (p.class === 'amenity') {
    if (tags.amenity === 'parking') return { kind: 'parking', category: 'Parking' };
    return { kind: 'landmark', category: 'Landmark' };
  }
  return { kind: 'landmark', category: 'Place' };
}

function centroidOf(feature: CampusFeature, poly: PolyShape): Position2 {
  const stored = feature.properties.centroid_local_xz_m;
  if (stored) return stored;
  const ring = poly.rings[0];
  const count = Math.max(1, ring.length - 1);
  let x = 0;
  let z = 0;
  for (let i = 0; i < count; i += 1) { x += ring[i][0]; z += ring[i][1]; }
  return [x / count, z / count];
}

/**
 * Campus map built from the same GeoJSON dataset as the 3D world. It renders
 * one pre-drawn base map and overlays live markers, so the minimap and the
 * full map can never drift from the reconstructed geometry.
 */
export class CampusMap {
  readonly places: MapPlace[] = [];
  readonly labels: MapLabel[] = [];
  readonly minX: number;
  readonly minZ: number;
  readonly directory = registry.locations;
  readonly spanX: number;
  readonly spanZ: number;
  readonly base: HTMLCanvasElement;
  private readonly dataset: CampusDataset;

  constructor(dataset: CampusDataset, index: LandscapeIndex, extraPlaces: MapPlace[] = []) {
    this.dataset = dataset;
    const pad = 40;
    this.minX = index.bounds[0] - pad;
    this.minZ = index.bounds[1] - pad;
    this.spanX = (index.bounds[2] - index.bounds[0]) + pad * 2;
    this.spanZ = (index.bounds[3] - index.bounds[1]) + pad * 2;

    const seen = new Set<string>();
    for (const feature of dataset.features) {
      const entry = this.directory.find(r => r.geometry_ref === feature.id && !r.shared);
      const raw = feature.properties.name;
      const name = raw && !AMBIGUOUS_OR_GENERIC.has(raw) ? raw : entry?.name;
      if (!name) continue;
      if (feature.properties.local_geometry.type === 'Point' && entry) {
        const [x,z] = feature.properties.local_geometry.coordinates as Position2;
        this.places.push({id: feature.id, name: entry.name, shortName: name, x,z, poly:null,
          category: entry.category, kind:'services', trigger:12, primary:true, area:0});
        continue;
      }
      if (!['building', 'water', 'sports', 'vegetation', 'amenity'].includes(feature.properties.class)) continue;
      const polys = polygonsOf(feature);
      if (polys.length === 0) continue;
      const outer = polys[0];
      const bbox = outer[0].reduce<[number, number, number, number]>(
        (b, [x, z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)],
        [Infinity, Infinity, -Infinity, -Infinity],
      );
      const poly: PolyShape = {
        id: feature.id,
        rings: outer,
        bbox,
        area: feature.properties.area_m2 ?? 0,
        tags: feature.properties.tags,
        name,
      };
      const displayName = name;
      const key = `${displayName}|${classify(feature).kind}`;
      if (seen.has(key)) continue;
      seen.add(key);
      // Keep the tag-derived kind for most buildings. Only named food venues on
      // unnamed footprints and the UAC override change the display category.
      const base = classify(feature);
      const { kind, category } = entry?.id === 'uac'
        ? { kind: 'landmark' as const, category: 'Student activities' }
        : entry && entry.category === 'food'
          ? { kind: 'dining' as const, category: 'Food court' }
          : base;
      const [x, z] = centroidOf(feature, poly);
      const trigger = kind === 'library' ? 42 : kind === 'lake' ? 10 : kind === 'sports' ? 8 : kind === 'park' ? 8 : 13;
      const shortName = SHORT_NAMES[displayName] ?? displayName;
      this.places.push({
        id: feature.id, name: displayName, shortName, category, kind, x, z, poly, trigger,
        primary: PRIMARY_NAMES.has(displayName) || kind === 'library' || (!!entry && !raw), area: poly.area,
      });
    }
    // Shared businesses have their own search/discovery identity. The host
    // supplies the shape, with no guessed storefront or duplicate building.
    for (const row of this.directory.filter(r => r.shared)) {
      const host = this.places.find(p => p.id === row.geometry_ref);
      if (host) this.places.push({...host, id: 'poi/' + row.id, host: host.id,
        name: row.name, shortName: row.name, category: entryCategory(row.category),
        kind: entryKind(row.category) ?? host.kind, primary: false});
    }
    // Navigation waypoints that are not OSM features (for example a courtyard
    // gathering spot). They are estimated UI labels, never geometry.
    for (const extra of extraPlaces) this.places.push(extra);

    // Hostel cluster labels: mean position of each named cluster's blocks.
    const clusters: [string, string[]][] = [
      ['Hostel 1', ['Hostel 1A', 'Hostel 1B', 'Hostel 1C']],
      ['Hostel 2', ['Hostel 2A', 'Hostel 2B', 'Hostel 2C']],
      ['Hostel 3', ['Hostel 3A', 'Hostel 3B', 'Hostel 3C']],
    ];
    for (const [label, names] of clusters) {
      const members = this.places.filter((p) => names.includes(p.name));
      if (members.length === 0) continue;
      this.labels.push({
        text: label,
        x: members.reduce((s, p) => s + p.x, 0) / members.length,
        z: members.reduce((s, p) => s + p.z, 0) / members.length,
        priority: 5.5,
      });
    }
    for (const place of this.places) {
      if (!place.primary) continue;
      const priority = place.kind === 'library' ? 10 : place.kind === 'lake' ? 9
        : place.name === 'Indoor Sports Complex' ? 8 : place.name === 'Management Block' ? 7 : 6;
      this.labels.push({ text: place.shortName, x: place.x, z: place.z, priority });
    }
    this.labels.sort((a, b) => b.priority - a.priority);

    const width = 1400;
    const height = Math.round(width * (this.spanZ / this.spanX));
    this.base = document.createElement('canvas');
    this.base.width = width;
    this.base.height = height;
    this.renderBase(index);
  }

  private pxX(x: number, width: number): number {
    return ((x - this.minX) / this.spanX) * width;
  }

  private pxY(z: number, height: number): number {
    return ((z - this.minZ) / this.spanZ) * height;
  }

  private ringPath(rings: Position2[][], width: number, height: number): Path2D {
    const path = new Path2D();
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i += 1) {
        const [x, z] = ring[i];
        if (i === 0) path.moveTo(this.pxX(x, width), this.pxY(z, height));
        else path.lineTo(this.pxX(x, width), this.pxY(z, height));
      }
      path.closePath();
    }
    return path;
  }

  /**
   * Editorial paper map drawn from our own OSM dataset in the site's theme:
   * warm paper, muted sage open space, ink-outlined buildings tinted by
   * directory category, ivory roads with taupe casings, slate water and a
   * fine dotted crimson boundary.
   */
  private buildingPalette(feature: CampusFeature): [string, string] {
    if (feature.properties.name === 'Central Library') return ['#ecd8b0', '#963741'];
    const entry = this.directory.find((r) => r.geometry_ref === feature.id && !r.shared);
    const { kind } = classify(feature);
    const category = entry?.category ?? '';
    if (kind === 'hostel' || category === 'hostel') return ['#d6dae9', '#7c86ac'];
    if (kind === 'academic' || category === 'academic') return ['#ead0cd', '#a86c67'];
    if (kind === 'dining' || category === 'food' || category === 'dining') return ['#ebd7bf', '#b08a60'];
    if (kind === 'sports' || category === 'sports') return ['#d8e2ce', '#8b9f7e'];
    if (kind === 'services' || category === 'essential' || category === 'healthcare') return ['#dfd5e3', '#94809c'];
    if (kind === 'library') return ['#ecd8b0', '#963741'];
    if (kind === 'landmark') return ['#e5ddcd', '#a39478'];
    return ['#e9e3d6', '#b6ac98'];
  }

  private renderBase(index: LandscapeIndex): void {
    const ctx = this.base.getContext('2d')!;
    const W = this.base.width;
    const H = this.base.height;
    const pxPerM = W / this.spanX;
    // Warm paper ground with a faint field wash and a fine survey grid.
    ctx.fillStyle = '#f2eee4';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(150, 130, 100, .05)';
    for (let i = 0; i < 7; i += 1) {
      const x = ((i * 197) % W + W) % W;
      const y = ((i * 311 + 90) % H + H) % H;
      ctx.fillRect(x - 120, y - 70, 240 + i * 22, 130 + i * 9);
    }
    ctx.strokeStyle = 'rgba(41, 41, 35, .045)';
    ctx.lineWidth = 1;
    for (let x = 112; x < W; x += 112) {
      ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke();
    }
    for (let y = 112; y < H; y += 112) {
      ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke();
    }

    // Campus interior and dotted crimson boundary.
    const boundaryPath = new Path2D();
    index.boundary.forEach(([x, z], i) => {
      if (i === 0) boundaryPath.moveTo(this.pxX(x, W), this.pxY(z, H));
      else boundaryPath.lineTo(this.pxX(x, W), this.pxY(z, H));
    });
    boundaryPath.closePath();
    ctx.save();
    ctx.shadowColor = 'rgba(60, 45, 30, .12)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#f8f5ec';
    ctx.fill(boundaryPath, 'evenodd');
    ctx.restore();

    // Vegetation, parking, sports, water in muted paper-theme tints.
    for (const feature of this.dataset.features) {
      const p = feature.properties;
      if (p.class !== 'vegetation' && p.class !== 'amenity' && p.class !== 'sports' && p.class !== 'water') continue;
      let fill = '#e6ead9';
      if (p.class === 'vegetation') {
        const tags = p.tags;
        fill = tags.natural === 'forest' || tags.natural === 'scrub' ? '#dfe4d1'
          : tags.leisure === 'park' ? '#e5e9d8'
            : tags.leisure === 'recreation_ground' ? '#e7ecdd' : '#e9ede1';
      } else if (p.class === 'amenity') {
        if (p.tags.amenity === 'parking') fill = '#e6e1d5';
        else continue;
      } else if (p.class === 'sports') {
        fill = '#dfe7d5';
      } else {
        fill = '#c2d3d2';
      }
      for (const rings of polygonsOf(feature)) {
        const path = this.ringPath(rings, W, H);
        ctx.fillStyle = fill;
        ctx.fill(path, 'evenodd');
        if (p.class === 'water') {
          ctx.strokeStyle = '#8fa7a6';
          ctx.lineWidth = 1.2;
          ctx.stroke(path);
        } else if (p.class === 'sports') {
          ctx.strokeStyle = '#b9c4aa';
          ctx.lineWidth = 1.1;
          ctx.stroke(path);
        }
      }
    }

    // Footways: warm casing under an off-white path.
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const strokeLines = (feature: CampusFeature, width: number, colour: string): void => {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      for (const line of linesOf(feature)) {
        ctx.beginPath();
        line.forEach(([x, z], i) => {
          if (i === 0) ctx.moveTo(this.pxX(x, W), this.pxY(z, H));
          else ctx.lineTo(this.pxX(x, W), this.pxY(z, H));
        });
        ctx.stroke();
      }
    };
    for (const feature of this.dataset.features) {
      if (feature.properties.class !== 'path') continue;
      strokeLines(feature, Math.max(1.5, widthFromFeature(feature) * pxPerM) + 1.1, '#d8d1c2');
    }
    for (const feature of this.dataset.features) {
      if (feature.properties.class !== 'path') continue;
      strokeLines(feature, Math.max(1.2, widthFromFeature(feature) * pxPerM), '#fffdf8');
    }
    // Roads: taupe casing under an ivory carriageway.
    for (const feature of this.dataset.features) {
      if (feature.properties.class !== 'road') continue;
      strokeLines(feature, Math.max(2.8, widthFromFeature(feature) * pxPerM) + 1.7, '#b9ad9c');
    }
    for (const feature of this.dataset.features) {
      if (feature.properties.class !== 'road') continue;
      strokeLines(feature, Math.max(2.2, widthFromFeature(feature) * pxPerM), '#f8f1e3');
    }
    // Buildings: themed category tints with a soft cast shadow and ink outline.
    for (const feature of this.dataset.features) {
      if (feature.properties.class !== 'building') continue;
      const [fill, stroke] = this.buildingPalette(feature);
      const library = feature.properties.name === 'Central Library';
      for (const rings of polygonsOf(feature)) {
        const path = this.ringPath(rings, W, H);
        ctx.save();
        ctx.shadowColor = 'rgba(52, 40, 30, .22)';
        ctx.shadowBlur = library ? 6 : 3;
        ctx.shadowOffsetY = library ? 2.5 : 1.2;
        ctx.fillStyle = fill;
        ctx.fill(path, 'evenodd');
        ctx.restore();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = library ? 2.2 : 1.0;
        ctx.stroke(path);
      }
    }
    // Fine dotted crimson boundary on top of the map.
    ctx.strokeStyle = '#a9625c';
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    ctx.setLineDash([1.5, 5.5]);
    ctx.stroke(boundaryPath);
    ctx.setLineDash([]);
  }

  placeAt(x: number, z: number, target?: MapPlace | null): MapPlace | null {
    if (target?.poly && polyDistance(target.poly,x,z) <= target.trigger) return target;
    if (target && !target.poly && Math.hypot(target.x-x,target.z-z) <= target.trigger) return target;
    let best: MapPlace | null = null;
    let bestScore = Infinity;
    for (const place of this.places) {
      if (place.host) continue;
      const d = place.poly ? polyDistance(place.poly, x, z) : Math.hypot(place.x - x, place.z - z);
      if (d > place.trigger) continue;
      // Waypoints without an OSM polygon always lose to a real mapped place when both are close.
      const navBias = place.poly ? 0 : 0.35;
      const score = d / place.trigger + navBias + (place.area > 0 ? Math.min(0.05, place.area / 4_000_000) : 0);
      if (score < bestScore) {
        bestScore = score;
        best = place;
      }
    }
    return best;
  }

  /** Pick a destination from a map click in local world coordinates. */
  pickAt(x: number, z: number): MapPlace | null {
    let inside: MapPlace | null = null;
    for (const place of this.places) {
      if (!place.poly || !pointInPoly(place.poly, x, z)) continue;
      if (!inside || place.area < inside.area) inside = place;
    }
    if (inside) return inside;
    let nearest: MapPlace | null = null;
    let best = 38;
    for (const place of this.places) {
      const d = Math.hypot(place.x - x, place.z - z);
      if (d < best) { best = d; nearest = place; }
    }
    return nearest;
  }

  entryFor(id: string) {
    return this.directory.find(r => (r.shared ? 'poi/' + r.id : r.geometry_ref) === id);
  }

  search(query: string): MapPlace[] {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) {
      return [...this.places].sort((a, b) => Number(b.primary) - Number(a.primary) || a.name.localeCompare(b.name));
    }
    const matches = this.places.filter((place) => {
      const alias = this.entryFor(place.id);
      const haystack = `${place.name} ${place.category} ${alias?.name ?? ''} ${alias?.category ?? ''}`.toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    });
    return matches.sort((a, b) => {
      const an = a.name.toLowerCase().startsWith(tokens[0]) ? 0 : 1;
      const bn = b.name.toLowerCase().startsWith(tokens[0]) ? 0 : 1;
      return an - bn || Number(b.primary) - Number(a.primary) || a.name.localeCompare(b.name);
    });
  }

  /** World click on the full map canvas → local x/z. */
  unproject(clientX: number, clientY: number, canvas: HTMLCanvasElement): { x: number; z: number } {
    const rect = canvas.getBoundingClientRect();
    const u = (clientX - rect.left) / Math.max(1, rect.width);
    const v = (clientY - rect.top) / Math.max(1, rect.height);
    return {
      x: this.minX + Math.max(0, Math.min(1, u)) * this.spanX,
      z: this.minZ + Math.max(0, Math.min(1, v)) * this.spanZ,
    };
  }

  private drawCrop(
    ctx: CanvasRenderingContext2D,
    sx: number, sy: number, sw: number, sh: number,
    dx: number, dy: number, dw: number, dh: number,
  ): void {
    const x0 = Math.max(0, sx);
    const y0 = Math.max(0, sy);
    const x1 = Math.min(this.base.width, sx + sw);
    const y1 = Math.min(this.base.height, sy + sh);
    if (x1 <= x0 || y1 <= y0) return;
    const scaleX = dw / sw;
    const scaleY = dh / sh;
    ctx.drawImage(this.base, x0, y0, x1 - x0, y1 - y0, dx + (x0 - sx) * scaleX, dy + (y0 - sy) * scaleY, (x1 - x0) * scaleX, (y1 - y0) * scaleY);
  }

  private drawDiamond(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, fill: string, stroke = '#ffffff'): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.5, size * 0.28);
    ctx.fillRect(-size, -size, size * 2, size * 2);
    ctx.strokeRect(-size, -size, size * 2, size * 2);
    ctx.restore();
  }

  private drawPlayerArrow(ctx: CanvasRenderingContext2D, x: number, y: number, dirX: number, dirZ: number, size: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(dirZ, dirX));
    ctx.beginPath();
    ctx.moveTo(size * 1.25, 0);
    ctx.lineTo(-size * 0.85, size * 0.85);
    ctx.lineTo(-size * 0.4, 0);
    ctx.lineTo(-size * 0.85, -size * 0.85);
    ctx.closePath();
    ctx.fillStyle = '#963741';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.5, size * 0.34);
    ctx.lineJoin = 'round';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawLabel(
    ctx: CanvasRenderingContext2D, text: string, x: number, y: number, fontPx: number, colour: string, dpr: number,
  ): { x0: number; y0: number; x1: number; y1: number } {
    ctx.font = `600 ${fontPx}px Georgia, "Times New Roman", serif`;
    const w = ctx.measureText(text).width;
    const padX = 4 * dpr;
    const h = fontPx * 1.35;
    ctx.lineWidth = 3.5 * dpr;
    ctx.strokeStyle = 'rgba(250, 247, 240, .95)';
    ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = colour;
    ctx.fillText(text, x, y);
    return { x0: x - padX, y0: y - fontPx, x1: x + w + padX, y1: y + h - fontPx };
  }

  drawMinimap(canvas: HTMLCanvasElement, state: MinimapState): void {
    const css = canvas.clientWidth || 188;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = Math.max(2, Math.round(css * dpr));
    if (canvas.width !== size || canvas.height !== size) {
      canvas.width = size;
      canvas.height = size;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = '#f3efe5';
    ctx.fillRect(0, 0, size, size);

    const radiusM = 130;
    const pxPerM = this.base.width / this.spanX;
    const srcHalf = radiusM * pxPerM;
    const cx = (state.x - this.minX) * pxPerM;
    const cy = (state.z - this.minZ) * pxPerM;
    this.drawCrop(ctx, cx - srcHalf, cy - srcHalf, srcHalf * 2, srcHalf * 2, 0, 0, size, size);

    const mmScale = size / (radiusM * 2);
    const center = size / 2;

    // View cone (camera direction).
    const camAngle = Math.atan2(state.camZ, state.camX);
    ctx.save();
    ctx.translate(center, center);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, size * 0.26, camAngle - 0.52, camAngle + 0.52);
    ctx.closePath();
    ctx.fillStyle = 'rgba(150, 55, 65, .10)';
    ctx.fill();
    ctx.restore();

    // Landmark dots and short labels for primary places in view.
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const fontPx = Math.round(10 * dpr);
    const boxes: { x0: number; y0: number; x1: number; y1: number }[] = [];
    const ordered = [...this.places].sort((a, b) => Number(b.primary) - Number(a.primary) || b.area - a.area);
    for (const place of ordered) {
      const dx = (place.x - state.x) * mmScale;
      const dz = (place.z - state.z) * mmScale;
      if (Math.abs(dx) > center + 12 * dpr || Math.abs(dz) > center + 12 * dpr) continue;
      const px = center + dx;
      const py = center + dz;
      if (!place.primary) {
        ctx.beginPath();
        ctx.arc(px, py, 1.7 * dpr, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(70, 62, 52, .45)';
        ctx.fill();
        continue;
      }
      ctx.beginPath();
      ctx.arc(px, py, 3 * dpr, 0, Math.PI * 2);
      ctx.fillStyle = '#963741';
      ctx.strokeStyle = '#fbf9f3';
      ctx.lineWidth = 1.4 * dpr;
      ctx.fill();
      ctx.stroke();
      const w = ctx.measureText(place.shortName).width;
      if (px < 6 * dpr || px > size - w - 34 * dpr || py < 24 * dpr || py > size - 46 * dpr) continue;
      const box = { x0: px + 4 * dpr, y0: py - fontPx * 0.8, x1: px + 10 * dpr + w, y1: py + fontPx * 0.8 };
      if (boxes.some((b) => !(box.x1 < b.x0 || box.x0 > b.x1 || box.y1 < b.y0 || box.y0 > b.y1))) continue;
      boxes.push(box);
      this.drawLabel(ctx, place.shortName, px + 5 * dpr, py, fontPx, '#292923', dpr);
    }

    // Destination marker.
    if (state.destination) {
      const dx = (state.destination.x - state.x) * mmScale;
      const dz = (state.destination.z - state.z) * mmScale;
      const len = Math.hypot(dx, dz);
      const maxR = center - 12 * dpr;
      if (len > 1) {
        const f = len > maxR ? maxR / len : 1;
        this.drawDiamond(ctx, center + dx * f, center + dz * f, 4.2 * dpr, '#b8863b', '#fbf9f3');
      }
    }

    // Player arrow at the centre.
    this.drawPlayerArrow(ctx, center, center, state.facingX, state.facingZ, 6.2 * dpr);

    // North indicator.
    ctx.save();
    ctx.translate(size - 15 * dpr, 15 * dpr);
    ctx.beginPath();
    ctx.arc(0, 0, 10 * dpr, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(251, 249, 243, .94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(41, 41, 35, .24)';
    ctx.lineWidth = 1 * dpr;
    ctx.stroke();
    ctx.fillStyle = '#963741';
    ctx.beginPath();
    ctx.moveTo(0, -7 * dpr);
    ctx.lineTo(2.6 * dpr, -2 * dpr);
    ctx.lineTo(-2.6 * dpr, -2 * dpr);
    ctx.closePath();
    ctx.fill();
    ctx.font = `700 ${Math.round(8.5 * dpr)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#292923';
    ctx.fillText('N', 0, 3.4 * dpr);
    ctx.restore();
  }

  drawFullMap(canvas: HTMLCanvasElement, state: MapMarkerState): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssW = canvas.clientWidth;
    const cssH = canvas.clientHeight;
    if (cssW < 10 || cssH < 10) return;
    const cw = Math.round(cssW * dpr);
    const ch = Math.round(cssH * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = '#f2eee4';
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(this.base, 0, 0, this.base.width, this.base.height, 0, 0, cw, ch);

    const X = (x: number) => this.pxX(x, cw);
    const Y = (z: number) => this.pxY(z, ch);
    // Device-pixel size of one design unit at a 900 px canvas width.
    const u = cw / 900;
    const thin = Math.max(1, dpr * 0.8);

    // Small dots for every destination.
    for (const place of this.places) {
      if (place.primary) continue;
      ctx.beginPath();
      ctx.arc(X(place.x), Y(place.z), Math.max(1.8 * dpr, 2.2 * u), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(70, 62, 52, .5)';
      ctx.fill();
    }
    for (const place of this.places) {
      if (!place.primary) continue;
      ctx.beginPath();
      ctx.arc(X(place.x), Y(place.z), Math.max(2.4 * dpr, 3.4 * u), 0, Math.PI * 2);
      ctx.fillStyle = '#963741';
      ctx.strokeStyle = '#fbf9f3';
      ctx.lineWidth = Math.max(1.2 * dpr, 1.4 * u);
      ctx.fill();
      ctx.stroke();
    }

    // Serif labels with simple collision avoidance (higher priority first).
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontPx = Math.max(10 * dpr, 13 * u);
    const boxes: { x0: number; y0: number; x1: number; y1: number }[] = [];
    for (const label of this.labels) {
      const px = X(label.x);
      const py = Y(label.z) - 10 * u;
      ctx.font = `600 ${fontPx}px Georgia, "Times New Roman", serif`;
      const w = ctx.measureText(label.text).width;
      const padX = 5 * u;
      const box = { x0: px - w / 2 - padX, y0: py - fontPx * 0.65, x1: px + w / 2 + padX, y1: py + fontPx * 0.65 };
      if (box.x0 < 3 || box.x1 > cw - 3 || box.y0 < 3 || box.y1 > ch - 3) continue;
      if (boxes.some((b) => !(box.x1 < b.x0 || box.x0 > b.x1 || box.y1 < b.y0 || box.y0 > b.y1))) continue;
      boxes.push(box);
      ctx.beginPath();
      const r = 4 * u;
      ctx.moveTo(box.x0 + r, box.y0);
      ctx.arcTo(box.x1, box.y0, box.x1, box.y1, r);
      ctx.arcTo(box.x1, box.y1, box.x0, box.y1, r);
      ctx.arcTo(box.x0, box.y1, box.x0, box.y0, r);
      ctx.arcTo(box.x0, box.y0, box.x1, box.y0, r);
      ctx.closePath();
      ctx.fillStyle = 'rgba(250, 247, 240, .92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(41, 41, 35, .18)';
      ctx.lineWidth = thin;
      ctx.stroke();
      ctx.fillStyle = '#292923';
      ctx.fillText(label.text, px, py + 0.5 * u);
    }

    // Selected destination ring.
    if (state.selectedId) {
      const selected = this.places.find((p) => p.id === state.selectedId);
      if (selected) {
        ctx.beginPath();
        ctx.arc(X(selected.x), Y(selected.z), 13 * u, 0, Math.PI * 2);
        ctx.strokeStyle = '#963741';
        ctx.lineWidth = 2.2 * u;
        ctx.stroke();
      }
    }

    if (state.destination) {
      this.drawDiamond(ctx, X(state.destination.x), Y(state.destination.z), 6 * u, '#b8863b', '#fbf9f3');
    }
    this.drawPlayerArrow(ctx, X(state.x), Y(state.z), state.facingX, state.facingZ, 8.5 * u);

    // Editorial map trim: inner rule, north badge and metric scale bar.
    ctx.strokeStyle = 'rgba(41, 41, 35, .16)';
    ctx.lineWidth = Math.max(1, dpr);
    ctx.strokeRect(0.5, 0.5, cw - 1, ch - 1);

    const inset = Math.max(12 * dpr, 14 * u);
    const badgeR = Math.max(12 * dpr, 13 * u);
    ctx.save();
    ctx.translate(inset + badgeR, inset + badgeR);
    ctx.beginPath();
    ctx.arc(0, 0, badgeR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(251, 249, 243, .94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(41, 41, 35, .24)';
    ctx.lineWidth = thin;
    ctx.stroke();
    ctx.fillStyle = '#963741';
    ctx.beginPath();
    ctx.moveTo(0, -badgeR * 0.68);
    ctx.lineTo(badgeR * 0.26, -badgeR * 0.18);
    ctx.lineTo(-badgeR * 0.26, -badgeR * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.font = `700 ${Math.round(badgeR * 0.82)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#292923';
    ctx.fillText('N', 0, badgeR * 0.34);
    ctx.restore();

    const pxPerM = cw / this.spanX;
    const metres = [400, 200, 100, 50].find((m) => m * pxPerM <= cw * 0.18) ?? 50;
    const barLen = metres * pxPerM;
    const barH = Math.max(4 * dpr, 4.5 * u);
    const scaleFont = Math.max(10 * dpr, 11.5 * u);
    const bx = inset;
    const by = ch - inset - barH - scaleFont * 1.3;
    ctx.fillStyle = 'rgba(251, 249, 243, .9)';
    ctx.fillRect(bx - 6 * u, by - 5 * u, barLen + 12 * u, barH + scaleFont * 2.1);
    ctx.strokeStyle = '#292923';
    ctx.lineWidth = Math.max(1.5, 1.8 * u);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + barLen, by);
    ctx.moveTo(bx, by - barH * 0.7);
    ctx.lineTo(bx, by + barH * 0.7);
    ctx.moveTo(bx + barLen, by - barH * 0.7);
    ctx.lineTo(bx + barLen, by + barH * 0.7);
    ctx.stroke();
    ctx.font = `600 ${scaleFont}px Georgia, "Times New Roman", serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#292923';
    ctx.fillText(`${metres} m`, bx, by + scaleFont * 0.95);
  }
}

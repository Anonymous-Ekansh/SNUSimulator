import * as THREE from 'three';
import type { CampusDataset, CampusFeature, Position2 } from '../data/types';
import {
  DetailInstancer,
  archedWindowGeometry,
  centroidOf,
  countGroup,
  createLandmarkMaterials,
  flatRings,
  mergeParts,
  pointInPolygon,
  unitBoxGeometry,
  type LandmarkMaterials,
} from './facadeKit';
import { buildCentralLibrary } from './centralLibrary';
import { buildHostelSystem, type HostelSpec } from './hostels';
import { buildCampusArchetypes, type BlockSpec } from './archetypes';
import type { PolygonRings } from '../world/geometry';
import type { MaterialLibrary } from '../environment/materials';
import type { LandscapeRequests } from '../environment/requests';
import type { CourtyardAnchor } from '../environment/props';

export interface LandmarkResult {
  group: THREE.Group;
  replacedIds: Set<string>;
  triangles: number;
  calls: number;
  materials: LandmarkMaterials;
  courtyards: CourtyardAnchor[];
}

function asPolygons(feature: CampusFeature): PolygonRings[] {
  const geometry = feature.properties.local_geometry;
  if (geometry.type === 'Polygon') return [geometry.coordinates as PolygonRings];
  if (geometry.type === 'MultiPolygon') return geometry.coordinates as PolygonRings[];
  return [];
}

function centroidOfFeature(feature: CampusFeature): Position2 {
  const stored = feature.properties.centroid_local_xz_m;
  if (stored) return stored;
  const rings = asPolygons(feature)[0];
  return rings ? centroidOf(rings[0]) : [0, 0];
}

function numberTag(value?: string): number | null {
  if (!value) return null;
  const match = value.match(/[\d.]+/);
  return match ? Number(match[0]) : null;
}

/** Pick a clear lawn spot inside a cluster of hostels for the shared courtyard. */
function findCourtyard(centroids: Position2[], rings: Position2[][]): { centre: Position2; radius: number } | null {
  const cx = centroids.reduce((s, p) => s + p[0], 0) / centroids.length;
  const cz = centroids.reduce((s, p) => s + p[1], 0) / centroids.length;
  const clearAt = (p: Position2, clearance: number): boolean => rings.every((ring) => {
    if (pointInPolygon(p, ring)) return false;
    let min = Infinity;
    for (let i = 0; i < ring.length - 1; i += 1) {
      const [ax, az] = ring[i];
      const [bx, bz] = ring[i + 1];
      const dx = bx - ax;
      const dz = bz - az;
      const len2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / len2));
      min = Math.min(min, Math.hypot(p[0] - (ax + dx * t), p[1] - (az + dz * t)));
    }
    return min >= clearance;
  });
  if (clearAt([cx, cz], 13)) return { centre: [cx, cz], radius: 14 };
  let best: { p: Position2; d: number } | null = null;
  for (let dx = -36; dx <= 36; dx += 12) {
    for (let dz = -36; dz <= 36; dz += 12) {
      const p: Position2 = [cx + dx, cz + dz];
      if (!clearAt(p, 9)) continue;
      const dist = Math.hypot(dx, dz);
      if (!best || dist < best.d) best = { p, d: dist };
    }
  }
  return best ? { centre: best.p, radius: 11 } : null;
}

export function buildLandmarks(
  dataset: CampusDataset,
  libraryMaterials: MaterialLibrary,
  requests: LandscapeRequests,
): LandmarkResult {
  const materials = createLandmarkMaterials(libraryMaterials);
  const group = new THREE.Group();
  group.name = 'landmarks';
  const replacedIds = new Set<string>();

  // Shared instanced details across every landmark system.
  const windows = new DetailInstancer(archedWindowGeometry(), materials.glassDark);
  const hedges = new DetailInstancer(unitBoxGeometry(), materials.hedge);

  const buildings = dataset.features.filter(
    (f) => f.properties.class === 'building' && asPolygons(f).length > 0,
  );

  // --- Central Library ---
  const libraryFeature = buildings.find((f) => f.properties.name === 'Central Library');
  if (libraryFeature) {
    const ring = asPolygons(libraryFeature)[0][0];
    const library = buildCentralLibrary(ring, materials, requests);
    group.add(library.group);
    replacedIds.add(libraryFeature.id);
  }

  // --- Hostel clusters: named OSM hostels plus unnamed dormitory footprints ---
  const dormitoryFeatures = buildings.filter((f) => {
    if (replacedIds.has(f.id)) return false;
    const tags = f.properties.tags;
    return tags.building === 'dormitory' || /^Hostel\b/i.test(f.properties.name ?? '');
  });

  const clusters: { features: CampusFeature[]; anchor: Position2 }[] = [];
  const hostelsByCluster = new Map<string, CampusFeature[]>();
  const unnamedDorms: CampusFeature[] = [];
  for (const feature of dormitoryFeatures) {
    const match = (feature.properties.name ?? '').match(/^Hostel\s+(\d)/i);
    if (match) {
      const key = match[1];
      const list = hostelsByCluster.get(key) ?? [];
      list.push(feature);
      hostelsByCluster.set(key, list);
    } else {
      unnamedDorms.push(feature);
    }
  }
  // Group unnamed dormitories (hostel clusters 4-6) by proximity (< 85 m).
  const unnamedGroups: CampusFeature[][] = [];
  for (const feature of unnamedDorms) {
    const c = centroidOfFeature(feature);
    const groupHit = unnamedGroups.find((g) => g.some((o) => {
      const oc = centroidOfFeature(o);
      return Math.hypot(oc[0] - c[0], oc[1] - c[1]) < 85;
    }));
    if (groupHit) groupHit.push(feature);
    else unnamedGroups.push([feature]);
  }
  for (const groupFeatures of hostelsByCluster.values()) clusters.push({ features: groupFeatures, anchor: [0, 0] });
  for (const groupFeatures of unnamedGroups) if (groupFeatures.length >= 2) clusters.push({ features: groupFeatures, anchor: [0, 0] });

  // Resolve courtyard anchor per cluster.
  for (const cluster of clusters) {
    const centroids = cluster.features.map(centroidOfFeature);
    const rings = cluster.features.map((f) => asPolygons(f)[0][0]);
    const courtyard = findCourtyard(centroids, rings);
    if (courtyard) cluster.anchor = courtyard.centre;
    else cluster.anchor = [centroids.reduce((s, p) => s + p[0], 0) / centroids.length, centroids.reduce((s, p) => s + p[1], 0) / centroids.length];
  }

  const hostelSpecs: HostelSpec[] = [];
  const hostelAnchor = new Map<string, Position2>();
  for (const cluster of clusters) {
    for (const feature of cluster.features) hostelAnchor.set(feature.id, cluster.anchor);
  }
  for (const feature of dormitoryFeatures) {
    const levelsFromTag = numberTag(feature.properties.tags['building:levels']);
    const isNamed = /^Hostel\b/i.test(feature.properties.name ?? '');
    // Named OSM hostels carry explicit 6-level tags. Unnamed footprints lack levels;
    // 6 is the documented photographed campus hostel type and is classified as estimated.
    const levels = levelsFromTag ?? 6;
    hostelSpecs.push({
      featureId: feature.id,
      name: feature.properties.name,
      ring: asPolygons(feature)[0][0],
      levels,
      anchor: hostelAnchor.get(feature.id),
      styleKey: isNamed ? 'verified-6-storey' : 'estimated-6-storey',
    });
  }

  // Shared hostel courtyard lawns, paths and hedges.
  const courtyardParts: { lawn: THREE.BufferGeometry[]; path: THREE.BufferGeometry[] } = { lawn: [], path: [] };
  const courtyardAnchors: CourtyardAnchor[] = [];
  for (const cluster of clusters) {
    const centroids = cluster.features.map(centroidOfFeature);
    const rings = cluster.features.map((f) => asPolygons(f)[0][0]);
    const courtyard = findCourtyard(centroids, rings);
    if (!courtyard) continue;
    const { centre, radius } = courtyard;
    courtyardAnchors.push({ centre, radius });
    // Lawn disc approximated as a 20-sided ring.
    const lawnRing: Position2[] = [];
    for (let i = 0; i <= 20; i += 1) {
      const a = (i / 20) * Math.PI * 2;
      lawnRing.push([centre[0] + Math.cos(a) * radius, centre[1] + Math.sin(a) * radius]);
    }
    courtyardParts.lawn.push(flatRings([lawnRing], 0.19));
    // Paved perimeter walkway around the open lawn (annulus between two 20-sided rings).
    const outerRing: Position2[] = [];
    const innerRing: Position2[] = [];
    for (let i = 0; i <= 20; i += 1) {
      const a = (i / 20) * Math.PI * 2;
      outerRing.push([centre[0] + Math.cos(a) * (radius + 4.2), centre[1] + Math.sin(a) * (radius + 4.2)]);
      // Inner ring wound opposite so it becomes a hole in the ShapeGeometry.
      const b = -((i / 20) * Math.PI * 2);
      innerRing.push([centre[0] + Math.cos(b) * (radius + 0.2), centre[1] + Math.sin(b) * (radius + 0.2)]);
    }
    courtyardParts.path.push(flatRings([outerRing, innerRing], 0.25));
    // Clipped hedge segments along the outer edge of the lawn, leaving openings open.
    const hedgeRadius = radius + 1.5;
    const segments = 16;
    for (let i = 0; i < segments; i += 1) {
      if (i === 0 || i === 4 || i === 8 || i === 12) continue;
      const a = (i / segments) * Math.PI * 2;
      const hx = centre[0] + Math.cos(a) * hedgeRadius;
      const hz = centre[1] + Math.sin(a) * hedgeRadius;
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(hx, 0.72, hz),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a + Math.PI / 2),
        new THREE.Vector3(4.6, 0.85, 1.0),
      );
      hedges.add(m);
    }
  }

  const hostels = buildHostelSystem(hostelSpecs, materials, windows, hedges);
  group.add(hostels.group);
  hostels.replacedIds.forEach((id) => replacedIds.add(id));

  // --- Academic, administrative, dining and sports archetypes ---
  const blockSpecs: BlockSpec[] = [];
  const academicNames = new Set(['Block A', 'Block B', 'Block C', 'Block D']);
  for (const feature of buildings) {
    if (replacedIds.has(feature.id)) continue;
    const name = feature.properties.name ?? '';
    const tags = feature.properties.tags;
    const levels = numberTag(tags['building:levels']);
    const ring = asPolygons(feature)[0][0];
    if (academicNames.has(name)) {
      blockSpecs.push({ featureId: feature.id, name, ring, levels: levels ?? 4, anchor: [0, 0], style: 'academic' });
    } else if (name === 'Management Block') {
      blockSpecs.push({ featureId: feature.id, name, ring, levels: levels ?? 4, anchor: [0, 0], style: 'management' });
    } else if (name === 'Research Annexe') {
      blockSpecs.push({ featureId: feature.id, name, ring, levels: levels ?? 3, anchor: [0, 0], style: 'annexe' });
    } else if (/^Dining Hall/i.test(name) && tags.building === 'yes') {
      blockSpecs.push({ featureId: feature.id, name, ring, levels: levels ?? 2, anchor: [0, 0], style: 'dining' });
    } else if (name === 'Indoor Sports Complex') {
      blockSpecs.push({ featureId: feature.id, name, ring, levels: 1, anchor: [0, 0], style: 'isc' });
    } else if (tags.building === 'university' && asPolygons(feature)[0] && feature.properties.area_m2 && feature.properties.area_m2 > 800 && !name) {
      // Large unnamed university footprints near the academic core share the academic archetype.
      blockSpecs.push({ featureId: feature.id, name: null, ring, levels: levels ?? 3, anchor: [0, 0], style: 'academic' });
    } else if (tags.building === 'yes' && !name && feature.properties.area_m2 && feature.properties.area_m2 > 1300) {
      // Large unnamed service/dining footprints: classify as estimated institutional or pavilion masses.
      const isPavilion = feature.properties.area_m2 > 2200;
      blockSpecs.push({
        featureId: feature.id, name: null, ring,
        levels: levels ?? (isPavilion ? 2 : 3),
        anchor: [0, 0],
        style: isPavilion ? 'dining' : 'academic',
      });
    }
  }
  const archetypes = buildCampusArchetypes(blockSpecs, materials, windows);
  group.add(archetypes.group);
  archetypes.replacedIds.forEach((id) => replacedIds.add(id));

  // Courtyard landscape batch.
  const landscape = new THREE.Group();
  landscape.name = 'hostel-courtyards';
  if (courtyardParts.lawn.length > 0) {
    const lawn = new THREE.Mesh(mergeParts(courtyardParts.lawn), materials.lawn);
    lawn.receiveShadow = true;
    landscape.add(lawn);
  }
  if (courtyardParts.path.length > 0) {
    const path = new THREE.Mesh(mergeParts(courtyardParts.path), materials.paving);
    path.receiveShadow = true;
    landscape.add(path);
  }
  group.add(landscape);

  // Build shared instanced meshes.
  const windowMesh = windows.build('landmark-windows');
  if (windowMesh) group.add(windowMesh);
  const hedgeMesh = hedges.build('landmark-hedges');
  if (hedgeMesh) group.add(hedgeMesh);

  const counts = countGroup(group);
  return {
    group,
    replacedIds,
    triangles: counts.triangles,
    calls: counts.calls,
    materials,
    courtyards: courtyardAnchors,
  };
}

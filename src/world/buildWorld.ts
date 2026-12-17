import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CampusDataset, CampusFeature, Position2, WorldBounds } from '../data/types';
import { CampusCollisionIndex } from './collision';
import { CHUNK_SIZE_METRES, PALETTE } from './constants';
import { buildLandmarks } from '../landmarks';
import {
  extrudedPolygonGeometry,
  flatPolygonGeometry,
  lineRibbonGeometries,
  polygonArea,
  ringCentroid,
  type PolygonRings,
} from './geometry';

type HeightConfidence = 'measured' | 'levels' | 'estimated';

export interface WorldStats {
  features: number;
  buildings: number;
  buildingChunks: number;
  roads: number;
  paths: number;
  uncertainHeights: number;
  landmarkTriangles: number;
  landmarkCalls: number;
  replacedBuildings: number;
  terrain: 'flat-placeholder';
  chunkSizeMetres: number;
  bounds: WorldBounds;
}

export interface WorldResult {
  root: THREE.Group;
  collision: CampusCollisionIndex;
  stats: WorldStats;
  bounds: WorldBounds;
  uncertainLayer: THREE.Group;
}

interface HeightResult { height: number; confidence: HeightConfidence }

const numberFromTag = (value?: string): number | null => {
  if (!value) return null;
  const match = value.match(/[\d.]+/);
  return match ? Number(match[0]) : null;
};

function buildingHeight(feature: CampusFeature, area: number): HeightResult {
  const measured = numberFromTag(feature.properties.tags.height);
  if (measured && measured > 2) return { height: measured, confidence: 'measured' };
  const levels = numberFromTag(feature.properties.tags['building:levels']);
  if (levels && levels > 0) return { height: levels * 3.6 + 1.5, confidence: 'levels' };
  const kind = feature.properties.tags.building;
  if (['shed', 'kiosk', 'carport', 'roof'].includes(kind)) return { height: 3.5, confidence: 'estimated' };
  if (['garage', 'warehouse', 'industrial'].includes(kind)) return { height: 9, confidence: 'estimated' };
  return { height: Math.min(9 + Math.sqrt(area) / 6, 19), confidence: 'estimated' };
}

function asPolygons(feature: CampusFeature): PolygonRings[] {
  const geometry = feature.properties.local_geometry;
  if (geometry.type === 'Polygon') return [geometry.coordinates as PolygonRings];
  if (geometry.type === 'MultiPolygon') return geometry.coordinates as PolygonRings[];
  return [];
}

function asLine(feature: CampusFeature): Position2[] {
  return feature.properties.local_geometry.type === 'LineString'
    ? (feature.properties.local_geometry.coordinates as Position2[])
    : [];
}

function chunkKey(point: Position2): string {
  return `${Math.floor(point[0] / CHUNK_SIZE_METRES)},${Math.floor(point[1] / CHUNK_SIZE_METRES)}`;
}

function mergeOrSingle(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (geometries.length === 0) return null;
  // Base-world materials are untextured. Removing optional UV channels keeps
  // line ribbons and polygon surfaces attribute-compatible for chunk merging.
  geometries.forEach((geometry) => {
    geometry.deleteAttribute('uv');
    geometry.deleteAttribute('uv1');
  });
  if (geometries.length === 1) return geometries[0];
  return mergeGeometries(geometries, false);
}

function material(color: number, roughness = 1): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, side: THREE.DoubleSide });
}

function featureWidth(feature: CampusFeature): number {
  const explicit = numberFromTag(feature.properties.tags.width);
  if (explicit) return Math.min(20, explicit);
  const highway = feature.properties.tags.highway;
  const lanes = numberFromTag(feature.properties.tags.lanes);
  if (lanes) return Math.min(18, lanes * 3.2 + 1.2);
  if (feature.properties.class === 'path') return highway === 'pedestrian' ? 4.5 : highway === 'steps' ? 2.2 : 2.8;
  if (highway === 'primary' || highway === 'trunk') return 11;
  if (highway === 'secondary' || highway === 'tertiary') return 8;
  if (highway === 'service') return 5;
  return 6.5;
}

function computeBounds(dataset: CampusDataset): WorldBounds {
  const boundary = dataset.features.find((feature) => feature.properties.class === 'campus_boundary');
  const polygons = boundary ? asPolygons(boundary) : [];
  const points = polygons.flat(2);
  return points.reduce<WorldBounds>(
    (bounds, [x, z]) => ({
      minX: Math.min(bounds.minX, x), maxX: Math.max(bounds.maxX, x),
      minZ: Math.min(bounds.minZ, z), maxZ: Math.max(bounds.maxZ, z),
    }),
    { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity },
  );
}

function addFarmland(root: THREE.Group): void {
  const layer = new THREE.Group();
  layer.name = 'surrounding-farmland-schematic';
  const colours = [0xb4a978, 0x9fa66f, 0xc0b589, 0x8f9b67];
  const buckets: THREE.BufferGeometry[][] = colours.map(() => []);
  const span = 3_200;
  const cell = 240;
  const soilGeometry = new THREE.PlaneGeometry(span, span);
  soilGeometry.rotateX(-Math.PI / 2);
  soilGeometry.translate(0, -2, 0);
  layer.add(new THREE.Mesh(soilGeometry, material(0x9f9b72)));
  for (let z = -span / 2; z < span / 2; z += cell) {
    for (let x = -span / 2; x < span / 2; x += cell) {
      const width = cell - 7;
      const depth = cell - 7;
      const geometry = new THREE.PlaneGeometry(width, depth);
      geometry.rotateX(-Math.PI / 2);
      geometry.translate(x + cell / 2, -1, z + cell / 2);
      const colourIndex = Math.abs(Math.floor(x / cell) + Math.floor(z / cell) * 3) % colours.length;
      buckets[colourIndex].push(geometry);
    }
  }
  buckets.forEach((geometries, index) => {
    const geometry = mergeOrSingle(geometries);
    if (geometry) layer.add(new THREE.Mesh(geometry, material(colours[index])));
  });
  root.add(layer);
}

function addLandCover(root: THREE.Group, dataset: CampusDataset): void {
  const layer = new THREE.Group();
  layer.name = 'land-cover';
  const buckets = new Map<string, { color: number; geometries: THREE.BufferGeometry[] }>();
  const push = (key: string, color: number, geometry: THREE.BufferGeometry) => {
    const bucket = buckets.get(key) ?? { color, geometries: [] };
    bucket.geometries.push(geometry);
    buckets.set(key, bucket);
  };
  let vegetationIndex = 0;
  for (const feature of dataset.features) {
    const polygons = asPolygons(feature);
    if (feature.properties.class === 'campus_boundary') {
      polygons.forEach((rings) => push('campus', PALETTE.campus, flatPolygonGeometry(rings, 0)));
    } else if (feature.properties.class === 'vegetation') {
      const dense = ['wood', 'forest', 'scrub'].includes(feature.properties.tags.natural ?? feature.properties.tags.landuse);
      const elevation = 0.1 + vegetationIndex * 0.001;
      vegetationIndex += 1;
      polygons.forEach((rings) => push(dense ? 'dense' : 'lawn', dense ? PALETTE.denseGreen : PALETTE.lawn, flatPolygonGeometry(rings, elevation)));
    } else if (feature.properties.class === 'sports') {
      const isTrack = feature.properties.tags.leisure === 'track' || feature.properties.tags.sport === 'athletics';
      polygons.forEach((rings) => push(isTrack ? 'track' : 'pitch', isTrack ? PALETTE.track : PALETTE.pitch, flatPolygonGeometry(rings, 0.13)));
    } else if (feature.properties.class === 'water') {
      polygons.forEach((rings) => push('water', PALETTE.water, flatPolygonGeometry(rings, 0.16)));
    } else if (feature.properties.class === 'amenity' && polygons.length > 0) {
      const isParking = feature.properties.tags.amenity === 'parking';
      polygons.forEach((rings) => push(
        isParking ? 'parking' : 'amphitheatre',
        isParking ? 0x777b76 : 0xb18a70,
        flatPolygonGeometry(rings, 0.15),
      ));
    }
  }
  for (const [name, bucket] of buckets) {
    const geometry = mergeOrSingle(bucket.geometries);
    if (!geometry) continue;
    const meshMaterial = material(bucket.color, name === 'water' ? 0.55 : 1);
    if (name === 'water') meshMaterial.metalness = 0.05;
    const mesh = new THREE.Mesh(geometry, meshMaterial);
    mesh.name = name;
    mesh.renderOrder = name === 'campus' ? 0 : 1;
    if (name !== 'campus') meshMaterial.depthWrite = false;
    mesh.receiveShadow = name !== 'water';
    layer.add(mesh);
  }
  root.add(layer);
}

function addTransport(root: THREE.Group, dataset: CampusDataset): { roads: number; paths: number } {
  const layer = new THREE.Group();
  layer.name = 'transport';
  const roadBuckets = new Map<string, THREE.BufferGeometry[]>();
  let roads = 0;
  let paths = 0;
  for (const feature of dataset.features) {
    if (feature.properties.class !== 'road' && feature.properties.class !== 'path') continue;
    const points = asLine(feature);
    const polygons = asPolygons(feature);
    if (points.length < 2 && polygons.length === 0) continue;
    feature.properties.class === 'road' ? roads++ : paths++;
    const elevation = feature.properties.class === 'road' ? 0.2 : 0.22;
    const geometries = points.length >= 2 ? lineRibbonGeometries(points, featureWidth(feature), elevation) : [];
    polygons.forEach((rings) => geometries.push(flatPolygonGeometry(rings, elevation)));
    for (const geometry of geometries) {
      geometry.computeBoundingBox();
      const box = geometry.boundingBox!;
      const key = `${feature.properties.class}:${chunkKey([(box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2])}`;
      const bucket = roadBuckets.get(key) ?? [];
      bucket.push(geometry);
      roadBuckets.set(key, bucket);
    }
  }
  for (const [key, geometries] of roadBuckets) {
    const geometry = mergeOrSingle(geometries);
    if (!geometry) continue;
    const isRoad = key.startsWith('road:');
    const mesh = new THREE.Mesh(geometry, material(isRoad ? PALETTE.road : PALETTE.path));
    mesh.name = key;
    mesh.renderOrder = 2;
    mesh.receiveShadow = true;
    layer.add(mesh);
  }
  root.add(layer);
  return { roads, paths };
}

function addBuildings(root: THREE.Group, dataset: CampusDataset, collision: CampusCollisionIndex, replacedIds: Set<string>): { chunks: number; buildings: number; uncertain: number; uncertainLayer: THREE.Group; replaced: number } {
  const layer = new THREE.Group();
  layer.name = 'buildings-chunked-225m';
  const uncertainLayer = new THREE.Group();
  uncertainLayer.name = 'uncertain-height-overlay';
  const buckets = new Map<string, THREE.BufferGeometry[]>();
  const uncertainOutlines: THREE.BufferGeometry[] = [];
  let buildings = 0;
  let uncertain = 0;
  let replaced = 0;
  for (const feature of dataset.features) {
    if (feature.properties.class !== 'building') continue;
    for (const rings of asPolygons(feature)) {
      if (rings.length === 0 || rings[0].length < 4) continue;
      const area = feature.properties.area_m2 ?? polygonArea(rings[0]);
      const heightResult = buildingHeight(feature, area);
      const centroid = feature.properties.centroid_local_xz_m ?? ringCentroid(rings[0]);
      collision.add({ id: feature.id, name: feature.properties.name, height: heightResult.height, rings }, centroid);
      buildings += 1;
      if (replacedIds.has(feature.id)) {
        replaced += 1;
        continue;
      }
      const key = `${heightResult.confidence}:${chunkKey(centroid)}`;
      const geometry = extrudedPolygonGeometry(rings, heightResult.height);
      const bucket = buckets.get(key) ?? [];
      bucket.push(geometry);
      buckets.set(key, bucket);
      if (heightResult.confidence === 'estimated') {
        uncertain += 1;
        uncertainOutlines.push(flatPolygonGeometry(rings, heightResult.height + 0.08));
      }
    }
  }
  for (const [key, geometries] of buckets) {
    const geometry = mergeOrSingle(geometries);
    if (!geometry) continue;
    const confidence = key.split(':')[0] as HeightConfidence;
    const mesh = new THREE.Mesh(
      geometry,
      material(confidence === 'measured' ? PALETTE.wallMeasured : confidence === 'levels' ? PALETTE.wall : PALETTE.uncertain, 0.92),
    );
    mesh.name = `building-${key}`;
    mesh.renderOrder = 3;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    layer.add(mesh);
  }
  const outlineGeometry = mergeOrSingle(uncertainOutlines);
  if (outlineGeometry) {
    const outline = new THREE.Mesh(outlineGeometry, new THREE.MeshBasicMaterial({ color: 0xffd37c, side: THREE.DoubleSide }));
    uncertainLayer.add(outline);
  }
  root.add(layer, uncertainLayer);
  return { chunks: buckets.size, buildings, uncertain, uncertainLayer, replaced };
}

export function buildWorld(dataset: CampusDataset): WorldResult {
  const root = new THREE.Group();
  root.name = 'snu-base-world';
  const bounds = computeBounds(dataset);
  const collision = new CampusCollisionIndex();
  addFarmland(root);
  addLandCover(root, dataset);
  const transport = addTransport(root, dataset);
  const landmarks = buildLandmarks(dataset);
  root.add(landmarks.group);
  const buildingResult = addBuildings(root, dataset, collision, landmarks.replacedIds);
  return {
    root,
    collision,
    bounds,
    uncertainLayer: buildingResult.uncertainLayer,
    stats: {
      features: dataset.features.length,
      buildings: buildingResult.buildings,
      buildingChunks: buildingResult.chunks,
      roads: transport.roads,
      paths: transport.paths,
      uncertainHeights: buildingResult.uncertain,
      landmarkTriangles: landmarks.triangles,
      landmarkCalls: landmarks.calls,
      replacedBuildings: buildingResult.replaced,
      terrain: 'flat-placeholder',
      chunkSizeMetres: CHUNK_SIZE_METRES,
      bounds,
    },
  };
}

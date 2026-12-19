import * as THREE from 'three';
import type { CampusDataset, CampusFeature, Position2, WorldBounds } from '../data/types';
import { CampusCollisionIndex } from './collision';
import { CHUNK_SIZE_METRES } from './constants';
import { buildLandmarks } from '../landmarks';
import { createLandscapeRequests } from '../environment/requests';
import { buildEnvironment, type EnvironmentHandle } from '../environment';
import { createMaterialLibrary, mergeGroundWithWorldUv, mergeWithUv, type MaterialLibrary } from '../environment/materials';
import { defaultQuality } from '../environment/quality';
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
  trees: number;
  landscapeTriangles: number;
  landscapeCalls: number;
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
  materials: MaterialLibrary;
  environment: EnvironmentHandle;
  entrances: ReturnType<typeof createLandscapeRequests>['entrances'];
  libraryEntrance?: { x: number; z: number; yaw: number };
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

/**
 * Roads and footways are merged globally into three textured meshes (asphalt and
 * brick paving). This keeps the transport layer to three draw calls instead of
 * one per 225 m chunk and preserves continuous world-space paving UVs.
 */
function addTransport(
  root: THREE.Group,
  dataset: CampusDataset,
  materials: MaterialLibrary,
): { roads: number; paths: number } {
  const layer = new THREE.Group();
  layer.name = 'transport';
  const roadParts: THREE.BufferGeometry[] = [];
  const edges: THREE.BufferGeometry[] = [];
  const pathParts: THREE.BufferGeometry[] = [];
  let roads = 0;
  let paths = 0;
  for (const feature of dataset.features) {
    if (feature.properties.class !== 'road' && feature.properties.class !== 'path') continue;
    const points = asLine(feature);
    const polygons = asPolygons(feature);
    if (points.length < 2 && polygons.length === 0) continue;
    const isRoad = feature.properties.class === 'road';
    if (isRoad) roads += 1; else paths += 1;
    const elevation = isRoad ? 0.17 : 0.215;
    if (points.length >= 2) edges.push(...lineRibbonGeometries(points, featureWidth(feature) + (isRoad ? .44 : .24), .13));
    const geometries = points.length >= 2 ? lineRibbonGeometries(points, featureWidth(feature), elevation) : [];
    polygons.forEach((rings) => geometries.push(flatPolygonGeometry(rings, elevation)));
    (isRoad ? roadParts : pathParts).push(...geometries);
  }
  if (edges.length) {
    const edging = new THREE.Mesh(mergeGroundWithWorldUv(edges), materials.paving);
    edging.name = 'transport-edging';
    edging.receiveShadow = true;
    layer.add(edging);
  }
  if (roadParts.length > 0) {
    const roadMesh = new THREE.Mesh(mergeGroundWithWorldUv(roadParts), materials.asphalt);
    roadMesh.name = 'roads-asphalt';
    roadMesh.receiveShadow = true;
    layer.add(roadMesh);
  }
  if (pathParts.length > 0) {
    const pathMesh = new THREE.Mesh(mergeGroundWithWorldUv(pathParts), materials.brickPaving);
    pathMesh.name = 'paths-brick-paving';
    pathMesh.receiveShadow = true;
    layer.add(pathMesh);
  }
  root.add(layer);
  return { roads, paths };
}

function addBuildings(
  root: THREE.Group,
  dataset: CampusDataset,
  collision: CampusCollisionIndex,
  replacedIds: Set<string>,
  materials: MaterialLibrary,
): { chunks: number; buildings: number; uncertain: number; uncertainLayer: THREE.Group; replaced: number } {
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
    const geometry = mergeWithUv(geometries);
    const confidence = key.split(':')[0] as HeightConfidence;
    // Realistic cream render for every ordinary mass; estimated heights keep a
    // slightly warmer tone and remain flagged by the (hidden by default) overlay.
    const wallMaterial = confidence === 'estimated' ? materials.buildingWallWarm : materials.buildingWall;
    const mesh = new THREE.Mesh(geometry, wallMaterial);
    mesh.name = `building-${key}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    layer.add(mesh);
  }
  const outlineGeometry = mergeWithUv(uncertainOutlines);
  if (outlineGeometry) {
    const outline = new THREE.Mesh(outlineGeometry, new THREE.MeshBasicMaterial({ color: 0xffd37c, side: THREE.DoubleSide }));
    outline.name = 'uncertain-height-outlines';
    uncertainLayer.add(outline);
  }
  uncertainLayer.visible = false;
  root.add(layer, uncertainLayer);
  return { chunks: buckets.size, buildings, uncertain, uncertainLayer, replaced };
}

/** Triangles and draw calls that the environment will draw, respecting live instance counts. */
function countVisible(group: THREE.Group): { triangles: number; calls: number } {
  let triangles = 0;
  let calls = 0;
  group.traverseVisible((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const instanced = mesh as THREE.InstancedMesh;
    if (instanced.isInstancedMesh && instanced.count === 0) return;
    calls += 1;
    const geometry = mesh.geometry;
    const perInstance = (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
    triangles += perInstance * (instanced.isInstancedMesh ? instanced.count : 1);
  });
  return { triangles: Math.round(triangles), calls };
}

export function buildWorld(dataset: CampusDataset): WorldResult {
  const root = new THREE.Group();
  root.name = 'snu-campus';
  const bounds = computeBounds(dataset);
  const collision = new CampusCollisionIndex();
  const materials = createMaterialLibrary();
  const requests = createLandscapeRequests();

  // Landmarks register photo-based tree, lamp, bench and sign positions first.
  const landmarks = buildLandmarks(dataset, materials, requests);
  // Environment builds the ground, water, sports surfaces, vegetation and props.
  const environment = buildEnvironment(dataset, materials, {
    playgroundRequests: requests,
    courtyards: landmarks.courtyards,
    quality: defaultQuality(),
  });
  root.add(environment.group);
  root.add(landmarks.group);

  const transport = addTransport(root, dataset, materials);
  const buildingResult = addBuildings(root, dataset, collision, landmarks.replacedIds, materials);
  const landscapeCounts = countVisible(environment.group);

  return {
    root,
    collision,
    bounds,
    uncertainLayer: buildingResult.uncertainLayer,
    materials,
    environment,
    entrances: requests.entrances,
    libraryEntrance: landmarks.libraryEntrance,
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
      trees: environment.stats.plantedTrees,
      landscapeTriangles: landscapeCounts.triangles,
      landscapeCalls: landscapeCounts.calls,
      terrain: 'flat-placeholder',
      chunkSizeMetres: CHUNK_SIZE_METRES,
      bounds,
    },
  };
}

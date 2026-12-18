import { applyFinishes } from './finishes';
import { MobileView } from './mobileView';
import { prepareLawns } from './planting';
import { Amphitheatre, buildAmphitheatre } from '../landmarks/amphitheatre';
import { BOX_CRICKET } from '../data/estimatedPlaces';
import * as THREE from 'three';
import type { CampusDataset } from '../data/types';
import type { MaterialLibrary } from './materials';
import { buildGround, type GroundSystem } from './ground';
import { buildProps, type CourtyardAnchor, type ObstacleCircle, type PropsSystem } from './props';
import { mobileGPU, QUALITY_PRESETS, type QualityLevel } from './quality';
import type { LandscapeRequests } from './requests';
import { LandscapeIndex, mulberry32 } from './spatial';
import { createTreeSystem, planTrees, type ExclusionZone, type TreeSystem } from './trees';

export interface EnvironmentStats {
  plantedTrees: number;
  treeCounts: Record<string, number>;
  hedges: number;
  shrubs: number;
  reeds: number;
  benches: number;
  lamps: number;
  signs: number;
  grassTufts: number;
  grassCapacity: number;
  farmlandFields: number;
  sportFeatures: number;
  waterBodies: number;
  quality: QualityLevel;
}

export interface EnvironmentHandle {
  group: THREE.Group;
  stats: EnvironmentStats;
  index: LandscapeIndex;
  amphitheatre?: Amphitheatre;
  trees: TreeSystem;
  props: PropsSystem;
  ground: GroundSystem;
  /** Trunk, lamp, bench and sign obstacles for player collision. */
  obstacles: ObstacleCircle[];
  seats: LandscapeRequests['seats'];
  pergolas: LandscapeRequests['pergolaClearances'];
  setQuality(level: QualityLevel): void;
  getQuality(): QualityLevel;
  update(camera: THREE.PerspectiveCamera, dt: number): void;
}

export interface EnvironmentBuildOptions {
  playgroundRequests: LandscapeRequests;
  courtyards: CourtyardAnchor[];
  quality: QualityLevel;
}

const LIBRARY_EXCLUSION_RADIUS = 62;

export function buildEnvironment(
  dataset: CampusDataset,
  materials: MaterialLibrary,
  options: EnvironmentBuildOptions,
): EnvironmentHandle {
  const group = new THREE.Group();
  group.name = 'environment';
  const index = new LandscapeIndex(dataset);
  const requests = options.playgroundRequests;
  const site=applyFinishes(materials,index);
  const rand = mulberry32(48151623);

  // Ground first: it adds schematic farmland tree lines to the request list.
  const ground = buildGround(dataset, index, materials, requests);

  const venue = index.amphitheatres.find((shape) => shape.id === 'way/1444743649');
  const amphitheatre = venue && new Amphitheatre(venue, index);
  if (amphitheatre && venue) {
    index.amphitheatres[index.amphitheatres.indexOf(venue)] = amphitheatre.shape;
    group.add(buildAmphitheatre(amphitheatre, materials.vertexProps, requests));
  }

  // Courtyard shade trees, set just outside each paved courtyard walkway.
  for (const courtyard of options.courtyards) {
    const { centre, radius } = courtyard;
    let placed = 0;
    for (let k = 0; k < 8; k += 1) {
      const angle = (k + 0.5) * (Math.PI / 4);
      let x = 0; let z = 0; let ok = false;
      // Try a slightly wider ring when a building wing crowds the walkway edge.
      for (const r of [radius + 5.2, radius + 6.2, radius + 7.2]) {
        const px = centre[0] + Math.cos(angle) * r;
        const pz = centre[1] + Math.sin(angle) * r;
        if (index.pathClearance(px, pz, false) < 0.4) continue;
        if (index.pathClearance(px, pz, true) < 1.2) continue;
        if (index.nearestPolyDistance(index.buildings, px, pz, 1.2) <= 1.2) continue;
        if (index.nearestPolyDistance(index.water, px, pz, 1.2) <= 1.2) continue;
        x = px; z = pz; ok = true;
        break;
      }
      if (!ok) continue;
      if (placed < 6) {
        const height = 6.0 + rand() * 1.6;
        requests.trees.push({
          x, z, height, species: 'broadleaf', crownScale: height * 0.68, importance: 10,
        });
        placed += 1;
      }
    }
    // A few smaller trees on the lawn edge, leaving the lawn centre open.
    if (placed < 5) {
      for (const angle of [Math.PI * 0.7, Math.PI * 1.3, Math.PI * 0.24]) {
        const r = radius * 0.82;
        const x = centre[0] + Math.cos(angle) * r;
        const z = centre[1] + Math.sin(angle) * r;
        const height = 5.2 + rand() * 1.2;
        requests.trees.push({
          x, z, height, species: 'broadleaf', crownScale: height * 0.68, importance: 10,
        });
      }
    }
  }

  const exclusions: ExclusionZone[] = [
    ...requests.pergolaClearances,
    { x: 0, z: 0, r: LIBRARY_EXCLUSION_RADIUS },
    ...options.courtyards.map((c) => ({ x: c.centre[0], z: c.centre[1], r: c.radius + 7.5 })),
  ];
  // Keep the same procedural seed outside the shifted net enclosure.
  const treePlan = planTrees(index, requests.trees, exclusions).filter(tree => {
    if (index.pointInAny(index.amphitheatres, tree.x, tree.z)) return false;
    const { center, dir, halfWidth, halfDepth } = BOX_CRICKET;
    const dx = tree.x - center[0], dz = tree.z - center[1];
    return Math.abs(dx * dir[0] + dz * dir[1]) > halfWidth + 1 ||
      Math.abs(dz * dir[0] - dx * dir[1]) > halfDepth + 1;
  });
  const view = mobileGPU() ? new MobileView() : undefined;
  const trees = createTreeSystem(treePlan, materials, prepareLawns(materials, index.bounds,site.texture),view);
  const props = buildProps(index, materials, requests, options.courtyards);

  const obstacles: ObstacleCircle[] = [...props.obstacles, ...requests.solids];
  for (const tree of treePlan) {
    const r = tree.species === 'broadleaf'
      ? Math.max(0.3, Math.min(0.55, tree.crownScale * 0.06))
      : tree.species === 'palm' ? 0.24 : 0.22;
    obstacles.push({ x: tree.x, z: tree.z, r });
  }

  group.add(ground.group, trees.group, props.group);

  let quality = options.quality;
  const stats: EnvironmentStats = {
    plantedTrees: treePlan.length,
    treeCounts: { ...trees.counts },
    get hedges() { return props.stats.hedges; },
    get shrubs() { return props.stats.shrubs; },
    get reeds() { return props.stats.reeds; },
    get benches() { return props.stats.benches; },
    get lamps() { return props.stats.lamps; },
    get signs() { return props.stats.signs; },
    get grassTufts() { return props.stats.grassTufts; },
    get grassCapacity() { return props.stats.grassCapacity; },
    farmlandFields: ground.stats.farmlandFields,
    sportFeatures: ground.stats.sportFeatures,
    waterBodies: ground.stats.waterBodies,
    get quality() { return quality; },
  };

  function setQuality(level: QualityLevel): void {
    quality = level;
    const preset = QUALITY_PRESETS[level];
    trees.setQuality(preset);
    props.setQuality(preset);
  }

  function update(camera: THREE.PerspectiveCamera, dt: number): void {
    view?.update(camera);
    ground.update(dt);
    trees.update(camera);
    props.update(camera,view);
  }

  setQuality(options.quality);

  return {
    group,
    stats,
    index,
    amphitheatre,
    pergolas: requests.pergolaClearances,
    trees,
    props,
    ground,
    obstacles,
    seats: requests.seats,
    setQuality,
    getQuality: () => quality,
    update,
  };
}

/** Placement hints emitted by landmark builders (estimated positions taken from photos). */
export interface TreeRequest {
  x: number;
  z: number;
  height: number;
  species?: 'broadleaf' | 'tall' | 'palm';
  crownScale?: number;
  flowering?: boolean;
  importance?: number;
}

export interface LampRequest {
  x: number;
  z: number;
}

export interface BenchRequest {
  x: number;
  z: number;
  yaw: number;
}

export interface SignRequest {
  x: number;
  z: number;
  yaw: number;
}

export interface Seat extends BenchRequest {
  height: number;
}

export interface Approach {
  x: number;
  z: number;
  yaw: number;
}

export function wallApproach(wall: { midpoint: [number, number]; yaw: number }): Approach {
  const {
    midpoint: [x, z],
    yaw,
  } = wall;
  return { x: x + 2 * Math.sin(yaw), z: z + 2 * Math.cos(yaw), yaw };
}

export interface LandscapeRequests {
  entrances: Map<string, Approach[]>;
  seats: Seat[];
  solids: { x: number; z: number; r: number }[];
  pergolaClearances: { x: number; z: number; r: number }[];
  trees: TreeRequest[];
  lamps: LampRequest[];
  benches: BenchRequest[];
  signs: SignRequest[];
}

export function createLandscapeRequests(): LandscapeRequests {
  return {
    entrances: new Map(),
    seats: [],
    solids: [],
    pergolaClearances: [],
    trees: [],
    lamps: [],
    benches: [],
    signs: [],
  };
}

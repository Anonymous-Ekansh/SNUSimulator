/**
 * Predefined public spawn points. Each point is an estimated, walkable spot
 * placed on a verified OSM path, courtyard or open sports lawn (see
 * research/gameplay-validation.md). The controller moves a spawn to the
 * nearest free spot when a tree, lamp or bench stands on the exact point.
 */
export interface SpawnPoint {
  id: string;
  name: string;
  description: string;
  x: number;
  z: number;
  /** Camera yaw in radians. Forward = (-sin(yaw), -cos(yaw)); 0 looks north. */
  yaw: number;
}

export const SPAWN_POINTS: SpawnPoint[] = [
  {
    id: 'library-forecourt',
    name: 'Central Library Forecourt',
    description: 'On the plaza walkway facing the columned entrance.',
    // OSM way 547223021 on the D Block approach, facing the selected bay.
    x: 57.28, z: -46.09, yaw: Math.atan2(57.28 - 36.425, -46.09 + 12.525),
  },
  {
    id: 'central-vista',
    name: 'Central Vista Walk',
    description: 'On the formal footway north of the library, looking back south.',
    x: -9.6, z: -73, yaw: Math.atan2(-9.6, -73),
  },
  {
    id: 'hostel-1-courtyard',
    name: 'Hostel 1 Courtyard',
    description: 'In the shared courtyard lawn between Hostels 1A, 1B and 1C.',
    x: -147.3, z: 60, yaw: 1.4,
  },
  {
    id: 'lake-shore',
    name: 'SNU Lake Shore',
    description: 'On the open west bank, facing the lake and its reeds.',
    x: 283, z: -46, yaw: -1.95,
  },
  {
    id: 'sports-courts',
    name: 'Sports Courts',
    description: 'Beside the basketball, badminton and squash courts.',
    x: -248, z: 76, yaw: 1.98,
  },
  {
    id: 'cricket-ground',
    name: 'Cricket Ground',
    description: 'On the outfield, facing the pitch area.',
    x: -130, z: -128, yaw: 0,
  },
  {
    id: 'academic-core',
    name: 'Academic Blocks',
    description: 'On the footway between Block C and the circular road.',
    x: 96, z: -140, yaw: -2.16,
  },
  {
    id: 'management-block',
    name: 'G Block',
    description: 'On the lawn approach facing G Block.',
    x: -8, z: -285, yaw: -0.157,
  },
];

export function findSpawn(id: string): SpawnPoint {
  return SPAWN_POINTS.find((spawn) => spawn.id === id) ?? SPAWN_POINTS[0];
}

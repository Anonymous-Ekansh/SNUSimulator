import type { Position2 } from './types';

/**
 * Estimated positions for places that have no mapped OSM footprint.
 *
 * Source: user report, 17 December 2026. The report describes relative
 * placement only (which buildings and grounds each place sits between or
 * beside); no surveyed coordinates, dimensions or footprints were supplied.
 * Centres, pad sizes and the gate width are therefore simple estimates that
 * follow those relationships and the mapped road or facade lines. They are
 * classified `estimated` and recorded in research/uncertainties.md.
 */
export interface EstimatedPad {
  id: string;
  center: Position2;
  /** Half-length along `dir`. */
  halfWidth: number;
  /** Half-depth across `dir`. */
  halfDepth: number;
  /** Unit direction of the long side in local x/z. */
  dir: Position2;
}

// The long frontage of G Block (way/1330195551) runs parallel to the service
// road south-west of it; both share this direction (x east, z south).
const G_BLOCK_FRONT_DIR: Position2 = [0.925, 0.379];

/**
 * Parking 3: in front of G Block, beside Auctus Supermarket and the Pharmacy.
 * The pad sits between the Auctus/Pharmacy corner and the Box Cricket turf.
 */
export const PARKING3: EstimatedPad = {
  id: 'est/parking-3',
  center: [-94, -292],
  halfWidth: 14,
  halfDepth: 8.5,
  dir: G_BLOCK_FRONT_DIR,
};

/**
 * Box Cricket: cricket turf directly in front of G Block. To its left (west)
 * is Parking 3; beyond that lies the Pharmacy / Auctus Supermarket area.
 */
export const BOX_CRICKET: EstimatedPad = {
  id: 'est/box-cricket',
  // Quarter turn requested by the user. Keep the road-facing right
  // corner fixed at its previous estimated setback (24 - 8.5 m).
  center: [39.45 - 8.5 * G_BLOCK_FRONT_DIR[0] - 30 * G_BLOCK_FRONT_DIR[1],
    -290.04 - 8.5 * G_BLOCK_FRONT_DIR[1] + 30 * G_BLOCK_FRONT_DIR[0]],
  halfWidth: 14.5,
  halfDepth: 8.5,
  dir: [-G_BLOCK_FRONT_DIR[1], G_BLOCK_FRONT_DIR[0]],
};

/**
 * Inner Gate: short green gate on the service road (way/547215916) between
 * the Cricket Ground side and Hostel 3A. The centre lies on the road segment
 * from (-277.0, -38.6) to (-280.9, -37.4); `dir` runs across the road.
 */
export const INNER_GATE = {
  id: 'est/inner-gate',
  center: [-279.6, -37.8] as Position2,
  /** Unit vector along the road at the gate. */
  tangent: [-0.955, 0.294] as Position2,
  /** Unit vector across the road; the gate bar spans this direction. */
  across: [0.294, 0.955] as Position2,
  /** Half the estimated road-spanning gate width in metres. */
  halfWidth: 3.1,
};

/** Closed rectangular ring around an estimated pad, corners in local x/z. */
export function rectRing(pad: EstimatedPad): Position2[] {
  const len = Math.hypot(pad.dir[0], pad.dir[1]) || 1;
  const tx = pad.dir[0] / len;
  const tz = pad.dir[1] / len;
  // Left-hand perpendicular.
  const px = -tz;
  const pz = tx;
  const corners: Position2[] = [
    [pad.center[0] + pad.halfWidth * tx + pad.halfDepth * px, pad.center[1] + pad.halfWidth * tz + pad.halfDepth * pz],
    [pad.center[0] - pad.halfWidth * tx + pad.halfDepth * px, pad.center[1] - pad.halfWidth * tz + pad.halfDepth * pz],
    [pad.center[0] - pad.halfWidth * tx - pad.halfDepth * px, pad.center[1] - pad.halfWidth * tz - pad.halfDepth * pz],
    [pad.center[0] + pad.halfWidth * tx - pad.halfDepth * px, pad.center[1] + pad.halfWidth * tz - pad.halfDepth * pz],
  ];
  corners.push([corners[0][0], corners[0][1]]);
  return corners;
}

/**
 * Towers 9, 8, 7, 6. Tower 9 is positioned from the Snoopy lat/lon cross-check;
 * Tower 6 from its supplied pin. Towers 8 and 7 are interpolated evenly along
 * the user-described east/south connecting path. All are broad estimates.
 */
export const HOSTEL_TOWERS: { name: string; center: Position2; width: number; depth: number; yaw: number }[] = [
  { name: 'Tower 9', center: [352, -359], width: 29, depth: 19, yaw: 0.38 },
  { name: 'Tower 8', center: [390, -416], width: 29, depth: 19, yaw: 0.38 },
  { name: 'Tower 7', center: [428, -474], width: 29, depth: 19, yaw: 0.38 },
  { name: 'Tower 6', center: [465, -532], width: 29, depth: 19, yaw: 0.38 },
];

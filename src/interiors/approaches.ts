import type { Approach } from '../environment/requests';
import { footprintDistance, type PolyShape } from '../environment/spatial';
import type { CollisionWorld } from '../player/collisionWorld';
import type { EnterableBuilding } from './buildings';

// Map travel uses a larger safety radius than walking. Keep the whole
// approach clear so a player can also walk out of the trigger after exit.
const clearance = 0.55;
const run = 3;

function clearApproach(world: CollisionWorld, p: Approach): boolean {
  const dx = Math.sin(p.yaw) * run,
    dz = Math.cos(p.yaw) * run;
  if (world.blockReasonStrict(p.x, p.z, clearance) || world.blockReasonStrict(p.x + dx, p.z + dz, clearance))
    return false;
  return !world.moveCircle(p.x, p.z, dx, dz, clearance).hit;
}

function resolve(world: CollisionWorld, shape: PolyShape, door: Approach): Approach | null {
  const ox = Math.sin(door.yaw),
    oz = Math.cos(door.yaw);
  for (const offset of [0, 0.75, 1.5, -0.65, 2.5]) {
    for (const shift of [0, 0.65, -0.65, 1.3, -1.3, 2, -2, 3, -3]) {
      const p = { x: door.x + ox * offset + oz * shift, z: door.z + oz * offset - ox * shift, yaw: door.yaw };
      if (footprintDistance(shape, p.x, p.z) <= 6 && clearApproach(world, p)) return p;
    }
  }
  return null;
}

/** Prefer the modelled door. For generic buildings or blocked forecourts,
 * try existing footprint edges, ordered by proximity to the original gate. */
export function connectEntrances(
  buildings: EnterableBuilding[],
  shapes: PolyShape[],
  doors: Map<string, Approach[]>,
  world: CollisionWorld,
) {
  for (const b of buildings) {
    const shape = shapes.find((s) => s.id === b.footprintId);
    if (!shape) continue;
    const model = doors.get(shape.id);
    const preferred = model?.[0] ?? b.entrance;
    const gates: Approach[] = [];
    for (const gate of model ?? [preferred]) {
      const clear = resolve(world, shape, gate);
      if (clear) gates.push(clear);
    }
    if (!gates.length) {
      const ring = shape.rings[0];
      const options: Approach[] = [];
      for (let i = 1; i < ring.length; i++) {
        const [x, z] = ring[i - 1],
          [u, v] = ring[i];
        const length = Math.hypot(u - x, v - z);
        if (length < 2) continue;
        for (const side of [-1, 1]) {
          const ox = (side * (v - z)) / length,
            oz = (side * (x - u)) / length;
          const p = { x: (x + u) / 2 + ox * 2, z: (z + v) / 2 + oz * 2, yaw: Math.atan2(ox, oz) };
          if (footprintDistance(shape, p.x, p.z) > 1) options.push(p);
        }
      }
      const distance = (p: Approach) => Math.hypot(p.x - preferred.x, p.z - preferred.z);
      const fallback = options.sort((a, b) => distance(a) - distance(b)).find((p) => clearApproach(world, p));
      if (fallback) gates.push(fallback);
    }
    if (gates.length) {
      b.entrance = gates[0];
      b.approaches = gates;
    }
  }
}

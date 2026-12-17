/**
 * Terrain height sampler. The verified dataset has no elevation model, so the
 * ground datum is flat at y = 0 (placeholder). Every player, camera and prop
 * placement calls this sampler, so a real height field can be added here later
 * without changing the controller.
 */
export function terrainHeight(_x: number, _z: number): number {
  return 0;
}

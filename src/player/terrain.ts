import { librarySurfaceHeight } from '../landmarks/centralLibrary';

// No surveyed elevation model. Keep the flat datum outside modelled approaches.
export function terrainHeight(x: number, z: number): number {
  return librarySurfaceHeight(x, z);
}

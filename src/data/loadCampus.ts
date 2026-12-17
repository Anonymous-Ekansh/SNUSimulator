import type { CampusDataset, SnoopyPlace } from './types';

export async function loadCampus(onProgress: (message: string, progress: number) => void): Promise<CampusDataset> {
  onProgress('Loading campus geometry and the current Snoopy place registry…', 0.25);
  const response = await fetch('/data/campus.geojson');
  if (!response.ok) throw new Error(`Campus dataset failed to load (${response.status}).`);
  const dataset = (await response.json()) as CampusDataset;
  if (dataset.type !== 'FeatureCollection' || !Array.isArray(dataset.features)) {
    throw new Error('Campus dataset is not a valid GeoJSON FeatureCollection.');
  }
  try {
    const snoopyResponse = await fetch('/data/snoopy-places.json');
    if (snoopyResponse.ok) {
      const payload = (await snoopyResponse.json()) as { places?: SnoopyPlace[] };
      if (Array.isArray(payload.places)) dataset.snoopy_places = payload.places;
    }
  } catch {
    // Keep the world playable if the optional place registry is unavailable.
  }
  onProgress(`Loaded ${dataset.features.length} geographic features and ${dataset.snoopy_places?.length ?? 0} current Snoopy places.`, 0.48);
  return dataset;
}

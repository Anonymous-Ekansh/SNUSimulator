import type { CampusDataset } from './types';

export async function loadCampus(onProgress: (message: string, progress: number) => void): Promise<CampusDataset> {
  onProgress('Loading the verified OpenStreetMap research pack…', 0.25);
  const response = await fetch('/data/campus.geojson');
  if (!response.ok) throw new Error(`Campus dataset failed to load (${response.status}).`);
  const dataset = (await response.json()) as CampusDataset;
  if (dataset.type !== 'FeatureCollection' || !Array.isArray(dataset.features)) {
    throw new Error('Campus dataset is not a valid GeoJSON FeatureCollection.');
  }
  onProgress(`Loaded ${dataset.features.length} geographic features.`, 0.48);
  return dataset;
}

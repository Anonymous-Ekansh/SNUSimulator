export type Position2 = [number, number];

export interface LocalGeometry {
  type: 'Point' | 'LineString' | 'Polygon' | 'MultiPolygon';
  coordinates: unknown;
}

export interface CampusFeatureProperties {
  osm_type: string;
  osm_id: number;
  class: 'amenity' | 'building' | 'campus_boundary' | 'path' | 'road' | 'sports' | 'vegetation' | 'water';
  name: string | null;
  tags: Record<string, string>;
  local_geometry: LocalGeometry;
  centroid_local_xz_m?: Position2;
  area_m2?: number;
}

export interface CampusFeature {
  type: 'Feature';
  id: string;
  properties: CampusFeatureProperties;
}

export interface CampusDataset {
  type: 'FeatureCollection';
  name: string;
  features: CampusFeature[];
  snoopy_places?: SnoopyPlace[];
}

export interface SnoopyPlace {
  name: string;
  type: string;
  lat: number;
  lng: number;
  pin: [number, number] | null;
}

export interface WorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

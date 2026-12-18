export type QualityLevel = 'low' | 'medium' | 'high';

export interface QualityPreset {
  label: string;
  /** Fraction of the importance-sorted tree list that stays active. */
  treeDensity: number;
  /** Trees closer than this use the detailed instanced mesh. */
  treeDetailRadius: number;
  /** Trees farther than this use the billboard impostor when the camera is near ground. */
  impostorDistance: number;
  /** Radius around the camera where grass tufts render (0 disables them). */
  grassRadius: number;
  /** Acceptance ratio for grass tuft candidates. */
  grassDensity: number;
  /** Half-extent of the shadow camera around the view target, in metres. */
  shadowRadius: number;
  shadowMapSize: number;
  maxPixelRatio: number;
  maxPixelRatioCoarse: number;
  /** True when far tree billboards replace simplified meshes at low camera heights. */
  impostors: boolean;
}

export const QUALITY_PRESETS: Record<QualityLevel, QualityPreset> = {
  low: {
    label: 'Low',
    treeDensity: 0.55,
    treeDetailRadius: 52,
    impostorDistance: 200,
    grassRadius: 0,
    grassDensity: 0,
    shadowRadius: 130,
    shadowMapSize: 1024,
    maxPixelRatio: 1.0,
    maxPixelRatioCoarse: 1.0,
    impostors: false,
  },
  medium: {
    label: 'Medium',
    treeDensity: 0.8,
    treeDetailRadius: 76,
    impostorDistance: 300,
    grassRadius: 16,
    grassDensity: 0.13,
    shadowRadius: 210,
    shadowMapSize: 2048,
    maxPixelRatio: 1.5,
    maxPixelRatioCoarse: 1.2,
    impostors: true,
  },
  high: {
    label: 'High',
    treeDensity: 1.0,
    treeDetailRadius: 105,
    impostorDistance: 420,
    grassRadius: 24,
    grassDensity: 0.23,
    shadowRadius: 320,
    shadowMapSize: 2048,
    maxPixelRatio: 2.0,
    maxPixelRatioCoarse: 1.4,
    impostors: true,
  },
};

export function mobileGPU() {
  return (
    typeof matchMedia === 'function' &&
    (matchMedia('(pointer: coarse)').matches ||
      (navigator.maxTouchPoints > 0 && !matchMedia('(hover: hover)').matches))
  );
}

export function defaultQuality(): QualityLevel {
  if (mobileGPU()) return 'medium';
  return 'high';
}

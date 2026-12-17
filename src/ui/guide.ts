import type { MapPlace } from './campusMap';

// Observations in research/visual-review.json and the landmark evidence notes.
export function guideEntry(place: MapPlace): string {
  const levels = place.poly?.tags['building:levels'];
  const facts = levels ? levels + ' mapped levels. ' : '';
  if (place.kind === 'library') return 'Look along the curved façade for the pale canopy, round columns and narrow bands of teal glass. The ramp and steps lead to the modelled entrance.';
  if (place.kind === 'hostel') return facts + 'Look for deep red piers framing the lower windows and a band of trim just below the roof. Entrance positions are estimated.';
  if (/^Block [A-D]$/.test(place.name)) return facts + 'Compare the tall glazed front with the smaller bays along the wings. Look for the block letter over the recessed opening.';
  if (place.name === 'Central Vista Walk') return 'Follow the formal axis toward the library. This waypoint marks part of the walk. The garden boundary is unconfirmed.';
  if (place.kind === 'lake') return 'Explore the shoreline on foot. The water follows the mapped outline and the reed beds are estimated.';
  if (place.name === 'Indoor Sports Complex') return 'The complex has a long-span steel structure. The roof profile and entrance are estimates.';
  if (place.name === 'Academic Blocks') return 'Explore the courts between the academic wings. The arrangement follows the mapped footprints.';
  const sport = place.poly?.tags.sport;
  if (sport) return 'Mapped for ' + sport.replace(/_/g,' ').replace(/;/g,', ') + '. Playing lines are approximate.';
  return facts + place.category + (place.poly ? ' · OpenStreetMap footprint' : ' · Estimated waypoint');
}

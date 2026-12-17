import type { MapPlace } from './campusMap';

// Observations in research/visual-review.json and the landmark evidence notes.
export function guideEntry(place: MapPlace): string {
  if (place.name === 'Amphitheatre') return 'Follow the centre steps down to the round stage in front of Dining Hall 1. Approach a bench from below and press E or tap Sit down. The seating layout is estimated from a photo.';
  if (place.name === 'F Block') return 'Simple rectangular white building between the Cricket Ground and Auctus Supermarket/Pharmacy. The placement follows a user report; height and window layout are estimates.';
  if (place.name === 'Health and Wellness Center') return 'The campus health centre is inside F Block, the simple white building between the Cricket Ground and Auctus Supermarket.';
  if (place.name === 'Main Arena') return 'Open green ground west of the Cricket Ground. The outline follows the mapped park polygon; the Main Arena name comes from a user report.';
  if (place.name === 'Parking 3') return 'Surface parking in front of G Block, beside Auctus Supermarket and the Pharmacy. Position, pad size and bays are estimated from a user report.';
  if (place.name === 'Box Cricket') return 'Cricket turf near the right corner as you face G Block, with Parking 3 on its left and Auctus Supermarket/Pharmacy beyond. Size and net layout are estimated from a user report.';
  if (place.name === 'Inner Gate') return 'Short green gate across the road from the Cricket Ground side toward Hostel 3A. Position and gate size are estimated from a user report.';
  if (place.name === 'G Block') return 'Look for the broad glass façade and the palm-lined passage between the wings. The courtyard layout is estimated from photos.';
  if (place.name === 'Gym') return 'The university lists the gym on the first floor. Travel takes you to the exterior.';
  if (place.name === 'CnD') return 'Food outlets between C and D blocks, as listed in the student handbook. The mapped building sits between the two blocks; the exact counters are unconfirmed.';
  if (place.name === 'AnB') return 'Food outlets between A and B blocks, as listed in the student handbook. The mapped building sits between the two blocks; the exact counters are unconfirmed.';
  if (place.name === 'Shopping Arcade') return 'Shops and cafés near the health centre and F Block, as listed in the university handbook. Travel goes to the mapped building beside the pharmacy; the shop units are unconfirmed.';
  if (place.host) return 'Travel takes you to the shared building. The exact unit and doorway are unconfirmed.';
  if (place.id === 'node/3729705215') return 'This convenience store shares a residential block with a bank and salon.';
  if (place.id === 'node/10801539736') return 'Main campus gate. Access is restricted. Travel stays inside the campus boundary.';
  if (place.name === 'UAC') return 'Student activities and recreation. Search for SARC Food Court to select the food destination here.';
  const levels = place.poly?.tags['building:levels'];
  const facts = levels ? levels + ' mapped levels. ' : '';
  if (place.kind === 'library') return 'Approach from D Block and look along the curved façade for the pale canopy, round columns and narrow bands of teal glass. The ramp and steps lead to the modelled entrance.';
  if (place.kind === 'hostel') return facts + 'Look for deep red piers framing the lower windows and a band of trim just below the roof. Entrance positions are estimated.';
  if (/^Block [A-D]$/.test(place.name)) return facts + 'Compare the tall glazed front with the smaller bays along the wings. Look for the block letter over the recessed opening.';
  if (place.name === 'Central Vista Walk') return 'Look for six vine-covered pergolas on the road side of the walk between the library and G Block. Their positions are estimated from the cross-paths.';
  if (place.kind === 'lake') return 'Explore the shoreline on foot. The water follows the mapped outline and the reed beds are estimated.';
  if (place.name === 'Indoor Sports Complex') return 'Look for V-shaped supports and a patterned entrance facing the field. Dimensions are estimated from the front view.';
  if (place.name === 'Academic Blocks') return 'Explore the courts between the academic wings. The arrangement follows the mapped footprints.';
  const sport = place.poly?.tags.sport;
  if (sport) return 'Mapped for ' + sport.replace(/_/g,' ').replace(/;/g,', ') + '. Playing lines are approximate.';
  return facts + place.category + (place.poly ? ' · OpenStreetMap footprint' : ' · Estimated waypoint');
}

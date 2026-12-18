// Place metadata and themes for the SNU Hunt. Coordinates, evidence status and
// map ids are resolved from data/campus-registry.json and data/campus.geojson
// by tools/build_hunt.mjs. Nothing here invents a location.
export const PLACES = [
  // STEM LAB RUN
  {
    id: 'r-block', name: 'R Block', theme: 'stem', kind: 'indoor', radius: 26,
    directoryId: 'r-block', aliases: ['Research Block', 'Research Annexe', 'r block', 'block r', 'r-block', 'research block', 'research annexe', 'research annex', 'block'],
    evidence: 'estimated', interiorNote: 'four storeys, teal curtain wall, two towers, AC units, research labs and scholars room',
  },
  {
    id: 'a-block', name: 'A Block', theme: 'stem', kind: 'indoor', radius: 26,
    directoryId: 'a-block', aliases: ['a block', 'block a', 'a-block', 'a', 'block'], leakExtra: ['block', 'a block'],
    evidence: 'verified', interiorNote: 'classrooms, lecture theatre, PhD workspace, departmental office',
  },
  {
    id: 'b-block', name: 'B Block', theme: 'stem', kind: 'indoor', radius: 26,
    directoryId: 'b-block', aliases: ['b block', 'block b', 'b-block', 'b', 'block'], leakExtra: ['block', 'b block'],
    evidence: 'verified', interiorNote: 'research labs, instrumentation, computing lab, large classrooms and lecture hall',
  },
  {
    id: 'c-block', name: 'C Block', theme: 'stem', kind: 'indoor', radius: 26,
    directoryId: 'c-block', aliases: ['c block', 'block c', 'c-block', 'c', 'block'], leakExtra: ['block', 'c block'],
    evidence: 'verified', interiorNote: 'physics lab, electronics lab, engineering lab and computing lab',
  },
  {
    id: 'd-block', name: 'D Block', theme: 'stem', kind: 'indoor', radius: 26,
    directoryId: 'd-block', aliases: ['d block', 'block d', 'd-block', 'd', 'block'], leakExtra: ['block', 'd block'],
    evidence: 'verified', interiorNote: 'classrooms, academic office, computing and electronics labs',
  },
  // FOOD TRAIL
  {
    id: 'dh1', name: 'DH 1', theme: 'food', kind: 'indoor', radius: 26,
    directoryId: 'dh1', aliases: ['dh 1', 'dh1', 'dh-1', 'dining hall 1', 'dining hall', 'dining', 'hall', 'dh'],
    evidence: 'verified', interiorNote: 'steel trusses, pendant lamps, long tables, blue chairs',
  },
  {
    id: 'dh2', name: 'DH 2', theme: 'food', kind: 'indoor', radius: 26,
    directoryId: 'dh2', aliases: ['dh 2', 'dh2', 'dh-2', 'dining hall 2', 'dining hall', 'dining', 'hall', 'dh'],
    evidence: 'verified', interiorNote: 'steel trusses, pendant lamps, long tables, blue chairs',
  },
  {
    id: 'dh3', name: 'DH 3', theme: 'food', kind: 'indoor', radius: 26,
    directoryId: 'dh3', aliases: ['dh 3', 'dh3', 'dh-3', 'dining hall 3', 'dining hall', 'dining', 'hall', 'dh'],
    evidence: 'estimated', interiorNote: 'steel trusses, pendant lamps, long tables, blue chairs',
  },
  {
    id: 'uac', name: 'UAC', theme: 'food', kind: 'indoor', radius: 26,
    directoryId: 'uac', aliases: ['uac', 'u a c', 'university administrative centre', 'sarc food court','sarc'],
    evidence: 'estimated', interiorNote: 'large food court, colourful outlets, yellow chairs, round pendant lamps',
  },
  {
    id: 'cnd', name: 'CnD', theme: 'food', kind: 'indoor', radius: 22,
    directoryId: 'cnd', aliases: ['cnd', 'c n d', 'c and d'],
    evidence: 'estimated', interiorNote: 'small food court, colourful outlets, yellow chairs, round pendant lamps',
  },
  {
    id: 'anb', name: 'AnB', theme: 'food', kind: 'indoor', radius: 22,
    directoryId: 'anb', aliases: ['anb', 'a n b', 'a and b'],
    evidence: 'estimated', interiorNote: 'small food court, colourful outlets, yellow chairs, round pendant lamps',
  },
  {
    id: 'auctus-supermarket', name: 'Auctus Supermarket', theme: 'food', kind: 'indoor', radius: 22,
    mapId: 'way/1330195550', aliases: ['auctus', 'supermarket', 'market', 'auctus supermarket'],
    evidence: 'estimated', interiorNote: 'black-and-gold wrap sign, glass storefront, display strips, shelves',
  },
  {
    id: 'shopping-arcade', name: 'Shopping Arcade', theme: 'food', kind: 'indoor', radius: 22,
    directoryId: 'shopping-arcade', aliases: ['shopping arcade', 'shopping', 'arcade', 'pharmacy'],
    evidence: 'estimated', interiorNote: 'green fascia, white crosses and glass doors',
  },
  // CURTAIN CALL
  {
    id: 'g-block', name: 'G Block', theme: 'curtain', kind: 'indoor', radius: 28,
    directoryId: 'g-block', aliases: ['g block', 'block g', 'g-block', 'g', 'block', 'management block'],
    evidence: 'estimated', roomCode: 'G100',
    interiorNote: 'four levels, G100 auditorium on level 1, classrooms, staff offices, Finance and IT',
  },
  {
    id: 'amphitheatre', name: 'Amphitheatre', theme: 'curtain', kind: 'outdoor', radius: 24,
    directoryId: 'amphitheatre', aliases: ['amphitheatre', 'amphitheater', 'amp'],
    evidence: 'verified', interiorNote: 'full circle about 19.5 m outer radius, 14 steps, seats on every tier, two aisles',
  },
  // SPORTS & SKY
  {
    id: 'isc', name: 'ISC', theme: 'sports', kind: 'indoor', radius: 30,
    directoryId: 'isc', aliases: ['isc', 'indoor sports complex', 'indoor sports centre', 'sports complex'],
    evidence: 'verified', interiorNote: 'barrel-vault shell, sports hall with timber floor and red ceiling panels',
  },
  {
    id: 'gym', name: 'Gym', theme: 'sports', kind: 'indoor', radius: 30,
    directoryId: 'gym', aliases: ['gym', 'gymnasium'],
    evidence: 'verified', interiorNote: 'timber floor, red ceiling panels, gym equipment',
  },
  {
    id: 'basketball-court', name: 'Basketball Court', theme: 'sports', kind: 'outdoor', radius: 24,
    directoryId: 'basketball-court', aliases: ['basketball court', 'basketball', 'court'],
    evidence: 'verified',
  },
  {
    id: 'football-ground', name: 'Football Ground', theme: 'sports', kind: 'outdoor', radius: 42,
    directoryId: 'football-ground', aliases: ['football ground', 'football', 'soccer', 'ground'],
    evidence: 'verified',
  },
  {
    id: 'cricket-ground', name: 'Cricket Ground', theme: 'sports', kind: 'outdoor', radius: 40,
    directoryId: 'cricket-ground', aliases: ['cricket ground', 'cricket', 'ground'],
    evidence: 'verified',
  },
  {
    id: 'chess-garden', name: 'Chess Garden', theme: 'sports', kind: 'outdoor', radius: 20,
    directoryId: 'chess-garden', aliases: ['chess garden', 'chess', 'garden'],
    evidence: 'verified',
  },
  {
    id: 'central-vista', name: 'Central Vista', theme: 'sports', kind: 'outdoor', radius: 28,
    directoryId: 'central-vista', mapId: 'nav-central-vista', fixed: [-9.6, -73],
    aliases: ['central vista', 'central', 'vista', 'pergola', 'pergolas', 'pergola walk'],
    evidence: 'estimated', interiorNote: 'six pergolas, benches and shaded seating along the axis',
  },
  // QUIET CORNERS
  {
    id: 'central-library', name: 'Central Library', theme: 'quiet', kind: 'indoor', radius: 30,
    directoryId: 'central-library', aliases: ['central library', 'central', 'library', 'lib'],
    evidence: 'verified', interiorNote: 'curved body, sandstone cladding, teal glazing, red base, cafe corner, stacks, two open floors',
  },
  {
    id: 'lake-snu', name: 'Lake SNU', theme: 'quiet', kind: 'outdoor', radius: 46,
    directoryId: 'lake-snu', aliases: ['lake snu', 'lake', 'snu wildlife'],
    evidence: 'verified',
  },
  {
    id: 'biodiversity-park', name: 'SNU Biodiversity Park', theme: 'quiet', kind: 'outdoor', radius: 46,
    directoryId: 'biodiversity-park', aliases: ['snu biodiversity park', 'biodiversity park', 'biodiversity', 'park', 'snu'],
    evidence: 'verified',
  },
];

export const THEMES = [
  {
    id: 'stem', label: 'STEM LAB RUN', flavour: '"Eureka!"', icon: '🧪',
    clueIdeas: [
      'The teal curtain wall, two towers, cream walls and AC units under the top-row windows.',
      'A’s Research Scholars desks, B’s lecture hall 315, C’s pendulums and D’s ground-floor Academic Office.',
      'Late-night debugging, a lab report due at midnight, it worked on my machine, one lab partner who vanishes.',
    ],
  },
  {
    id: 'food', label: 'FOOD TRAIL', flavour: '"Hungry Hunter"', icon: '🍽️',
    clueIdeas: [
      'Steel trusses and pendant lamps in the dining halls, long tables and blue chairs.',
      'Colourful outlets, yellow chairs and round pendant lamps in the food courts.',
      'The black-and-gold storefront at Auctus and the shop windows by the health centre.',
      'Queue strategy, just one snack, bills that never split evenly, the mess-versus-outside debate.',
    ],
  },
  {
    id: 'curtain', label: 'CURTAIN CALL', flavour: '"Centre Stage"', icon: '🎭',
    clueIdeas: [
      'G Block: four levels, the G100 auditorium on level 1, classrooms, offices, Finance and IT.',
      'The DH1 amphitheatre: full circle, about 19.5 m outer radius, 14 steps to the stage, seats on every tier.',
      'An audience checking its phone, the back-row seat, the first question is always a comment.',
    ],
  },
  {
    id: 'hostel', label: 'HOSTEL HOP', flavour: '"Home Sweet Hostel"', icon: '🛏️',
    clueIdeas: [
      'Cream upper floors, red brick lower storeys, arched windows and towers.',
      'Reception with a counter on the ground floor, a study lounge and a common room on each floor.',
      'The midnight stadium corridor, the disputed common-room sofa, the lift on another floor, borrowed chargers.',
    ],
  },
  {
    id: 'sports', label: 'SPORTS & SKY', flavour: '"Game On"', icon: '🏅',
    clueIdeas: [
      'Indoor Sports Complex barrel-vault shell and gym, basketball courts, the football ground.',
      'The Chess Garden checkerboard and the six Central Vista pergolas with benches and shade.',
      'First-day gym resolutions, five more minutes of shade, a ball lost in the bushes.',
    ],
  },
  {
    id: 'quiet', label: 'QUIET CORNERS', flavour: '"Shh!"', icon: '🤫',
    clueIdeas: [
      'Central Library: curved body, sandstone cladding, teal glazing, red base, cafe corner, stacks, two floors.',
      'The SNU Lake, wetlands and birds; the Biodiversity Park gardens.',
      'One zipper in a silent hall, a water bottle saving a seat, a heroic nap over an open textbook.',
    ],
  },
];

// Outdoor places that carry a dusk-gated riddle variant.
export const TIMED_PLACE_IDS = ['amphitheatre', 'central-vista', 'lake-snu'];

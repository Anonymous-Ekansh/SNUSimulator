import { readFileSync, writeFileSync } from 'node:fs';
import { PLACES, THEMES, TIMED_PLACE_IDS } from './hunt_places.mjs';
import stem from './hunt_content_stem.mjs';
import { letters } from './hunt_letters.mjs';
import { IM, OS, O } from './hunt_facts.mjs';
import { validateHunt, formatCoverage } from './validate_hunt.mjs';

const read = (file) => JSON.parse(readFileSync('data/' + file, 'utf8'));
const registry = read('campus-registry.json');
const features = new Map(read('campus.geojson').features.map((f) => [f.id, f.properties]));
const places = [],
  riddles = [];
const row = (id) => registry.locations.find((r) => r.id === id);
// One reception per numbered group. The address comes from the mapped name.
const residences = {
  '1C': [
    'Find the residence numbered one with the third letter of the alphabet. Stop at the green reception sign.',
    'My common-room nap turned into a beach holiday. I saw one sea. Say that aloud and take my postcard to the front desk.',
    'My name is a bird of prey’s home. My address sounds like “one sea”. Drop the borrowed charger at reception.',
    'The letter looks like a crescent.',
    'The model puts a green reception sign above the counter. The campus directory gives this address a bird’s home for a name.',
  ],
  '2B': [
    'Look for the residence numbered two. Its letter comes second in the alphabet. Meet at the reception counter.',
    'Two friends tried to revise in the common room. Both fell asleep. Take their notes to the desk labelled with their headcount followed by the initial of bed.',
    'My missing mug has a return address. Say “to be” aloud, then write it as a number and a letter. Take it to reception.',
    'The letter comes just after A.',
    'In the model, the study lounge and common room are separate spaces on both floors.',
  ],
  '3A': [
    'Start with the number of sides on a triangle. Add the first letter of the alphabet and find that reception desk.',
    'Three friends went to study. Two found the sofa. Deliver the surviving textbook to the front desk for their original headcount and the grade they wanted.',
    'My attendance record reads absent, absent, absent. Count the entries, then take their shared initial. Meet me at reception before I miss another one.',
    'Start with a hat trick and finish with the first vowel.',
    'The simulator gives this residence a reception counter before the corridor leading to the shared spaces.',
  ],
  '4C': [
    'At the reception desk, count the corners of the rectangular sign. Follow that digit with the third letter of the alphabet.',
    'Four flatmates made a study plan. All four picked the common room. Use their number and the initial of common to find the desk.',
    'I can foresee the group chat waking up just as I fall asleep. Say “foresee” aloud. Which residence number and letter do you hear?',
    'Say “foresee” aloud.',
    'The simulator repeats the study lounge upstairs, so a full downstairs sofa still leaves somewhere to read.',
  ],
  '5B': [
    'Find the reception desk at the residence numbered five with the second letter of the alphabet.',
    'A group project finished early. High five! Now take that number and the initial of bed to the place everyone wants to go next.',
    'My return address sounds like a handful of fingers followed by a honey maker. Please send the charger back before the battery hits zero.',
    'The letter sounds like an insect that makes honey.',
    'Each playable floor here has its own common room in addition to a study lounge.',
  ],
  '6A': [
    'Find the counter under a green sign. The address starts with a nine turned upside down and ends with the alphabet’s first letter.',
    'My roommate set half a dozen alarms for one class. Use the alarm count and the first letter of alarm. Please deliver quietly.',
    'Three roommates each borrow two adapters. None come back. Take the missing total and the initial of adapter to reception.',
    'Think half a dozen and the first vowel.',
    'This model shares its two-floor plan with the other residences, including a ground-floor reception area.',
  ],
};
const candidates = [...PLACES];
for (const r of registry.locations.filter((r) => r.category === 'hostel' && r.geometry_ref && !r.shared)) {
  const code = (features.get(r.geometry_ref)?.name || r.name).split(' ').at(-1);
  const entry = residences[code];
  if (!entry) continue;
  const [easy, medium, hard, hint, reveal] = entry;
  candidates.push({
    id: r.id, theme: 'hostel', kind: 'indoor', name: r.name,
    aliases: [r.name.split(' ')[0], code, 'hostel'], radius: 10,
  });
  letters.push([r.id, easy, medium, hard, 'Solve a student residence address.', hint,
    'Try the reception desk at '+r.name+(r.name.endsWith(code)?'.':' ('+code+').'), reveal]);
}
const sources = {
  food: 'src/interiors/templatesFacilities.ts',
  cnd: 'src/data/foodCourts.ts',
  anb: 'src/data/foodCourts.ts',
  curtain: 'src/interiors/buildings.ts',
  hostel: 'src/interiors/structures.ts',
  sports: 'src/interiors/templatesFacilities.ts',
  quiet: 'src/interiors/templatesFacilities.ts',
  'central-vista': 'src/landmarks/vista.ts',
  isc: 'src/landmarks/sportsComplex.ts',
  amphitheatre: 'src/landmarks/amphitheatre.ts',
  'chess-garden': 'src/landmarks/chess.ts',
  'auctus-supermarket': 'src/landmarks/storefronts.ts',
  'shopping-arcade': 'src/landmarks/storefronts.ts',
  'central-library': 'src/landmarks/centralLibrary.ts',
};
for (const p of candidates) {
  const r = row(p.id),
    mapId = r?.geometry_ref ?? p.mapId;
  const f = features.get(mapId);
  if (f?.tags.access === 'private') {
    console.log('Skipped private', p.id);
    continue;
  }
  const [x, z] = f?.centroid_local_xz_m ?? p.fixed;
  const place = {
    id: p.id,
    name: p.name,
    theme: p.theme,
    kind: p.kind,
    radius: p.radius,
    mapId,
    x,
    z,
    evidence: r?.status ?? p.evidence,
    leakTerms: [...p.aliases, ...(p.id === 'g-block' ? ['G100'] : [])],
    roomCode: p.roomCode ?? '',
    timed: TIMED_PLACE_IDS.includes(p.id),
  };
  places.push(place);
  let items = stem.find((s) => s.placeId === p.id)?.items;
  if (!items) {
    const [, a, b, c, h1, h2, h3, reveal] = letters.find((l) => l[0] === p.id);
    const facts = [IM(reveal, sources[p.id] ?? sources[p.theme])];
    if (f) facts.push(O('Mapped footprint ' + mapId, mapId));
    if (
      p.id === 'lake-snu' ||
      p.id === 'biodiversity-park' ||
      p.id.endsWith('-ground') ||
      p.id === 'basketball-court'
    )
      facts.shift();
    if (p.id === 'lake-snu')
      facts.push(
        OS(
          reveal,
          'https://snu.edu.in/site/assets/files/16490/shiv_nadar_university__sdg_15_life_on_land.pdf',
        ),
      );
    if (p.id === 'lake-snu')
      facts.push(OS('The lake inspired the newsletter name Whistling Teal.',
        'https://snu.edu.in/site/assets/files/3875/bd_brcohure_10_march_2023_-_low_res.pdf#page=5'));
    if (p.theme === 'hostel') facts.push(IM('Residence names and codes', 'data/campus-registry.json'));
    if (p.id === 'anb' || p.id === 'cnd')
      facts.push(
        IM('Neighbouring academic room assignments', 'src/interiors/buildings.ts'),
        IM('Physics bench pendulums and lecture rooms', 'src/interiors/templatesAcademic.ts'),
        IM('Round tables and bench seating', 'src/landmarks/foodCourts.ts'),
        { source: 'repo-research', file: 'research/academic.md', note: 'Mapped courtyard links between paired wings' },
      );
    if (p.id === 'g-block')
      facts.push(IM('Navy seats, aisle lights, stage speakers and curtains', 'src/interiors/templatesFacilities.ts'));
    if (p.id === 'isc')
      facts.push(IM('Badminton nets and weight benches', 'src/interiors/templatesFacilities.ts'));
    if (p.id === 'central-library' || p.id === 'gym')
      facts.push(IM('Interior furnishings', 'src/interiors/templatesFacilities.ts'));
    if (p.theme === 'hostel' || p.theme === 'food' || p.theme === 'curtain' || p.id === 'central-library')
      facts.push(IM('Modelled layout and room assignments', 'src/interiors/buildings.ts'));
    items = [a, b, c].map((text, i) => ({
      text,
      hints: [h1, h2, h3],
      reveal,
      facts,
      style: ['observational', 'lore', 'wordplay'][i],
      difficulty: ['easy', 'medium', 'hard'][i],
    }));
  }
  for (const item of items)
    riddles.push({
      id: p.id + '-' + item.style,
      placeId: p.id,
      theme: p.theme,
      ...item,
      evidenceStatus: place.evidence,
      tags: [p.kind, p.theme],
      safeForAll: true,
    });
}
const themes = {
  themes: THEMES.map((t) => ({
    ...t,
    flavour: t.flavour.replaceAll('"', ''),
    placeIds: places.filter((p) => p.theme === t.id).map((p) => p.id),
  })),
};
const data = { places, riddles };
const result = validateHunt({ riddles: data, themes, registry });
if (result.errors.length) throw Error(result.errors.join('\n'));
for (const [name, body] of Object.entries({ themes, riddles: data }))
  writeFileSync('data/hunt/' + name + '.json', JSON.stringify(body) + '\n');
console.log(formatCoverage(result.stats));

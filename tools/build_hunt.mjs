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
const hostelKeys = {
  '1A': 'one missing sock and the first letter of attendance',
  '1B': 'a single buzzing bee',
  '1C': 'a solo trip to the sea',
  '2A': 'a pair of shoes and the first vowel',
  '2B': 'the opening sounds of “to be or not to be”',
  '2C': 'the first two sounds in “to see the sunrise”',
  '3A': 'a triangle’s corners and the first letter of alarm',
  '3B': 'a hat trick followed by a buzzing bee',
  '3C': 'a trio of friends going to sea',
  '4A': 'a square’s sides and the first vowel',
  '4B': 'the legs of a chair followed by a buzzing bee',
  '4C': 'the sound of “foresee”',
  '5A': 'one hand’s fingers and the first letter of attendance',
  '5B': 'a high five and the second letter of the alphabet',
  '5C': 'a pentagon’s corners and the sound of the sea',
  '6A': 'a hexagon’s sides and the first vowel',
  '6B': 'half a dozen followed by a buzzing bee',
};
// A different small campus story for every address. Destinations end at the desk.
const errands = {
  '1A': 'Laundry has done a vanishing act. Bring the surviving sock to the desk at',
  '1B': 'A mysterious buzz interrupted revision. Return the silent phone to reception at',
  '1C': 'My beach holiday lasted exactly one nap on a common-room sofa. Find the lobby at',
  '2A': 'My trainers got more rest than I did during exams. Drop them at the front desk at',
  '2B': 'Someone borrowed my charger for the common room. The tracking slip says',
  '2C': 'I set six alarms and slept through the sunrise. Take my apology to the desk at',
  '3A': 'Three friends went to study. Two found the sofa. Deliver the remaining textbook to reception at',
  '3B': 'My cricket bat needs a day off. Its luggage tag gives the front desk as',
  '3C': 'The common-room sofa is an excellent lifeboat in a sea of deadlines. Find the lobby at',
  '4A': 'A group project needs four chairs and one working socket. Meet by the counter at',
  '4B': 'The common room has a chair with my name on it. Unfortunately it also has someone else in it. Meet at reception at',
  '4C': 'I predicted a quiet night. Then the group chat woke up. Deliver earplugs to reception at',
  '5A': 'I counted my deadlines on my fingers and ran out of fingers. Take the planner to reception at',
  '5B': 'We finished a group project early, in a dream. Send congratulations to the lobby at',
  '5C': 'A study group drew its seating plan instead of studying. Take the sketch to the desk at',
  '6A': 'A study break turned into a geometry problem. The front desk address reads',
  '6B': 'My borrowed charger has finally sent a postcard. Its return address reads',
};
const candidates = [...PLACES];
for (const r of registry.locations.filter((r) => r.category === 'hostel' && r.geometry_ref && !r.shared)) {
  const code = (features.get(r.geometry_ref)?.name || r.name).split(' ').at(-1);
  if (!hostelKeys[code]) continue;
  const [n, l] = code;
  const number = ['', 'one', 'two', 'three', 'four', 'five', 'six'][+n];
  const ordinal = { A: 'first', B: 'second', C: 'third' }[l];
  const label = 'Residence ' + code;
  candidates.push({
    id: r.id,
    theme: 'hostel',
    kind: 'indoor',
    name: r.name,
    aliases: [r.name.split(' ')[0], code, 'hostel'],
    radius: 10,
  });
  const pun = hostelKeys[code];
  const address = number + ' followed by the ' + ordinal + ' letter';
  const observation = [
    'Look for the green reception sign and a counter. Read the building code as ' + address + '.',
    'A counter greets you before the common room can tempt you. Find the lobby marked by ' + address + '.',
    'Before the study lounge, before the sofa, find the desk beneath a green sign. The address is ' +
      address +
      '.',
  ][(+n + l.charCodeAt(0)) % 3];
  letters.push([
    r.id,
    observation,
    errands[code] + ' “' + address + '”.',
    [
      'My letter stops at reception. The return address looks like ',
      'A pillow has escaped the common room. The label shows ',
      'The last clean mug needs a home. Its return address sounds like ',
      'A parcel for the sofa champion. The delivery app says to look for ',
    ][+n % 4] +
      pun +
      '.',
    'Find a student residence.',
    'The number is ' + number + '.',
    'Try ' + label + ' reception.',
    r.name +
      ' shares the simulator’s residence layout. Both modelled floors have a study lounge and a separate common room.',
  ]);
}
const sources = {
  food: 'src/interiors/templatesFacilities.ts',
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

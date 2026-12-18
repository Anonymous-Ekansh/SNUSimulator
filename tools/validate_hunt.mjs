#!/usr/bin/env node
// Validate the SNU Hunt data files. Exported for unit tests and runnable as a CLI.
import { existsSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const mapped = new Map(
  JSON.parse(readFileSync(resolve(ROOT, 'data/campus.geojson'), 'utf8')).features.map((f) => [
    f.id,
    f.properties,
  ]),
);
export const WORD_LIMIT = 44;
export const FACT_SOURCES = new Set(['osm', 'repo-research', 'official-site', 'in-sim-model']);
export const UNRESOLVED_IDS = new Set([
  'tower-6',
  'tower-9',
  'f-block',
  'fruits-shop',
  'box-cricket',
  'inner-gate',
  'parking-3',
]);
export const UNRESOLVED_NAMES = new Set([
  'tower 6',
  'tower 9',
  'f block',
  'fruits shop',
  'box cricket',
  'inner gate',
  'parking 3',
]);
export const RESTRICTED_IDS = new Set(['health-wellness', 'health-centre', 'pharmacy-consulting']);

export function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function countWords(text) {
  const trimmed = String(text ?? '').trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

/** Returns the first term that leaks the answer inside a riddle, or null. */
export function findLeak(text, place) {
  const hay = ` ${normalize(text)} `;
  const terms = new Set();
  for (const raw of [place.name, ...(place.leakTerms ?? [])]) {
    const term = normalize(raw);
    if (!term) continue;
    if (term.length >= 2) terms.add(term);
  }
  for (const term of terms) {
    if (hay.includes(` ${term} `)) return term;
    if (term.length >= 5 && hay.replaceAll(' ', '').includes(term.replaceAll(' ', ''))) return term;
  }
  return null;
}

function placeStatus(place, registry) {
  const row = (registry?.locations ?? []).find(
    (l) => l.id === place.id || l.id === place.directoryId || l.geometry_ref === place.mapId,
  );
  return place.evidence ?? row?.status ?? 'estimated';
}

export function validateHunt({ riddles, themes, registry }) {
  const errors = [];
  const warnings = [];
  const placeList = Array.isArray(riddles?.places) ? riddles.places : [];
  const riddleList = Array.isArray(riddles?.riddles) ? riddles.riddles : [];
  const themeList = Array.isArray(themes?.themes) ? themes.themes : [];
  const places = new Map(placeList.map((p) => [p.id, p]));

  if (!placeList.length) errors.push('riddles.json has no places');
  if (riddleList.length > 98) errors.push('Hunt exceeds the 98-riddle limit');
  if (!riddleList.length) errors.push('riddles.json has no riddles');

  // Places: unresolved or restricted entries are never eligible.
  for (const place of placeList) {
    const name = normalize(place.name);
    const record = registry.locations.find((r) => r.id === place.id);
    const feature = mapped.get(place.mapId);
    if (
      (record?.geometry_ref ?? (place.id === 'auctus-supermarket' ? 'way/1330195550' : null)) !==
        place.mapId ||
      (!feature && place.mapId !== 'nav-central-vista') ||
      record?.status === 'unresolved'
    )
      errors.push('Unresolved map id ' + place.id);
    if (['private', 'no'].includes(feature?.tags?.access) || record?.restricted)
      errors.push('Restricted ' + place.id);
    if (!place.id || !place.name) errors.push(`Place is missing an id or name: ${JSON.stringify(place)}`);
    if (
      UNRESOLVED_IDS.has(place.id) ||
      UNRESOLVED_NAMES.has(name) ||
      place.status === 'unresolved' ||
      place.evidence === 'unresolved'
    ) {
      errors.push(`Place ${place.id} is unresolved and cannot be used`);
    }
    if (place.restricted || RESTRICTED_IDS.has(place.id)) {
      errors.push(`Place ${place.id} is restricted and cannot be used`);
    }
    if (!place.mapId) errors.push(`Place ${place.id} has no map id`);
    if (place.kind !== 'indoor' && place.kind !== 'outdoor')
      errors.push(`Place ${place.id} has an invalid kind`);
    if (typeof place.x !== 'number' || typeof place.z !== 'number')
      errors.push(`Place ${place.id} has no resolved coordinates`);
  }

  // Themes: every theme needs a label, flavour, clue ideas and valid places.
  if (!themeList.length) errors.push('themes.json has no themes');
  const themeIds = new Set();
  for (const theme of themeList) {
    if (!theme.id) errors.push('A theme is missing an id');
    if (themeIds.has(theme.id)) errors.push(`Duplicate theme id: ${theme.id}`);
    themeIds.add(theme.id);
    if (!theme.label || !String(theme.label).trim()) errors.push(`Theme ${theme.id} has an empty label`);
    if (!theme.flavour || !String(theme.flavour).trim())
      errors.push(`Theme ${theme.id} has an empty flavour`);
    if (!Array.isArray(theme.clueIdeas) || theme.clueIdeas.length === 0)
      errors.push(`Theme ${theme.id} has no clue ideas`);
    if (!Array.isArray(theme.placeIds) || theme.placeIds.length === 0) {
      errors.push(`Theme ${theme.id} has no places`);
      continue;
    }
    for (const placeId of theme.placeIds) {
      if (!places.has(placeId)) errors.push(`Theme ${theme.id} refers to an unknown place: ${placeId}`);
    }
  }

  // Riddles.
  const ids = new Set();
  const perPlace = new Map();
  for (const riddle of riddleList) {
    const tag = riddle.id ?? '(missing id)';
    if (!riddle.id) errors.push('A riddle has no id');
    if (ids.has(riddle.id)) errors.push(`Duplicate riddle id: ${riddle.id}`);
    ids.add(riddle.id);
    const place = places.get(riddle.placeId);
    if (!place) {
      errors.push(`Riddle ${tag} refers to an unknown place: ${riddle.placeId}`);
      continue;
    }
    if (UNRESOLVED_IDS.has(riddle.placeId)) errors.push(`Riddle ${tag} targets an unresolved place`);
    if (place.restricted || RESTRICTED_IDS.has(riddle.placeId))
      errors.push(`Riddle ${tag} targets a restricted place`);
    if (!themeIds.has(riddle.theme))
      errors.push(`Riddle ${tag} uses an empty or unknown theme: ${riddle.theme}`);
    if (place.theme && riddle.theme !== place.theme)
      errors.push(`Riddle ${tag} theme does not match its place`);
    if (!['easy', 'medium', 'hard'].includes(riddle.difficulty))
      errors.push(`Riddle ${tag} has an invalid difficulty`);
    if (!['observational', 'lore', 'wordplay'].includes(riddle.style))
      errors.push(`Riddle ${tag} has an invalid style`);
    if (!riddle.text || !String(riddle.text).trim()) errors.push(`Riddle ${tag} has no text`);
    const words = countWords(riddle.text);
    if (words > WORD_LIMIT) errors.push(`Riddle ${tag} is ${words} words (limit ${WORD_LIMIT})`);
    const leak = findLeak(riddle.text, place);
    if (leak) errors.push(`Riddle ${tag} leaks its answer (${place.name}): "${leak}"`);
    if (!Array.isArray(riddle.hints) || riddle.hints.length < 3) errors.push(`Riddle ${tag} needs 3 hints`);
    else if (riddle.hints.some((h) => !h || !String(h).trim()))
      errors.push(`Riddle ${tag} has an empty hint`);
    if (!riddle.reveal || !String(riddle.reveal).trim()) errors.push(`Riddle ${tag} has no reveal`);
    if (!Array.isArray(riddle.facts) || riddle.facts.length === 0) {
      errors.push(`Riddle ${tag} has no facts`);
    } else {
      for (const fact of riddle.facts) {
        if (fact?.file && !existsSync(resolve(ROOT, fact.file)))
          errors.push('Missing source file ' + fact.file);
        if (!fact || !fact.note) errors.push(`Riddle ${tag} has a fact without a note`);
        if (!fact || !FACT_SOURCES.has(fact.source))
          errors.push(`Riddle ${tag} has a fact with an invalid source: ${fact?.source}`);
        if (!fact || (!fact.url && !fact.file))
          errors.push(`Riddle ${tag} has a fact with no source url or file`);
      }
    }
    if (!['verified', 'estimated'].includes(riddle.evidenceStatus))
      errors.push(`Riddle ${tag} has an invalid evidence status`);
    const expected = placeStatus(place, registry);
    if (riddle.evidenceStatus && riddle.evidenceStatus !== expected && expected !== 'unresolved') {
      warnings.push(
        `Riddle ${tag} evidence ${riddle.evidenceStatus} differs from place evidence ${expected}`,
      );
    }
    if (!Array.isArray(riddle.tags) || riddle.tags.length === 0) errors.push(`Riddle ${tag} has no tags`);
    if (riddle.safeForAll !== true) errors.push(`Riddle ${tag} is missing safeForAll`);
    if (!perPlace.has(riddle.placeId)) perPlace.set(riddle.placeId, []);
    perPlace.get(riddle.placeId).push(riddle);
  }
  for (const place of placeList) {
    if (place.restricted || RESTRICTED_IDS.has(place.id) || UNRESOLVED_IDS.has(place.id)) continue;
    const list = perPlace.get(place.id) ?? [];
    if (new Set(list.map((c) => c.difficulty)).size !== 3) errors.push('Missing difficulty for ' + place.id);
    if (!themeList.some((t) => t.id === place.theme && t.placeIds?.includes(place.id)))
      errors.push('Missing chapter for ' + place.id);
    if (list.length < 3) errors.push(`Place ${place.id} has ${list.length} riddles (needs at least 3)`);
    const styles = new Set(list.map((r) => r.style));
    if (list.length >= 3 && styles.size < 3)
      errors.push(`Place ${place.id} needs riddles in 3 different styles`);
  }

  const stats = buildStats(placeList, riddleList, themeList);
  return { errors, warnings, stats };
}

export function buildStats(placeList, riddleList, themeList) {
  const byTheme = {};
  const byStyle = {};
  const byDifficulty = {};
  const byPlace = {};
  for (const r of riddleList) {
    byTheme[r.theme] = (byTheme[r.theme] ?? 0) + 1;
    byStyle[r.style] = (byStyle[r.style] ?? 0) + 1;
    byDifficulty[r.difficulty] = (byDifficulty[r.difficulty] ?? 0) + 1;
    byPlace[r.placeId] = (byPlace[r.placeId] ?? 0) + 1;
  }
  return {
    places: placeList.length,
    coveredPlaces: new Set(riddleList.map((r) => r.placeId)).size,
    riddles: riddleList.length,
    themes: themeList.length,
    byTheme,
    byStyle,
    byDifficulty,
    byPlace,
  };
}

export function formatCoverage(stats) {
  const lines = [];
  lines.push(`Places in hunt: ${stats.coveredPlaces}/${stats.places}`);
  lines.push(`Riddles: ${stats.riddles} across ${stats.themes} themes`);
  lines.push(
    'Per theme: ' +
      Object.entries(stats.byTheme)
        .map(([k, v]) => `${k}=${v}`)
        .join(', '),
  );
  lines.push(
    'Per style: ' +
      Object.entries(stats.byStyle)
        .map(([k, v]) => `${k}=${v}`)
        .join(', '),
  );
  lines.push(
    'Per difficulty: ' +
      Object.entries(stats.byDifficulty)
        .map(([k, v]) => `${k}=${v}`)
        .join(', '),
  );
  return lines.join('\n');
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function cli() {
  const files = {
    riddles: resolve(ROOT, 'data/hunt/riddles.json'),
    themes: resolve(ROOT, 'data/hunt/themes.json'),
    rewards: resolve(ROOT, 'data/hunt/rewards.json'),
    registry: resolve(ROOT, 'data/campus-registry.json'),
  };
  let data;
  try {
    data = {
      riddles: readJson(files.riddles),
      themes: readJson(files.themes),
      rewards: readJson(files.rewards),
      registry: readJson(files.registry),
    };
  } catch (error) {
    console.error('Hunt validation failed: could not read data/hunt/*.json');
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
  const result = validateHunt(data);
  for (const warning of result.warnings) console.warn('warn: ' + warning);
  if (result.errors.length) {
    for (const error of result.errors) console.error('error: ' + error);
    console.error(`\nHunt validation failed with ${result.errors.length} error(s).`);
    process.exit(1);
  }
  console.log('Hunt validation passed.');
  console.log(formatCoverage(result.stats));
}

const invoked = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) cli();

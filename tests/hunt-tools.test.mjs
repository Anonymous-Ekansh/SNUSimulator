import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateHunt } from '../tools/validate_hunt.mjs';
const read = (f) => JSON.parse(readFileSync('data/' + f + '.json'));
const data = {
  riddles: read('hunt/riddles'),
  themes: read('hunt/themes'),
  registry: read('campus-registry'),
};
for (const [name, mutate] of Object.entries({
  leak: (p, c) => (c.text = p.name),
  source: (p, c) => (c.facts[0].source = ''),
  unresolved: (p) => (p.evidence = 'unresolved'),
  restricted: (p) => (p.restricted = true),
  length: (p, c) => (c.text = 'word '.repeat(45)),
  empty: (p, c, t) => (t.placeIds = []),
  unknown: (p, c) => (c.placeId = 'missing'),
}))
  test(name, () => {
    const copy = structuredClone(data);
    mutate(copy.riddles.places[0], copy.riddles.riddles[0], copy.themes.themes[0]);
    assert.ok(validateHunt(copy).errors.length);
  });

test('catalogue cannot exceed 98 riddles', () => {
  const copy = structuredClone(data);
  const list = copy.riddles.riddles;
  while (list.length < 99) list.push({ ...list[0], id: 'extra-' + list.length });
  assert.ok(validateHunt(copy).errors.some((message) => message.includes('98-riddle limit')));
});

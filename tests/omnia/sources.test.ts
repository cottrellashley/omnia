import { expect, test } from 'vitest';
import { rulesInWords } from '../../apps/omnia/sources.ts';
import type { Source } from '../../contract/evidence.ts';

/* What the page says of the sources of a world. */

const TERMS = { licence: 'Free for all', credit: 'Nobody' };
const SOURCES: readonly Source[] = [
  { id: 'block:made/map', title: 'The map of today', ...TERMS },
  { id: 'block:made/people', title: 'How many people lived here, by year', ...TERMS },
];

test('what rules worked out says so, with the facts that they worked with by their titles', () => {
  const rules = { name: 'the past of a region', version: 3, from: ['block:made/map', 'block:made/people'] };
  expect(rulesInWords(rules, SOURCES)).toBe(
    'Nobody saw this. Rules worked it out, "the past of a region", version 3. They worked with The map of today; How many people lived here, by year.',
  );
});

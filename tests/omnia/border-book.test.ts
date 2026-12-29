import { readFileSync } from 'node:fs';
import { afterEach, expect, test } from 'vitest';
import { borderChapter, registerBorders } from '../../apps/omnia/borders/book.ts';
import { parseIndex } from '../../apps/omnia/borders/records.ts';
import { entryFor, findPages } from '../../apps/omnia/pages/library.ts';

const file = new URL('../../apps/omnia/borders/data/borders.atlas', import.meta.url);
const index = parseIndex(JSON.parse(readFileSync(file, 'utf8')));
afterEach(() => registerBorders({ polities: [], periods: [] }));

test('only a loaded atlas offers border articles, and only searches list them', () => {
  const first = 'border/sumerian-city-states';
  const regular = findPages('');
  expect(entryFor(first)).toBeUndefined();
  expect(findPages('sumerian city states')).toEqual([]);
  registerBorders(index);
  expect(findPages('  ')).toEqual(regular);
  expect(findPages('Sumerian City States West Asia').map((r) => r.id)).toEqual([first]);
  const results = findPages('Borders').filter((r) => r.id.startsWith('border/'));
  expect(results).toHaveLength(index.polities.filter((p) => !p.whole).length);
  for (const p of index.polities) {
    const id = `border/${p.id}`;
    expect(entryFor(id)?.name).toBe(p.whole ? undefined : p.name);
  }
  expect(entryFor(`${first}/extra`)).toBeUndefined();
});

test('map years include the first and last recorded years and stop at the evidence', () => {
  registerBorders(index);
  const sumer = borderChapter('border/sumerian-city-states');
  expect(sumer?.field).toContain('3400 BC – 1761 BC');
  expect(sumer?.next.map((id) => entryFor(id)?.name)).toContain('Akkadian Empire');
  expect(borderChapter('border/roman-empire')?.field).toContain('31 BC – AD 394');
  expect(borderChapter('border/later-zhou')?.field).toMatch(/AD 960$/);
  const usa = borderChapter('border/united-states-of-america');
  expect(usa?.field).toContain('1776 – 2024');
  expect(usa?.lead).toContain('2014');
  expect(usa?.sources).toContainEqual(['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/']);
  expect(borderChapter('border/british-raj')?.lead).toContain('British Empire');
});

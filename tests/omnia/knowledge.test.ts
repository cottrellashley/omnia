import { expect, test } from 'vitest';
import { type Notes, periodsOf } from '../../apps/omnia/knowledge.ts';
import { gregorian } from '../../contract/time/gregorian.ts';
import facts from '../../top/cosmos/New Jersey state boundary/notes.json' with { type: 'json' };

const notes: Notes = facts;
const { value: calendar } = gregorian('2000-01-01');
if (!calendar) throw new Error('The calendar should open.');
function at(words: string) {
  const date = calendar?.read(words).value;
  if (!date) throw new Error(words);
  return date.from;
}

test('each value is scoped, dated, and traceable to a particular publication', () => {
  for (const topic of notes.topics) {
    const when = periodsOf(topic, calendar);
    for (const record of topic.periods) {
      expect(when(at(record.start))).toBe(record);
      expect(when(at(record.end))).not.toBe(record);
      expect(record.values).toHaveLength(2);
      for (const row of record.values) {
        expect(Number.isInteger(row.value)).toBe(true);
        expect(row.scope).not.toBe('');
        expect(row.sources.length).toBeGreaterThan(0);
        for (const id of row.sources) {
          const reference = notes.sources[id];
          expect(reference?.url).toMatch(/^https:\/\//);
          expect(reference?.locator).toBeTruthy();
          expect(reference?.published).toMatch(/^\d{4}-\d\d-\d\d$/);
        }
      }
    }
  }
});

test('hours worked follow the local change at midnight. The estimate follows the state of residence', () => {
  const [law, economy] = notes.topics.map((topic) => periodsOf(topic, calendar));
  if (!law || !economy) throw new Error('Both questions are needed.');
  for (const [date, values] of [
    ['2025-01-01 04:59:59', [1600, 1513]],
    ['2025-01-01 05:00', [1650, 1549]],
    ['2026-09-22 19:00', [1700, 1592]],
    ['2025-01-01 04:59:59', [1600, 1513]],
  ] as const)
    expect(law(at(date))?.values.map((row) => row.value)).toEqual(values);
  expect(law(at('2027-01-01 05:00'))).toBeUndefined();
  const autumn = economy(at('2026-09-22 19:00'));
  expect(autumn?.values.map((row) => [row.place, row.value])).toEqual([
    ['New York State', 43],
    ['New Jersey', 42],
  ]);
  expect(autumn?.values.every((row) => row.scope.includes('preliminary'))).toBe(true);
  expect(economy(at('2025-10-01'))).toBeUndefined();
  expect(economy(at('2024-06-01'))?.label).toContain('Annual average');
  expect(economy(at('1880-06-01'))).toBeUndefined();
});

import { expect, test } from 'vitest';
import { type LivesEntry, type StaysPage, sizeOfStep } from '../../contract/lives.ts';
import { asRows, fromRows } from '../../contract/lives-rows.ts';
import type { PageLink } from '../../contract/pages.ts';
import { randomWholes } from '../random.ts';

const whole = randomWholes(1580n);

/** One of some values, each as likely as the others. */
function oneOf<Value>(values: readonly Value[]): Value {
  return values[whole(0, values.length)] as Value;
}

function randomLink(): PageLink {
  const page = Array.from({ length: 32 }, () => whole(0, 16).toString(16)).join('');
  return { page, bytes: whole(1, 60_000) };
}

/** What the directory says of a tile with so many pages, which share so many dates and models. */
function randomEntry(pages: number, shared: number): LivesEntry {
  const some = <Value>(made: () => Value) => Array.from({ length: shared }, made);
  const dates = some(() => ({ day: whole(-200_000, 10_000), nanoseconds: whole(0, 86_400_000_000_000) }));
  const spans = some(() => ({ days: whole(1, 90_000), nanoseconds: whole(0, 86_400_000_000_000) }));
  const models = some(randomLink);
  return {
    pages: Array.from({ length: pages }, (): StaysPage => {
      return {
        ...randomLink(),
        tile: { face: whole(0, 6), level: 14, x: whole(0, 2 ** 14), y: whole(0, 2 ** 14) },
        heights: [whole(-430, 0), whole(0, 8_849)],
        dates: { from: oneOf(dates), to: oneOf(dates) },
        largest: sizeOfStep(whole(0, 256)),
        reach: whole(1, 900_000) / 1_000,
        ...(whole(0, 2) && { longest: oneOf(spans) }),
        ...(whole(0, 2) && { standsFor: whole(1, 60) }),
        models: Array.from({ length: whole(0, 4) }, () => oneOf(models)),
      };
    }),
    heights: [-430, 8_849],
    below: [true, false, false, true],
  };
}

test('what the directory says of a tile comes back from its rows as it was, to the last digit', () => {
  for (let round = 0; round < 50; round += 1) {
    const entry = randomEntry(whole(0, 60), whole(1, 30));
    expect(fromRows(JSON.parse(JSON.stringify(asRows(entry))))).toEqual(entry);
  }
});

test('rows take less than half of what the same takes with a word beside each number', () => {
  const entry = randomEntry(2_000, 100);
  expect(JSON.stringify(asRows(entry)).length).toBeLessThan(JSON.stringify(entry).length / 2);
});

test('pages that share a date or a model say it once, and hold it once when they are read', () => {
  const entry = randomEntry(500, 3);
  const rows = asRows(entry);
  expect([rows.dates.length, rows.spans.length, rows.models.length]).toEqual([3, 3, 3]);
  const read = fromRows(rows).pages.flatMap(({ dates, models }) => [dates.from, dates.to, ...models]);
  expect(new Set(read).size).toBe(6);
});

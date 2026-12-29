import { expect, test } from 'vitest';
import {
  coverOfLayer,
  daysOfTowns,
  isMade,
  LAYERS_A_LEVEL,
  type Made,
  madeFrom,
  nameOfMade,
  whenAt,
} from '../../contract/made.ts';
import { hashOf } from '../../contract/pages.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { randomWholes } from '../random.ts';

const tile = { face: 3, level: 14, x: 5, y: 11_000 };
const made: Made = {
  holds: 'covers',
  of: 'block:one/home',
  rules: 'abc',
  plate: 'north',
  tile,
  here: '{"surfaces":[]}',
};

test('the name of a made page says all that it is made from, and no name of a cooked page looks like it', async () => {
  expect(madeFrom(nameOfMade(made))).toEqual(made);
  expect(isMade(nameOfMade(made))).toBe(true);
  expect(isMade(await hashOf(Uint8Array.of(1, 2, 3)))).toBe(false);
});

test('two pages that are made from anything different have different names', () => {
  const others: Made[] = [
    { ...made, holds: 'crowds' },
    { ...made, plate: 'none' },
    { ...made, here: '{"surfaces":[1]}' },
    { ...made, rules: 'abd' },
    { ...made, tile: { ...tile, x: 6 } },
  ];
  expect(new Set([made, ...others].map(nameOfMade)).size).toBe(others.length + 1);
});

test('the layers of one level lie over those of the one before, and each says which cover it is', () => {
  for (const layer of [0, 5, 63, 64, 767]) {
    expect(coverOfLayer(layer + LAYERS_A_LEVEL)).toBe(coverOfLayer(layer));
    expect(coverOfLayer(layer)).toBe(layer % 64);
  }
});

const at = (day: number, nanoseconds = 0): ExactDate => ({ day, nanoseconds });
const STEPS = [at(-1_000_000), at(-3_000), at(-2_000, 5), at(40)];

test('one date stands for all in a quarter of a step, and lies in that quarter', () => {
  const random = randomWholes(3n);
  const seen = new Map<string, ExactDate[]>();
  for (let many = 0; many < 4_000; many += 1) {
    const date = at(random(-3_100, 100), random(0, 86_399) * 1e9);
    const stands = whenAt(STEPS, date);
    // Whoever asks again with the date that stands for the others gets that one.
    expect(whenAt(STEPS, stands)).toEqual(stands);
    const key = JSON.stringify(stands);
    seen.set(key, [...(seen.get(key) ?? []), date]);
  }
  const all = [...seen.entries()].map(([key, dates]) => {
    const inOrder = dates.sort(compareDates);
    return {
      stands: JSON.parse(key) as ExactDate,
      first: inOrder[0] as ExactDate,
      last: inOrder.at(-1) as ExactDate,
    };
  });
  all.sort((one, other) => compareDates(one.stands, other.stands));
  // The last quarter before 3,000 days ago, four quarters in each of the two steps after it, and all that comes later.
  expect(all).toHaveLength(10);
  for (const [nth, { first, last }] of all.entries()) {
    const next = all[nth + 1];
    expect(compareDates(first, last)).toBeLessThanOrEqual(0);
    if (next) expect(compareDates(last, next.first)).toBeLessThan(0);
  }
  for (const { stands, first, last } of all.slice(1, -1)) {
    expect(compareDates(first, stands)).toBeLessThanOrEqual(0);
    expect(compareDates(stands, last)).toBeLessThanOrEqual(0);
  }
});

test('towns are told for some 25 years at once, and every day lies in the time that is told for it', () => {
  for (let day = -4_000_000; day < 10_000; day += 997) {
    const days = daysOfTowns(at(day), 1);
    const { from, to } = days;
    expect(from <= day && day < to).toBe(true);
    expect((to - from) / 365.2425).toBeCloseTo(25, 2);
    // Whoever asks on the first day of it or on the last gets the same name of the page, and the next time begins where it ends.
    expect(daysOfTowns(at(from), 1)).toEqual(days);
    expect(daysOfTowns(at(to - 1, 5), 1)).toEqual(days);
    expect(daysOfTowns(at(to), 1).from).toBe(to);
  }
});

test('where many years go by from one picture of a town to the next, it is told as it stands on one day', () => {
  expect(daysOfTowns(at(-700_000), 40_000)).toEqual({ from: -700_000, to: -700_000 });
});

test('before the first step and after the last one nothing changes any more', () => {
  expect(whenAt(STEPS, at(-9_000_000))).toEqual(whenAt(STEPS, at(-1_000_001)));
  expect(whenAt(STEPS, at(40))).toEqual(at(40));
  expect(whenAt(STEPS, at(4_000_000))).toEqual(at(40));
  expect(whenAt([], at(7, 3))).toEqual(at(7, 3));
});

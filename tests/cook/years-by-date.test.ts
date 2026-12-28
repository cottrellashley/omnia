import { describe, expect, test } from 'vitest';
import { acrossGrid } from '../../contract/grids.ts';
import { TILE_PIXELS } from '../../contract/tiles.ts';
import { addSpan, compareDates, type ExactDate, spanOf } from '../../contract/time/dates.ts';
import { notchAt } from '../../contract/time/notches.ts';
import { insideYears, MOST_DATES, reachedIn } from '../../contract/years.ts';
import { type CutOfYears, cutByDate } from '../../cook/years/cut.ts';
import { type Runs, runsOf } from '../../cook/years/runs.ts';
import { randomWholes } from '../random.ts';
import type { Random } from './shapes.ts';

/* How the history of a tile is cut into pages, with random histories held against what is true of them. */

/** Some rows of a grid are enough here. */
const PIXELS = 8 * acrossGrid(TILE_PIXELS);
const NO_LIMIT = Number.POSITIVE_INFINITY;

const datesFrom = (many: number) => {
  return Array.from({ length: many }, (_, at): ExactDate => ({ day: 40 * at, nanoseconds: at }));
};
const AN_INSTANT_BACK = spanOf(-1n);

/** A random history: each pixel is covered up to so many times, and each time for no more than so many dates. */
function randomRuns(random: Random, dates: number, most: { times: number; lasting: number }): Runs {
  return runsOf(PIXELS, (_, add) => {
    let from = random(0, dates);
    for (let time = random(0, most.times + 1); time > 0 && from < dates; time -= 1) {
      const until = Math.min(dates, from + random(1, most.lasting + 1));
      add(from, until);
      from = until + random(1, most.lasting + 1);
    }
  });
}

/** Which pixels are covered on one of the dates, straight from the runs. */
function truthOn({ starts, list }: Runs, date: number): Uint8Array {
  return Uint8Array.from({ length: PIXELS }, (_, pixel) => {
    for (let run = starts[pixel] as number; run < (starts[pixel + 1] as number); run += 2) {
      if ((list[run] as number) <= date && date < (list[run + 1] as number)) return 1;
    }
    return 0;
  });
}

function shownOn(cuts: readonly CutOfYears[], date: ExactDate): Uint8Array {
  const starts = cuts.map(({ dates }) => dates[0] as ExactDate);
  const { dates, years } = cuts[notchAt(starts, date)] as CutOfYears;
  const reached = reachedIn(dates, date);
  return Uint8Array.from({ length: PIXELS }, (_, at) => {
    return insideYears(years.from[at] as number, years.until[at] as number, reached) > 0 ? 1 : 0;
  });
}

const countIn = (pixels: Uint8Array) => pixels.reduce((sum, one) => sum + one, 0);
const unlike = (one: Uint8Array, other: Uint8Array) => {
  return one.reduce((sum, covered, at) => sum + (covered === other[at] ? 0 : 1), 0);
};
/** So many pixels may be shown wrongly for one reason, while so many are covered. */
const mayDiffer = (covered: number) => Math.min(covered / 8, 2 * Math.sqrt(covered));

const HISTORIES = [
  { called: 'that lasts long', dates: 300, times: 2, lasting: 200 },
  { called: 'that flickers', dates: 300, times: 6, lasting: 12 },
  { called: 'with something new on every date', dates: 400, times: 1, lasting: 12 },
];

describe.each(HISTORIES)('a history $called', ({ dates: many, times, lasting }) => {
  const random = randomWholes(135n);
  const dates = datesFrom(many);
  const runs = randomRuns(random, many, { times, lasting });
  const cuts = cutByDate(runs, { from: 0, until: many }, dates, NO_LIMIT);

  test('is told by pages that follow each other, each with no more dates than it has room for', () => {
    expect(cuts[0]?.dates[0]).toEqual(dates[0]);
    for (const [at, { dates }] of cuts.entries()) {
      expect(dates.length).toBeLessThanOrEqual(MOST_DATES);
      expect(dates.every((date, at) => at === 0 || compareDates(dates[at - 1] as ExactDate, date) < 0)).toBe(
        true,
      );
      if (at > 0) expect(dates[0]).toEqual(cuts[at - 1]?.dates.at(-1));
    }
  });

  test('is shown on every date but for a few pixels', () => {
    for (const [at, date] of dates.entries()) {
      const truth = truthOn(runs, at);
      expect(unlike(truth, shownOn(cuts, date))).toBeLessThanOrEqual(2 * mayDiffer(countIn(truth)));
    }
  });

  test('is told as well where there is little room, by more pages', () => {
    const small = cutByDate(runs, { from: 0, until: many }, dates, 700);
    expect(small.length).toBeGreaterThan(cuts.length);
    for (const date of cuts.flatMap(({ dates }) => dates)) {
      expect(unlike(shownOn(small, date), shownOn(cuts, date))).toBe(0);
    }
  });
});

test('a great change is told on its very day, and not an instant before', () => {
  const [random, many] = [randomWholes(137n), 400];
  // Nothing is covered twice here, so there is no short time without a house that could be left out.
  const runs = randomRuns(random, many, { times: 1, lasting: 12 });
  const dates = datesFrom(many);
  const cuts = cutByDate(runs, { from: 0, until: many }, dates, NO_LIMIT);
  let great = 0;
  for (let at = 1; at < many; at += 1) {
    const [before, after] = [truthOn(runs, at - 1), truthOn(runs, at)];
    if (unlike(before, after) <= mayDiffer(Math.min(countIn(before), countIn(after))) / 2) continue;
    great += 1;
    const date = dates[at] as ExactDate;
    expect(unlike(before, shownOn(cuts, addSpan(date, AN_INSTANT_BACK)))).toBe(0);
    expect(unlike(after, shownOn(cuts, date))).toBe(0);
  }
  expect(great).toBeGreaterThan(MOST_DATES);
});

test('more than 255 dates make more than one page', () => {
  const runs = randomRuns(randomWholes(136n), 400, { times: 1, lasting: 12 });
  const cuts = cutByDate(runs, { from: 0, until: 400 }, datesFrom(400), NO_LIMIT);
  expect(cuts.length).toBeGreaterThan(1);
  expect(cuts.some(({ dates }) => dates.length === MOST_DATES)).toBe(true);
});

test('what is built again on the very last date is told, by a page of its own', () => {
  const runs = runsOf(PIXELS, (pixel, add) => {
    if (pixel !== 300) return;
    add(0, 2);
    add(3, 4);
  });
  const dates = datesFrom(4);
  const cuts = cutByDate(runs, { from: 0, until: 4 }, dates, NO_LIMIT);
  expect(dates.map((date) => shownOn(cuts, date)[300])).toEqual([1, 1, 0, 1]);
  expect(shownOn(cuts, { day: 9999, nanoseconds: 0 })[300]).toBe(1);
  expect(cuts.at(-1)?.dates).toEqual([dates[3]]);
});

test('what was there before the first date is there from that date on', () => {
  const runs = runsOf(PIXELS, (pixel, add) => {
    if (pixel < 9) add(0, 3);
  });
  const dates = datesFrom(4);
  const cuts = cutByDate(runs, { from: 1, until: 4 }, dates, NO_LIMIT);
  expect(cuts[0]?.dates[0]).toEqual(dates[1]);
  expect([1, 2, 3].map((at) => countIn(shownOn(cuts, dates[at] as ExactDate)))).toEqual([9, 9, 0]);
});

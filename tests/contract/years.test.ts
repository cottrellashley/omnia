import { describe, expect, test } from 'vitest';
import { NUMBERS_IN_TILE } from '../../contract/grids.ts';
import { contentIn, layOut } from '../../contract/page-file.ts';
import { hashOf, type YearsHeader } from '../../contract/pages.ts';
import { addSpan, type ExactDate, spanOf } from '../../contract/time/dates.ts';
import { insideYears, MOST_DATES, NOT_YET, reachedIn, yearsIn } from '../../contract/years.ts';
import { randomWholes } from '../random.ts';

/** So many dates, a thousand days apart. */
function datesFrom(day: number, many: number): ExactDate[] {
  return Array.from({ length: many }, (_, at) => ({ day: day + 1000 * at, nanoseconds: 500 }));
}

const HEADER: YearsHeader = {
  contract: 0,
  holds: 'years',
  of: 'block:up/ball',
  part: 'built up',
  layer: 'town',
  tile: { face: 0, level: 0, x: 0, y: 0 },
  dates: datesFrom(0, 3),
};

describe('which of its dates a page has reached', () => {
  const dates = datesFrom(0, 3);

  test('is told exactly, and the way to the next one as a share', () => {
    for (const [at, date] of dates.entries()) expect(reachedIn(dates, date)).toBe(at);
    expect(reachedIn(dates, { day: 250, nanoseconds: 500 })).toBe(0.25);
    expect(reachedIn(dates, { day: 1500, nanoseconds: 500 })).toBe(1.5);
  });

  test('is the first one before it, and the last one ever after', () => {
    expect(reachedIn(dates, { day: -7, nanoseconds: 0 })).toBe(0);
    expect(reachedIn(dates, { day: 9999, nanoseconds: 0 })).toBe(2);
    expect(reachedIn(datesFrom(4, 1), { day: 9999, nanoseconds: 0 })).toBe(0);
  });

  test('is not the next one a nanosecond too soon', () => {
    // Far from the next date a nanosecond is lost in the share. Next to it, the two dates of a fire are told apart.
    const fire = dates[1] as ExactDate;
    const pair = [dates[0] as ExactDate, addSpan(fire, spanOf(-1n)), fire];
    expect(reachedIn(pair, addSpan(fire, spanOf(-1n)))).toBe(1);
    expect(reachedIn(pair, fire)).toBe(2);
  });
});

describe('whether a layer covers a pixel', () => {
  test('is exact on each date of a page: from its first one on, and up to its last', () => {
    for (let from = 0; from <= 5; from += 1) {
      for (let until = from + 1; until <= 6; until += 1) {
        for (let reached = 0; reached <= 6; reached += 1) {
          const inside = insideYears(from, until, reached);
          expect(inside > 0).toBe(from <= reached && reached < until);
          expect(Math.abs(inside)).toBe(1);
        }
      }
    }
  });

  test('goes over evenly between two dates, and changes halfway', () => {
    expect([2, 2.25, 2.5, 2.75, 3].map((reached) => insideYears(3, 6, reached))).toEqual([
      -1, -0.5, 0, 0.5, 1,
    ]);
    expect([5, 5.25, 5.5, 5.75, 6].map((reached) => insideYears(3, 6, reached))).toEqual([
      1, 0.5, 0, -0.5, -1,
    ]);
  });

  test('is never so where the page has no date for it, and stays so where no end comes', () => {
    const last = MOST_DATES - 1;
    expect(insideYears(NOT_YET, NOT_YET, last)).toBe(-1);
    expect(insideYears(0, NOT_YET, last)).toBe(1);
    expect(insideYears(last, NOT_YET, last)).toBe(1);
  });
});

test('a page of years comes back from its file as it was laid out', async () => {
  const whole = randomWholes(133n);
  const grid = () => Uint8Array.from({ length: NUMBERS_IN_TILE }, () => whole(0, 256));
  const years = { from: grid(), until: grid() };
  const page = layOut(HEADER, [], [years.from, years.until]);
  expect(await contentIn(await hashOf(page), page)).toEqual({ value: { header: HEADER, years } });
});

test('a page of years has room for 255 dates and no more', async () => {
  const pageOf = (dates: readonly ExactDate[]) => {
    return layOut(
      { ...HEADER, dates },
      [],
      [new Uint8Array(NUMBERS_IN_TILE), new Uint8Array(NUMBERS_IN_TILE)],
    );
  };
  const faultOf = async (page: Uint8Array<ArrayBuffer>) => (await contentIn(await hashOf(page), page)).fault;
  expect(await faultOf(pageOf(datesFrom(0, 255)))).toBeUndefined();
  expect(await faultOf(pageOf(datesFrom(0, 256)))).toBe(
    'The head of this page is wrong. A page of years has room for 255 dates, and this one names 256.',
  );
});

test('two grids that are too short or too long are refused in plain words', () => {
  for (const length of [0, NUMBERS_IN_TILE, 2 * NUMBERS_IN_TILE + 1]) {
    expect(yearsIn(new Uint8Array(length))).toEqual({
      fault: `This page should hold 2 grids of ${NUMBERS_IN_TILE} bytes, and it holds ${length} bytes.`,
    });
  }
});

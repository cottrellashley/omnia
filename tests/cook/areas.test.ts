import { expect, test } from 'vitest';
import type { Widths } from '../../contract/directory.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { type Area, coverOf, holesIn, sharedBy, topOf } from '../../cook/cover/areas.ts';
import { cover, type Piece } from '../oracles/cover.ts';
import { inOne } from '../oracles/time.ts';
import { randomWholes } from '../random.ts';

/** The top of the ruler, for the oracle, which knows no widths without an end. */
const TOP = 100;

function forOracle<Any extends Area>(area: Any): Any & Piece {
  return { ...area, widths: [area.widths.from, area.widths.to ?? TOP] };
}

/** Whether one area holds the whole of a square of the oracle, or nothing of it. Nothing lies in between. */
function holds({ dates, widths }: Area, square: Piece): boolean {
  const areInTime =
    inOne(dates.from) <= inOne(square.dates.from) && inOne(square.dates.to) <= inOne(dates.to);
  return areInTime && widths.from <= square.widths[0] && square.widths[1] <= Math.min(TOP, topOf(widths));
}

test('random areas cover just the squares that the oracle says they cover', () => {
  const random = randomWholes(3n);
  // A day more or less and a nanosecond more or less both make a cut, so both are tried.
  const date = (): ExactDate => ({ day: random(0, 6), nanoseconds: random(0, 3) });
  const area = (): Area => {
    const [from, to] = [date(), date()].sort((a, b) => Number(inOne(a) - inOne(b))) as [ExactDate, ExactDate];
    const [least, most] = [random(0, 9), random(0, 9)].sort((a, b) => a - b) as [number, number];
    const widths: Widths = random(0, 4) === 0 ? { from: least } : { from: least, to: most + 1 };
    return { dates: { from, to: { ...to, nanoseconds: to.nanoseconds + 1 } }, widths };
  };
  for (let round = 0; round < 400; round += 1) {
    const [whole, by] = [area(), Array.from({ length: random(0, 7) }, area)];
    const pieces = coverOf(whole, by);
    const squares = cover(forOracle(whole), by.map(forOracle));
    expect(squares.length).toBeGreaterThan(0);
    for (const square of squares) {
      const held = pieces.filter((piece) => holds(piece, square));
      expect(held.map(({ isCovered }) => isCovered)).toEqual([square.by.length > 0]);
    }
    // No piece is larger than the squares in it, so nothing but the whole is spoken of.
    for (const piece of pieces) {
      const inIt = squares.filter((square) => holds(piece, square));
      expect(inIt.reduce((sum, square) => sum + sizeOf(square), 0n)).toBe(sizeOf(forOracle(piece)));
    }
    expect(holesIn(whole, by)).toEqual(pieces.flatMap(({ isCovered, ...area }) => (isCovered ? [] : [area])));
  }
});

function sizeOf({ dates, widths }: Piece): bigint {
  return (inOne(dates.to) - inOne(dates.from)) * BigInt(widths[1] - widths[0]);
}

test('a hole of one nanosecond and one width is found, and one of nothing is none', () => {
  const dates = (from: number, to: number) => ({
    from: { day: 5, nanoseconds: from },
    to: { day: 5, nanoseconds: to },
  });
  const whole: Area = { dates: dates(0, 100), widths: { from: 1 } };
  const round = [
    { dates: dates(0, 40), widths: { from: 1 } },
    { dates: dates(40, 41), widths: { from: 1, to: 8 } },
    { dates: dates(40, 41), widths: { from: 16 } },
    { dates: dates(41, 100), widths: { from: 1 } },
  ];
  expect(holesIn(whole, round)).toEqual([{ dates: dates(40, 41), widths: { from: 8, to: 16 } }]);
  expect(holesIn(whole, [...round, { dates: dates(30, 50), widths: { from: 8, to: 16 } }])).toEqual([]);
});

test('two areas that only touch share nothing', () => {
  const [day, next, last] = [0, 1, 2].map((day) => ({ day, nanoseconds: 0 })) as [
    ExactDate,
    ExactDate,
    ExactDate,
  ];
  const area: Area = { dates: { from: day, to: next }, widths: { from: 1, to: 2 } };
  expect(sharedBy(area, { dates: { from: next, to: last }, widths: { from: 1 } })).toBeUndefined();
  expect(sharedBy(area, { dates: { from: day, to: last }, widths: { from: 2 } })).toBeUndefined();
  expect(sharedBy(area, { dates: { from: day, to: last }, widths: { from: 1.5 } })).toEqual({
    dates: { from: day, to: next },
    widths: { from: 1.5, to: 2 },
  });
});

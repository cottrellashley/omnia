import { describe, expect, test } from 'vitest';
import type { SheetInTime } from '../../contract/pictures-by-date.ts';
import type { ExactDate, Span } from '../../contract/time/dates.ts';
import { lotsOf } from '../../cook/map/lots.ts';

/* What the tiles of a picture show through the years, from the sheets that hold them. */

const day = (day: number): ExactDate => ({ day, nanoseconds: 0 });
const days = (days: number): Span => ({ days, nanoseconds: 0 });
const known = (at: number) => ({ date: day(at), doubt: days(0) });
const alive = (start?: number, end?: number, takes?: number): SheetInTime => ({
  life: {
    ...(start !== undefined && { start: known(start) }),
    ...(end !== undefined && { end: known(end) }),
  },
  ...(takes !== undefined && { takes: days(takes) }),
});

/** What one tile shows that all these sheets hold: for each key its day, its sheet, and whether it goes over. */
function shownBy(sheets: readonly SheetInTime[], lasts = { from: day(0), to: day(100) }) {
  const holders = new Map([['tile', sheets.map((_, at) => at)]]);
  const [lot] = lotsOf(holders, sheets, lasts);
  return (lot?.keys ?? []).map(({ from, blends }, at) => {
    return [from.day, lot?.shows[at], ...(blends ? ['goes over'] : [])];
  });
}

describe('a tile that some sheets hold', () => {
  test('has one key where nothing changes', () => {
    expect(shownBy([{}])).toEqual([[0, 0]]);
    expect(shownBy([alive(undefined, 100)])).toEqual([[0, 0]]);
  });

  test('goes over into the next sheet for as long as that takes to come', () => {
    expect(shownBy([{}, alive(20, 40, 5)])).toEqual([
      [0, 0],
      [20, 0, 'goes over'],
      [25, 1],
      [40, 1, 'goes over'],
      [45, 0],
    ]);
  });

  test('changes at once where the recipe says no time for it', () => {
    expect(shownBy([{}, alive(20, 40)])).toEqual([
      [0, 0],
      [20, 1],
      [40, 0],
    ]);
  });

  test('goes over from one into the next where each change begins as the last one ends', () => {
    expect(shownBy([alive(undefined, 30), alive(30, 60, 30), alive(60, undefined, 40)])).toEqual([
      [0, 0],
      [30, 0, 'goes over'],
      [60, 1, 'goes over'],
      [100, 2],
    ]);
  });

  test('is on its way already where its map begins in the middle of a change', () => {
    const lasts = { from: day(22), to: day(100) };
    expect(shownBy([{}, alive(20, 40, 5)], lasts)).toEqual([
      [20, 0, 'goes over'],
      [25, 1],
      [40, 1, 'goes over'],
      [45, 0],
    ]);
  });

  test('begins with what shows as its map begins, and leaves out what comes once that is gone', () => {
    const lasts = { from: day(50), to: day(80) };
    expect(shownBy([{}, alive(20, 30, 5), alive(60, 90), alive(95)], lasts)).toEqual([
      [35, 0],
      [60, 2],
    ]);
  });
});

test('tiles that the same sheets hold make one lot', () => {
  const holders = new Map([
    ['one', [0]],
    ['two', [0, 1]],
    ['three', [0]],
    ['four', [0, 1]],
  ]);
  const lots = lotsOf(holders, [{}, alive(20, 30)], { from: day(0), to: day(100) });
  expect(lots.map(({ tiles, shows }) => [tiles, shows])).toEqual([
    [['one', 'three'], [0]],
    [
      ['two', 'four'],
      [0, 1, 0],
    ],
  ]);
});

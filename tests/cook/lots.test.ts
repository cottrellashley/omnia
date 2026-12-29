import { describe, expect, test } from 'vitest';
import type { SheetInTime } from '../../contract/pictures-by-date.ts';
import type { ExactDate, Span } from '../../contract/time/dates.ts';
import { type Before, type Lot, lotsOf, NONE, type SheetOfLot } from '../../cook/map/lots.ts';
import { chances } from '../brain/views.ts';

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

const LASTS = { from: day(0), to: day(100) };

/** The lot of one tile that all these sheets hold. `before` tells how its ground was before, if anything does. */
function lotOf(sheets: readonly SheetOfLot[], over?: Lot, lasts = LASTS, before?: Before): Lot {
  const holder = { sheets: sheets.map((_, at) => at), ...(before && { before }), ...(over && { over }) };
  const [lot] = lotsOf(new Map([['tile', holder]]), sheets, lasts);
  if (!lot) throw new Error('One tile makes one lot.');
  return lot;
}

/** What a lot shows: for each key its day, its sheet, and whether it goes over. */
function toldBy({ keys, shows }: Lot) {
  return keys.map(({ from, blends }, at) => [from.day, shows[at], ...(blends ? ['goes over'] : [])]);
}

function shownBy(sheets: readonly SheetInTime[], lasts = LASTS) {
  return toldBy(lotOf(sheets, undefined, lasts));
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

describe('a tile with nothing of its own on some dates', () => {
  test('shows nothing until its first sheet comes, which is there at once', () => {
    expect(shownBy([alive(70, undefined, 9)])).toEqual([
      [0, NONE],
      [70, 0],
    ]);
  });

  test('shows nothing after its last sheet, and that goes at once', () => {
    expect(shownBy([alive(undefined, 70, 9)])).toEqual([
      [0, 0],
      [70, NONE],
    ]);
  });
});

describe('a tile under one that had another look', () => {
  const over = lotOf([{}, alive(20, 40, 5)]);

  test('shows its usual look only where the tile over it has wholly that look', () => {
    expect(toldBy(lotOf([{}], over))).toEqual([
      [0, 0],
      [20, NONE],
      [45, 0],
    ]);
  });

  test('hands that on to the tiles under it, whether it shows anything itself or not', () => {
    const between = lotOf([alive(60, 70)], over);
    expect(toldBy(between)).toEqual([
      [0, NONE],
      [20, NONE],
      [45, NONE],
      [60, 0],
      [70, NONE],
    ]);
    expect(toldBy(lotOf([{}], between))).toEqual([
      [0, 0],
      [20, NONE],
      [45, 0],
      [60, NONE],
      [70, 0],
    ]);
  });

  test('keeps every other look of its own', () => {
    expect(toldBy(lotOf([{}, alive(20, 40, 5)], over))).toEqual(toldBy(over));
    expect(toldBy(lotOf([{}, alive(25, 35)], over))).toEqual([
      [0, 0],
      [20, NONE],
      [25, 1],
      [35, NONE],
      [45, 0],
    ]);
  });
});

describe('a tile that comes to its usual look spot by spot', () => {
  /** The sheet that tells how it was before comes after all others in the list. */
  const old = (start: number, end: number, coarser = 0): Before => {
    return { sheet: 9, coarser, time: { start: known(start), end: known(end) } };
  };

  test('goes over into that from the first day of its map on, and has it once every spot does', () => {
    const { keys, shows, isUsual } = lotOf([{}], undefined, LASTS, old(10, 40));
    expect(keys).toEqual([
      { from: day(0), blends: true, bySpot: { since: day(10) } },
      { from: day(40), blends: false },
    ]);
    expect(shows).toEqual([9, 0]);
    // So a finer tile under it shows today's ground as well, by the same sheet.
    expect(isUsual).toEqual([true, true]);
  });

  test('says by how many levels what it was is told more coarsely', () => {
    const [first] = lotOf([{}], undefined, LASTS, old(-50, 40, 3)).keys;
    expect(first).toEqual({ from: day(0), blends: true, bySpot: { since: day(-50), coarser: 3 } });
  });

  test('is on its way still where its map ends before that, and is there where it begins after it', () => {
    expect(toldBy(lotOf([{}], undefined, LASTS, old(10, 140)))).toEqual([
      [0, 9, 'goes over'],
      [140, 0],
    ]);
    expect(toldBy(lotOf([{}], undefined, LASTS, old(-50, 0)))).toEqual([[0, 0]]);
  });

  test('can show another look once every spot has its usual one', () => {
    expect(toldBy(lotOf([{}, alive(60, 80, 5)], undefined, LASTS, old(10, 40)))).toEqual([
      [0, 9, 'goes over'],
      [40, 0],
      [60, 0, 'goes over'],
      [65, 1],
      [80, 1, 'goes over'],
      [85, 0],
    ]);
  });

  test('shows the tile over it where another look comes before that', () => {
    expect(toldBy(lotOf([{}, alive(40, 80)], undefined, LASTS, old(10, 40)))).toEqual([
      [0, NONE],
      [40, 1],
      [80, 0],
    ]);
  });

  test('lets only its shores go so where it showed an older look at first', () => {
    const { keys, shows, isUsual } = lotOf([{}, alive(undefined, 30, 5)], undefined, LASTS, old(-50, 60, 3));
    // The key after that is the one at which the usual look begins to come in, and it still names the older one.
    expect(keys).toEqual([
      { from: day(0), blends: true, bySpot: { since: day(-50), coarser: 3, until: day(60) } },
      { from: day(30), blends: true },
      { from: day(35), blends: false },
    ]);
    expect(shows).toEqual([9, 1, 0]);
    // A finer tile that has only its usual look does not show that before.
    expect(isUsual[0]).toBe(false);
  });

  test('has nothing of it where that older look tells by itself how deep its water is', () => {
    const sheets = [{}, { ...alive(undefined, 30, 5), times: 'first-times.folded' }];
    expect(toldBy(lotOf(sheets, undefined, LASTS, old(-50, 60, 3)))).toEqual(toldBy(lotOf(sheets)));
    // The usual look has such a file as well, and goes over spot by spot all the same.
    const usual = { times: 'times.folded' };
    expect(toldBy(lotOf([usual], undefined, LASTS, old(-50, 60)))).toEqual([
      [0, 9, 'goes over'],
      [60, 0],
    ]);
  });

  test('has nothing of it where that older look is gone at once, or later than the last spot changes', () => {
    for (const life of [alive(undefined, 30), alive(undefined, 60, 5)]) {
      const sheets = [{}, life];
      expect(toldBy(lotOf(sheets, undefined, LASTS, old(-50, 40)))).toEqual(toldBy(lotOf(sheets)));
    }
  });

  test('lies in a lot of its own', () => {
    const tiles = new Map([
      ['with', { sheets: [0], before: old(10, 40) }],
      ['without', { sheets: [0] }],
      ['with as well', { sheets: [0], before: old(10, 40) }],
    ]);
    const lots = lotsOf(tiles, [{}], LASTS);
    expect(lots.map(({ tiles }) => tiles)).toEqual([['with', 'with as well'], ['without']]);
  });
});

test('on any date a tile has its usual look if it and all that are over it have no other', () => {
  const lots = chances(977n);
  /** A usual look or none, and some others that do not meet. */
  const someSheets = (): SheetInTime[] => {
    const dates = [...new Set(Array.from({ length: 2 * lots.whole(0, 3) }, () => lots.whole(1, 99)))];
    dates.sort((one, other) => one - other);
    const dated = dates.flatMap((start, at) => (at % 2 === 0 ? [alive(start, dates[at + 1] ?? 100)] : []));
    return lots.isSo() ? [{}, ...dated] : dated.length > 0 ? dated : [{}];
  };
  const isAlive = ({ life }: SheetInTime, at: number) => {
    return life !== undefined && at >= (life.start?.date.day ?? 0) && at < (life.end?.date.day ?? 100);
  };
  for (let round = 0; round < 300; round += 1) {
    const levels = [
      [{}, ...someSheets().filter(({ life }) => life)],
      someSheets(),
      someSheets(),
      someSheets(),
    ];
    let over: Lot | undefined;
    for (const [level, sheets] of levels.entries()) {
      const lot = lotOf(sheets, over);
      for (let at = 0; at < 100; at += 1) {
        const key = lot.keys.findLastIndex(({ from }) => from.day <= at);
        const other = sheets.findIndex((sheet) => isAlive(sheet, at));
        const hidden = levels.slice(0, level).some((above) => above.some((sheet) => isAlive(sheet, at)));
        const usual = hidden ? NONE : sheets.findIndex(({ life }) => !life);
        expect(lot.shows[key], JSON.stringify({ levels, level, at })).toBe(other >= 0 ? other : usual);
      }
      over = lot;
    }
  }
});

test('tiles that the same sheets hold make one lot', () => {
  const holders = new Map([
    ['one', { sheets: [0] }],
    ['two', { sheets: [0, 1] }],
    ['three', { sheets: [0] }],
    ['four', { sheets: [0, 1] }],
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

import { describe, expect, test } from 'vitest';
import type { LifeOfSheet } from '../../contract/pictures.ts';
import { changesOf, type SheetInTime, tooSoon } from '../../contract/pictures-by-date.ts';
import { compareDates, type ExactDate, type Span } from '../../contract/time/dates.ts';
import type { DateWithDoubt } from '../../contract/time/given.ts';
import { isThere } from '../../contract/time/life.ts';
import { chances } from '../brain/views.ts';

/* Which of the sheets that hold a tile shows there on a date, and when each change begins. */

const day = (day: number): ExactDate => ({ day, nanoseconds: 0 });
const days = (days: number): Span => ({ days, nanoseconds: 0 });
const known = (at: number): DateWithDoubt => ({ date: day(at), doubt: days(0) });
const from = (start: number, end?: number): LifeOfSheet => {
  return { start: known(start), ...(end !== undefined && { end: known(end) }) };
};
const until = (end: number): LifeOfSheet => ({ end: known(end) });

describe('the sheets of one tile', () => {
  test('show in the order of their lives, with the usual look wherever no other shows', () => {
    const sheets = [
      { life: from(50, 60) },
      {},
      { life: from(20, 30), takes: days(4) },
      { life: from(30, 40) },
    ];
    expect(changesOf(sheets)).toEqual([
      { sheet: 1 },
      { from: day(20), sheet: 2, takes: days(4) },
      { from: day(30), sheet: 3 },
      { from: day(40), sheet: 1 },
      { from: day(50), sheet: 0 },
      { from: day(60), sheet: 1 },
    ]);
  });

  test('give the usual look back as slowly as the one that goes had come', () => {
    expect(changesOf([{}, { life: from(20, 30), takes: days(4) }])).toEqual([
      { sheet: 0 },
      { from: day(20), sheet: 1, takes: days(4) },
      { from: day(30), sheet: 0, takes: days(4) },
    ]);
  });

  test('need no usual look where one follows the other from the beginning on', () => {
    expect(changesOf([{ life: from(30) }, { life: until(30) }])).toEqual([
      { sheet: 1 },
      { from: day(30), sheet: 0 },
    ]);
  });

  test('say so where nothing shows', () => {
    expect(changesOf([{ life: from(30) }])).toEqual([{}, { from: day(30), sheet: 0 }]);
    expect(changesOf([{ life: until(20) }, { life: from(30) }]).map(({ sheet }) => sheet)).toEqual([
      0,
      undefined,
      1,
    ]);
  });

  test('come too soon where the last change is not over', () => {
    const [long, short] = [10, 9].map((takes) => changesOf([{}, { life: from(20, 29), takes: days(takes) }]));
    expect(tooSoon(long ?? [])).toEqual({ from: day(29), sheet: 0, takes: days(10) });
    expect(tooSoon(short ?? [])).toBeUndefined();
  });
});

test('on any date the sheet shows that is alive then, and else the usual look', () => {
  const lots = chances(4021n);
  for (let round = 0; round < 500; round += 1) {
    // Lives that follow each other, some of them with a gap. The first may have no start, and the last no end.
    const ends = [...new Set(Array.from({ length: 2 * lots.whole(1, 6) }, () => lots.whole(0, 40)))];
    ends.sort((one, other) => one - other);
    const dated: SheetInTime[] = [];
    for (let at = 0; at + 1 < ends.length; at += lots.isSo() ? 1 : 2) {
      dated.push({ life: from(ends[at] as number, ends[at + 1]) });
    }
    if (dated[0]?.life?.end && lots.isSo()) dated[0] = { life: { end: dated[0].life.end } };
    const sheets = lots.isSo() ? [...dated, {}] : [...dated];
    sheets.sort(() => lots.share() - 0.5);
    const changes = changesOf(sheets);
    for (let at = -1; at <= 41; at += 1) {
      const alive = sheets.findIndex(({ life }) => {
        return life && isThere(day(at), { start: known(-99), ...life });
      });
      const usual = sheets.findIndex(({ life }) => !life);
      const wanted = [alive, usual].find((sheet) => sheet >= 0);
      const shown = changes.findLast(({ from }) => !from || compareDates(from, day(at)) <= 0);
      expect(shown?.sheet, JSON.stringify([sheets, at])).toBe(wanted);
    }
    const dates = changes.flatMap(({ from }) => (from ? [from.day] : []));
    expect(dates).toEqual([...new Set(dates)].sort((one, other) => one - other));
  }
});

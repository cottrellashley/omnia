import { describe, expect, test } from 'vitest';
import { dateFor, wayTo, whenBeside } from '../../apps/omnia/find.ts';
import { type Calendar, calendarOf } from '../../contract/time/calendar.ts';
import type { ExactDate } from '../../contract/time/dates.ts';

/* Where the page takes whoever picks a name out of the list. */

const day = (day: number): ExactDate => ({ day, nanoseconds: 0 });
const PRESENT = day(1000);
const THING = { of: { thing: 'block:one/town' } };
const PLACE = { on: 'block:one/home', at: [14.5, 40.75], width: 1100 } as const;
const TOWN = { of: { town: { ...PLACE, largest: day(30) } } };
const MOMENT = { of: { happening: 'block:one/flood', from: day(-50) } };

describe('the date on which something is to be seen', () => {
  test.for([
    ['stays as it is while the thing is there', { ...THING, from: day(0), until: day(500) }, 100, 100],
    ['stays as it is at the very instant at which the thing comes', { ...THING, from: day(100) }, 100, 100],
    ['is the present for a thing that is not there yet', { ...THING, from: day(200) }, 100, 1000],
    [
      'is the middle of its time for a thing that is long gone',
      { ...THING, from: day(0), until: day(50) },
      100,
      25,
    ],
    [
      'is that too for one that ends at this very instant',
      { ...THING, from: day(0), until: day(100) },
      100,
      50,
    ],
    [
      'is that too where it is still to come and gone by now',
      { ...THING, from: day(200), until: day(300) },
      100,
      250,
    ],
    [
      'is that too where it lasts until the present',
      { ...THING, from: day(200), until: day(1000) },
      100,
      600,
    ],
    ['stays as it is while a town is there', { ...TOWN, from: day(0), until: day(500) }, 100, 100],
    ['is the present for a town that is not there yet', { ...TOWN, from: day(200) }, 100, 1000],
    [
      'is one on which it was as large as ever for a town that was left',
      { ...TOWN, from: day(0), until: day(50) },
      100,
      30,
    ],
    [
      'is that too for a thing that is such a town',
      { of: { ...THING.of, ...TOWN.of }, from: day(0), until: day(50) },
      100,
      30,
    ],
    ['is the beginning of a moment', { ...MOMENT, from: day(-50), until: day(150) }, 100, -50],
    [
      'is the beginning of a moment that is long over',
      { ...MOMENT, from: day(-50), until: day(-40) },
      100,
      -50,
    ],
  ] as const)('%s', ([, entry, now, then]) => {
    expect(dateFor(entry, day(now), PRESENT)).toEqual(day(then));
  });
});

describe('what stands beside a name', () => {
  const { value: calendar } = calendarOf({ name: 'gregorian', dayZero: '1868-01-01' });
  const dated = { release: { start: day(-5e12), present: day(57_706) }, calendar: calendar as Calendar };
  const beside = (entry: object, now: number) => {
    return whenBeside({ name: 'Edo', ...entry } as Parameters<typeof whenBeside>[0], day(now), dated);
  };

  test('is the day and the hour of a thing or a moment, and the year alone of a town', () => {
    expect(beside({ ...MOMENT, from: day(-50) }, 100)).toBe('12 November 1867, 00:00 UTC');
    expect(beside({ ...THING, from: day(200) }, 100)).toBe('29 December 2025, 00:00 UTC');
    expect(beside({ ...TOWN, from: day(200) }, 100)).toBe('2025');
    expect(beside({ ...TOWN, from: day(-900), until: day(50) }, 100)).toBe('1868');
  });

  test('is nothing where the date stays as it is, or where the name says it already', () => {
    expect(beside({ ...TOWN, from: day(0) }, 100)).toBe('');
    expect(beside({ ...TOWN, name: '1868', from: day(-900), until: day(50) }, 100)).toBe('');
  });
});

describe('the way to it', () => {
  const entry = { name: 'The town', language: 'en', typed: 'the town', at: 'block:one/town', rank: 5 };

  test('can arrive inside the local survey while choosing its owner', () => {
    const of = { ...THING.of, place: PLACE };
    expect(wayTo({ ...entry, of, from: day(0) }, day(100), { present: PRESENT })).toEqual([
      { date: day(100), doubt: { days: 1, nanoseconds: 0 }, over: PLACE },
      { fly: { to: entry.at, width: PLACE.width } },
    ]);
  });

  test('is a flight alone where the thing is there already', () => {
    expect(wayTo({ ...entry, ...THING, from: day(0) }, day(100), { present: PRESENT })).toEqual([
      { fly: { to: 'block:one/town' } },
    ]);
  });

  test('says how far off the date may lie, so that nobody comes to a moment by night', () => {
    const doubt = { days: 7, nanoseconds: 0 };
    const moment = { ...entry, ...MOMENT, from: day(-50) };
    const doubts = new Map([['block:one/flood', doubt]] as const);
    expect(wayTo(moment, day(100), { present: PRESENT }, doubts)[0]).toEqual({ date: day(-50), doubt });
    // The middle of the time in which a thing was there stands for all of that time, and the present for itself.
    const gone = { ...entry, ...THING, from: day(0), until: day(50) };
    expect(wayTo(gone, day(100), { present: PRESENT })[0]).toEqual({
      date: day(25),
      doubt: { days: 25, nanoseconds: 0 },
    });
    const late = { ...entry, ...THING, from: day(200) };
    expect(wayTo(late, day(100), { present: PRESENT })[0]).toEqual({ date: PRESENT });
  });

  test('a local event lands at the feature, including when the date is already right', () => {
    const moment = { ...entry, of: { ...MOMENT.of, place: PLACE }, from: day(-50), at: PLACE.on };
    const doubt = { days: 10, nanoseconds: 0 };
    for (const now of [day(-50), day(400)]) {
      expect(wayTo(moment, now, { present: PRESENT }, new Map([[MOMENT.of.happening, doubt]]))).toEqual([
        { date: day(-50), doubt, over: PLACE },
        { fly: { place: PLACE } },
      ]);
    }
  });

  test('search carries its own date uncertainty for a place outside the global timeline', () => {
    const doubt = { days: 182, nanoseconds: 0 };
    const moment = { ...entry, of: { ...MOMENT.of, place: PLACE, doubt }, from: day(-50), at: PLACE.on };
    expect(wayTo(moment, day(100), { present: PRESENT }, new Map())[0]).toEqual({
      date: day(-50),
      over: PLACE,
      doubt,
    });
  });

  test('to a town leads down to its houses by daylight, on the very date where it stands', () => {
    const town = { ...entry, at: PLACE.on, ...TOWN, from: day(0) };
    const aDay = { days: 1, nanoseconds: 0 };
    expect(wayTo(town, day(100), { present: PRESENT })).toEqual([
      { date: day(100), doubt: aDay, over: PLACE },
      { fly: { place: PLACE } },
    ]);
    expect(wayTo({ ...town, until: day(50) }, day(100), { present: PRESENT })).toEqual([
      { date: day(30), doubt: aDay, over: PLACE },
      { fly: { place: PLACE } },
    ]);
    // Where the town has a thing of its own, the view is about that.
    const named = { ...entry, of: { ...THING.of, ...TOWN.of }, from: day(200) };
    expect(wayTo(named, day(100), { present: PRESENT })).toEqual([
      { date: PRESENT, doubt: aDay, over: PLACE },
      { fly: { to: 'block:one/town', width: 1100 } },
    ]);
  });

  test('goes to the date first, because nothing flies to what is not there', () => {
    expect(wayTo({ ...entry, ...MOMENT, from: day(-50) }, day(100), { present: PRESENT })).toEqual([
      { date: day(-50) },
      { fly: { to: 'block:one/town' } },
    ]);
  });
});

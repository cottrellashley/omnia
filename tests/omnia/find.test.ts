import { describe, expect, test } from 'vitest';
import { dateFor, wayTo } from '../../apps/omnia/find.ts';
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

describe('the way to it', () => {
  const entry = { name: 'The town', language: 'en', typed: 'the town', at: 'block:one/town', rank: 5 };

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

  test('to a town leads down to its houses by daylight, on the very date where it stands', () => {
    const town = { ...entry, at: PLACE.on, ...TOWN, from: day(0) };
    const aDay = { days: 1, nanoseconds: 0 };
    expect(wayTo(town, day(100), { present: PRESENT })).toEqual([
      { date: day(100), doubt: aDay, over: PLACE },
      { fly: { place: PLACE } },
    ]);
    expect(wayTo({ ...town, until: day(50) }, day(100), { present: PRESENT })).toEqual([
      { date: day(30), doubt: { days: 365, nanoseconds: 0 }, over: PLACE },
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

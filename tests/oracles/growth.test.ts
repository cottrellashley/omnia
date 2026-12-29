import { expect, test } from 'vitest';
import { type Calendar, calendarOf } from '../../contract/time/calendar.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { sound } from '../contract/time/made-up.ts';
import { worldIn } from '../worlds/worlds.ts';
import { furthestByShare, largestSize, sizeAt } from './growth.ts';
import { middleOf } from './pin.ts';
import { toNumber } from './precise.ts';

/*
 * A world whose sizes can be worked out by hand. The first thing that grows doubles its age four times on the way from
 * 10 to 160 metres, so it doubles its size each time as well. The second does so twice on the way back from 160 to 10,
 * so each doubling of its age leaves a quarter.
 */
const HAND = worldIn([
  {
    path: 'by-hand.yaml',
    text: [
      `
release: hand
calendar: { name: gregorian, day zero: 2000-01-01 }
present: 2001-01-01
ruler: { smallest: 1, largest: 1e6 }
account: made up
first view: { chosen: block:hand/all, angles: { stars: [0, 0] }, width: 100 }
`,
      `
source: block:hand/source
title: Worked by hand
licence: made for a test
credit: Nobody
`,
      thing('all', 'reach: 1e5'),
      thing(
        'old',
        `parent: block:hand/all
reach:
  grows: with its age
  sizes: [{ date: 2000-01-02 00:00, metres: 10 }, { date: 2000-01-17 00:00, metres: 160 }]`,
      ),
      thing(
        'shrinking',
        `parent: block:hand/all
reach:
  grows: with its age
  sizes: [{ date: 2000-01-03 00:00, metres: 160 }, { date: 2000-01-09 00:00, metres: 10 }]`,
      ),
      thing(
        'even',
        `parent: block:hand/all
place: { point: [1000, 20, -3] }
frame: { lean: { by: 90, toward: 0 } }
reach: { grows: evenly, sizes: [{ metres: 100 }, { date: 2000-01-11 00:00, metres: 300 }] }`,
      ),
      thing(
        'doubling',
        `parent: block:hand/all
reach:
  grows: evenly
  sizes:
    - { metres: 10, grows: by doubling }
    - { date: 2000-01-05 00:00, metres: 160, grows: by doubling }
    - { date: 2000-01-07 00:00, metres: 10 }
    - { date: 2000-01-17 00:00, metres: 60 }`,
      ),
      thing(
        'stepping',
        `parent: block:hand/all
reach: { grows: in steps, sizes: [{ metres: 5 }, { date: 2000-01-11 00:00, metres: 8 }] }`,
      ),
      thing('carried', 'parent: block:hand/even\nplace: { share: [0.1, -0.2, 0.2] }'),
    ].join('---'),
  },
]);

function thing(name: string, rest: string): string {
  return `
thing: block:hand/${name}
names: [{ name: ${name}, language: en }]
life: { start: 2000-01-01 00:00 }
${rest}
rank: 1
evidence: [{ source: block:hand/source, sure: made up }]
`;
}

test('what grows evenly goes at one speed, and keeps still before the first size and after the last', () => {
  expect(sizesOf('even', ['01', '06', '11', '21'])).toEqual([100, 200, 300, 300]);
  expect(sizesOf('all', ['01', '21'])).toEqual([1e5, 1e5]);
});

test('what grows in steps has each size until the date of the next', () => {
  expect(sizesOf('stepping', ['01', '10', '11', '21'])).toEqual([5, 5, 8, 8]);
});

test('what grows with its age goes on by the same number each time that its age doubles', () => {
  const close = (sizes: number[]) => sizes.map((metres) => expect.closeTo(metres, 12));
  expect(sizesOf('old', ['01', '02', '03', '05', '09', '17', '31'])).toEqual(
    close([10, 10, 20, 40, 80, 160, 160]),
  );
  expect(sizesOf('shrinking', ['01', '03', '05', '09', '31'])).toEqual(close([160, 160, 40, 10, 10]));
  // An age of three days is between one doubling and two.
  expect(sizesOf('old', ['04'])).toEqual(close([30]));
});

test('what grows by doubling takes a day for each, and goes on evenly from the size that says no more of that', () => {
  const close = (sizes: number[]) => sizes.map((metres) => expect.closeTo(metres, 12));
  expect(sizesOf('doubling', ['01', '02', '03', '04', '05'])).toEqual(close([10, 20, 40, 80, 160]));
  // Two doublings a day on the way back.
  expect(sizesOf('doubling', ['06', '07', '09', '17', '31'])).toEqual(close([40, 10, 20, 60, 60]));
});

test('a place that is a share goes outward with what it lies in, along the axes of that', () => {
  const placeOn = (day: string) => middleOf(HAND, 'block:hand/carried', dateIn(day)).map(toNumber);
  const close = (place: number[]) => place.map((metres) => expect.closeTo(metres, 11));
  // Up goes toward x, so x goes down, and y stays.
  expect(placeOn('01')).toEqual(close([1020, 0, -13]));
  expect(placeOn('06')).toEqual(close([1040, -20, -23]));
  expect(placeOn('11')).toEqual(close([1060, -40, -33]));
  expect(furthestByShare(HAND, 'block:hand/carried')).toBeCloseTo(90, 12);
  expect(furthestByShare(HAND, 'block:hand/even')).toBe(0);
  expect(largestSize(HAND, 'block:hand/even')).toBe(300);
});

/** How far a thing reaches at the start of some days of January 2000. */
function sizesOf(name: string, days: readonly string[]): number[] {
  return days.map((day) => toNumber(sizeAt(HAND, `block:hand/${name}`, dateIn(day))));
}

function dateIn(day: string): ExactDate {
  const calendar = sound(calendarOf(HAND.release.calendar)) as Calendar;
  return sound(calendar.read(`2000-01-${day} 00:00`)).from;
}

import { beforeAll, expect, test } from 'vitest';
import { calendarOf } from '../../contract/time/calendar.ts';
import { isDuring } from '../../contract/time/dates.ts';
import { byDay } from '../../tools/prove/by-day.ts';
import { type OpenRelease, openRelease } from '../../tools/prove/release.ts';
import { type Cooked, cooked } from '../cook/cooked.ts';
import { tinyWorld } from '../worlds/worlds.ts';

/* The time of day at which a place is looked at. */

const PATIENCE = 120_000;
const [HOME, DAY] = ['block:one/home', '2000-03-20'];

let whole: Cooked;
let release: OpenRelease;
beforeAll(async () => {
  whole = await cooked(tinyWorld('one'));
  release = await openRelease(whole.shelf, whole.world.release.name);
}, PATIENCE);

test('the sun stands some 40 degrees high wherever it comes so high on that day', async () => {
  const { value: calendar } = calendarOf(whole.world.release.calendar);
  const day = calendar?.read(DAY).value;
  if (!day) throw new Error('The calendar does not know the day of this test.');
  const hours = new Set<number>();
  for (const at of [
    [0, 0],
    [-100, 12],
    [151, -20],
  ] as const) {
    const { view, high = 0 } = await byDay(release, { on: HOME, at, day: DAY });
    // From one of the 48 times that are tried to the next, a sun goes 7.5 degrees at most.
    expect(Math.abs(high - 40)).toBeLessThanOrEqual(7.5 / 2);
    expect(isDuring(view.date, day)).toBe(true);
    expect(view.angles.ground).toEqual(at);
    hours.add(view.date.nanoseconds);
  }
  // Each of these places has another time of day.
  expect(hours.size).toBe(3);
});

test('where the sun never comes so high, it is seen at the highest that it reaches', async () => {
  const { high = 90 } = await byDay(release, { on: HOME, at: [10, 88], day: DAY });
  expect(high).toBeLessThan(40);
});

test('a body that is not there and a day that is none are named', async () => {
  await expect(byDay(release, { on: 'block:one/nowhere', at: [0, 0], day: DAY })).rejects.toThrow('nowhere');
  await expect(byDay(release, { on: HOME, at: [0, 0], day: '2000-02-31' })).rejects.toThrow('February');
});

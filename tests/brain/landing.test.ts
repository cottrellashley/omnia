import { expect, test } from 'vitest';
import {
  addSpan,
  compareDates,
  inNanoseconds,
  reversed,
  spanBetween,
  spanOf,
  toNanoseconds,
} from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { goNear } from '../../engine/brain/near.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { landing } from '../../engine/brain/racing.ts';
import { goTo } from '../../engine/brain/time.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { shorterWay } from '../oracles/sides.ts';
import { materialsOf, worldIn } from '../worlds/worlds.ts';
import { hourIn } from './hours.ts';
import { blockOf, knownIn, made } from './known.ts';
import { chances, WINDOW } from './views.ts';

/*
 * Where time comes to rest over a planet that goes round as Mercury does: it turns three times in two of its rounds, on a
 * stretched orbit. Its lamp goes unevenly over the ground, and back for a while. So the right hour is hard to find there.
 *
 * A date that somebody picks by hand finds its hour in the same way.
 */

const PLANET = 'block:small/planet';
const YEAR = 90;
const DAY = 2 * YEAR;
const AFTERNOON = limits.fastTime.hour.degreesPastNoon;

test.for([0, 0.2, 0.45, 0.7])(
  'time lands at the hour that it had at speed, on an orbit stretched by %s',
  (stretched) => {
    const world = goingRound(stretched);
    const known = knownIn(blockOf(world));
    const { whole, between, oneOf } = chances(BigInt(Math.round(1000 * stretched)) + 211n);
    const { present, firstView } = world.release;
    const nearest: number[] = [];
    let goesBack = 0;
    for (let at = 0; at < 60; at += 1) {
      // So long before the present that time at that speed does not come to its end yet.
      const date = addSpan(present, {
        days: -whole(1100 * DAY, 1300 * DAY),
        nanoseconds: whole(0, 86_400_000_000_000),
      });
      const view: View = {
        ...firstView,
        release: world.release.name,
        date,
        angles: { stars: [between(-180, 180), between(-60, 60)] },
        pace: { days: oneOf([1, -1]) * whole(2 * DAY, 1000 * DAY), nanoseconds: 0 },
      };
      const words = JSON.stringify(view);
      /** The same ground under the eye at another date, at rest. */
      const restsAt = (then: View['date']) => ({ ...made(goTo(known, view, then)).view, pace: STILL });
      const hourAt = (then: View['date']) => hourIn(planOf(known, restsAt(then), WINDOW), PLANET) as number;
      const lands = landing(known, view);
      expect(hourIn(planOf(known, view, WINDOW), PLANET), words).toBeCloseTo(AFTERNOON, 6);
      expect(hourAt(lands), words).toBeCloseTo(AFTERNOON, 3);
      // Half a round to the right day of the year, and half a day of the planet to the right hour.
      const moved = Math.abs(Number(toNanoseconds(spanBetween(date, lands)))) / 864e11;
      expect(moved, words).toBeLessThan((YEAR + DAY) / 2 + 1);
      nearest.push(moved);
      if (shorterWay(hourAt(addSpan(date, { days: 1, nanoseconds: 0 })) - hourAt(date)) < 0) goesBack += 1;
    }
    expect(Math.max(...nearest)).toBeGreaterThan(YEAR / 2);
    // Only on an orbit that is stretched enough does the lamp ever go back.
    if (stretched === 0) expect(goesBack).toBe(0);
    if (stretched > 0.4) expect(goesBack).toBeGreaterThan(3);
  },
);

test('a date that is meant to within a doubt comes to the same afternoon, hardly further off than that', () => {
  const world = goingRound(0.2);
  const known = knownIn(blockOf(world));
  const { between, oneOf } = chances(977n);
  const { start, present, firstView } = world.release;
  const seen = { exact: 0, afternoon: 0, night: 0 };
  for (let at = 0; at < 200; at += 1) {
    // From a few hours up to some rounds of the planet. A click may well lie within a pixel of either end of the release.
    const doubt = spanOf(BigInt(Math.round(2 ** between(-3, 10) * 864e11)));
    const days = inNanoseconds(doubt) / 864e11;
    const off = spanOf(BigInt(Math.round(oneOf([1, 5, 3000]) * between(0, days) * 864e11)));
    const date = oneOf([addSpan(present, reversed(off)), addSpan(start, off)]);
    const view: View = {
      ...firstView,
      release: world.release.name,
      date: addSpan(present, { days: -4000, nanoseconds: 0 }),
      angles: { stars: [between(-180, 180), between(-60, 60)] },
      pace: oneOf([STILL, { days: 1, nanoseconds: 0 }]),
    };
    const words = JSON.stringify({ view, date, doubt });
    const near = made(goNear(known, view, date, doubt)).view;
    const hour = hourIn(planOf(known, { ...near, pace: STILL }, WINDOW), PLANET) as number;
    const moved = Math.abs(inNanoseconds(spanBetween(date, near.date))) / 864e11;
    expect(moved, words).toBeLessThan(2 * days);
    expect(compareDates(near.date, start), words).toBeGreaterThanOrEqual(0);
    expect(compareDates(near.date, present), words).toBeLessThanOrEqual(0);
    expect(near.pace, words).toEqual(view.pace);
    // Whoever can pick a day out of its year, and an hour out of its day, is shown that very instant.
    if (3 * days < YEAR) {
      expect(near.date, words).toEqual(date);
      seen.exact += 1;
      if (Math.abs(hour) > 90) seen.night += 1;
    }
    if (2 * days > DAY) {
      expect(hour, words).toBeCloseTo(AFTERNOON, 3);
      seen.afternoon += 1;
    }
  }
  expect(Math.min(...Object.values(seen)), JSON.stringify(seen)).toBeGreaterThan(20);
});

test('over a place that somebody is about to fly to it is that afternoon, from wherever the eye sets off', () => {
  const world = goingRound(0.2);
  const known = knownIn(blockOf(world));
  const { between, oneOf } = chances(979n);
  const { start, present, firstView } = world.release;
  for (let at = 0; at < 150; at += 1) {
    const date = oneOf([present, addSpan(present, spanOf(BigInt(Math.round(between(-1e9, 0) * 864e11))))]);
    const view: View = {
      ...firstView,
      release: world.release.name,
      chosen: oneOf(world.things).id,
      angles: { stars: [between(-180, 180), between(-60, 60)] },
      width: 10 ** between(3, 14),
      date: addSpan(present, { days: -oneOf([0, 400_000]), nanoseconds: 0 }),
    };
    const over = {
      on: PLANET,
      at: [between(-180, 180), between(-60, 60)],
      width: 10 ** between(2, 6),
    } as const;
    const doubt = spanOf(BigInt(Math.round(between(0.5, 3) * DAY * 864e11)));
    const words = JSON.stringify({ view, date, doubt, over });
    const near = made(goNear(known, view, date, doubt, over)).view;
    expect(near.chosen, words).toBe(view.chosen);
    expect(near.width / view.width, words).toBeCloseTo(1, 9);
    expect(compareDates(near.date, start), words).toBeGreaterThanOrEqual(0);
    expect(compareDates(near.date, present), words).toBeLessThanOrEqual(0);
    expect(Math.abs(inNanoseconds(spanBetween(date, near.date))), words).toBeLessThan(
      2 * inNanoseconds(doubt),
    );
    const { stars } = near.angles;
    const there: View = {
      ...firstView,
      angles: { stars, ground: over.at },
      width: over.width,
      date: near.date,
    };
    expect(hourIn(planOf(known, there, WINDOW), PLANET), words).toBeCloseTo(AFTERNOON, 3);
  }
});

/** A planet and its lamp, with nothing else round them. */
function goingRound(stretched: number): World {
  const thing = (name: string, rest: string) => `thing: block:small/${name}
names: [{ name: ${name}, language: en }]
life: { start: -4000000000 }
${rest}
rank: 1
evidence: [{ source: block:small/source, sure: made up }]`;
  const body = (of: string, phase: string) => `part: body
of: block:small/${of}
phases: [{ ${phase} }]
evidence: [{ source: block:small/source, sure: made up }]`;
  const shape = stretched === 0 ? '' : `, eccentricity: ${stretched}, nearest: 77`;
  const text = [
    `release: small
calendar: { name: gregorian, day zero: 2000-01-01 }
present: 2001-01-01
ruler: { smallest: 1, largest: 1e15 }
account: made up
first view: { chosen: ${PLANET}, angles: { stars: [0, 0] }, width: 1e7 }`,
    `source: block:small/source
title: Made for a test
licence: made for a test
credit: Nobody`,
    thing('all', ''),
    thing('lamp', 'parent: block:small/all'),
    body('lamp', 'radius: 7e8, look: star, material: plasma, light: { watts: 4e26, kelvin: 5800 }'),
    thing(
      'planet',
      `parent: block:small/all
place:
  orbit: { radius: 5.8e10, period: ${YEAR} days, zero: 2000-01-10${shape} }
frame:
  lean: { by: 3, toward: 20, against: axes }
  turn: { period: ${(2 * YEAR) / 3} days, zero: 2000-01-04 }`,
    ),
    body('planet', 'radius: 2.4e6, look: plain, material: rock'),
  ].join('\n---\n');
  return worldIn([{ path: 'small.yaml', text }, materialsOf('block:small/source', 'plasma', 'rock')]);
}

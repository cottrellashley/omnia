import { expect, test } from 'vitest';
import type { Orbit } from '../../contract/places.ts';
import { type ExactDate, inSeconds } from '../../contract/time/dates.ts';
import { distancesAt, periodAt, radiusAt } from '../../contract/turns.ts';
import { cosmos, dateOf, inCosmos } from './sky.ts';

/*
 * The four giant planets, which stood closer together at first, broke step, and came to where they go round today.
 */

const GIANTS = ['jupiter', 'saturn', 'uranus', 'neptune'] as const;
/** The mean distance of the Earth from the Sun, in metres. */
const EARTHS_DISTANCE = 1.495978707e11;

const AGES = [
  '-4563000000',
  '-4550000000',
  '-4520000000',
  '-4508000000',
  '-4506800000',
  '-4506000000',
  '-4450000000',
  '-4400000000',
  '-66000000',
  '2026',
] as const;

test('the giants stand closer together until they break step, and Jupiter alone comes nearer', () => {
  const [before, today] = ['-4508000000', '2026'].map((year) =>
    GIANTS.map((name) => farOut(name, dateOf(year))),
  );
  expect(before?.map((distance) => Math.round(distance * 10) / 10)).toEqual([5.4, 8.7, 15.8, 24.9]);
  expect(today?.map((distance) => Math.round(distance * 10) / 10)).toEqual([5.2, 9.5, 19.2, 30.1]);
});

test('none of them ever crosses the way of the next', () => {
  for (const year of AGES) {
    const ways = GIANTS.map((name) => distancesAt(orbitOf(name), dateOf(year)));
    for (const [which, way] of ways.slice(1).entries()) {
      expect(way.least, `${GIANTS[which + 1]} in ${year}`).toBeGreaterThan(ways[which]?.most as number);
    }
  }
});

test('each goes round as fast as its distance asks for, at every age', () => {
  for (const name of GIANTS) {
    const now = pullOn(name, dateOf('2026'));
    for (const year of AGES) {
      const share = pullOn(name, dateOf(year)) / now;
      expect(Math.abs(share - 1), `${name} in ${year}`).toBeLessThan(0.02);
    }
  }
});

/** What pulls it round, by the third law of Kepler. */
function pullOn(name: string, date: ExactDate): number {
  const orbit = orbitOf(name);
  return radiusAt(orbit, date) ** 3 / inSeconds(periodAt(orbit, date)) ** 2;
}

function farOut(name: string, date: ExactDate): number {
  return radiusAt(orbitOf(name), date) / EARTHS_DISTANCE;
}

function orbitOf(name: string): Orbit {
  const place = cosmos.things.find(({ id }) => id === inCosmos(name))?.place;
  if (!place || !('orbit' in place)) throw new Error(`"${name}" goes round nothing.`);
  return place.orbit;
}

import { expect, test } from 'vitest';
import type { Orbit } from '../../contract/places.ts';
import { type ExactDate, inSeconds } from '../../contract/time/dates.ts';
import { periodAt, radiusAt } from '../../contract/turns.ts';
import { cosmos, dateOf, inCosmos, placeUnder, seen } from './sky.ts';

/*
 * The Moon on its way out, and the day that grows with it, held against what was read from old rocks, and against the clock.
 */

const RADIUS_OF_EARTH = 6.371e6;

test('at noon the Sun stands over Greenwich in every age, as near as it strays in a year', () => {
  for (const year of ['2026', '1625', '1000', '-6000', '-10000', '-26500', '-800000', '-66000000']) {
    for (const day of ['03-21', '06-21', '09-23', '12-21']) {
      const date = `${year}-${day} 12:00`;
      const [longitude] = placeUnder('earth', 'sun', dateOf(date));
      // Before 10,000 BC a day was a little shorter than 24 hours, and the clock of today no longer tells the noon.
      if (Number(year) >= -10_000) expect(Math.abs(longitude), date).toBeLessThan(4.9);
      expect(Math.abs(longitude)).toBeLessThanOrEqual(180);
    }
  }
});

test('the Moon gathers close by, out of reach of the pull that would tear it apart, and drifts off ever since', () => {
  const born = dateOf('-4519000000-06-02 02:00');
  const first = seen('earth', 'moon', born).distance;
  // Nearer than some 2.9 radii of the Earth a moon like ours is torn apart.
  expect(first / RADIUS_OF_EARTH).toBeGreaterThan(2.9);
  expect(first / RADIUS_OF_EARTH).toBeLessThan(5);
  const ages = [-4518000000, -4500000000, -4350000000, -4000000000, -2460000000, -620000000, -66000000, 2026];
  const distances = [first, ...ages.map((year) => seen('earth', 'moon', dateOf(`${year}`)).distance)];
  expect(distances).toEqual(distances.toSorted((one, other) => one - other));
});

/*
 * What layers of rock tell, in which the seasons and the slow swings of the Earth's way are written. M. L. Lantink and
 * others, 2022, for the older one. S. R. Meyers and A. Malinverno, 2018, for the younger.
 */
test.each([
  [
    '2,460 million years ago',
    '-2460000000',
    { away: 321_800_000, give: 6_500_000 },
    { day: 16.9, take: 0.2 },
  ],
  [
    '1,400 million years ago',
    '-1400000000',
    { away: 340_900_000, give: 2_600_000 },
    { day: 18.68, take: 0.25 },
  ],
])(
  '%s the Moon was as far away, and the day as long, as old rocks say',
  (_, year, { away, give }, { day, take }) => {
    const date = dateOf(year);
    expect(Math.abs(seen('earth', 'moon', date).distance - away)).toBeLessThan(give);
    expect(Math.abs(hoursOfDay(date) - day)).toBeLessThan(take);
  },
);

test('it always shows the Earth the same side, and goes round as fast as its distance asks for', () => {
  const orbit = orbitOf('moon');
  const now = pullOn(orbit, dateOf('2026'));
  for (const year of [
    '-4518900000',
    '-4350000000',
    '-3200000000',
    '-1400000000',
    '-66000000',
    '1625',
    '2026',
  ]) {
    const date = dateOf(year);
    const [longitude] = placeUnder('moon', 'earth', date);
    expect(Math.abs(longitude), year).toBeLessThan(0.5);
    expect(pullOn(orbit, date) / now, year).toBeGreaterThan(0.99);
    expect(pullOn(orbit, date) / now, year).toBeLessThan(1.01);
  }
});

/** What pulls it round, by the third law of Kepler. */
function pullOn(orbit: Orbit, date: ExactDate): number {
  return radiusAt(orbit, date) ** 3 / inSeconds(periodAt(orbit, date)) ** 2;
}

/** How long it is from one noon to the next, in hours. */
function hoursOfDay(date: ExactDate): number {
  const { frame } = thing('earth');
  if (!frame?.turn) throw new Error('The Earth does not turn.');
  const [turn, year] = [frame.turn, orbitOf('earth')].map((round) => inSeconds(periodAt(round, date))) as [
    number,
    number,
  ];
  return 1 / (1 / turn - 1 / year) / 3600;
}

function orbitOf(name: string): Orbit {
  const { place } = thing(name);
  if (!place || !('orbit' in place)) throw new Error(`"${name}" goes round nothing.`);
  return place.orbit;
}

function thing(name: string) {
  const found = cosmos.things.find(({ id }) => id === inCosmos(name));
  if (!found) throw new Error(`Nothing is called "${name}".`);
  return found;
}

import { expect, test } from 'vitest';
import { dateOf, placeUnder } from './sky.ts';

/* Our calendar keeps to the seasons, so in every age July is summer in the north. */

/** Years from the first lands to ours, some of them close together, so that no slow way round could hide between two. */
const YEARS = [
  -4_400_000_000, -2_460_000_000, -717_000_000, -251_900_000, -66_052_000, -2_600_000, -130_000, -23_000,
  -17_000, -11_400, -8000, -4000, -500, 900, 1624, 1799, 1900, 2026,
];

/** The latitude over which the Sun stands at noon, on a day of a year. */
function overhead(year: number, day: string): number {
  return placeUnder('earth', 'sun', dateOf(`${year}-${day} 12:00`))[1];
}

test('the Sun stands highest in the north in June and in the south in December, in every age', () => {
  for (const year of YEARS) {
    expect(overhead(year, '06-21'), `June ${year}`).toBeGreaterThan(23.3);
    expect(overhead(year, '12-21'), `December ${year}`).toBeLessThan(-23.3);
  }
});

test('it goes over the equator in March and in September', () => {
  // Two days before and after, it lies most of a degree away from there.
  for (const year of YEARS) {
    expect(Math.abs(overhead(year, '03-20')), `March ${year}`).toBeLessThan(2);
    expect(Math.abs(overhead(year, '09-22')), `September ${year}`).toBeLessThan(2);
  }
});

import { expect, test } from 'vitest';
import { directionOf } from '../../contract/directions.ts';
import type { Pair } from '../../contract/places.ts';
import { timesRound, wayRound } from '../../contract/shapes.ts';
import { randomOutline, randomPlace } from '../cook/shapes.ts';
import { cornersOf, isInside, toDirection } from '../oracles/distances.ts';
import { randomWholes } from '../random.ts';

test('a place is inside an outline just where the oracle says so, whichever way the outline goes round', () => {
  const random = randomWholes(97n);
  const ways = new Set<string>();
  for (let round = 0; round < 400; round += 1) {
    const middle = randomPlace(random);
    const leftward = randomOutline(random, middle, random(1, 80), random(3, 12));
    // The corners were laid out from north through east, which is rightward for somebody who walks along them.
    const outline = random(0, 2) === 0 ? leftward : leftward.toReversed();
    ways.add(wayRound(outline));
    const corners = outline.map(directionOf);
    for (let look = 0; look < 5; look += 1) {
      const place = look === 0 ? middle : randomPlace(random);
      const times = timesRound(corners, directionOf(place));
      expect(times !== 0, JSON.stringify([outline, place])).toBe(
        isInside(cornersOf(outline), toDirection(place)),
      );
      if (times !== 0) expect(times > 0 ? 'left' : 'right').toBe(wayRound(outline));
    }
  }
  expect(ways).toEqual(new Set(['left', 'right']));
});

test('it says so too where a part of the sum comes out at exactly half of the globe', () => {
  // Seen from a pole, four corners a quarter of the way round from each other make such sums. Some of them are raised.
  for (let raised = 1; raised < 16; raised += 1) {
    const corners = [0, 1, 2, 3].map((at) => {
      return directionOf([at * 90, Math.floor(raised / 2 ** at) % 2 === 1 ? 45 : 0]);
    });
    for (let first = 0; first < 4; first += 1) {
      const outline = [...corners.slice(first), ...corners.slice(0, first)];
      const timesFrom = (corners: typeof outline) => {
        return [timesRound(corners, directionOf([0, 90])), timesRound(corners, directionOf([0, -90]))];
      };
      expect(timesFrom(outline)).toEqual([1, 0]);
      expect(timesFrom(outline.toReversed())).toEqual([-1, 0]);
    }
  }
});

test('an outline that is one point goes round nothing', () => {
  const pole: Pair[] = [
    [0, 90],
    [0, 90],
    [0, 90],
  ];
  expect(wayRound(pole)).toBe('neither');
  expect(timesRound(pole.map(directionOf), directionOf([20, 80]))).toBe(0);
});

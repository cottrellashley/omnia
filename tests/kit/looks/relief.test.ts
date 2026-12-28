import { expect, test } from 'vitest';
import { hillsOf } from '../../../kit/looks/looks.ts';
import { NAMES_OF_LOOKS } from '../../../kit/looks/names.ts';
import { steeperAt } from '../../../kit/looks/relief.ts';

const WIDTHS = Array.from({ length: 60 }, (_, step) => 10 ** (step / 7));

test('no hill is told gentler than it is, and none less steeply from further off', () => {
  for (const look of NAMES_OF_LOOKS) {
    for (const drawn of [0, 0.5, 1]) {
      const told = WIDTHS.map((width) => steeperAt(width, drawn, hillsOf(look)));
      expect(Math.min(...told)).toBeGreaterThanOrEqual(1);
      expect(told).toEqual([...told].sort((one, other) => one - other));
    }
  }
});

test('hills that nothing veils are told nearly as they are, where those of the land are told far steeper', () => {
  // As wide as a picture that a body like our Moon fills.
  const width = 3.5e6;
  expect(steeperAt(width, 0, hillsOf('land'))).toBeGreaterThan(20);
  for (const look of ['bare rock', 'ice', 'sulphur']) {
    expect(steeperAt(width, 0, hillsOf(look)), look).toBeLessThan(2);
  }
});

test('a look that the kit does not have asks for hills like those of the land', () => {
  expect(hillsOf('no such look')).toBe(hillsOf('land'));
});

import { expect, test } from 'vitest';
import { numberOfWalls, USUAL_WALLS, WALLS } from '../../../kit/looks/walls.ts';

test('every sort of wall has a name and a number of its own, and pages that are out keep their numbers', () => {
  expect(WALLS.map(({ name }) => name)).toEqual([
    'plain',
    'punched',
    'piers',
    'glass',
    'ribbon',
    'fins',
    'slab',
    'works',
    'house',
    'mud',
    'windowed',
    'timber',
    'parade',
    'boarded',
  ]);
  for (const [number, { name }] of WALLS.entries()) expect(numberOfWalls(name)).toBe(number);
});

test('a name that nobody knows gets the usual wall', () => {
  expect(numberOfWalls('gingerbread')).toBe(numberOfWalls(USUAL_WALLS));
});
